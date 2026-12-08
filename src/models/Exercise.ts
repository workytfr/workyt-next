import mongoose, { Schema, Document, Model, Types } from 'mongoose';

/**
 * Types de niveaux de difficulté
 */
export type DifficultyLevel =
    'Facile 1' | 'Facile 2' |
    'Moyen 1' | 'Moyen 2' |
    'Difficile 1' | 'Difficile 2' |
    'Élite';

/**
 * Interface représentant un exercice
 */
export interface IExercise extends Document {
    sectionId: Types.ObjectId; // Référence à la section
    author: Types.ObjectId; // Auteur de l'exercice
    title: string;
    content: string;
    image?: string; // Image associée (optionnel)
    correction?: {
        text?: string; // Explication de la correction (optionnel)
        image?: string; // Image de la correction (optionnel)
    };
    difficulty: DifficultyLevel; // Niveau de difficulté
    /** « Coup de pouce » : 0 à 3 indices, dévoilés un par un avant le corrigé */
    hints?: string[];
    createdAt: Date;
    updatedAt: Date;
}

/**
 * Schéma de l'exercice
 */
const ExerciseSchema: Schema = new Schema({
    sectionId: { type: Schema.Types.ObjectId, ref: 'Section', required: true },
    author: { type: Schema.Types.ObjectId, ref: 'User', required: true }, // Référence à l'auteur
    title: { type: String, required: true },
    content: { type: String, required: true },
    image: { type: String }, // URL d'image facultative
    correction: {
        text: { type: String }, // Texte explicatif de la correction (facultatif)
        image: { type: String } // URL d'image de correction (facultatif)
    },
    difficulty: {
        type: String,
        enum: ['Facile 1', 'Facile 2', 'Moyen 1', 'Moyen 2', 'Difficile 1', 'Difficile 2', 'Élite'],
        required: true
    },
    hints: {
        type: [String],
        default: undefined,
        validate: { validator: (v: string[]) => !v || v.length <= 3, message: 'Trois indices au maximum.' },
    },
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now }
});

/**
 * Vérification de la présence du modèle pour éviter une réinstanciation
 */
// Index : sans eux, chaque requête relit toute la collection. Créés par mongoose
// au démarrage (en arrière-plan côté MongoDB, sans bloquer les lectures).
ExerciseSchema.index({ sectionId: 1 });

const Exercise: Model<IExercise> = mongoose.models.Exercise || mongoose.model<IExercise>('Exercise', ExerciseSchema);

export default Exercise;
