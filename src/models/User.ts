import mongoose, { Schema, Document, Model, Types } from 'mongoose';
import crypto from 'crypto';
import { escapeRegex } from '../utils/escapeRegex';

/** Profil déclaré à l'inscription. Seuls les élèves ont un parcours scolaire. */
export const PROFILE_TYPES = ['eleve', 'parent', 'enseignant', 'benevole', 'autre'] as const;
export type ProfileType = (typeof PROFILE_TYPES)[number];

/**
 * Interface représentant un utilisateur
 */
export interface IUser extends Document {
    name: string;
    email: string;
    username: string;
    password: string;
    role: 'Apprenti' | 'Helpeur' | 'Rédacteur' | 'Correcteur' | 'Modérateur' | 'Admin';
    /** Rôles secondaires : leurs droits s'ajoutent à ceux du rôle principal */
    roles: string[];
    points: number;
    badges: string[];
    selectedBadge: string | null;
    isAdmin: boolean;
    bio: string;
    /** Qui s'inscrit : élève, parent, prof… (déclaratif, facultatif). Ne donne aucun droit. */
    profileType?: ProfileType;
    /** Étape « Dis-nous qui tu es » vue (remplie ou passée) : on ne la repropose plus */
    onboardingDoneAt?: Date;
    usernameToConfirm?: boolean;
    discordId?: string;
    verified: boolean;
    newsletterOptIn: boolean;
    /** Preuve du consentement (art. 7.1). Absente = pas d'envoi. */
    newsletterConsentAt?: Date;
    /** « J'ai 15 ans ou plus », déclaré au moment du consentement */
    newsletterAgeDeclaree?: boolean;
    newsletterPreferences: {
        hebdo: boolean;
        classique: boolean;
    };
    unsubscribeToken: string;
    /** Dernière activité — base du statut « en ligne » dans la liste d'amis */
    lastSeenAt?: Date;
    createdAt: Date;
    resetPasswordToken?: string;
    resetPasswordExpiry?: Date;
}

/**
 * Interface pour les méthodes statiques personnalisées
 */
export interface IUserStatics {
    findByUsername(username: string): Promise<IUser | null>;
    isUsernameAvailable(username: string): Promise<boolean>;
    generateUsernameSuggestions(baseUsername: string): Promise<string[]>;
}

/**
 * Type combiné pour le modèle User
 */
export type UserModel = Model<IUser> & IUserStatics;

/**
 * Schéma Mongoose pour les utilisateurs
 */
const UserSchema = new Schema<IUser>({
    name: {
        type: String,
        required: [true, 'Le nom est requis'],
        trim: true,
        minlength: [2, 'Le nom doit contenir au moins 2 caractères'],
        maxlength: [50, 'Le nom ne peut pas dépasser 50 caractères']
    },
    email: {
        type: String,
        required: [true, 'L\'email est requis'],
        unique: true,
        trim: true,
        lowercase: true,
        minlength: [5, 'L\'email doit contenir au moins 5 caractères'],
        maxlength: [100, 'L\'email ne peut pas dépasser 100 caractères'],
        match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,})+$/, 'Format d\'email invalide']
    },
    username: {
        type: String,
        required: [true, 'Le nom d\'utilisateur est requis'],
        trim: true,
        unique: true,
        lowercase: true,
        minlength: [3, 'Le nom d\'utilisateur doit contenir au moins 3 caractères'],
        maxlength: [20, 'Le nom d\'utilisateur ne peut pas dépasser 20 caractères'],
        match: [/^[a-zA-Z0-9][a-z0-9_]*$/, 'Le nom d\'utilisateur doit contenir seulement des lettres, chiffres et underscores (première lettre peut être majuscule)'],
        validate: {
            validator: async function(this: IUser, username: string) {
                if (!this.isNew && !this.isModified('username')) {
                    return true;
                }

                const existingUser = await mongoose.models.User.findOne({
                    username: { $regex: `^${escapeRegex(String(username))}$`, $options: 'i' },
                    _id: { $ne: this._id }
                });

                return !existingUser;
            },
            message: 'Ce nom d\'utilisateur est déjà pris'
        }
    },
    password: {
        type: String,
        required: false,
        default: "",
        select: false,
        minlength: [6, 'Le mot de passe doit contenir au moins 6 caractères']
    },
    discordId: {
        type: String,
        required: false,
        unique: true,
        sparse: true // Permet plusieurs documents avec discordId null
    },
    verified: {
        type: Boolean,
        required: true,
        default: false
    },
    role: {
        type: String,
        required: true,
        default: 'Apprenti',
    },
    /**
     * Rôles en plus du rôle principal (ex. Rédacteur + Modérateur).
     * `role` reste le rôle affiché ; les vérifications passent par
     * getUserRoles / hasRole / hasPermission qui lisent les deux champs.
     */
    roles: {
        type: [String],
        default: [],
    },
    points: {
        type: Number,
        default: 20,
        min: [0, 'Les points ne peuvent pas être négatifs']
    },
    badges: [{
        type: String,
        trim: true
    }],
    selectedBadge: {
        type: String,
        default: null,
    },
    isAdmin: {
        type: Boolean,
        required: true,
        default: false,
    },
    bio: {
        type: String,
        required: false,
        maxlength: [500, 'La bio ne peut pas dépasser 500 caractères'],
        trim: true,
        default: ""
    },
    profileType: {
        type: String,
        enum: PROFILE_TYPES,
        required: false,
    },
    onboardingDoneAt: {
        type: Date,
        required: false,
    },
    /**
     * Pseudo généré automatiquement (compte créé via Discord) : on propose à
     * l'élève de le confirmer ou de le changer à sa première connexion.
     */
    usernameToConfirm: {
        type: Boolean,
        default: false,
    },
    /**
     * Abonnement à la newsletter.
     *
     * ⚠️ Le défaut était `true` : tout compte créé était abonné sans le
     * moindre acte de sa part. Le RGPD exige un acte positif clair
     * (article 4-11), et le considérant 32 exclut explicitement les cases
     * pré-cochées et l'inscription par défaut. Ne JAMAIS remettre `true` ici.
     *
     * Un abonnement n'est valable que si `newsletterConsentAt` est renseigné :
     * ce drapeau seul ne prouve rien.
     */
    newsletterOptIn: {
        type: Boolean,
        default: false,
    },
    /**
     * Date du consentement. C'est LA preuve exigée par l'article 7.1 (« être
     * en mesure de démontrer que la personne a consenti »). Absente = aucun
     * consentement recueilli, donc aucun envoi (voir sendBatch).
     */
    newsletterConsentAt: {
        type: Date,
    },
    /**
     * Déclaration « j'ai 15 ans ou plus », faite au moment du consentement.
     *
     * En France, la majorité numérique est fixée à 15 ans (art. 45 de la loi
     * Informatique et Libertés) : en dessous, un consentement doit être donné
     * avec un titulaire de l'autorité parentale. La newsletter étant le seul
     * traitement fondé sur le consentement, c'est le seul endroit où l'âge a
     * une conséquence — et donc le seul endroit où on le demande.
     *
     * On ne stocke NI date de naissance NI âge : seul ce seuil compte, et il
     * est figé avec le consentement auquel il se rapporte. Une déclaration ne
     * périme donc jamais : elle vaut pour ce consentement-là, et une nouvelle
     * inscription en redemande une.
     */
    newsletterAgeDeclaree: {
        type: Boolean,
    },
    newsletterPreferences: {
        hebdo: {
            type: Boolean,
            default: true,
        },
        classique: {
            type: Boolean,
            default: true,
        },
    },
    unsubscribeToken: {
        type: String,
        default: () => crypto.randomUUID(),
        unique: true,
        sparse: true,
    },
    createdAt: {
        type: Date,
        default: Date.now
    },
    lastSeenAt: {
        type: Date,
    },
    resetPasswordToken: {
        type: String,
        select: false,
    },
    resetPasswordExpiry: {
        type: Date,
        select: false,
    },
});

// Middleware pre-save pour normaliser le username
UserSchema.pre('save', function(next) {
    if (this.isModified('username')) {
        this.username = (this.username as string)
            .toLowerCase()
            .trim()
            .replace(/\s+/g, '')
            .replace(/[^a-z0-9_]/g, '')
            .substring(0, 20);
    }
    next();
});

// Méthode statique pour rechercher par username
UserSchema.statics.findByUsername = function(username: string) {
    return this.findOne({
        username: { $regex: `^${escapeRegex(String(username))}$`, $options: 'i' }
    });
};

// Méthode pour vérifier la disponibilité d'un username
UserSchema.statics.isUsernameAvailable = async function(username: string): Promise<boolean> {
    const normalizedUsername = username
        .toLowerCase()
        .trim()
        .replace(/\s+/g, '')
        .replace(/[^a-z0-9_]/g, '');

    const user = await this.findOne({
        username: { $regex: `^${escapeRegex(String(normalizedUsername))}$`, $options: 'i' }
    });
    return !user;
};

// Méthode pour générer des suggestions de username
UserSchema.statics.generateUsernameSuggestions = async function(baseUsername: string): Promise<string[]> {
    const suggestions: string[] = [];
    const UserModel = this as UserModel;

    const normalizedBase = baseUsername
        .toLowerCase()
        .trim()
        .replace(/\s+/g, '')
        .replace(/[^a-z0-9_]/g, '')
        .substring(0, 15);

    // Essaie avec des chiffres
    for (let i = 1; i <= 5; i++) {
        const suggestion = `${normalizedBase}${i}`;
        const isAvailable = await UserModel.isUsernameAvailable(suggestion);
        if (isAvailable) {
            suggestions.push(suggestion);
            if (suggestions.length >= 3) break;
        }
    }

    // Si pas assez de suggestions, essaie avec des suffixes
    if (suggestions.length < 3) {
        const suffixes = ['_user', '_pro', '_new'];
        for (const suffix of suffixes) {
            const suggestion = `${normalizedBase}${suffix}`;
            if (suggestion.length <= 20) {
                const isAvailable = await UserModel.isUsernameAvailable(suggestion);
                if (isAvailable) {
                    suggestions.push(suggestion);
                    if (suggestions.length >= 3) break;
                }
            }
        }
    }

    return suggestions.slice(0, 3);
};

/**
 * Création du modèle User
 */
const User = (mongoose.models.User as UserModel) ||
    (mongoose.model<IUser>('User', UserSchema) as UserModel);

export default User;