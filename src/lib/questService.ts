import mongoose from 'mongoose';
import Quest from '../models/Quest';
import QuestProgress from '../models/QuestProgress';
import Chest from '../models/Chest';
import ChestReward from '../models/ChestReward';
import User from '../models/User';
import PointTransaction from '../models/PointTransaction';
import { IQuest, QuestActionType, RecurringQuestType } from '../models/Quest';
import { IQuestProgress } from '../models/QuestProgress';
import '../models/Answer';
import QuizCompletion from '../models/QuizCompletion';
import '../models/Revision';
import '../models/Course';
import '../models/Section';
import '../models/Quiz';
import '../models/Mentorship';
import OwnedCosmetic from '../models/OwnedCosmetic';
import { upgradeCosmetic } from './foxySkins';
import { MushroomService } from './mushroomService';
import { StreakService } from './streakService';
import { addPointsWithBoost } from './pointsService';
import { creditGems } from '@/lib/rewardLedger';

export class QuestService {
  /**
   * Obtient les dates de début et fin pour une période donnée
   */
  static getPeriodDates(type: RecurringQuestType): { start: Date; end: Date } {
    const now = new Date();
    const start = new Date(now);
    const end = new Date(now);

    switch (type) {
      case 'daily':
        start.setHours(0, 0, 0, 0);
        end.setHours(23, 59, 59, 999);
        break;
      case 'weekly':
        // Semaine du lundi au dimanche
        const dayOfWeek = now.getDay();
        const diff = now.getDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1); // Ajuste pour lundi
        start.setDate(diff);
        start.setHours(0, 0, 0, 0);
        end.setDate(diff + 6);
        end.setHours(23, 59, 59, 999);
        break;
      case 'monthly':
        start.setDate(1);
        start.setHours(0, 0, 0, 0);
        end.setMonth(now.getMonth() + 1, 0); // Dernier jour du mois
        end.setHours(23, 59, 59, 999);
        break;
    }

    return { start, end };
  }

  /**
   * Période d'une quête : celle de l'événement pour une mission ponctuelle,
   * sinon le jour, la semaine ou le mois en cours.
   * Renvoie null pour un événement mal configuré (dates absentes).
   */
  static periodFor(quest: Pick<IQuest, 'type' | 'startDate' | 'endDate'>): { start: Date; end: Date } | null {
    if (quest.type === 'event') {
      if (!quest.startDate || !quest.endDate) return null;
      return { start: new Date(quest.startDate), end: new Date(quest.endDate) };
    }
    return this.getPeriodDates(quest.type);
  }

  /**
   * Fonction de hash simple basée sur une chaîne pour générer un nombre pseudo-aléatoire
   */
  private static hashString(str: string): number {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32bit integer
    }
    return Math.abs(hash);
  }

  /**
   * Mélange un tableau de manière déterministe basée sur un seed
   */
  private static shuffleWithSeed<T>(array: T[], seed: number): T[] {
    const shuffled = [...array];
    let currentSeed = seed;
    
    for (let i = shuffled.length - 1; i > 0; i--) {
      // Générer un index pseudo-aléatoire basé sur le seed
      currentSeed = (currentSeed * 9301 + 49297) % 233280;
      const j = currentSeed % (i + 1);
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    
    return shuffled;
  }

  /**
   * Initialise les quêtes pour un utilisateur pour une période donnée
   */
  static async initializeQuestsForUser(userId: string, type: RecurringQuestType): Promise<IQuestProgress[]> {
    const { start, end } = this.getPeriodDates(type);

    // Récupérer toutes les quêtes actives du type demandé
    let quests = await Quest.find({
      type,
      isActive: true,
      $and: [
        {
          $or: [
            { startDate: { $exists: false } },
            { startDate: { $lte: end } }
          ]
        },
        {
          $or: [
            { endDate: { $exists: false } },
            { endDate: { $gte: start } }
          ]
        }
      ]
    });

    // Quêtes du suivi personnalisé (« termine les ressources de ton bénévole ») :
    // impossibles sans suivi, donc proposées uniquement aux élèves suivis.
    if (quests.some((q: any) => q.audience === 'mentored')) {
      const Mentorship = mongoose.model('Mentorship');
      const mentored = await Mentorship.exists({ student: userId, status: { $in: ['active', 'paused'] } });
      if (!mentored) quests = quests.filter((q: any) => q.audience !== 'mentored');
    }

    // Pour les quêtes journalières, sélectionner 3 quêtes (ou 4 si boost quest_extra actif)
    // La sélection est déterministe basée sur la date pour que tous les utilisateurs
    // voient les mêmes quêtes le même jour
    if (type === 'daily' && quests.length > 3) {
      const hasExtraQuest = await MushroomService.hasActiveBoost(userId, 'quest_extra');
      const questCount = hasExtraQuest ? 4 : 3;

      const dateString = start.toISOString().split('T')[0]; // Format: YYYY-MM-DD
      const seed = this.hashString(dateString);
      const shuffled = this.shuffleWithSeed(quests, seed);
      quests = shuffled.slice(0, Math.min(questCount, shuffled.length));
    }

    // Une seule lecture pour toutes les quêtes, puis une seule écriture groupée.
    // Avant : un findOne + un save PAR quête, en série — soit ~8 allers-retours
    // réseau par type de quête, × 3 types.
    const existing = await QuestProgress.find({
      user: userId,
      quest: { $in: quests.map((q: any) => q._id) },
      periodStart: start,
      periodEnd: end
    });

    const byQuest = new Map<string, IQuestProgress>(
      existing.map((p: any) => [p.quest.toString(), p])
    );

    const missing = quests.filter((q: any) => !byQuest.has(q._id.toString()));
    if (missing.length > 0) {
      try {
        const created = await QuestProgress.insertMany(
          missing.map((q: any) => ({
            user: userId,
            quest: q._id,
            progress: 0,
            status: 'in_progress',
            periodStart: start,
            periodEnd: end
          })),
          { ordered: false }
        );
        for (const p of created as any[]) byQuest.set(p.quest.toString(), p);
      } catch (err: any) {
        // 11000 : une requête concurrente a créé les mêmes progressions.
        // On relit ce qui manque plutôt que d'échouer.
        if (err?.code !== 11000 && !err?.writeErrors) throw err;
        const refetched = await QuestProgress.find({
          user: userId,
          quest: { $in: missing.map((q: any) => q._id) },
          periodStart: start,
          periodEnd: end
        });
        for (const p of refetched as any[]) byQuest.set(p.quest.toString(), p);
      }
    }

    const progresses: IQuestProgress[] = quests
      .map((q: any) => byQuest.get(q._id.toString()))
      .filter(Boolean) as IQuestProgress[];

    return progresses;
  }

  /**
   * Met à jour la progression d'une quête pour un utilisateur
   */
  static async updateQuestProgress(
    userId: string,
    actionType: QuestActionType,
    metadata?: { quizScore?: number; subject?: string }
  ): Promise<IQuestProgress[]> {
    const now = new Date();
    const updatedProgresses: IQuestProgress[] = [];

    // Enregistrer l'activite pour le streak
    try {
      await StreakService.recordActivity(userId);
    } catch (err) {
      console.error('Erreur streak recordActivity:', err);
    }

    // Récupérer toutes les quêtes actives qui correspondent à cette action
    const quests = await Quest.find({
      isActive: true,
      'condition.action': actionType,
      $and: [
        {
          $or: [
            { startDate: { $exists: false } },
            { startDate: { $lte: now } }
          ]
        },
        {
          $or: [
            { endDate: { $exists: false } },
            { endDate: { $gte: now } }
          ]
        }
      ]
    });

    for (const quest of quests) {
      const period = this.periodFor(quest);
      if (!period) continue; // événement sans dates : ignoré
      const { start, end } = period;

      // Vérifier les conditions spécifiques
      if (actionType === 'quiz_score' && quest.condition.metadata?.minScore) {
        if (!metadata?.quizScore || metadata.quizScore < quest.condition.metadata.minScore) {
          continue; // Score insuffisant
        }
      }

      if (actionType === 'fiche_create' && quest.condition.metadata?.subject) {
        if (metadata?.subject !== quest.condition.metadata.subject) {
          continue; // Mauvaise matière
        }
      }

      // Récupérer ou créer la progression (un événement n'a qu'une période :
      // on ne filtre pas sur ses dates, que l'équipe peut corriger en cours de route)
      let progress = await QuestProgress.findOne(
        quest.type === 'event'
          ? { user: userId, quest: quest._id }
          : { user: userId, quest: quest._id, periodStart: start, periodEnd: end }
      );

      if (!progress) {
        progress = new QuestProgress({
          user: userId,
          quest: quest._id,
          progress: 0,
          status: 'in_progress',
          periodStart: start,
          periodEnd: end
        });
      }

      // Si déjà complétée, ne pas mettre à jour
      if (progress.status === 'completed' || progress.status === 'claimed') {
        continue;
      }

      // Incrémenter la progression
      progress.progress += 1;

      // Vérifier si la quête est complétée
      const wasInProgress = progress.status === 'in_progress';
      if (progress.progress >= quest.condition.target) {
        progress.status = 'completed';
        progress.completedAt = new Date();
        
        // Notifier l'utilisateur si la quête vient d'être complétée
        if (wasInProgress) {
          const { NotificationService } = await import('./notificationService');
          await NotificationService.notifyQuestCompleted(
            userId,
            quest._id.toString(),
            quest.name
          );

          // RPG « Workyt Quest » : les quêtes donnent de l'XP au héros
          try {
            const { recordQuestCompleted } = await import('./heroService');
            // Une mission ponctuelle rapporte autant qu'une mensuelle
            await recordQuestCompleted(userId, quest.type === 'event' ? 'monthly' : quest.type);
          } catch (err) {
            console.error('Erreur recordQuestCompleted:', err);
          }
        }
      }

      await progress.save();
      updatedProgresses.push(progress);
    }

    return updatedProgresses;
  }

  /**
   * Récupère les quêtes d'un utilisateur pour une période donnée
   */
  static async getUserQuests(
    userId: string,
    type?: RecurringQuestType
  ): Promise<any[]> {
    // Les missions ponctuelles sont servies à part (EventQuestService.getUserEvents) :
    // l'app mobile ne connaît que ces trois types.
    const types: RecurringQuestType[] = type ? [type] : ['daily', 'weekly', 'monthly'];

    // Les trois types sont indépendants (périodes disjointes) : en série on
    // payait trois fois la latence réseau complète.
    const perType = await Promise.all(
      types.map(async (questType) => {
        const { start, end } = this.getPeriodDates(questType);

        await this.initializeQuestsForUser(userId, questType);

        const progresses = await QuestProgress.find({
          user: userId,
          periodStart: start,
          periodEnd: end
        }).populate('quest');

        const orphans: any[] = [];
        const rows = progresses.reduce((acc: any[], progress: any) => {
          const quest = progress.quest as IQuest;
          if (quest?.type === 'event') return acc; // période d'événement qui tombe pile sur un jour
          if (!quest) {
            orphans.push(progress._id); // quête supprimée : nettoyage groupé
            return acc;
          }
          acc.push({
            id: quest._id,
            slug: quest.slug,
            name: quest.name,
            description: quest.description,
            type: quest.type,
            progress: progress.progress,
            target: quest.condition.target,
            status: progress.status,
            rewards: quest.rewards,
            periodStart: progress.periodStart,
            periodEnd: progress.periodEnd
          });
          return acc;
        }, []);

        // Un deleteMany au lieu d'un findByIdAndDelete par orpheline
        if (orphans.length > 0) {
          QuestProgress.deleteMany({ _id: { $in: orphans } }).catch((err) =>
            console.error('Erreur nettoyage progressions orphelines:', err)
          );
        }

        return rows;
      })
    );

    return perType.flat();
  }

  /**
   * Réclame les récompenses d'une quête complétée
   */
  static async claimQuestRewards(userId: string, questId: string): Promise<any> {
    const now = new Date();
    const quest = await Quest.findById(questId);
    if (!quest) {
      throw new Error('Quête non trouvée');
    }

    const period = this.periodFor(quest);
    if (!period) {
      throw new Error('Mission mal configurée');
    }
    const { start, end } = period;

    const progress = await QuestProgress.findOne(
      quest.type === 'event'
        ? { user: userId, quest: questId }
        : { user: userId, quest: questId, periodStart: start, periodEnd: end }
    );

    if (!progress) {
      throw new Error('Progression non trouvée');
    }

    if (progress.status !== 'completed') {
      throw new Error('La quête n\'est pas encore complétée');
    }

    // Réservation atomique AVANT de verser : seule la requête qui fait passer
    // le statut de « completed » à « claimed » distribue les récompenses
    // (avant : vérifier → verser → marquer, donc des clics simultanés payaient N fois).
    const reserved = await QuestProgress.findOneAndUpdate(
      { _id: progress._id, status: 'completed' },
      { $set: { status: 'claimed', claimedAt: new Date() } },
      { new: true }
    );
    if (!reserved) {
      throw new Error('Récompenses déjà réclamées');
    }

    const rewards = [];

    for (const reward of quest.rewards) {
      if (reward.type === 'points') {
        const finalAmount = await addPointsWithBoost(userId, reward.amount || 0, 'completeQuiz');
        rewards.push({ type: 'points', amount: finalAmount });
      } else if (reward.type === 'gems') {
        // Ajouter des gemmes (crédit atomique)
        await creditGems(userId, reward.amount || 0);

        rewards.push({ type: 'gems', amount: reward.amount });
      } else if (reward.type === 'mushrooms') {
        // Ajouter des champignons
        await MushroomService.addMushrooms(userId, reward.amount || 0, 'quest');
        rewards.push({ type: 'mushrooms', amount: reward.amount });
      } else if (reward.type === 'badge' && reward.badgeSlug) {
        // Badge collector : ajouté une seule fois, même si deux missions le donnent
        await User.updateOne({ _id: userId }, { $addToSet: { badges: reward.badgeSlug } });
        rewards.push({ type: 'badge', badgeSlug: reward.badgeSlug });
      } else if (reward.type === 'chest') {
        // Ouvrir un coffre et générer une récompense aléatoire
        const chest = await Chest.findOne({
          type: reward.chestType || 'common',
          isActive: true
        });

        if (chest) {
          const chestReward = await this.openChest(userId, chest._id.toString());
          rewards.push({ type: 'chest', chestType: reward.chestType, reward: chestReward });
        }
      }
    }

    // Quête déjà marquée « claimed » par la réservation ci-dessus

    return rewards;
  }

  /**
   * Ouvre un coffre et génère une récompense aléatoire
   */
  static async openChest(userId: string, chestId: string): Promise<any> {
    const chest = await Chest.findById(chestId);
    if (!chest) {
      throw new Error('Coffre non trouvé');
    }

    // Verifier si le boost lucky_chest est actif et le consommer
    const luckyMultiplier = await MushroomService.consumeSingleUseBoost(userId, 'lucky_chest');

    // Copier les recompenses et ajuster les poids si boost actif
    // Le boost augmente le poids des recompenses rares (gems, cosmetic, mushrooms)
    const adjustedRewards = chest.possibleRewards.map((reward: any) => {
      if (luckyMultiplier > 1 && (reward.type === 'gems' || reward.type === 'cosmetic' || reward.type === 'mushrooms')) {
        return { ...reward.toObject(), weight: Math.round(reward.weight * luckyMultiplier) };
      }
      return reward;
    });

    // Calculer le total des poids
    const totalWeight = adjustedRewards.reduce((sum: number, reward: any) => sum + reward.weight, 0);

    // Générer un nombre aléatoire
    let random = Math.random() * totalWeight;

    // Sélectionner la récompense basée sur les poids
    let selectedReward = null;
    for (const reward of adjustedRewards) {
      random -= reward.weight;
      if (random <= 0) {
        selectedReward = reward;
        break;
      }
    }

    if (!selectedReward) {
      selectedReward = adjustedRewards[0];
    }

    // Coffre encore configuré avec une image Foxy : on donne la tenue équivalente
    if (selectedReward.type === 'cosmetic') {
      const plain = typeof selectedReward.toObject === 'function' ? selectedReward.toObject() : selectedReward;
      selectedReward = { ...plain, ...upgradeCosmetic(selectedReward.cosmeticType, selectedReward.cosmeticId) };
    }

    // Créer l'enregistrement de récompense
    const chestReward = new ChestReward({
      user: userId,
      chest: chestId,
      rewardType: selectedReward.type,
      amount: selectedReward.amount,
      cosmeticType: selectedReward.cosmeticType,
      cosmeticId: selectedReward.cosmeticId,
      claimed: false
    });
    await chestReward.save();

    // Appliquer la récompense immédiatement
    if (selectedReward.type === 'points') {
      await addPointsWithBoost(userId, selectedReward.amount || 0, 'completeQuiz');
    } else if (selectedReward.type === 'gems') {
      await creditGems(userId, selectedReward.amount || 0);
    } else if (selectedReward.type === 'mushrooms') {
      await MushroomService.addMushrooms(userId, selectedReward.amount || 0, 'chest');
    } else if (selectedReward.type === 'cosmetic' && selectedReward.cosmeticType && selectedReward.cosmeticId) {
      // Ajouter le cosmétique à l'inventaire
      await OwnedCosmetic.findOneAndUpdate(
        { user: userId, cosmeticType: selectedReward.cosmeticType, cosmeticId: selectedReward.cosmeticId },
        { user: userId, cosmeticType: selectedReward.cosmeticType, cosmeticId: selectedReward.cosmeticId, source: 'chest', acquiredAt: new Date() },
        { upsert: true }
      );
    }

    chestReward.claimed = true;
    chestReward.claimedAt = new Date();
    await chestReward.save();

    return {
      rewardType: selectedReward.type,
      amount: selectedReward.amount,
      cosmeticType: selectedReward.cosmeticType,
      cosmeticId: selectedReward.cosmeticId
    };
  }

  /**
   * Vérifie si un utilisateur a complété un cours (tous les quiz du cours sont complétés)
   */
  static async checkCourseCompletion(userId: string, courseId: string): Promise<boolean> {
    try {
      const Section = mongoose.model('Section');
      const Quiz = mongoose.model('Quiz');
      
      // Récupérer toutes les sections du cours
      const sections = await Section.find({ courseId }).select('_id');
      const sectionIds = sections.map(s => s._id);
      
      // Récupérer tous les quiz de ces sections
      const quizzes = await Quiz.find({ sectionId: { $in: sectionIds } }).select('_id');
      const quizIds = quizzes.map(q => q._id);
      
      if (quizIds.length === 0) {
        return false; // Pas de quiz dans ce cours
      }
      
      // Vérifier si l'utilisateur a complété tous les quiz
      const completedQuizzes = await QuizCompletion.countDocuments({
        userId,
        quizId: { $in: quizIds }
      });
      
      return completedQuizzes === quizIds.length;
    } catch (error) {
      console.error('Erreur lors de la vérification de complétion du cours:', error);
      return false;
    }
  }

  /**
   * Met à jour la progression des quêtes pour la complétion d'un cours
   */
  static async updateCourseCompletionQuest(userId: string, courseId: string): Promise<void> {
    try {
      // Vérifier si le cours est complété
      const isCompleted = await this.checkCourseCompletion(userId, courseId);
      
      if (isCompleted) {
        // Mettre à jour la progression des quêtes de type course_complete
        await this.updateQuestProgress(userId, 'course_complete');
      }
    } catch (error) {
      console.error('Erreur lors de la mise à jour de la quête de cours:', error);
    }
  }

  /**
   * Nettoie les quêtes expirées (optionnel, à appeler périodiquement)
   */
  static async cleanupExpiredQuests(): Promise<void> {
    const now = new Date();
    await QuestProgress.deleteMany({
      periodEnd: { $lt: now },
      status: { $ne: 'claimed' }
    });
  }
}

