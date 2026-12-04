/**
 * Correspondances entre les codes du programme (CurriculumNode : "5eme",
 * "histoire-geographie"…) et les libellés des cours (Course : "5ème",
 * "Histoire-Géographie"…), qui viennent de data/educationData.
 */

/** Ordre d'affichage des niveaux, du collège au supérieur */
export const LEVEL_ORDER = [
    "6eme", "5eme", "4eme", "3eme", "2nde", "1ere", "terminale",
    "bts1", "bts2", "l1", "l2", "l3", "master1", "master2",
] as const;

export const LEVEL_LABEL: Record<string, string> = {
    "6eme": "6e", "5eme": "5e", "4eme": "4e", "3eme": "3e",
    "2nde": "Seconde", "1ere": "Première", terminale: "Terminale",
    bts1: "BTS 1re année", bts2: "BTS 2e année",
    l1: "Licence 1", l2: "Licence 2", l3: "Licence 3",
    master1: "Master 1", master2: "Master 2",
};

/** Niveau du programme → niveau d'un cours (educationData.levels) */
export const LEVEL_TO_NIVEAU: Record<string, string> = {
    "6eme": "6ème", "5eme": "5ème", "4eme": "4ème", "3eme": "3ème",
    "2nde": "Seconde", "1ere": "Première", terminale: "Terminale",
    bts1: "BTS", bts2: "BTS", l1: "Licence 1", l2: "Licence 2", l3: "Licence 3",
    master1: "Master 1", master2: "Master 2",
};

/** Matière du programme → matière d'un cours (educationData.subjects) */
export const SUBJECT_TO_MATIERE: Record<string, string> = {
    mathematiques: "Mathématiques",
    francais: "Français",
    "histoire-geographie": "Histoire-Géographie",
    "physique-chimie": "Physique-Chimie",
    svt: "Sciences de la Vie et de la Terre (SVT)",
    anglais: "Anglais",
    informatique: "Informatique",
    ses: "Sciences Économiques et Sociales (SES)",
    technologie: "Technologie",
    emc: "Enseignement Moral et Civique (EMC)",
    philosophie: "Philosophie",
    espagnol: "Espagnol",
    allemand: "Allemand",
    latin: "Latin / Grec",
    nsi: "Numérique et Sciences Informatiques (NSI)",
    snt: "Informatique",
    hggsp: "Géopolitique (HGGSP)",
    "humanites-litterature-philosophie": "Humanités, Littérature et Philosophie (HLP)",
    "arts-plastiques": "Arts Plastiques",
    "education-musicale": "Éducation Musicale",
    "mathematiques-complementaires": "Mathématiques",
    "mathematiques-expertes": "Mathématiques",
};

const SUBJECT_LABEL_EXTRA: Record<string, string> = {
    "sciences-et-technologie": "Sciences et technologie",
    "histoire-geographie": "Histoire-géo",
    svt: "SVT",
    ses: "SES",
    emc: "EMC",
    snt: "SNT",
    nsi: "NSI",
    hggsp: "HGGSP",
    "humanites-litterature-philosophie": "HLP",
    "enseignement-scientifique": "Enseignement scientifique",
    "mathematiques-complementaires": "Maths complémentaires",
    "mathematiques-expertes": "Maths expertes",
    "arts-plastiques": "Arts plastiques",
    "education-musicale": "Éducation musicale",
    latin: "Latin",
};

export function subjectLabel(subject: string): string {
    return SUBJECT_LABEL_EXTRA[subject] ?? SUBJECT_TO_MATIERE[subject] ?? subject.charAt(0).toUpperCase() + subject.slice(1).replace(/-/g, " ");
}

export function levelRank(level: string): number {
    const i = (LEVEL_ORDER as readonly string[]).indexOf(level);
    return i === -1 ? LEVEL_ORDER.length : i;
}

/** Niveau d'une fiche ou d'un cours ("5ème", "Seconde"…) → niveau du programme */
export const NIVEAU_TO_LEVEL: Record<string, string> = {
    "6ème": "6eme", "5ème": "5eme", "4ème": "4eme", "3ème": "3eme",
    Seconde: "2nde", "Première": "1ere", Terminale: "terminale",
    "Licence 1": "l1", "Licence 2": "l2", "Licence 3": "l3", "Master 1": "master1", "Master 2": "master2",
};

/** Matière d'une fiche ou d'un cours → matière(s) du programme */
export const MATIERE_TO_SUBJECTS: Record<string, string[]> = {
    ...Object.fromEntries(Object.entries(SUBJECT_TO_MATIERE).map(([code, label]) => [label, [code]])),
    "Physique-Chimie": ["physique-chimie", "sciences-et-technologie"],
    "Sciences de la Vie et de la Terre (SVT)": ["svt", "sciences-et-technologie"],
    Technologie: ["technologie", "sciences-et-technologie"],
    "Mathématiques": ["mathematiques", "mathematiques-complementaires", "mathematiques-expertes"],
    Philosophie: ["philosophie"],
    Espagnol: ["espagnol"],
    Allemand: ["allemand"],
    "Numérique et Sciences Informatiques (NSI)": ["nsi"],
    "Humanités, Littérature et Philosophie (HLP)": ["humanites-litterature-philosophie"],
    "Géopolitique (HGGSP)": ["hggsp"],
    "Latin / Grec": ["latin"],
    "Arts Plastiques": ["arts-plastiques"],
    "Éducation Musicale": ["education-musicale"],
    Informatique: ["informatique", "snt", "nsi"],
};
