"use client";

import Image from "next/image";
import { Check } from "lucide-react";

/**
 * Pièces communes de la boutique de gemmes (GemManager, AvatarAccessoryShop) :
 * un seul bouton d'achat et une seule pastille de rareté, pour que chaque
 * section se lise pareil.
 */

export type ShopButtonState = "buy" | "short" | "owned" | "equipped";

export interface ShopButtonProps {
    state: ShopButtonState;
    price: number;
    /** Gemmes manquantes quand state === "short" */
    missing: number;
    /** Une action est en cours : on bloque les doubles clics */
    busy: boolean;
}

export function Gem({ size = 14 }: { size?: number }) {
    return <Image src="/badge/braise.svg" alt="" width={size} height={size} className="inline-block shrink-0 object-contain" />;
}

const BASE =
    "inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-full px-3 text-sm font-semibold " +
    "transition-[transform,background-color,color] duration-150 ease-out active:scale-[0.97] " +
    "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--wk-accent)] " +
    "disabled:cursor-not-allowed disabled:active:scale-100";

const STYLES: Record<ShopButtonState, string> = {
    buy: "bg-[var(--wk-accent)] text-white hover:bg-[#f05a0c]",
    short: "bg-[var(--wk-paper-2)] text-[rgba(26,21,18,0.55)]",
    owned: "bg-[var(--wk-ink)] text-white hover:bg-black",
    equipped: "bg-[#e6f6ec] text-[#13693a] hover:bg-[#d6efdf]",
};

export function ShopButton({
    state,
    price,
    missing,
    busy,
    onClick,
    className = "",
}: ShopButtonProps & { onClick: () => void; className?: string }) {
    const disabled = busy || state === "short";
    return (
        <button
            type="button"
            onClick={onClick}
            disabled={disabled}
            title={state === "equipped" ? "Cliquer pour retirer" : undefined}
            className={`${BASE} ${STYLES[state]} ${busy && state !== "short" ? "opacity-70" : ""} ${className}`}
        >
            {state === "buy" && (
                <>
                    Acheter
                    <span className="ml-1 inline-flex items-center gap-1 rounded-full bg-white/20 px-2 py-0.5 tabular-nums">
                        {price} <Gem size={13} />
                    </span>
                </>
            )}
            {state === "short" && (
                <>
                    Il manque <span className="tabular-nums">{missing}</span> <Gem size={13} />
                </>
            )}
            {state === "owned" && "Équiper"}
            {state === "equipped" && (
                <>
                    <Check className="h-4 w-4" strokeWidth={2.5} />
                    Équipé
                </>
            )}
        </button>
    );
}

export type ShopRarity = "common" | "rare" | "epic" | "legendary";

const RARITY: Record<ShopRarity, { stars: string; label: string; className: string }> = {
    common: { stars: "★", label: "Commun", className: "bg-[var(--wk-paper-2)] text-[rgba(26,21,18,0.6)]" },
    rare: { stars: "★★", label: "Rare", className: "bg-[#e3f1f9] text-[#2f86b3]" },
    epic: { stars: "★★★", label: "Épique", className: "bg-[#f1e7fb] text-[#7a3dc0]" },
    legendary: { stars: "★★★★", label: "Légendaire", className: "bg-[#fff0d6] text-[#b26a00]" },
};

export function RarityChip({ rarity }: { rarity: ShopRarity }) {
    const r = RARITY[rarity];
    return (
        <span title={r.label} aria-label={`Rareté : ${r.label}`} className={`rounded-full px-2 py-0.5 text-[10px] font-bold leading-none ${r.className}`}>
            {r.stars}
        </span>
    );
}
