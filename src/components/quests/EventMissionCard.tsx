"use client";

import { useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import { ImagePlus, Loader2, Gift, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { AttentionIcon, CalendrierIcon, HorlogeIcon, MedailleIcon, ValideIcon } from "@/components/ui/WkIcons";

export interface QuestReward {
    type: "chest" | "points" | "gems" | "mushrooms" | "badge";
    amount?: number;
    chestType?: "common" | "rare" | "epic" | "legendary";
    badgeSlug?: string;
    badgeName?: string;
    badgeIcon?: string | null;
}

export interface EventMission {
    id: string;
    name: string;
    description: string;
    proofPrompt: string | null;
    action: string;
    target: number;
    progress: number;
    status: "in_progress" | "completed" | "claimed";
    rewards: QuestReward[];
    startDate: string;
    endDate: string;
    ended: boolean;
    submission: {
        status: "pending" | "approved" | "rejected";
        comment: string;
        publishConsent: boolean;
        rejectReason: string | null;
        photoUrl: string;
    } | null;
    raffle: { prize: string; drawn: boolean; won: boolean } | null;
}

const CHEST_LABEL: Record<string, string> = { common: "commun", rare: "rare", epic: "épique", legendary: "légendaire" };

/** Pastilles de récompense, avec les icônes officielles (pièce, braise, champignon, coffres, badge) */
export function RewardChips({ rewards, muted = false }: { rewards: QuestReward[]; muted?: boolean }) {
    return (
        <ul className="flex flex-wrap gap-1.5">
            {rewards.map((r, i) => (
                <li
                    key={i}
                    className={cn(
                        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium tabular-nums ring-1 ring-inset",
                        muted ? "bg-gray-50 text-gray-400 ring-gray-200" : "bg-white text-gray-700 ring-gray-200",
                    )}
                >
                    {r.type === "points" && (<><Image src="/badge/coin.svg" alt="" width={14} height={14} />{r.amount} pts</>)}
                    {r.type === "gems" && (<><Image src="/badge/braise.svg" alt="" width={14} height={14} />{r.amount} diamant{(r.amount ?? 0) > 1 ? "s" : ""}</>)}
                    {r.type === "mushrooms" && (<><Image src="/badge/champignon.svg" alt="" width={14} height={14} />{r.amount} champignon{(r.amount ?? 0) > 1 ? "s" : ""}</>)}
                    {r.type === "chest" && (
                        <><Image src={`/coffre/${r.chestType || "common"}_f.png`} alt="" width={16} height={16} className="object-contain" />Coffre {CHEST_LABEL[r.chestType || "common"]}</>
                    )}
                    {r.type === "badge" && (
                        <>
                            {r.badgeIcon ? <Image src={r.badgeIcon} alt="" width={16} height={16} /> : <MedailleIcon className="h-3.5 w-3.5 text-orange-500" />}
                            Badge « {r.badgeName ?? "collector"} »
                        </>
                    )}
                </li>
            ))}
        </ul>
    );
}

function timeLeft(end: string): string {
    const ms = new Date(end).getTime() - Date.now();
    if (ms <= 0) return "Terminée";
    const days = Math.floor(ms / 86_400_000);
    const hours = Math.floor((ms % 86_400_000) / 3_600_000);
    if (days >= 1) return `Encore ${days} j${hours ? ` ${hours} h` : ""}`;
    return `Encore ${Math.max(hours, 1)} h`;
}

const fmtDate = (d: string) => new Date(d).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });

/**
 * Carte d'une mission ponctuelle : consigne, récompenses, tirage au sort, et selon
 * l'état — formulaire photo, photo en vérification, bouton « Réclamer », mission validée.
 */
export default function EventMissionCard({
    mission,
    onChanged,
    onClaim,
    claiming,
}: {
    mission: EventMission;
    onChanged: () => void;
    onClaim: (id: string) => void;
    claiming: boolean;
}) {
    const sub = mission.submission;
    const isPhoto = mission.action === "photo_proof";
    const claimed = mission.status === "claimed";
    const claimable = mission.status === "completed";
    const canSubmit = isPhoto && !mission.ended && !claimable && !claimed && (!sub || sub.status === "rejected");

    return (
        <article
            className={cn(
                "overflow-hidden rounded-2xl border bg-white",
                claimable ? "border-emerald-200" : "border-orange-200",
            )}
        >
            {/* En-tête : une bande chaude, pas de dégradé arc-en-ciel */}
            <div className="border-b border-orange-100 bg-orange-50/70 px-4 py-3">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 rounded-full bg-orange-500 px-2 py-0.5 font-semibold text-white">
                        <CalendrierIcon className="h-3 w-3" /> Mission ponctuelle
                    </span>
                    <span className="inline-flex items-center gap-1 text-gray-600 tabular-nums">
                        <HorlogeIcon className="h-3.5 w-3.5 text-orange-500" />
                        {mission.ended ? `Terminée le ${fmtDate(mission.endDate)}` : `${timeLeft(mission.endDate)} · jusqu'au ${fmtDate(mission.endDate)}`}
                    </span>
                </div>
                <h4 className="mt-2 text-base font-bold text-gray-900">{mission.name}</h4>
                <p className="mt-0.5 text-sm text-gray-600">{mission.description}</p>
            </div>

            <div className="space-y-3 px-4 py-3">
                <RewardChips rewards={mission.rewards} muted={claimed} />

                {mission.raffle && (
                    <p
                        className={cn(
                            "flex items-start gap-2 rounded-xl px-3 py-2 text-sm",
                            mission.raffle.won ? "bg-emerald-50 text-emerald-800" : "bg-gray-50 text-gray-700",
                        )}
                    >
                        <Gift className="mt-0.5 h-4 w-4 shrink-0 text-orange-500" />
                        <span>
                            {mission.raffle.won ? (
                                <><strong>Tu as gagné le tirage !</strong> Lot : {mission.raffle.prize}. L&apos;équipe te contacte pour l&apos;envoi.</>
                            ) : mission.raffle.drawn ? (
                                <>Le tirage au sort a eu lieu (lot : {mission.raffle.prize}). Merci d&apos;avoir participé !</>
                            ) : (
                                <>Chaque participation validée entre dans le <strong>tirage au sort</strong>. À gagner : {mission.raffle.prize}.</>
                            )}
                        </span>
                    </p>
                )}

                {sub?.status === "rejected" && canSubmit && (
                    <p className="flex items-start gap-2 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">
                        <AttentionIcon className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>
                            <strong>Photo non retenue.</strong>
                            {sub.rejectReason ? ` ${sub.rejectReason}` : ""} Tu peux en envoyer une autre.
                        </span>
                    </p>
                )}

                {canSubmit && <ProofForm mission={mission} onSent={onChanged} />}

                {sub?.status === "pending" && (
                    <div className="flex items-center gap-3 rounded-xl bg-gray-50 p-2.5">
                        {/* eslint-disable-next-line @next/next/no-img-element -- photo privée relayée par l'API */}
                        <img src={sub.photoUrl} alt="Ta photo envoyée" className="h-14 w-14 shrink-0 rounded-lg object-cover" />
                        <div className="text-sm">
                            <p className="font-semibold text-gray-900">Photo envoyée, merci !</p>
                            <p className="text-gray-600">L&apos;équipe la vérifie. Tu seras prévenu·e dès qu&apos;elle est validée.</p>
                        </div>
                    </div>
                )}

                {claimable && (
                    <button
                        type="button"
                        onClick={() => onClaim(mission.id)}
                        disabled={claiming}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-orange-500 px-4 py-2 text-sm font-semibold text-white transition-[background-color,transform] duration-150 hover:bg-orange-600 active:scale-[0.97] disabled:opacity-60"
                    >
                        {claiming ? <Loader2 className="h-4 w-4 animate-spin" /> : <Gift className="h-4 w-4" />}
                        Participation validée : réclamer mes récompenses
                    </button>
                )}

                {claimed && (
                    <p className="flex items-center gap-2 text-sm font-medium text-emerald-700">
                        <ValideIcon className="h-4 w-4" /> Récompenses reçues. Merci pour ta participation !
                    </p>
                )}

                {!isPhoto && !claimable && !claimed && (
                    <Progress value={mission.progress} target={mission.target} />
                )}
            </div>
        </article>
    );
}

function Progress({ value, target }: { value: number; target: number }) {
    const pct = Math.min((value / target) * 100, 100);
    return (
        <div>
            <div className="mb-1 flex justify-between text-xs text-gray-500 tabular-nums">
                <span>Progression</span>
                <span>{value}/{target}</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-gray-100" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={target}>
                <div className="h-full rounded-full bg-orange-400 transition-[width] duration-500 ease-out" style={{ width: `${pct}%` }} />
            </div>
        </div>
    );
}

const ACCEPT = "image/jpeg,image/png,image/webp";
const MAX_BYTES = 6 * 1024 * 1024;

function ProofForm({ mission, onSent }: { mission: EventMission; onSent: () => void }) {
    const inputId = useId();
    const inputRef = useRef<HTMLInputElement>(null);
    const [file, setFile] = useState<File | null>(null);
    const [preview, setPreview] = useState<string | null>(null);
    const [comment, setComment] = useState("");
    const [consent, setConsent] = useState(false);
    const [sending, setSending] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

    const pick = (f: File | undefined) => {
        setError(null);
        if (!f) return;
        if (!ACCEPT.split(",").includes(f.type)) return setError("Formats acceptés : JPG, PNG ou WebP.");
        if (f.size > MAX_BYTES) return setError("Photo trop lourde (6 Mo maximum).");
        if (preview) URL.revokeObjectURL(preview);
        setFile(f);
        setPreview(URL.createObjectURL(f));
    };

    const send = async () => {
        if (!file || sending) return;
        setSending(true);
        setError(null);
        try {
            const body = new FormData();
            body.append("file", file);
            body.append("comment", comment);
            body.append("publishConsent", String(consent));
            const res = await fetch(`/api/quests/${mission.id}/proof`, { method: "POST", body });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                setError(data.error || "L'envoi n'a pas marché, réessaie.");
                return;
            }
            toast.success("Photo envoyée ! L'équipe la vérifie.");
            onSent();
        } catch {
            setError("L'envoi n'a pas marché, vérifie ta connexion.");
        } finally {
            setSending(false);
        }
    };

    return (
        <div className="space-y-3">
            {mission.proofPrompt && <p className="text-sm text-gray-700">{mission.proofPrompt}</p>}

            {preview ? (
                <div className="relative">
                    {/* eslint-disable-next-line @next/next/no-img-element -- aperçu local (blob:) */}
                    <img src={preview} alt="Aperçu de ta photo" className="max-h-56 w-full rounded-xl object-cover" />
                    <button
                        type="button"
                        onClick={() => { setFile(null); setPreview(null); if (inputRef.current) inputRef.current.value = ""; }}
                        className="absolute right-2 top-2 rounded-full bg-black/60 p-1.5 text-white transition-[background-color,transform] duration-150 hover:bg-black/75 active:scale-[0.95]"
                        aria-label="Retirer la photo"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>
            ) : (
                <label
                    htmlFor={inputId}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files?.[0]); }}
                    className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-orange-200 bg-orange-50/40 px-4 py-6 text-center transition-[background-color,border-color] duration-150 hover:border-orange-300 hover:bg-orange-50"
                >
                    <ImagePlus className="h-6 w-6 text-orange-500" />
                    <span className="text-sm font-semibold text-gray-900">Ajouter ta photo</span>
                    <span className="text-xs text-gray-500">JPG, PNG ou WebP · 6 Mo max</span>
                </label>
            )}
            <input ref={inputRef} id={inputId} type="file" accept={ACCEPT} className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />

            <textarea
                value={comment}
                onChange={(e) => setComment(e.target.value.slice(0, 500))}
                rows={2}
                placeholder="Un petit mot ? (facultatif)"
                className="w-full resize-none rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-orange-300 focus:outline-none focus:ring-2 focus:ring-orange-100"
            />

            <label className="flex cursor-pointer items-start gap-2.5 text-sm text-gray-700">
                <input
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0 rounded border-gray-300 accent-orange-500"
                />
                <span>
                    J&apos;accepte que Workyt publie ma photo (page « À propos », réseaux).{" "}
                    <span className="text-gray-500">Facultatif : tu participes même sans cocher.</span>
                </span>
            </label>

            {error && (
                <p role="alert" className="flex items-center gap-1.5 text-sm font-medium text-red-600">
                    <AttentionIcon className="h-4 w-4 shrink-0" /> {error}
                </p>
            )}

            <button
                type="button"
                onClick={send}
                disabled={!file || sending}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-orange-500 px-4 py-2 text-sm font-semibold text-white transition-[background-color,transform,opacity] duration-150 hover:bg-orange-600 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50"
            >
                {sending && <Loader2 className="h-4 w-4 animate-spin" />}
                {sending ? "Envoi…" : "Envoyer ma participation"}
            </button>
        </div>
    );
}
