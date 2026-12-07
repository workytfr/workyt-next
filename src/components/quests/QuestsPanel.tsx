"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { useSession } from "next-auth/react";
import * as Dialog from "@radix-ui/react-dialog";
import { Gift, Loader2, Package, X } from "lucide-react";
import {
    CalendrierIcon,
    CoursIcon,
    FavoriIcon,
    FicheIcon,
    FlammeIcon,
    ForumIcon,
    HorlogeIcon,
    MedailleIcon,
    ObjectifIcon,
    QuizIcon,
    ValideIcon,
} from "@/components/ui/WkIcons";
import { cn } from "@/lib/utils";
import Foxy from "@/components/foxy/Foxy";
import ChestCard from "@/components/chests/ChestCard";
import EventMissionCard, { RewardChips, type EventMission, type QuestReward } from "./EventMissionCard";
import { useQuestClaim } from "./useQuestClaim";

interface Quest {
    id: string;
    slug: string;
    name: string;
    description: string;
    type: "daily" | "weekly" | "monthly";
    progress: number;
    target: number;
    status: "in_progress" | "completed" | "claimed";
    rewards: QuestReward[];
    periodStart: string;
    periodEnd: string;
}

type TabType = "quests" | "chests";

const SECTIONS = [
    { type: "daily", label: "Aujourd'hui", Icon: HorlogeIcon },
    { type: "weekly", label: "Cette semaine", Icon: CalendrierIcon },
    { type: "monthly", label: "Ce mois-ci", Icon: MedailleIcon },
] as const;

function QuestIcon({ slug, className }: { slug: string; className?: string }) {
    if (slug.includes("forum")) return <ForumIcon className={className} />;
    if (slug.includes("quiz")) return <QuizIcon className={className} />;
    if (slug.includes("course")) return <CoursIcon className={className} />;
    if (slug.includes("bookmark")) return <FavoriIcon className={className} />;
    if (slug.includes("fiche")) return <FicheIcon className={className} />;
    if (slug.includes("streak") || slug.includes("login")) return <FlammeIcon className={className} />;
    return <ObjectifIcon className={className} />;
}

export default function QuestsPanel({ externalOpen, onOpenChange }: { externalOpen?: boolean; onOpenChange?: (open: boolean) => void } = {}) {
    const { data: session } = useSession();
    const [internalOpen, setInternalOpen] = useState(false);
    const isControlled = externalOpen !== undefined;
    const isOpen = isControlled ? externalOpen : internalOpen;
    const setIsOpen = isControlled ? (onOpenChange ?? (() => {})) : setInternalOpen;
    const [quests, setQuests] = useState<Quest[]>([]);
    const [events, setEvents] = useState<EventMission[]>([]);
    const [activeTab, setActiveTab] = useState<TabType>("quests");
    const [chests, setChests] = useState<any[] | null>(null);

    const fetchChests = useCallback(async () => {
        if (!session) return;
        try {
            const response = await fetch("/api/chests");
            setChests(response.ok ? (await response.json()).chests || [] : []);
        } catch {
            setChests([]);
        }
    }, [session]);

    const fetchQuests = useCallback(async () => {
        if (!session) return;
        try {
            const response = await fetch("/api/quests");
            if (!response.ok) return;
            const data = await response.json();
            setQuests(data.quests || []);
            setEvents(data.events || []);

            if ((data.quests || []).length === 0 && data.needsSeed) {
                const initResponse = await fetch("/api/quests/init", { method: "POST" });
                if (initResponse.ok) setQuests((await initResponse.json()).quests || []);
            }
        } catch (error) {
            console.error("Erreur lors de la récupération des quêtes:", error);
        }
    }, [session]);

    // Chargement à chaque ouverture. Le squelette ne s'affiche qu'à la première :
    // ensuite on garde la liste précédente pendant la mise à jour.
    const [loadedOnce, setLoadedOnce] = useState(false);
    useEffect(() => {
        if (!isOpen || !session) return;
        let cancelled = false;
        fetchQuests().finally(() => {
            if (!cancelled) setLoadedOnce(true);
        });
        fetchChests();
        return () => {
            cancelled = true;
        };
    }, [isOpen, session, fetchQuests, fetchChests]);
    const loading = !loadedOnce;

    const { claim, claiming, overlay } = useQuestClaim(fetchQuests);

    const grouped = useMemo(
        () => ({
            daily: quests.filter((q) => q.type === "daily"),
            weekly: quests.filter((q) => q.type === "weekly"),
            monthly: quests.filter((q) => q.type === "monthly"),
        }),
        [quests],
    );

    const stats = useMemo(() => {
        const toClaim = [...quests, ...events].filter((q) => q.status === "completed").length;
        const done = quests.filter((q) => q.status !== "in_progress").length;
        return { toClaim, done, total: quests.length };
    }, [quests, events]);

    return (
        <>
            {overlay}

            {!isControlled && (
                <button
                    onClick={() => setIsOpen(true)}
                    className="flex w-full items-center px-4 py-2 text-left text-sm text-gray-700 transition-colors hover:bg-gray-50"
                    aria-label="Ouvrir le panneau des quêtes"
                >
                    <Gift className="mr-2 h-4 w-4" />
                    Quêtes
                    {stats.toClaim > 0 && (
                        <span className="ml-auto flex h-5 w-5 items-center justify-center rounded-full bg-orange-500 text-xs font-bold text-white">
                            {stats.toClaim}
                        </span>
                    )}
                </button>
            )}

            <Dialog.Root open={isOpen} onOpenChange={setIsOpen} modal={true}>
                <Dialog.Portal>
                    <Dialog.Overlay className="fixed inset-0 z-[300] bg-black/40 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0" />
                    <Dialog.Content
                        className="fixed left-1/2 top-1/2 z-[301] flex max-h-[85vh] w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl bg-white shadow-2xl data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95"
                        aria-describedby={undefined}
                    >
                        {/* En-tête */}
                        <div className="border-b border-gray-100 px-5 pb-4 pt-5">
                            <div className="flex items-center justify-between gap-3">
                                <div className="flex items-center gap-3">
                                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-50 text-orange-500">
                                        <ObjectifIcon className="h-5 w-5" />
                                    </span>
                                    <div>
                                        <Dialog.Title className="text-lg font-bold text-gray-900">Mes quêtes</Dialog.Title>
                                        <p className="text-xs text-gray-500 tabular-nums">
                                            {stats.total > 0 ? `${stats.done}/${stats.total} terminées` : "Des récompenses pour chaque pas"}
                                            {stats.toClaim > 0 && <span className="font-semibold text-orange-600"> · {stats.toClaim} à réclamer</span>}
                                        </p>
                                    </div>
                                </div>
                                <Dialog.Close asChild>
                                    <button
                                        className="rounded-full p-1.5 text-gray-400 transition-[background-color,color,transform] duration-150 hover:bg-gray-100 hover:text-gray-600 active:scale-[0.95]"
                                        aria-label="Fermer"
                                    >
                                        <X className="h-5 w-5" />
                                    </button>
                                </Dialog.Close>
                            </div>

                            <div className="mt-4 inline-flex rounded-full bg-gray-100 p-1" role="tablist" aria-label="Sections des quêtes">
                                {([
                                    { id: "quests", label: "Quêtes", Icon: ObjectifIcon },
                                    { id: "chests", label: "Coffres", Icon: Package },
                                ] as const).map(({ id, label, Icon }) => (
                                    <button
                                        key={id}
                                        role="tab"
                                        aria-selected={activeTab === id}
                                        onClick={() => setActiveTab(id)}
                                        className={cn(
                                            "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition-[background-color,color] duration-150",
                                            activeTab === id ? "bg-gray-900 text-white" : "text-gray-600 hover:text-gray-900",
                                        )}
                                    >
                                        <Icon className="h-4 w-4" />
                                        {label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Contenu */}
                        <div className="flex-1 overflow-y-auto px-5 py-5" role="tabpanel">
                            {activeTab === "chests" ? (
                                <ChestsInfo chests={chests} />
                            ) : loading ? (
                                <QuestsLoading />
                            ) : quests.length === 0 && events.length === 0 ? (
                                <div className="py-10 text-center">
                                    <Foxy pose="pause" size={120} className="mx-auto mb-3" />
                                    <p className="font-semibold text-gray-900">Pas de quête pour le moment</p>
                                    <p className="mt-1 text-sm text-gray-500">Reviens demain, de nouvelles quêtes arrivent chaque jour.</p>
                                </div>
                            ) : (
                                <div className="space-y-6">
                                    {events.length > 0 && (
                                        <section aria-label="Missions ponctuelles" className="space-y-3">
                                            {events.map((e) => (
                                                <EventMissionCard
                                                    key={e.id}
                                                    mission={e}
                                                    onChanged={fetchQuests}
                                                    onClaim={claim}
                                                    claiming={claiming === e.id}
                                                />
                                            ))}
                                        </section>
                                    )}

                                    {SECTIONS.map(({ type, label, Icon }) => {
                                        const list = grouped[type];
                                        if (list.length === 0) return null;
                                        return (
                                            <section key={type} aria-label={`Quêtes : ${label}`}>
                                                <h3 className="mb-2.5 flex items-center gap-2 text-sm font-semibold text-gray-900">
                                                    <Icon className="h-4 w-4 text-orange-500" />
                                                    {label}
                                                    <span className="text-xs font-normal text-gray-400 tabular-nums">
                                                        {list.filter((q) => q.status === "claimed").length}/{list.length}
                                                    </span>
                                                </h3>
                                                <ul className="space-y-2">
                                                    {list.map((quest) => (
                                                        <QuestCard key={quest.id} quest={quest} onClaim={claim} claiming={claiming === quest.id} />
                                                    ))}
                                                </ul>
                                            </section>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    </Dialog.Content>
                </Dialog.Portal>
            </Dialog.Root>
        </>
    );
}

function QuestsLoading() {
    return (
        <div className="space-y-3" aria-busy="true" aria-label="Chargement des quêtes">
            {[0, 1, 2].map((i) => (
                <div key={i} className="animate-pulse rounded-xl border border-gray-100 p-4">
                    <div className="mb-3 flex items-center gap-3">
                        <div className="h-9 w-9 rounded-xl bg-gray-100" />
                        <div className="flex-1 space-y-2">
                            <div className="h-3.5 w-1/3 rounded bg-gray-100" />
                            <div className="h-3 w-2/3 rounded bg-gray-50" />
                        </div>
                    </div>
                    <div className="h-1.5 rounded-full bg-gray-100" />
                </div>
            ))}
        </div>
    );
}

function QuestCard({ quest, onClaim, claiming }: { quest: Quest; onClaim: (id: string) => void; claiming: boolean }) {
    const pct = Math.min((quest.progress / quest.target) * 100, 100);
    const completed = quest.status === "completed";
    const claimed = quest.status === "claimed";

    return (
        <li
            className={cn(
                "rounded-xl border p-3.5",
                claimed ? "border-gray-100 bg-gray-50/60" : completed ? "border-emerald-200 bg-emerald-50/40" : "border-gray-200 bg-white",
            )}
        >
            <div className="flex items-start gap-3">
                <span
                    className={cn(
                        "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
                        claimed ? "bg-gray-100 text-gray-400" : completed ? "bg-emerald-100 text-emerald-600" : "bg-orange-50 text-orange-500",
                    )}
                >
                    {claimed ? <ValideIcon className="h-5 w-5" /> : <QuestIcon slug={quest.slug} className="h-5 w-5" />}
                </span>

                <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                            <h4 className={cn("text-sm font-semibold", claimed ? "text-gray-400 line-through decoration-gray-300" : "text-gray-900")}>
                                {quest.name}
                            </h4>
                            <p className={cn("text-xs", claimed ? "text-gray-400" : "text-gray-500")}>{quest.description}</p>
                        </div>
                        {!completed && !claimed && (
                            <span className="shrink-0 text-xs font-semibold text-gray-500 tabular-nums">
                                {quest.progress}/{quest.target}
                            </span>
                        )}
                    </div>

                    {!claimed && (
                        <div
                            className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-gray-100"
                            role="progressbar"
                            aria-valuenow={quest.progress}
                            aria-valuemin={0}
                            aria-valuemax={quest.target}
                            aria-label={`Progression : ${quest.progress} sur ${quest.target}`}
                        >
                            <div
                                className={cn("h-full rounded-full transition-[width] duration-500 ease-out", completed ? "bg-emerald-500" : "bg-orange-400")}
                                style={{ width: `${pct}%` }}
                            />
                        </div>
                    )}

                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                        <RewardChips rewards={quest.rewards} muted={claimed} />
                        {completed && (
                            <button
                                type="button"
                                onClick={() => onClaim(quest.id)}
                                disabled={claiming}
                                className="inline-flex items-center gap-1.5 rounded-full bg-orange-500 px-3.5 py-1.5 text-xs font-semibold text-white transition-[background-color,transform] duration-150 hover:bg-orange-600 active:scale-[0.97] disabled:opacity-60"
                            >
                                {claiming ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Gift className="h-3.5 w-3.5" />}
                                Réclamer
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </li>
    );
}

function ChestsInfo({ chests }: { chests: any[] | null }) {
    if (chests === null) {
        return (
            <div className="py-12 text-center">
                <Loader2 className="mx-auto mb-3 h-6 w-6 animate-spin text-gray-400" />
                <p className="text-sm text-gray-500">Chargement des coffres…</p>
            </div>
        );
    }
    // Avant : liste vide = spinner infini
    if (chests.length === 0) {
        return <p className="py-12 text-center text-sm text-gray-500">Aucun coffre n&apos;est disponible pour le moment.</p>;
    }
    return (
        <div className="space-y-4">
            <p className="text-sm text-gray-500">Les coffres se gagnent en finissant des quêtes. Voici ce qu&apos;ils peuvent contenir :</p>
            {chests.map((chest: any) => (
                <ChestCard key={chest._id} chest={chest} />
            ))}
        </div>
    );
}
