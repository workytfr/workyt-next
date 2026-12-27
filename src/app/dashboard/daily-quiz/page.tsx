"use client";

import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Pencil, Trash2, Plus, Loader2, Check, CalendarDays, CircleCheck, Lock, ChevronLeft, ChevronRight } from "lucide-react";
import {
    ToastProvider,
    ToastViewport,
    Toast,
    ToastTitle,
    ToastClose,
} from "@/components/ui/UseToast";
import { IconAction, ListSkeleton, ListEmpty } from "../_components/ContentListParts";
import DailyQuizStats from "./DailyQuizStats";

interface DailyQuiz {
    _id: string;
    date: string;
    question: string;
    answers: string[];
    correctAnswer: number;
    explanation?: string;
    author?: { _id: string; username?: string; email?: string };
}

const EMPTY_FORM = {
    date: "",
    question: "",
    answers: ["", "", "", ""],
    correctAnswer: 0,
    explanation: "",
};

const LETTERS = ["A", "B", "C", "D"];
const ANSWER_MAX = 80;
const QUESTION_MAX = 500;
/** Jours scrutés à partir d'aujourd'hui pour trouver les prochains jours libres (fenêtre par défaut de l'API). */
const LOOKAHEAD = 60;
const WEEKDAYS = ["L", "M", "M", "J", "V", "S", "D"];

function monthStart(d: Date): Date {
    return new Date(d.getFullYear(), d.getMonth(), 1);
}

function addMonths(d: Date, n: number): Date {
    return new Date(d.getFullYear(), d.getMonth() + n, 1);
}

function monthKey(d: Date): string {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function daysInMonth(d: Date): number {
    return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
}

/** « décembre » */
function monthName(d: Date): string {
    return d.toLocaleDateString("fr-FR", { month: "long" });
}

/** « Quiz de décembre », « Quiz d'avril » */
function ofMonth(d: Date): string {
    const name = monthName(d);
    return /^[aeiouyàâéèêîïôûù]/i.test(name) ? `d'${name}` : `de ${name}`;
}

/** Formate une date en YYYY-MM-DD local, pour les inputs date et les comparaisons. */
function toDateInput(value: string | Date): string {
    const d = new Date(value);
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${d.getFullYear()}-${month}-${day}`;
}

function addDays(d: Date, n: number): Date {
    const r = new Date(d);
    r.setDate(r.getDate() + n);
    return r;
}

function startOfToday(): Date {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
}

function isPublished(iso: string): boolean {
    const quizDay = new Date(iso);
    quizDay.setHours(0, 0, 0, 0);
    return quizDay <= startOfToday();
}

/** « lundi 14 décembre » (ou « aujourd'hui », « demain »). */
function humanDay(key: string): string {
    const today = toDateInput(startOfToday());
    if (key === today) return "aujourd'hui";
    if (key === toDateInput(addDays(startOfToday(), 1))) return "demain";
    const [y, m, d] = key.split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
}

export default function DailyQuizPage() {
    const [month, setMonth] = useState(() => monthStart(new Date()));
    // Sens de la navigation : le nouveau mois arrive du côté où l'on va
    const [dir, setDir] = useState(0);
    // Quiz chargés par mois (YYYY-MM) : revenir sur un mois déjà vu est instantané
    const [byMonth, setByMonth] = useState<Record<string, DailyQuiz[]>>({});
    // Les LOOKAHEAD prochains jours, quel que soit le mois affiché : jours libres et raccourcis
    const [horizon, setHorizon] = useState<DailyQuiz[] | null>(null);
    const requested = useRef(new Set<string>());
    // Une réponse lancée avant un rechargement ne doit pas écraser la plus récente
    const generation = useRef(0);
    const [saving, setSaving] = useState(false);
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editing, setEditing] = useState<DailyQuiz | null>(null);
    const [form, setForm] = useState(EMPTY_FORM);
    const [toast, setToast] = useState<{ title: string; error?: boolean } | null>(null);

    const showToast = (title: string, error = false) => setToast({ title, error });

    const fetchMonth = useCallback(async (m: Date) => {
        const key = monthKey(m);
        if (requested.current.has(key)) return;
        requested.current.add(key);
        const gen = generation.current;
        try {
            const from = toDateInput(m);
            const to = toDateInput(new Date(m.getFullYear(), m.getMonth(), daysInMonth(m)));
            const res = await fetch(`/api/daily-quiz?from=${from}&to=${to}`);
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || "Erreur de chargement");
            if (gen === generation.current) setByMonth((prev) => ({ ...prev, [key]: data.quizzes || [] }));
        } catch (err: any) {
            requested.current.delete(key);
            showToast(err.message, true);
        }
    }, []);

    const fetchHorizon = useCallback(async () => {
        const gen = generation.current;
        try {
            const res = await fetch("/api/daily-quiz");
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || "Erreur de chargement");
            if (gen === generation.current) setHorizon(data.quizzes || []);
        } catch (err: any) {
            showToast(err.message, true);
        }
    }, []);

    useEffect(() => {
        fetchHorizon();
    }, [fetchHorizon]);

    // Le mois affiché, puis ses voisins en avance : les flèches répondent sans attente
    useEffect(() => {
        fetchMonth(month);
        fetchMonth(addMonths(month, 1));
        fetchMonth(addMonths(month, -1));
    }, [month, fetchMonth]);

    /** Après un enregistrement : on garde l'affichage le temps du rechargement, sans clignoter. */
    const refresh = () => {
        generation.current += 1;
        requested.current.clear();
        const keep = new Set([monthKey(month), monthKey(addMonths(month, 1)), monthKey(addMonths(month, -1))]);
        setByMonth((prev) => Object.fromEntries(Object.entries(prev).filter(([k]) => keep.has(k))));
        fetchMonth(month);
        fetchMonth(addMonths(month, 1));
        fetchMonth(addMonths(month, -1));
        fetchHorizon();
    };

    const goTo = (m: Date) => {
        const target = monthStart(m);
        if (monthKey(target) === monthKey(month)) return;
        setDir(target > month ? 1 : -1);
        setMonth(target);
    };

    const todayKey = toDateInput(startOfToday());
    const mk = monthKey(month);
    const monthQuizzes = byMonth[mk];
    const monthLoading = monthQuizzes === undefined;
    const isCurrentMonth = mk === monthKey(new Date());
    const monthEndKey = toDateInput(new Date(month.getFullYear(), month.getMonth(), daysInMonth(month)));
    const monthPast = monthEndKey < todayKey;

    // Quiz indexés par jour (YYYY-MM-DD), tous mois chargés confondus
    const byDay = useMemo(() => {
        const map = new Map<string, DailyQuiz>();
        for (const list of Object.values(byMonth)) for (const q of list) map.set(toDateInput(q.date), q);
        for (const q of horizon ?? []) map.set(toDateInput(q.date), q);
        return map;
    }, [byMonth, horizon]);

    // Grille du mois, toujours 6 semaines : la hauteur ne saute pas d'un mois à l'autre
    const cells = useMemo(() => {
        const offset = (month.getDay() + 6) % 7;
        const count = daysInMonth(month);
        return Array.from({ length: 42 }, (_, i) => {
            const n = i - offset + 1;
            if (n < 1 || n > count) return null;
            const date = new Date(month.getFullYear(), month.getMonth(), n);
            const key = toDateInput(date);
            return { key, date, quiz: byDay.get(key) };
        });
    }, [month, byDay]);

    const openDaysInMonth = cells.filter((c) => c && c.key >= todayKey && !c.quiz).map((c) => c!.key);

    // Prochains jours libres à partir d'aujourd'hui, indépendamment du mois affiché
    const freeAhead = useMemo(() => {
        if (!horizon) return [];
        const today = startOfToday();
        return Array.from({ length: LOOKAHEAD }, (_, i) => toDateInput(addDays(today, i))).filter((k) => !byDay.has(k));
    }, [horizon, byDay]);
    const nextFree = freeAhead[0];

    const pagerLabel = (m: Date) => (m.getFullYear() !== month.getFullYear() ? `${monthName(m)} ${m.getFullYear()}` : monthName(m));
    const monthStyle = { "--dq-dir": dir } as React.CSSProperties;

    const openCreate = (date?: string) => {
        setEditing(null);
        setForm({ ...EMPTY_FORM, answers: ["", "", "", ""], date: date ?? nextFree ?? "" });
        setDialogOpen(true);
    };

    const openEdit = (quiz: DailyQuiz) => {
        setEditing(quiz);
        setForm({
            date: toDateInput(quiz.date),
            question: quiz.question,
            answers: [...quiz.answers],
            correctAnswer: quiz.correctAnswer,
            explanation: quiz.explanation || "",
        });
        setDialogOpen(true);
    };

    const handleSubmit = async () => {
        setSaving(true);
        try {
            const url = editing ? `/api/daily-quiz/${editing._id}` : "/api/daily-quiz";
            const res = await fetch(url, {
                method: editing ? "PUT" : "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    date: form.date,
                    question: form.question,
                    answers: form.answers,
                    correctAnswer: form.correctAnswer,
                    explanation: form.explanation || undefined,
                }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || "Erreur d'enregistrement");

            showToast(editing ? "Quiz modifié" : `Quiz programmé pour ${humanDay(form.date)}`);
            setDialogOpen(false);
            refresh();
        } catch (err: any) {
            showToast(err.message, true);
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (quiz: DailyQuiz) => {
        if (!confirm(`Supprimer le quiz de ${humanDay(toDateInput(quiz.date))} ?`)) return;
        try {
            const res = await fetch(`/api/daily-quiz/${quiz._id}`, { method: "DELETE" });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || "Erreur de suppression");
            showToast("Quiz supprimé");
            refresh();
        } catch (err: any) {
            showToast(err.message, true);
        }
    };

    const updateAnswer = (index: number, value: string) => {
        const answers = [...form.answers];
        answers[index] = value;
        setForm({ ...form, answers });
    };

    // ----- Vérifications du formulaire, dites en clair -----
    const takenBy = form.date ? byDay.get(form.date) : undefined;
    const dateTaken = !!takenBy && takenBy._id !== editing?._id;
    const datePast = !!form.date && form.date < todayKey;
    const trimmed = form.answers.map((a) => a.trim().toLowerCase());
    const duplicateIdx = new Set(
        trimmed.flatMap((a, i) => (a && trimmed.indexOf(a) !== i ? [i, trimmed.indexOf(a)] : []))
    );

    const problems: string[] = [];
    if (!form.date) problems.push("choisis une date");
    else if (dateTaken) problems.push("ce jour a déjà son quiz");
    else if (datePast) problems.push("la date est passée");
    if (!form.question.trim()) problems.push("écris la question");
    const emptyCount = form.answers.filter((a) => !a.trim()).length;
    if (emptyCount > 0) problems.push(`${emptyCount} proposition${emptyCount > 1 ? "s" : ""} à remplir`);
    if (duplicateIdx.size > 0) problems.push("deux propositions sont identiques");
    const formValid = problems.length === 0;

    // Jours libres proposés en raccourci dans le formulaire
    const quickDays = freeAhead.slice(0, 5);

    return (
        <ToastProvider>
            <div className="space-y-6 pb-12">
                {/* En-tête */}
                <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                    <div>
                        <h1 className="dash-main-title">Quiz du jour</h1>
                        <p className="dash-main-subtitle max-w-2xl">
                            Une question par jour, publiée sur Discord par le bot et jouée sur le site pour
                            débloquer la récompense quotidienne.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => openCreate()}
                        className="dash-button dash-button-primary self-start active:scale-[0.97] lg:self-auto"
                    >
                        <Plus className="h-4 w-4" /> Programmer un quiz
                    </button>
                </div>

                {/* Calendrier du mois, navigable */}
                <section className="rounded-3xl border border-[var(--dash-border)] bg-white p-4 sm:p-5">
                    <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2">
                        <div className="flex items-center gap-1">
                            <MonthArrow label={`Mois précédent : ${pagerLabel(addMonths(month, -1))}`} onClick={() => goTo(addMonths(month, -1))}>
                                <ChevronLeft className="h-4 w-4" />
                            </MonthArrow>
                            <h2
                                aria-live="polite"
                                className="min-w-[10.5rem] text-center font-[family-name:var(--dash-font-display)] text-lg capitalize tabular-nums"
                            >
                                {monthName(month)} {month.getFullYear()}
                            </h2>
                            <MonthArrow label={`Mois suivant : ${pagerLabel(addMonths(month, 1))}`} onClick={() => goTo(addMonths(month, 1))}>
                                <ChevronRight className="h-4 w-4" />
                            </MonthArrow>
                        </div>
                        {!isCurrentMonth && (
                            <button
                                type="button"
                                onClick={() => goTo(new Date())}
                                className="rounded-full border border-[var(--dash-border)] px-3 py-1 text-xs font-semibold transition-[border-color,transform] duration-150 ease-out hover:border-[var(--dash-border-hover)] active:scale-[0.97]"
                            >
                                Revenir à ce mois-ci
                            </button>
                        )}
                        {!monthLoading &&
                            (monthPast ? (
                                <span className="inline-flex items-center rounded-full bg-[var(--dash-bg-secondary)] px-2.5 py-1 text-xs font-semibold text-[var(--dash-text-secondary)]">
                                    <span className="tabular-nums">{monthQuizzes.length}</span>&nbsp;quiz publié{monthQuizzes.length > 1 ? "s" : ""}
                                </span>
                            ) : openDaysInMonth.length === 0 ? (
                                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#eaf7e4] px-2.5 py-1 text-xs font-semibold text-[#2c7a1c]">
                                    <CircleCheck className="h-3.5 w-3.5" /> Tous les jours sont couverts
                                </span>
                            ) : (
                                <span className="inline-flex items-center rounded-full bg-[var(--dash-accent-light)] px-2.5 py-1 text-xs font-semibold text-[var(--dash-accent-hover)]">
                                    <span className="tabular-nums">{openDaysInMonth.length}</span>&nbsp;jour{openDaysInMonth.length > 1 ? "s" : ""} sans quiz
                                </span>
                            ))}
                        {nextFree && (
                            <button
                                type="button"
                                onClick={() => openCreate(nextFree)}
                                className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-[var(--dash-border)] px-3 py-1.5 text-sm font-medium transition-[border-color,transform] duration-150 ease-out hover:border-[var(--dash-accent)] active:scale-[0.97]"
                            >
                                Remplir le prochain jour libre : <strong className="font-semibold">{humanDay(nextFree)}</strong>
                            </button>
                        )}
                    </div>

                    <div className="mb-1.5 grid grid-cols-7 gap-1.5" aria-hidden>
                        {WEEKDAYS.map((d, i) => (
                            <span key={i} className="text-center text-[10px] font-semibold uppercase tracking-wide text-[var(--dash-text-tertiary)]">
                                {d}
                            </span>
                        ))}
                    </div>
                    <div key={mk} className="dq-month-in grid grid-cols-7 gap-1.5" style={monthStyle} aria-busy={monthLoading}>
                        {cells.map((cell, i) => {
                            if (!cell) return <div key={`blank-${i}`} className="h-12 sm:h-[60px]" />;
                            const { key, date, quiz } = cell;
                            const isToday = key === todayKey;
                            const past = key < todayKey;
                            const locked = !!quiz && isPublished(quiz.date);
                            const idle = monthLoading || (past && !quiz);
                            const label = quiz
                                ? `${humanDay(key)} : ${quiz.question}${locked ? " (publié)" : ""}`
                                : past
                                  ? `${humanDay(key)} : aucun quiz`
                                  : `${humanDay(key)} : aucun quiz, cliquer pour en programmer un`;
                            return (
                                <button
                                    key={key}
                                    type="button"
                                    title={monthLoading ? undefined : label}
                                    aria-label={label}
                                    disabled={locked || idle}
                                    onClick={() => (quiz ? openEdit(quiz) : openCreate(key))}
                                    className={`group relative flex h-12 flex-col items-start justify-between rounded-xl border p-1.5 text-left transition-[border-color,background-color,transform] duration-150 ease-out enabled:active:scale-[0.96] sm:h-[60px] sm:p-2 ${
                                        isToday ? "ring-2 ring-[var(--dash-accent)] ring-offset-1" : ""
                                    } ${
                                        monthLoading
                                            ? "border-[var(--dash-border-light)] bg-transparent text-[var(--dash-text-muted)]"
                                            : quiz
                                              ? locked
                                                  ? "border-[var(--dash-ink)] bg-[var(--dash-ink)] text-[var(--dash-on-ink)]"
                                                  : "border-[#cfe6c4] bg-[#eaf7e4] text-[#1a1512] hover:border-[#3f8a1f]"
                                              : past
                                                ? "border-[var(--dash-border-light)] bg-transparent text-[var(--dash-text-muted)]"
                                                : "border-dashed border-[#f3c4a6] bg-[#fffaf6] text-[#1a1512] hover:border-[var(--dash-accent)] hover:bg-[var(--dash-accent-light)]"
                                    }`}
                                >
                                    <span className="flex w-full items-baseline justify-between gap-1">
                                        <span className={`text-[10px] font-semibold uppercase tracking-wide ${quiz && locked ? "opacity-60" : "text-[var(--dash-accent-hover)]"}`}>
                                            {isToday ? "Auj." : ""}
                                        </span>
                                        <span className="font-[family-name:var(--dash-font-display)] text-sm tabular-nums leading-none sm:text-base">
                                            {date.getDate()}
                                        </span>
                                    </span>
                                    {!monthLoading &&
                                        (quiz ? (
                                            locked ? (
                                                <Lock className="h-3.5 w-3.5 opacity-60" />
                                            ) : (
                                                <Check className="h-3.5 w-3.5 text-[#2c7a1c]" />
                                            )
                                        ) : (
                                            !past && (
                                                <Plus className="h-3.5 w-3.5 text-[var(--dash-accent)] opacity-60 transition-opacity group-hover:opacity-100" />
                                            )
                                        ))}
                                </button>
                            );
                        })}
                    </div>
                    <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--dash-text-tertiary)]">
                        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm border border-dashed border-[#f3c4a6] bg-[#fffaf6]" /> Libre</span>
                        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-[#eaf7e4] ring-1 ring-[#cfe6c4]" /> Programmé (modifiable)</span>
                        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-[var(--dash-ink)]" /> Publié</span>
                        <span>Sans quiz publié, la récompense du jour reste accessible sans condition.</span>
                    </p>
                </section>

                <DailyQuizStats />

                {/* Liste du mois affiché */}
                <section className="overflow-hidden rounded-3xl border border-[var(--dash-border)] bg-white">
                    <div className="flex items-baseline justify-between gap-3 border-b border-[var(--dash-border-light)] px-4 py-3">
                        <h2 className="font-[family-name:var(--dash-font-display)] text-lg">
                            Quiz {ofMonth(month)}
                            {month.getFullYear() !== new Date().getFullYear() && ` ${month.getFullYear()}`}
                        </h2>
                        {!monthLoading && (
                            <span className="text-sm tabular-nums text-[var(--dash-text-tertiary)]">
                                {monthQuizzes.length} / {daysInMonth(month)} jours
                            </span>
                        )}
                    </div>
                    {monthLoading ? (
                        <ListSkeleton rows={3} />
                    ) : monthQuizzes.length === 0 ? (
                        <ListEmpty
                            icon={<CalendarDays className="h-7 w-7" />}
                            title={monthPast ? "Aucun quiz ce mois-là" : "Aucun quiz programmé"}
                            text={
                                monthPast
                                    ? `Aucun quiz n'a été publié en ${monthName(month)}.`
                                    : "Dépose-les à l'avance : un quiz par jour, et la récompense quotidienne garde tout son sens."
                            }
                            action={
                                openDaysInMonth.length > 0 ? (
                                    <button
                                        type="button"
                                        onClick={() => openCreate(openDaysInMonth[0])}
                                        className="dash-button dash-button-secondary dash-button-sm active:scale-[0.97]"
                                    >
                                        <Plus className="h-4 w-4" /> Programmer un quiz
                                    </button>
                                ) : undefined
                            }
                        />
                    ) : (
                        <ul key={mk} className="dq-month-in divide-y divide-[var(--dash-border-light)]" style={monthStyle}>
                            {monthQuizzes.map((quiz) => (
                                <QuizRow key={quiz._id} quiz={quiz} onEdit={openEdit} onDelete={handleDelete} />
                            ))}
                        </ul>
                    )}
                    {/* Pagination au pied de la liste : pas besoin de remonter jusqu'au calendrier */}
                    <nav aria-label="Changer de mois" className="flex items-center justify-between gap-2 border-t border-[var(--dash-border-light)] px-2 py-2">
                        <button
                            type="button"
                            onClick={() => goTo(addMonths(month, -1))}
                            className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-sm font-medium capitalize text-[var(--dash-text-secondary)] transition-[background-color,color,transform] duration-150 ease-out hover:bg-[var(--dash-bg-secondary)] hover:text-[var(--dash-text)] active:scale-[0.97]"
                        >
                            <ChevronLeft className="h-4 w-4" /> {pagerLabel(addMonths(month, -1))}
                        </button>
                        <button
                            type="button"
                            onClick={() => goTo(addMonths(month, 1))}
                            className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-sm font-medium capitalize text-[var(--dash-text-secondary)] transition-[background-color,color,transform] duration-150 ease-out hover:bg-[var(--dash-bg-secondary)] hover:text-[var(--dash-text)] active:scale-[0.97]"
                        >
                            {pagerLabel(addMonths(month, 1))} <ChevronRight className="h-4 w-4" />
                        </button>
                    </nav>
                </section>

                {/* Formulaire */}
                <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                    <DialogContent overlayClassName="dash-dialog-overlay" className="dash-dialog max-w-2xl w-full max-h-[90vh] overflow-y-auto">
                        <DialogHeader className="dash-dialog-header">
                            <DialogTitle>{editing ? "Modifier le quiz du jour" : "Programmer un quiz du jour"}</DialogTitle>
                            <DialogDescription className="sr-only">
                                Une date, une question et quatre propositions dont une bonne réponse.
                            </DialogDescription>
                        </DialogHeader>

                        <div className="space-y-6 pt-2">
                            {/* Date */}
                            <div>
                                <label htmlFor="dq-date" className="mb-1.5 block text-sm font-semibold">Jour de publication</label>
                                <div className="flex flex-wrap items-center gap-2">
                                    <input
                                        id="dq-date"
                                        type="date"
                                        min={editing ? undefined : todayKey}
                                        className="h-10 rounded-xl border border-[var(--dash-border)] bg-white px-3 text-sm outline-none focus:border-[var(--dash-accent)] focus:shadow-[0_0_0_3px_rgba(255,106,26,0.12)]"
                                        value={form.date}
                                        onChange={(e) => setForm({ ...form, date: e.target.value })}
                                    />
                                    {!editing &&
                                        quickDays.map((key) => (
                                            <button
                                                key={key}
                                                type="button"
                                                onClick={() => setForm({ ...form, date: key })}
                                                aria-pressed={form.date === key}
                                                className={`rounded-full border px-3 py-1.5 text-xs font-semibold capitalize transition-[background-color,color,border-color,transform] duration-150 ease-out active:scale-[0.97] ${
                                                    form.date === key
                                                        ? "border-[var(--dash-ink)] bg-[var(--dash-ink)] text-[var(--dash-on-ink)]"
                                                        : "border-[var(--dash-border)] bg-white hover:border-[var(--dash-border-hover)]"
                                                }`}
                                            >
                                                {humanDay(key)}
                                            </button>
                                        ))}
                                </div>
                                {!editing && quickDays.length > 0 && (
                                    <p className="mt-1.5 text-xs text-[var(--dash-text-tertiary)]">Raccourcis : les prochains jours encore libres.</p>
                                )}
                                {dateTaken && (
                                    <p className="mt-1.5 text-xs font-medium text-[var(--dash-danger)]">
                                        {humanDay(form.date)} a déjà son quiz : « {takenBy!.question} ».
                                    </p>
                                )}
                                {datePast && !dateTaken && (
                                    <p className="mt-1.5 text-xs font-medium text-[var(--dash-danger)]">Cette date est déjà passée.</p>
                                )}
                            </div>

                            {/* Question */}
                            <div>
                                <div className="mb-1.5 flex items-baseline justify-between">
                                    <label htmlFor="dq-question" className="text-sm font-semibold">Question</label>
                                    <span className={`text-xs tabular-nums ${form.question.length > QUESTION_MAX - 50 ? "text-[var(--dash-warning)]" : "text-[var(--dash-text-tertiary)]"}`}>
                                        {form.question.length}/{QUESTION_MAX}
                                    </span>
                                </div>
                                <textarea
                                    id="dq-question"
                                    className="w-full rounded-xl border border-[var(--dash-border)] bg-white px-3 py-2 text-sm outline-none focus:border-[var(--dash-accent)] focus:shadow-[0_0_0_3px_rgba(255,106,26,0.12)]"
                                    rows={2}
                                    maxLength={QUESTION_MAX}
                                    placeholder="Quelle est la capitale de l'Australie ?"
                                    value={form.question}
                                    onChange={(e) => setForm({ ...form, question: e.target.value })}
                                />
                            </div>

                            {/* Propositions */}
                            <fieldset>
                                <legend className="mb-1 text-sm font-semibold">Les 4 propositions</legend>
                                <p className="mb-2 text-xs text-[var(--dash-text-tertiary)]">
                                    Clique sur la lettre de la bonne réponse. {ANSWER_MAX} caractères maximum : c&apos;est la limite d&apos;un bouton Discord.
                                </p>
                                <div className="space-y-2">
                                    {form.answers.map((answer, i) => {
                                        const correct = form.correctAnswer === i;
                                        const dup = duplicateIdx.has(i);
                                        return (
                                            <div
                                                key={i}
                                                className={`flex items-center gap-2 rounded-xl border p-1.5 pr-3 transition-[border-color,background-color] duration-150 ${
                                                    correct
                                                        ? "border-[#3f8a1f] bg-[#eaf7e4]"
                                                        : dup
                                                          ? "border-[var(--dash-danger)] bg-[var(--dash-danger-light)]"
                                                          : "border-[var(--dash-border)] bg-white focus-within:border-[var(--dash-accent)]"
                                                }`}
                                            >
                                                <button
                                                    type="button"
                                                    onClick={() => setForm({ ...form, correctAnswer: i })}
                                                    aria-pressed={correct}
                                                    aria-label={`Proposition ${LETTERS[i]} : bonne réponse`}
                                                    title="Désigner comme bonne réponse"
                                                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm font-bold transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.94] ${
                                                        correct
                                                            ? "bg-[#3f8a1f] text-white"
                                                            : "bg-[var(--dash-bg-secondary)] text-[var(--dash-text-secondary)] hover:bg-[#dcefd3] hover:text-[#2c7a1c]"
                                                    }`}
                                                >
                                                    {correct ? <Check className="h-4 w-4" /> : LETTERS[i]}
                                                </button>
                                                <input
                                                    className="min-w-0 flex-1 bg-transparent py-1.5 text-sm outline-none placeholder:text-[var(--dash-text-muted)]"
                                                    maxLength={ANSWER_MAX}
                                                    placeholder={correct ? "La bonne réponse" : `Proposition ${LETTERS[i]}`}
                                                    value={answer}
                                                    onChange={(e) => updateAnswer(i, e.target.value)}
                                                    aria-label={`Proposition ${LETTERS[i]}`}
                                                />
                                                {answer.length > ANSWER_MAX - 20 && (
                                                    <span className="text-xs tabular-nums text-[var(--dash-warning)]">{ANSWER_MAX - answer.length}</span>
                                                )}
                                                {correct && <span className="hidden text-xs font-semibold text-[#2c7a1c] sm:inline">Bonne réponse</span>}
                                            </div>
                                        );
                                    })}
                                </div>
                            </fieldset>

                            {/* Explication */}
                            <div>
                                <label htmlFor="dq-explanation" className="mb-1.5 block text-sm font-semibold">
                                    Explication <span className="font-normal text-[var(--dash-text-tertiary)]">facultatif</span>
                                </label>
                                <textarea
                                    id="dq-explanation"
                                    className="w-full rounded-xl border border-[var(--dash-border)] bg-white px-3 py-2 text-sm outline-none focus:border-[var(--dash-accent)] focus:shadow-[0_0_0_3px_rgba(255,106,26,0.12)]"
                                    rows={2}
                                    maxLength={1000}
                                    placeholder="Montrée sur le site une fois la bonne réponse trouvée."
                                    value={form.explanation}
                                    onChange={(e) => setForm({ ...form, explanation: e.target.value })}
                                />
                            </div>

                            {/* Aperçu de ce que verront les élèves */}
                            {form.question.trim() && (
                                <div className="rounded-2xl bg-[var(--dash-ink)] p-4 text-[var(--dash-on-ink)]">
                                    <p className="mb-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--dash-on-ink-tertiary)]">
                                        Aperçu · {form.date ? humanDay(form.date) : "date à choisir"}
                                    </p>
                                    <p className="mb-3 text-sm font-semibold">{form.question}</p>
                                    <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                                        {form.answers.map((a, i) => (
                                            <span key={i} className="truncate rounded-lg bg-white/10 px-3 py-2 text-xs">
                                                {a.trim() || <span className="opacity-40">Proposition {LETTERS[i]}</span>}
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Actions + ce qui manque */}
                            <div className="flex flex-wrap items-center gap-3 border-t border-[var(--dash-border-light)] pt-4">
                                <p className="min-w-0 flex-1 text-sm">
                                    {formValid ? (
                                        <span className="text-[#2c7a1c]">Prêt à être programmé.</span>
                                    ) : (
                                        <span className="text-[var(--dash-warning)]">Encore : {problems.join(", ")}.</span>
                                    )}
                                </p>
                                <button type="button" onClick={() => setDialogOpen(false)} className="dash-button dash-button-secondary active:scale-[0.97]">
                                    Annuler
                                </button>
                                <button
                                    type="button"
                                    onClick={handleSubmit}
                                    disabled={!formValid || saving}
                                    className="dash-button dash-button-primary active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                                    {editing ? "Enregistrer" : "Programmer"}
                                </button>
                            </div>
                        </div>
                    </DialogContent>
                </Dialog>

                {toast && (
                    <Toast open onOpenChange={() => setToast(null)} variant={toast.error ? "destructive" : "default"}>
                        <ToastTitle>{toast.title}</ToastTitle>
                        <ToastClose />
                    </Toast>
                )}
                <ToastViewport />
            </div>
        </ToastProvider>
    );
}

/** Ligne d'un quiz : date, question, bonne réponse, auteur, actions. */
function QuizRow({
    quiz,
    onEdit,
    onDelete,
}: {
    quiz: DailyQuiz;
    onEdit: (q: DailyQuiz) => void;
    onDelete: (q: DailyQuiz) => void;
}) {
    const published = isPublished(quiz.date);
    const d = new Date(quiz.date);
    return (
        <li className="flex items-center gap-3 px-4 py-3 transition-colors duration-150 hover:bg-[var(--dash-paper)] sm:gap-4">
            <span
                className={`flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl leading-none ${
                    published ? "bg-[var(--dash-ink)] text-[var(--dash-on-ink)]" : "bg-[var(--dash-bg-secondary)] text-[var(--dash-text)]"
                }`}
            >
                <span className="font-[family-name:var(--dash-font-display)] text-lg tabular-nums">{d.getDate()}</span>
                <span className="mt-0.5 text-[10px] uppercase opacity-60">
                    {d.toLocaleDateString("fr-FR", { month: "short" }).replace(".", "")}
                </span>
            </span>
            <div className="min-w-0 flex-1">
                <p className="truncate text-[0.9375rem] font-semibold">{quiz.question}</p>
                <p className="mt-0.5 truncate text-xs text-[var(--dash-text-tertiary)]">
                    <span className="capitalize">{humanDay(toDateInput(quiz.date))}</span>
                    <span className="mx-1.5">·</span>
                    Réponse : <span className="font-medium text-[#2c7a1c]">{quiz.answers[quiz.correctAnswer]}</span>
                </p>
            </div>
            <span className="hidden w-28 truncate text-sm text-[var(--dash-text-secondary)] lg:block">
                {quiz.author?.username || "—"}
            </span>
            <span
                className={`hidden rounded-full px-2.5 py-1 text-xs font-semibold sm:inline ${
                    published ? "bg-[var(--dash-bg-secondary)] text-[var(--dash-text-secondary)]" : "bg-[#eaf7e4] text-[#2c7a1c]"
                }`}
            >
                {published ? "Publié" : "Programmé"}
            </span>
            <div className="flex shrink-0 items-center">
                <IconAction
                    label={published ? "Un quiz publié ne peut plus être modifié" : "Modifier"}
                    disabled={published}
                    onClick={() => onEdit(quiz)}
                >
                    <Pencil className="h-4 w-4" />
                </IconAction>
                <IconAction
                    label={published ? "Un quiz publié ne peut plus être supprimé" : "Supprimer"}
                    tone="danger"
                    disabled={published}
                    onClick={() => onDelete(quiz)}
                >
                    <Trash2 className="h-4 w-4" />
                </IconAction>
            </div>
        </li>
    );
}

/** Flèche de navigation entre les mois. */
function MonthArrow({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
    return (
        <button
            type="button"
            aria-label={label}
            title={label}
            onClick={onClick}
            className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--dash-text-secondary)] transition-[background-color,color,transform] duration-150 ease-out hover:bg-[var(--dash-bg-secondary)] hover:text-[var(--dash-text)] active:scale-[0.94]"
        >
            {children}
        </button>
    );
}
