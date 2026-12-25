/** Workyt Ultra : l'application gratuite où se créent les fiches de révision. */
export const ULTRA_STORE_URL = "https://apps.microsoft.com/detail/9MTXT1JBNL11?hl=fr-fr&gl=FR";
/** Toujours la dernière version publiée (Linux, version portable Windows). */
export const ULTRA_RELEASES_URL = "https://github.com/workytfr/workyt-ultra/releases/latest";

export type WktCheck = "ok" | "sans-apercu" | "invalide";

/**
 * Le site n'affiche un .wkt que s'il contient l'aperçu de ses pages (`web.pages`),
 * écrit par l'application à l'enregistrement. Sans lui, la fiche serait publiée
 * mais illisible : autant le dire avant l'envoi.
 */
export function checkWkt(text: string): WktCheck {
    try {
        const doc = JSON.parse(text);
        if (doc?.format !== "workyt-ultra" || !Array.isArray(doc.pages)) return "invalide";
        if (doc.kind !== undefined && doc.kind !== "fiche") return "invalide";
        return Array.isArray(doc.web?.pages) && doc.web.pages.length > 0 ? "ok" : "sans-apercu";
    } catch {
        return "invalide";
    }
}
