import mongoose, { Schema, Document, Types } from 'mongoose';

/**
 * Types de quêtes
 */
/**
 * `event` : mission ponctuelle (Noël, concours photo…). Sa période est celle de
 * l'événement (startDate → endDate) au lieu du jour, de la semaine ou du mois.
 */
export type QuestType = 'daily' | 'weekly' | 'monthly' | 'event';
export type RecurringQuestType = Exclude<QuestType, 'event'>;

/**
 * Types d'actions pour les conditions de quête
 */
export type QuestActionType =
  | 'forum_answer'           // Répondre sur le forum
  | 'forum_answer_validated' // Réponse validée sur le forum
  | 'quiz_complete'          // Compléter un quiz
  | 'quiz_score'             // Obtenir un score minimum dans un quiz
  | 'course_complete'        // Terminer un cours
  | 'fiche_create'           // Créer une fiche
  | 'fiche_like_received'    // Recevoir un like sur une fiche
  | 'fiche_bookmark'         // Mettre une fiche en favoris
  | 'mentorship_resource_done' // Terminer une ressource donnée par son bénévole
  | 'mentorship_goal_reached' // Atteindre un objectif de son plan de suivi
  | 'photo_proof';           // Envoyer une photo, validée par l'équipe (missions ponctuelles)

/**
 * Types de récompenses
 */
export type RewardType = 'chest' | 'points' | 'gems' | 'mushrooms' | 'badge';

/**
 * Interface représentant une quête
 */
export interface IQuest extends Document {
  slug: string; // Identifiant unique
  name: string; // Nom de la quête
  description: string; // Description de la quête
  type: QuestType; // Type de quête (journalière, hebdomadaire, mensuelle)
  condition: {
    action: QuestActionType; // Type d'action requise
    target: number; // Nombre cible (ex: 3 réponses, 1 cours terminé)
    metadata?: {
      minScore?: number; // Pour les quiz, score minimum requis
      subject?: string; // Pour les fiches, matière spécifique (optionnel)
    };
  };
  rewards: {
    type: RewardType;
    amount?: number; // Pour points et gems
    chestType?: 'common' | 'rare' | 'epic' | 'legendary'; // Pour les coffres
    badgeSlug?: string; // Pour les badges collector (slug de src/data/badges.ts)
  }[];
  /** Consigne affichée au-dessus du formulaire de preuve (missions `photo_proof`) */
  proofPrompt?: string;
  /** Tirage au sort parmi les participants validés (missions ponctuelles) */
  raffle?: {
    prize: string;
    winner?: Types.ObjectId;
    drawnAt?: Date;
  };
  isActive: boolean; // Si la quête est active
  /** `mentored` : proposée seulement aux élèves qui ont un suivi en cours (voir QuestService) */
  audience?: 'all' | 'mentored';
  startDate?: Date; // Date de début (pour les quêtes spéciales)
  endDate?: Date; // Date de fin (pour les quêtes spéciales)
  createdAt: Date;
  updatedAt: Date;
}

const QuestSchema = new Schema<IQuest>({
  slug: {
    type: String,
    required: true,
    unique: true,
    trim: true
  },
  name: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    required: true,
    trim: true
  },
  type: {
    type: String,
    enum: ['daily', 'weekly', 'monthly', 'event'],
    required: true
  },
  condition: {
    action: {
      type: String,
      enum: [
        'forum_answer',
        'forum_answer_validated',
        'quiz_complete',
        'quiz_score',
        'course_complete',
        'fiche_create',
        'fiche_like_received',
        'fiche_bookmark',
        'mentorship_resource_done',
        'mentorship_goal_reached',
        'photo_proof'
      ],
      required: true
    },
    target: {
      type: Number,
      required: true,
      min: 1
    },
    metadata: {
      minScore: Number,
      subject: String
    }
  },
  rewards: [{
    type: {
      type: String,
      enum: ['chest', 'points', 'gems', 'mushrooms', 'badge'],
      required: true
    },
    amount: {
      type: Number,
      min: 0
    },
    chestType: {
      type: String,
      enum: ['common', 'rare', 'epic', 'legendary']
    },
    badgeSlug: String
  }],
  proofPrompt: { type: String, trim: true, maxlength: 600 },
  raffle: {
    prize: { type: String, trim: true, maxlength: 200 },
    winner: { type: Schema.Types.ObjectId, ref: 'User' },
    drawnAt: Date
  },
  audience: {
    type: String,
    enum: ["all", "mentored"],
    default: "all"
  },
  isActive: {
    type: Boolean,
    default: true
  },
  startDate: Date,
  endDate: Date,
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// Index pour optimiser les requêtes
QuestSchema.index({ type: 1, isActive: 1 });
// slug est déjà indexé (unique) par sa définition

// Middleware pour mettre à jour updatedAt
QuestSchema.pre('save', function(next) {
  this.updatedAt = new Date();
  next();
});

const Quest = mongoose.models.Quest || mongoose.model<IQuest>('Quest', QuestSchema);

export default Quest;

