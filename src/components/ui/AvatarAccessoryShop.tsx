"use client";

import React, { useMemo, useState } from "react";
import { Shirt, RotateCcw } from "lucide-react";
import { ShopButton, RarityChip, type ShopButtonProps } from "@/components/ui/ShopParts";
import {
    ACCESSORY_SLOTS,
    AVATAR_ACCESSORIES,
    isAnimatedAccessory,
    renderAvatarUri,
    type AccessorySlot,
    type AvatarAccessory,
    type AvatarLook,
} from "@/lib/avatarLook";

interface Props {
    userId: string;
    /** Accessoires actuellement équipés */
    look: AvatarLook;
    /** Une photo ou une image de profil masque le Blobatar */
    hasProfileImage: boolean;
    getButtonProps: (itemType: string, itemValue: string, price: number) => ShopButtonProps;
    onAction: (itemType: string, itemValue: string) => void;
}

/**
 * Boutique d'accessoires Blobatar : un essayage en direct sur l'avatar du
 * membre, puis achat / équipement par emplacement.
 *
 * Toute la carte essaie l'accessoire ; seul le bouton achète. L'aperçu reste
 * visible (collant) pendant qu'on parcourt la grille, et porte lui aussi le
 * bouton d'achat de l'accessoire essayé.
 */
export default function AvatarAccessoryShop({ userId, look, hasProfileImage, getButtonProps, onAction }: Props) {
    const [slot, setSlot] = useState<AccessorySlot>("hat");
    // Essayage : accessoire montré sur l'aperçu sans être acheté
    const [trying, setTrying] = useState<AvatarAccessory | null>(null);

    const previewLook = useMemo<AvatarLook>(
        () => (trying ? { ...look, [trying.slot]: trying.id } : look),
        [look, trying],
    );
    const previewUri = renderAvatarUri(userId, previewLook);
    const items = AVATAR_ACCESSORIES.filter((a) => a.slot === slot);
    const tryingProps = trying ? getButtonProps("avatarAccessory", trying.id, trying.price) : null;

    return (
        <div className="rounded-3xl border border-[rgba(26,21,18,0.08)] bg-white p-5 sm:p-6 md:p-7">
            <div className="flex items-center gap-2 mb-1">
                <Shirt className="h-5 w-5" style={{ color: "var(--wk-accent)" }} />
                <h2 className="font-serif-display text-2xl leading-none" style={{ marginBottom: 0 }}>
                    Ton avatar Workyt
                </h2>
            </div>
            <p className="text-[rgba(26,21,18,0.62)] mb-6">
                Touche un accessoire pour l&apos;essayer sur ton avatar, achète-le s&apos;il te plaît.
            </p>

            {hasProfileImage && (
                <p className="mb-5 rounded-2xl bg-[var(--wk-paper-2)] px-4 py-3 text-sm text-[rgba(26,21,18,0.72)]">
                    Ta photo de profil s&apos;affiche à la place de ton avatar. Désactive-la pour montrer tes accessoires.
                </p>
            )}

            <div className="grid gap-6 md:grid-cols-[240px_1fr]">
                {/* Essayage : reste visible pendant qu'on parcourt la grille */}
                <div className="md:sticky md:top-24 md:self-start">
                    <div className="flex flex-col items-center gap-3 rounded-2xl bg-[var(--wk-paper)] p-5">
                        {/* La clé relance une petite apparition à chaque changement de tenue */}
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img key={previewUri} src={previewUri} alt="Aperçu de ton avatar" className="wk-avatar-swap h-44 w-44" />
                        <div className="min-h-[2.75rem] text-center text-sm">
                            {trying ? (
                                <>
                                    <p className="text-[rgba(26,21,18,0.55)]">Essayage</p>
                                    <p className="font-semibold">{trying.label}</p>
                                </>
                            ) : (
                                <p className="pt-2 text-[rgba(26,21,18,0.55)]">Ton avatar actuel</p>
                            )}
                        </div>
                        {trying && tryingProps && (
                            <div className="flex w-full flex-col gap-2">
                                <ShopButton {...tryingProps} onClick={() => onAction("avatarAccessory", trying.id)} />
                                <button
                                    type="button"
                                    onClick={() => setTrying(null)}
                                    className="inline-flex items-center justify-center gap-1.5 rounded-full py-1.5 text-xs font-semibold text-[rgba(26,21,18,0.6)] transition-[transform,color] duration-150 ease-out hover:text-[var(--wk-ink)] active:scale-[0.97]"
                                >
                                    <RotateCcw className="h-3.5 w-3.5" />
                                    Annuler l&apos;essai
                                </button>
                            </div>
                        )}
                    </div>
                </div>

                <div>
                    {/* Emplacements : un point signale ceux où quelque chose est porté */}
                    <div className="mb-4 flex flex-wrap gap-2" role="tablist" aria-label="Emplacements">
                        {ACCESSORY_SLOTS.map((s) => {
                            const worn = !!look[s.slot];
                            const active = slot === s.slot;
                            return (
                                <button
                                    key={s.slot}
                                    role="tab"
                                    aria-selected={active}
                                    onClick={() => setSlot(s.slot)}
                                    className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-[transform,background-color,border-color,color] duration-150 ease-out active:scale-[0.97] ${
                                        active
                                            ? "border-[var(--wk-ink)] bg-[var(--wk-ink)] text-white"
                                            : "border-[rgba(26,21,18,0.14)] bg-white hover:border-[var(--wk-accent)]"
                                    }`}
                                >
                                    {s.label}
                                    {worn && (
                                        <span
                                            aria-label="porté"
                                            className={`h-1.5 w-1.5 rounded-full ${active ? "bg-[var(--wk-accent-4,#ffb547)]" : "bg-[var(--wk-accent)]"}`}
                                        />
                                    )}
                                </button>
                            );
                        })}
                    </div>

                    {/* Accessoires de l'emplacement */}
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                        {items.map((item) => {
                            const bp = getButtonProps("avatarAccessory", item.id, item.price);
                            const isTrying = trying?.id === item.id;
                            return (
                                <div
                                    key={item.id}
                                    className={`relative flex flex-col rounded-2xl border p-3 text-center transition-[border-color] duration-150 ${
                                        isTrying || bp.state === "equipped"
                                            ? "border-[var(--wk-accent)] ring-1 ring-[var(--wk-accent)]"
                                            : "border-[rgba(26,21,18,0.1)] hover:border-[rgba(255,106,26,0.45)]"
                                    }`}
                                >
                                    <button
                                        type="button"
                                        onClick={() => setTrying(isTrying ? null : item)}
                                        aria-pressed={isTrying}
                                        aria-label={`Essayer : ${item.label}`}
                                        className="group mb-3 flex flex-1 flex-col items-center rounded-xl transition-transform duration-150 ease-out active:scale-[0.97] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--wk-accent)]"
                                    >
                                        <span className="absolute right-2 top-2">
                                            <RarityChip rarity={item.rarity} />
                                        </span>
                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                        <img
                                            src={renderAvatarUri(userId, { ...look, [item.slot]: item.id })}
                                            alt=""
                                            className="h-24 w-24"
                                            loading="lazy"
                                        />
                                        <span className="mt-1 text-sm font-semibold leading-tight">{item.label}</span>
                                        {item.partner ? (
                                            <span className="mt-0.5 text-xs text-[rgba(26,21,18,0.55)]">Partenaire · {item.partner}</span>
                                        ) : isAnimatedAccessory(item.id) ? (
                                            <span className="mt-0.5 text-xs text-[rgba(26,21,18,0.45)]">
                                                <span className="font-medium text-[#c24a0a]">Animée</span> · {isTrying ? "Essayé" : "Essayer"}
                                            </span>
                                        ) : (
                                            <span className="mt-0.5 text-xs text-[rgba(26,21,18,0.45)]">
                                                {isTrying ? "Essayé" : "Essayer"}
                                            </span>
                                        )}
                                    </button>
                                    <ShopButton {...bp} onClick={() => onAction("avatarAccessory", item.id)} />
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>

            <style jsx>{`
                .wk-avatar-swap {
                    animation: wk-avatar-swap 180ms cubic-bezier(0.23, 1, 0.32, 1);
                }
                @keyframes wk-avatar-swap {
                    from {
                        opacity: 0.6;
                        transform: scale(0.96);
                    }
                }
                @media (prefers-reduced-motion: reduce) {
                    .wk-avatar-swap {
                        animation: none;
                    }
                }
            `}</style>
        </div>
    );
}
