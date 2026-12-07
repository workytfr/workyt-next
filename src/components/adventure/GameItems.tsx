import Image from "next/image";

/**
 * Ressources du jeu dessinées avec les badges officiels du site (public/badge),
 * à la place des emojis 🍄 / 💎 : mêmes visuels que la barre de profil et la boutique.
 */
export function Champignon({ size = 14, className = "" }: { size?: number; className?: string }) {
    return (
        <Image
            src="/badge/champignon.svg"
            alt=""
            width={size}
            height={size}
            className={`inline-block shrink-0 align-[-0.15em] object-contain ${className}`}
        />
    );
}

export function Diamant({ size = 14, className = "" }: { size?: number; className?: string }) {
    return (
        <Image
            src="/badge/braise.svg"
            alt=""
            width={size}
            height={size}
            className={`inline-block shrink-0 align-[-0.15em] object-contain ${className}`}
        />
    );
}
