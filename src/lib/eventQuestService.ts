import { randomInt } from 'crypto';
import mongoose from 'mongoose';
import Quest, { IQuest } from '@/models/Quest';
import QuestProgress from '@/models/QuestProgress';
import QuestSubmission from '@/models/QuestSubmission';
import { QuestService } from './questService';
import { putQuestProof, proofFileName } from './questProofStorage';
import BADGES from '@/data/badges';

/**
 * Missions ponctuelles (`type: 'event'`) : un événement daté (Noël, Nouvel An…),
 * souvent avec une preuve photo validée par l'équipe et un tirage au sort.
 *
 * Cycle d'une mission photo :
 *   élève envoie sa photo → pending → l'équipe valide → progression « completed »
 *   → l'élève réclame (points, badge collector…) → il fait partie du tirage.
 * Les missions événement à action classique (ex. « 5 réponses au forum pendant
 * les fêtes ») passent par QuestService.updateQuestProgress, comme les autres.
 */

/** Combien de temps une mission terminée reste visible (résultat du tirage, récompense à réclamer) */
const AFTER_END_VISIBLE_MS = 21 * 24 * 60 * 60 * 1000;

export class EventQuestService {
  /** Missions ponctuelles à montrer à un élève, avec sa progression et sa preuve */
  static async getUserEvents(userId: string) {
    const now = new Date();
    const uid = new mongoose.Types.ObjectId(userId);

    const quests: any[] = await Quest.find({
      type: 'event',
      isActive: true,
      startDate: { $lte: now },
      endDate: { $gte: new Date(now.getTime() - AFTER_END_VISIBLE_MS) },
    })
      .sort({ endDate: 1 })
      .lean();
    if (quests.length === 0) return [];

    const ids = quests.map((q) => q._id);
    const [progresses, submissions] = await Promise.all([
      QuestProgress.find({ user: uid, quest: { $in: ids } }).lean(),
      QuestSubmission.find({ user: uid, quest: { $in: ids } }).lean(),
    ]);
    const progressBy = new Map((progresses as any[]).map((p) => [String(p.quest), p]));
    const submissionBy = new Map((submissions as any[]).map((s) => [String(s.quest), s]));

    // Une mission terminée n'apparaît que si l'élève y a participé
    const visible = quests.filter(
      (q) => q.endDate >= now || progressBy.has(String(q._id)) || submissionBy.has(String(q._id))
    );

    // Progression créée à la première visite d'une mission en cours
    const missing = visible.filter((q) => q.endDate >= now && !progressBy.has(String(q._id)));
    if (missing.length > 0) {
      await QuestProgress.insertMany(
        missing.map((q) => ({
          user: uid,
          quest: q._id,
          progress: 0,
          status: 'in_progress',
          periodStart: q.startDate,
          periodEnd: q.endDate,
        })),
        { ordered: false }
      ).catch((err: any) => {
        if (err?.code !== 11000 && !err?.writeErrors) throw err;
      });
    }

    return visible.map((q) => {
      const progress: any = progressBy.get(String(q._id));
      const submission: any = submissionBy.get(String(q._id));
      return {
        id: String(q._id),
        slug: q.slug,
        name: q.name,
        description: q.description,
        proofPrompt: q.proofPrompt || null,
        action: q.condition.action,
        target: q.condition.target,
        progress: progress?.progress ?? 0,
        status: progress?.status ?? 'in_progress',
        // Badge : nom et image joints pour que l'élève voie ce qu'il gagne
        rewards: (q.rewards || []).map((r: any) => {
          if (r.type !== 'badge') return r;
          const badge = BADGES.find((b) => b.slug === r.badgeSlug);
          return { ...r, badgeName: badge?.name ?? 'Badge collector', badgeIcon: badge?.icon ?? null };
        }),
        startDate: q.startDate,
        endDate: q.endDate,
        ended: q.endDate < now,
        submission: submission
          ? {
              status: submission.status,
              comment: submission.comment || '',
              publishConsent: !!submission.publishConsent,
              rejectReason: submission.rejectReason || null,
              photoUrl: `/api/media/quest-proof/${proofFileName(submission.photoKey)}`,
            }
          : null,
        raffle: q.raffle?.prize
          ? {
              prize: q.raffle.prize,
              drawn: !!q.raffle.winner,
              won: !!q.raffle.winner && String(q.raffle.winner) === userId,
            }
          : null,
      };
    });
  }

  /** L'élève envoie (ou renvoie, après un refus) sa photo */
  static async submitProof(
    userId: string,
    questId: string,
    input: { file: File; comment?: string; publishConsent: boolean }
  ) {
    const quest: IQuest | null = await Quest.findById(questId);
    const now = new Date();
    if (!quest || quest.type !== 'event' || !quest.isActive || quest.condition.action !== 'photo_proof') {
      throw new Error('Mission introuvable');
    }
    if (!quest.startDate || !quest.endDate || now < quest.startDate || now > quest.endDate) {
      throw new Error("Cette mission n'accepte plus de participation");
    }

    const existing: any = await QuestSubmission.findOne({ user: userId, quest: questId }).lean();
    if (existing?.status === 'pending') throw new Error('Ta photo est déjà en cours de vérification');
    if (existing?.status === 'approved') throw new Error('Ta participation est déjà validée');

    const photoKey = await putQuestProof(input.file);
    const comment = (input.comment || '').trim().slice(0, 500);

    return QuestSubmission.findOneAndUpdate(
      { user: userId, quest: questId },
      {
        $set: {
          photoKey,
          comment,
          publishConsent: input.publishConsent,
          status: 'pending',
        },
        $unset: { rejectReason: 1, reviewedBy: 1, reviewedAt: 1 },
      },
      { upsert: true, new: true }
    );
  }

  /** L'équipe valide ou refuse une photo */
  static async reviewSubmission(
    submissionId: string,
    reviewerId: string,
    decision: 'approve' | 'reject',
    reason?: string
  ) {
    const submission: any = await QuestSubmission.findOneAndUpdate(
      { _id: submissionId, status: 'pending' },
      {
        $set: {
          status: decision === 'approve' ? 'approved' : 'rejected',
          reviewedBy: reviewerId,
          reviewedAt: new Date(),
          ...(decision === 'reject' ? { rejectReason: (reason || '').trim().slice(0, 300) } : {}),
        },
      },
      { new: true }
    );
    if (!submission) throw new Error('Cette photo a déjà été traitée');

    const quest: any = await Quest.findById(submission.quest);
    const userId = String(submission.user);
    const { NotificationService } = await import('./notificationService');

    if (decision === 'reject') {
      await NotificationService.createNotification({
        type: 'quest_completed',
        recipientId: userId,
        senderId: reviewerId,
        relatedEntityType: 'quest',
        relatedEntityId: String(submission.quest),
        title: 'Photo à renvoyer',
        message: `Ta photo pour « ${quest?.name ?? 'la mission'} » n'a pas été retenue${submission.rejectReason ? ` : ${submission.rejectReason}` : ''}. Tu peux en envoyer une autre.`,
      }).catch(() => {});
      return submission;
    }

    // Validée : la mission devient réclamable
    const period = quest && QuestService.periodFor(quest);
    if (quest && period) {
      const progress = await QuestProgress.findOneAndUpdate(
        { user: userId, quest: quest._id, status: 'in_progress' },
        { $set: { progress: quest.condition.target, status: 'completed', completedAt: new Date() } },
        { new: true }
      );
      // Pas encore de progression (élève qui n'a jamais rouvert le panneau)
      if (!progress) {
        await QuestProgress.updateOne(
          { user: userId, quest: quest._id },
          {
            $setOnInsert: {
              periodStart: period.start,
              progress: quest.condition.target,
              status: 'completed',
              completedAt: new Date(),
              periodEnd: period.end,
            },
          },
          { upsert: true }
        ).catch(() => {});
      }
      await NotificationService.notifyQuestCompleted(userId, String(quest._id), quest.name);
      try {
        const { recordQuestCompleted } = await import('./heroService');
        await recordQuestCompleted(userId, 'monthly');
      } catch (err) {
        console.error('Erreur recordQuestCompleted (événement):', err);
      }
    }
    return submission;
  }

  /**
   * Tirage au sort parmi les participants validés (mission complétée ou réclamée).
   * Un seul tirage par mission : le gagnant est figé en base.
   */
  static async drawRaffle(questId: string, drawnBy: string) {
    const quest: any = await Quest.findById(questId);
    if (!quest || quest.type !== 'event' || !quest.raffle?.prize) throw new Error("Cette mission n'a pas de tirage");
    if (quest.raffle.winner) throw new Error('Le tirage a déjà eu lieu');

    const participants: mongoose.Types.ObjectId[] = await QuestProgress.distinct('user', {
      quest: quest._id,
      status: { $in: ['completed', 'claimed'] },
    });
    if (participants.length === 0) throw new Error('Aucun participant validé pour le moment');

    const winner = participants[randomInt(participants.length)];
    const updated = await Quest.findOneAndUpdate(
      { _id: quest._id, 'raffle.winner': { $exists: false } },
      { $set: { 'raffle.winner': winner, 'raffle.drawnAt': new Date() } },
      { new: true }
    );
    if (!updated) throw new Error('Le tirage a déjà eu lieu');

    const { NotificationService } = await import('./notificationService');
    await NotificationService.createNotification({
      type: 'quest_completed',
      recipientId: String(winner),
      senderId: drawnBy,
      relatedEntityType: 'quest',
      relatedEntityId: String(quest._id),
      title: 'Tu as gagné le tirage au sort !',
      message: `Tu remportes « ${quest.raffle.prize} » grâce à ta participation à « ${quest.name} ». L'équipe te contacte pour l'envoi.`,
    }).catch(() => {});

    return { winner: String(winner), participants: participants.length };
  }
}
