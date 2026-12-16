/**
 * Règles des pseudos, partagées par le formulaire d'inscription, l'étape
 * « Choisis ton pseudo » et l'API. Elles suivent le modèle User :
 * 3 à 20 caractères, lettres minuscules, chiffres et « _ », pas de « _ » en tête.
 */

export const USERNAME_MIN = 3;
export const USERNAME_MAX = 20;

/**
 * Ramène une saisie libre à un pseudo valide dans la forme.
 * Les accents sont convertis et non supprimés : « Léa » → « lea », pas « la ».
 */
export function normalizeUsername(input: string): string {
    return input
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .toLowerCase()
        .trim()
        .replace(/\s+/g, "")
        .replace(/[^a-z0-9_]/g, "")
        .substring(0, USERNAME_MAX);
}

export function validateUsername(username: string): { isValid: boolean; error?: string } {
    if (!username) return { isValid: false, error: "Le nom d'utilisateur est requis" };
    if (username.length < USERNAME_MIN) return { isValid: false, error: `Au moins ${USERNAME_MIN} caractères requis` };
    if (username.length > USERNAME_MAX) return { isValid: false, error: `Maximum ${USERNAME_MAX} caractères` };
    if (username.startsWith("_")) return { isValid: false, error: "Ne peut pas commencer par un underscore" };
    if (!/^[a-z0-9][a-z0-9_]*$/.test(username)) {
        return { isValid: false, error: "Seules les lettres, chiffres et _ sont autorisés" };
    }
    return { isValid: true };
}
