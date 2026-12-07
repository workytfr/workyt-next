"use client";

import { useState, useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";
import Link from "next/link";
import { FileCheck, CheckCircle2, ChevronRight, Camera, PenLine } from "lucide-react";
import { FilterPill, ListSkeleton, ListEmpty } from "../_components/ContentListParts";

interface Submission {
    _id: string;
    userId: { _id: string; username: string; image?: string };
    courseId: { _id: string; title: string };
    evaluationId: { _id: string; title: string; type: string; duration: number };
    type: string;
    submittedAt: string;
    timeSpent: number;
    status: string;
    grade?: number;
}

type Tab = "pending_review" | "graded" | "";

const TABS: { value: Tab; label: string }[] = [
    { value: "pending_review", label: "À corriger" },
    { value: "graded", label: "Corrigées" },
    { value: "", label: "Toutes" },
];

/** « il y a 3 h », « il y a 2 j ». */
function timeAgo(date: string) {
    const min = Math.floor((Date.now() - new Date(date).getTime()) / 60000);
    if (min < 60) return `il y a ${Math.max(1, min)} min`;
    const h = Math.floor(min / 60);
    if (h < 24) return `il y a ${h} h`;
    return `il y a ${Math.floor(h / 24)} j`;
}

/** Couleur de l'attente : une copie qui attend depuis plus de 2 jours passe en orange, 5 jours en rouge. */
function waitTone(date: string) {
    const days = (Date.now() - new Date(date).getTime()) / 86_400_000;
    if (days >= 5) return "bg-[var(--dash-danger-light)] text-[var(--dash-danger)]";
    if (days >= 2) return "bg-[var(--dash-warning-light)] text-[var(--dash-warning)]";
    return "bg-[var(--dash-bg-secondary)] text-[var(--dash-text-secondary)]";
}

function gradeTone(g: number) {
    if (g >= 14) return "bg-[#eaf7e4] text-[#2c7a1c]";
    if (g >= 10) return "bg-[var(--dash-warning-light)] text-[var(--dash-warning)]";
    return "bg-[var(--dash-danger-light)] text-[var(--dash-danger)]";
}

export default function EvaluationCorrectionsPage() {
    const { data: session } = useSession();
    const [submissions, setSubmissions] = useState<Submission[]>([]);
    const [counts, setCounts] = useState<{ pending: number; graded: number } | null>(null);
    const [loading, setLoading] = useState(true);
    const [tab, setTab] = useState<Tab>("pending_review");
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const token = session?.accessToken;

    const fetchSubmissions = useCallback(async () => {
        if (!token) return;
        const params = new URLSearchParams({ page: String(page), limit: "20" });
        if (tab) params.set("status", tab);
        // À corriger : la plus ancienne en premier
        if (tab === "pending_review") params.set("sort", "oldest");

        try {
            const res = await fetch(`/api/submissions?${params}`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (res.ok) {
                const data = await res.json();
                setSubmissions(data.submissions || []);
                setCounts(data.counts || null);
                setTotalPages(data.pagination?.totalPages || 1);
            }
        } catch (err) {
            console.error("Erreur chargement soumissions:", err);
        } finally {
            setLoading(false);
        }
    }, [token, tab, page]);

    useEffect(() => {
        fetchSubmissions();
    }, [fetchSubmissions]);

    const changeTab = (t: Tab) => {
        setTab(t);
        setPage(1);
        setLoading(true);
    };

    const pending = counts?.pending ?? 0;

    return (
        <div className="space-y-6 pb-12">
            <div>
                <h1 className="dash-main-title">Corrections d&apos;évaluations</h1>
                <p className="dash-main-subtitle">
                    {counts
                        ? pending === 0
                            ? "Aucune copie en attente. Merci pour les élèves !"
                            : `${pending} copie${pending > 1 ? "s" : ""} attend${pending > 1 ? "ent" : ""} une correction — la plus ancienne est en haut.`
                        : "Les copies rendues par les élèves, à noter."}
                </p>
            </div>

            <div className="flex flex-wrap gap-2">
                {TABS.map((t) => {
                    const n = t.value === "pending_review" ? counts?.pending : t.value === "graded" ? counts?.graded : counts ? counts.pending + counts.graded : undefined;
                    return (
                        <FilterPill key={t.value} active={tab === t.value} onClick={() => changeTab(t.value)}>
                            <span className="pl-1.5">{t.label}</span>
                            {n !== undefined && (
                                <span
                                    className={`rounded-full px-1.5 text-xs tabular-nums ${
                                        t.value === "pending_review" && n > 0
                                            ? "bg-[var(--dash-accent)] text-white"
                                            : "opacity-60"
                                    }`}
                                >
                                    {n}
                                </span>
                            )}
                        </FilterPill>
                    );
                })}
            </div>

            <section className="overflow-hidden rounded-3xl border border-[var(--dash-border)] bg-white">
                {loading ? (
                    <ListSkeleton />
                ) : submissions.length === 0 ? (
                    <ListEmpty
                        icon={tab === "pending_review" ? <CheckCircle2 className="h-7 w-7" /> : <FileCheck className="h-7 w-7" />}
                        title={tab === "pending_review" ? "Tout est corrigé" : "Aucune copie"}
                        text={
                            tab === "pending_review"
                                ? "Les nouvelles copies apparaîtront ici dès qu'un élève rendra son évaluation."
                                : "Les évaluations rendues par les élèves apparaîtront ici."
                        }
                    />
                ) : (
                    <ul className="divide-y divide-[var(--dash-border-light)]">
                        {submissions.map((sub) => {
                            const isPending = sub.status === "pending_review";
                            return (
                                <li key={sub._id}>
                                    <Link
                                        href={`/dashboard/evaluations/${sub._id}`}
                                        className="group flex items-center gap-3 px-4 py-3.5 transition-colors duration-150 hover:bg-[var(--dash-paper)] sm:gap-4"
                                    >
                                        <span
                                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                                                sub.type === "form"
                                                    ? "bg-[var(--dash-info-light)] text-[var(--dash-info)]"
                                                    : "bg-[var(--dash-accent-light)] text-[var(--dash-accent)]"
                                            }`}
                                            title={sub.type === "form" ? "Réponses en ligne" : "Copie papier (photos)"}
                                        >
                                            {sub.type === "form" ? <PenLine className="h-5 w-5" /> : <Camera className="h-5 w-5" />}
                                        </span>
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate text-[0.9375rem] font-semibold text-[var(--dash-text)]">
                                                {sub.userId?.username || "Élève inconnu"}
                                                <span className="font-normal text-[var(--dash-text-tertiary)]"> · {sub.evaluationId?.title || "Évaluation"}</span>
                                            </p>
                                            <p className="mt-0.5 truncate text-xs text-[var(--dash-text-tertiary)]">
                                                {sub.courseId?.title || "Cours inconnu"} · {Math.round(sub.timeSpent / 60)} min de composition
                                            </p>
                                        </div>
                                        <span className={`hidden whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold sm:inline ${isPending ? waitTone(sub.submittedAt) : "bg-[var(--dash-bg-secondary)] text-[var(--dash-text-tertiary)]"}`}>
                                            Rendue {timeAgo(sub.submittedAt)}
                                        </span>
                                        {isPending ? (
                                            <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-[var(--dash-accent)] px-3 py-1.5 text-xs font-semibold text-white transition-[background-color] duration-150 group-hover:bg-[var(--dash-accent-hover)]">
                                                Corriger <ChevronRight className="h-3.5 w-3.5" />
                                            </span>
                                        ) : (
                                            <span className={`whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-bold tabular-nums ${gradeTone(sub.grade ?? 0)}`}>
                                                {sub.grade}/20
                                            </span>
                                        )}
                                    </Link>
                                </li>
                            );
                        })}
                    </ul>
                )}

                {totalPages > 1 && (
                    <div className="flex items-center justify-center gap-2 border-t border-[var(--dash-border-light)] py-3">
                        <button
                            disabled={page <= 1}
                            onClick={() => setPage(page - 1)}
                            className="dash-button dash-button-secondary dash-button-sm disabled:opacity-50"
                        >
                            Précédent
                        </button>
                        <span className="text-sm tabular-nums text-[var(--dash-text-secondary)]">{page}/{totalPages}</span>
                        <button
                            disabled={page >= totalPages}
                            onClick={() => setPage(page + 1)}
                            className="dash-button dash-button-secondary dash-button-sm disabled:opacity-50"
                        >
                            Suivant
                        </button>
                    </div>
                )}
            </section>
        </div>
    );
}
