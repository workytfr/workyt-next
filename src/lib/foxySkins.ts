/**
 * Les anciennes images de profil Foxy (PNG/WebP dans public/profile) sont
 * remplacées par les « Tenues Foxy » de l'avatar Workyt (lib/avatarLook).
 *
 * Ce tableau sert à la migration (scripts/migrate-foxy-skins.mjs) et aux
 * coffres encore configurés avec une image : on donne la tenue à la place.
 */
export const FOXY_TO_SKIN: Record<string, string> = {
    "FoxyFrenchies.webp": "skin-tricolore",
    "FoxyMecha.webp": "skin-mecha",
    "FoxySably.webp": "skin-sable",
    "FoxyWaterMelon.webp": "skin-pasteque",
    "FoxyHallo.webp": "skin-citrouille",
    "FoxyTerreur.webp": "skin-citrouille",
    "FoxyPink.webp": "skin-pink",
    "FoxyWaMe.webp": "skin-wame",
    "FoxyYumego.webp": "skin-sakura",
    "FoxyLmdpc.webp": "skin-gamer",
    "FoxyStagey.webp": "skin-costume",
};

/** Tenue équivalente à une image Foxy, ou null. */
export function skinForFoxy(filename?: string | null): string | null {
    return (filename && FOXY_TO_SKIN[filename]) || null;
}

/**
 * Convertit un cosmétique « image Foxy » en tenue d'avatar ; les autres
 * cosmétiques passent tels quels.
 */
export function upgradeCosmetic<T extends string | undefined>(
    cosmeticType: T,
    cosmeticId?: string,
): { cosmeticType: T | "avatar_accessory"; cosmeticId?: string } {
    const skin = cosmeticType === "profile_image" ? skinForFoxy(cosmeticId) : null;
    return skin ? { cosmeticType: "avatar_accessory", cosmeticId: skin } : { cosmeticType, cosmeticId };
}
