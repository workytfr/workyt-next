import mongoose, { Schema, Document, Types } from 'mongoose';

/**
 * Preuve envoyée pour une mission ponctuelle (`photo_proof`) : une photo, un mot,
 * et l'accord (facultatif) pour que Workyt la réutilise sur ses pages.
 * Une seule preuve par élève et par mission ; renvoyable si elle est refusée.
 */
export type SubmissionStatus = 'pending' | 'approved' | 'rejected';

export interface IQuestSubmission extends Document {
  user: Types.ObjectId;
  quest: Types.ObjectId;
  /** Clé R2 : quest-proofs/<uuid>.<ext>, servie par /api/media/quest-proof/<fichier> */
  photoKey: string;
  comment?: string;
  /** L'élève accepte que la photo soit publiée (page À propos, réseaux) */
  publishConsent: boolean;
  status: SubmissionStatus;
  reviewedBy?: Types.ObjectId;
  reviewedAt?: Date;
  rejectReason?: string;
  createdAt: Date;
  updatedAt: Date;
}

const QuestSubmissionSchema = new Schema<IQuestSubmission>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    quest: { type: Schema.Types.ObjectId, ref: 'Quest', required: true },
    photoKey: { type: String, required: true },
    comment: { type: String, trim: true, maxlength: 500 },
    publishConsent: { type: Boolean, default: false },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: Date,
    rejectReason: { type: String, trim: true, maxlength: 300 },
  },
  { timestamps: true }
);

QuestSubmissionSchema.index({ user: 1, quest: 1 }, { unique: true });
QuestSubmissionSchema.index({ quest: 1, status: 1, createdAt: -1 });

const QuestSubmission =
  mongoose.models.QuestSubmission ||
  mongoose.model<IQuestSubmission>('QuestSubmission', QuestSubmissionSchema);

export default QuestSubmission;
