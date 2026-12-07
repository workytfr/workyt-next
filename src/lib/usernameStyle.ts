import type React from "react";

/**
 * Styles de pseudo achetés en boutique : source unique pour tout le site.
 *
 * Avant, chaque composant (profil, CustomUsername, UsernameDisplay, aperçu boutique)
 * avait sa propre copie des couleurs ET ~350 lignes de @keyframes injectées
 * à chaque rendu. Tout vit maintenant dans `app/username-effects.css`, chargé une
 * seule fois ; ici on ne fait que choisir la classe.
 *
 * Règles du rendu (voir le CSS) : police du site, couleurs lisibles sur fond clair,
 * animations lentes qui n'animent que `background-position`, `opacity` ou `transform`,
 * coupées avec prefers-reduced-motion.
 */
export const USERNAME_STYLE_TYPES = [
    "solid", "gradient", "custom",
    "rainbow", "neon", "automne", "typewriter", "galaxy", "fire", "ice",
    "lightning", "cosmic", "glitch", "stardust", "diamond", "legendary", "nitro",
] as const;

export type UsernameStyleType = (typeof USERNAME_STYLE_TYPES)[number];

const KNOWN = new Set<string>(USERNAME_STYLE_TYPES);

export interface UsernameStyleProps {
    className: string;
    style?: React.CSSProperties;
    "data-text"?: string;
}

/**
 * Classe + style à poser sur l'élément qui contient UNIQUEMENT le pseudo
 * (pas les icônes : un dégradé en `background-clip: text` les recouvrirait).
 */
export function usernameStyle(
    color: { type?: string; value?: string; isActive?: boolean } | null | undefined,
    text?: string,
): UsernameStyleProps {
    if (!color?.isActive || !color.type || !KNOWN.has(color.type)) return { className: "" };
    const { type, value } = color;

    if (type === "solid" || type === "custom") {
        return { className: "wk-name", style: value ? { color: value } : undefined };
    }
    if (type === "gradient") {
        return {
            className: "wk-name wk-name-gradient",
            style: value ? ({ "--wk-name-from": value } as React.CSSProperties) : undefined,
        };
    }
    return {
        className: `wk-name wk-name-${type}`,
        ...(type === "glitch" && text ? { "data-text": text } : {}),
    };
}
