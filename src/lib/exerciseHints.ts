/** « Coup de pouce » d'un exercice : jusqu'à 3 indices, dévoilés un par un avant le corrigé. */
export const MAX_HINTS = 3;
const MAX_HINT_LENGTH = 2000;

/**
 * Lit les indices envoyés par le formulaire (tableau JSON dans le FormData) :
 * chaînes non vides, coupées à MAX_HINT_LENGTH, MAX_HINTS au plus.
 * null si le champ est absent (rien à changer), [] pour tout effacer.
 */
export function parseHints(raw: unknown): string[] | null {
    if (raw === null || raw === undefined) return null;
    let list: unknown = raw;
    if (typeof raw === "string") {
        try {
            list = JSON.parse(raw);
        } catch {
            return [];
        }
    }
    if (!Array.isArray(list)) return [];
    return list
        .filter((h): h is string => typeof h === "string")
        .map((h) => h.trim().slice(0, MAX_HINT_LENGTH))
        .filter(Boolean)
        .slice(0, MAX_HINTS);
}
