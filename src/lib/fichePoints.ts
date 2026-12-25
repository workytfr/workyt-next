/** Points gagnés en publiant une fiche, hors boost. */
export const FICHE_POINTS = 10;
/** Une fiche sans présentation est acceptée, mais rapporte un peu moins. */
export const NO_PRESENTATION_MALUS = 1;

export function fichePoints(presentation: unknown): number {
    const filled = typeof presentation === "string" && presentation.trim() !== "";
    return filled ? FICHE_POINTS : FICHE_POINTS - NO_PRESENTATION_MALUS;
}

/**
 * Points retirés à la suppression : jamais plus que ce que la fiche a rapporté.
 * Gain inconnu (ancienne fiche) : 10, la règle d'origine.
 */
export function ficheDeletionPoints(earned?: number | null): number {
    return Math.min(FICHE_POINTS, earned ?? FICHE_POINTS);
}
