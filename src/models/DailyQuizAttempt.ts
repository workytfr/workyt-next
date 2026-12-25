import mongoose, { Schema, Document, Model, Types } from 'mongoose';

/**
 * Tentative d'un utilisateur sur le quiz du jour, côté site.
 *
 * Une seule ligne par utilisateur et par jour : les nouveaux essais mettent à jour
 * la ligne existante. Une fois isCorrect à true, la ligne est figée — c'est elle
 * qui autorise la réclamation de la récompense du calendrier (voir calendarService).
 *
 * Les réponses données sur Discord ne passent pas par ici : le bot gère sa propre
 * économie de points dans sa base MySQL.
 */
export interface IDailyQuizAttempt extends Document {
    user: Types.ObjectId;
    dailyQuiz: Types.ObjectId;
    date: Date; // Normalisée à minuit, dupliquée depuis DailyQuiz pour l'index
    answerIndex: number; // Dernière réponse donnée
    isCorrect: boolean;
    attemptCount: number;
    firstAttemptAt: Date;
    solvedAt?: Date;
    /**
     * Instant où la question a été affichée au joueur (posé au GET).
     * Sert au chrono anti-triche : le temps est mesuré côté serveur, jamais
     * transmis par le client. Réécrit à chaque GET tant qu'aucune réponse n'a
     * été donnée, pour ne pas pénaliser celui qui revient plus tard.
     */
    startedAt?: Date;
    /**
     * Part de `attemptCount` donnée depuis le site (et non l'application mobile).
     * Sans valeur par défaut, exprès : absent = ligne antérieure à ce suivi, dont
     * la provenance est inconnue (voir dailyQuizStats).
     */
    siteAnswerCount?: number;
    /** Vrai si la bonne réponse a été donnée depuis le site. */
    siteSolved?: boolean;
}

const DailyQuizAttemptSchema = new Schema<IDailyQuizAttempt>({
    user: {
        type: Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    dailyQuiz: {
        type: Schema.Types.ObjectId,
        ref: 'DailyQuiz',
        required: true
    },
    date: {
        type: Date,
        required: true
    },
    answerIndex: {
        type: Number,
        required: false, // la ligne peut exister avant toute réponse (chrono lancé au clic)
        min: 0,
        max: 3
    },
    startedAt: {
        type: Date
    },
    isCorrect: {
        type: Boolean,
        required: true,
        default: false
    },
    attemptCount: {
        type: Number,
        default: 0,
        min: 0
    },
    firstAttemptAt: {
        type: Date
    },
    solvedAt: {
        type: Date
    },
    siteAnswerCount: {
        type: Number,
        min: 0
    },
    siteSolved: {
        type: Boolean
    }
});

// Un utilisateur n'a qu'une ligne par jour
DailyQuizAttemptSchema.index({ user: 1, date: 1 }, { unique: true });
DailyQuizAttemptSchema.index({ dailyQuiz: 1 });

const DailyQuizAttempt: Model<IDailyQuizAttempt> =
    mongoose.models.DailyQuizAttempt ||
    mongoose.model<IDailyQuizAttempt>('DailyQuizAttempt', DailyQuizAttemptSchema);

export default DailyQuizAttempt;
