"use client";

import { useEffect, useState } from "react";
import { Plus, CircleCheck, X } from "lucide-react";
import { DifficultyDistribution } from "./DifficultyBadge";

export type CoverageKind = "lessons" | "exercises" | "quizzes";

export interface SectionCoverageRow {
    _id: string;
    title: string;
    order: number;
    lessons: number;
    exercises: number;
    quizzes: number;
    difficulties: Record<string, number>;
}

export interface CoverageData {
    summary: {
        sections: number;
        lessons: number;
        exercises: number;
        quizzes: number;
        emptyLessons: number;
        emptyExercises: number;
        emptyQuizzes: number;
        difficulties: Record<string, number>;
    };
    sections: SectionCoverageRow[];
}

/** Libellés accordés : « 1 leçon », « 3 exercices », « Aucun quiz »… */
export const KIND_WORDS: Record<CoverageKind, { one: string; many: string; none: string; without: string }> = {
    lessons: { one: "leçon", many: "leçons", none: "Aucune leçon", without: "sans leçon" },
    exercises: { one: "exercice", many: "exercices", none: "Aucun exercice", without: "sans exercice" },
    quizzes: { one: "quiz", many: "quiz", none: "Aucun quiz", without: "sans quiz" },
};

export const countLabel = (kind: CoverageKind, n: number) =>
    n === 0 ? KIND_WORDS[kind].none : `${n} ${n > 1 ? KIND_WORDS[kind].many : KIND_WORDS[kind].one}`;

const EMPTY_KEY: Record<CoverageKind, "emptyLessons" | "emptyExercises" | "emptyQuizzes"> = {
    lessons: "emptyLessons",
    exercises: "emptyExercises",
    quizzes: "emptyQuizzes",
};

/**
 * Charge la couverture du cours choisi (ou de toute la plateforme sans cours).
 * `refreshKey` force un rechargement après un ajout ou une suppression.
 */
export function useSectionCoverage(courseId: string, refreshKey = 0) {
    const [data, setData] = useState<CoverageData | null>(null);
    const [loadedFor, setLoadedFor] = useState<string | null>(null);

    useEffect(() => {
        let cancelled = false;
        const key = `${courseId}|${refreshKey}`;
        fetch(`/api/sections/coverage${courseId ? `?courseId=${courseId}` : ""}`)
            .then((r) => (r.ok ? r.json() : null))
            .then((d) => {
                if (cancelled) return;
                setData(d);
                setLoadedFor(key);
            })
            .catch(() => {
                if (!cancelled) setLoadedFor(key);
            });
        return () => {
            cancelled = true;
        };
    }, [courseId, refreshKey]);

    // Les données d'un autre cours ne doivent pas s'afficher pendant le chargement
    const sameCourse = loadedFor?.split("|")[0] === courseId;
    return { data: sameCourse ? data : null, loading: !sameCourse };
}

interface SectionCoverageProps {
    kind: CoverageKind;
    data: CoverageData | null;
    loading: boolean;
    selectedSectionId: string;
    onSelectSection: (sectionId: string) => void;
    onAdd?: (section: SectionCoverageRow) => void;
}

/**
 * Sections du cours en cartes, avec le nombre de contenus de chaque section.
 * Les sections vides sont mises en avant et proposent d'ajouter directement.
 */
export default function SectionCoverage({
    kind,
    data,
    loading,
    selectedSectionId,
    onSelectSection,
    onAdd,
}: SectionCoverageProps) {
    const [onlyEmpty, setOnlyEmpty] = useState(false);
    const words = KIND_WORDS[kind];

    if (loading) {
        return (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {[0, 1, 2].map((i) => (
                    <div key={i} className="wk-skel h-[88px] rounded-2xl" />
                ))}
            </div>
        );
    }
    if (!data || data.sections.length === 0) {
        return (
            <div className="rounded-2xl border border-dashed border-[var(--dash-border)] bg-white px-4 py-6 text-center text-sm text-[var(--dash-text-secondary)]">
                Ce cours n&apos;a pas encore de section.
            </div>
        );
    }

    const empty = data.summary[EMPTY_KEY[kind]];
    const total = data.sections.length;
    const visible = onlyEmpty ? data.sections.filter((s) => s[kind] === 0) : data.sections;

    return (
        <section aria-label="Sections du cours" className="space-y-3">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <h2 className="font-[family-name:var(--dash-font-display)] text-lg">Sections</h2>
                {empty === 0 ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#eaf7e4] px-2.5 py-1 text-xs font-semibold text-[#2c7a1c]">
                        <CircleCheck className="h-3.5 w-3.5" />
                        Chaque section a au moins {kind === "lessons" ? "une" : "un"} {words.one}
                    </span>
                ) : (
                    <span className="inline-flex items-center rounded-full bg-[var(--dash-accent-light)] px-2.5 py-1 text-xs font-semibold text-[var(--dash-accent-hover)]">
                        <span className="tabular-nums">{empty}</span>&nbsp;section{empty > 1 ? "s" : ""} sur {total}{" "}
                        {words.without}
                    </span>
                )}
                <div className="ml-auto flex items-center gap-3">
                    {selectedSectionId && (
                        <button
                            type="button"
                            onClick={() => onSelectSection("")}
                            className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-sm font-medium text-[var(--dash-text-secondary)] transition-[background-color,color,transform] duration-150 ease-out hover:bg-[var(--dash-bg-secondary)] hover:text-[var(--dash-text)] active:scale-[0.97]"
                        >
                            <X className="h-3.5 w-3.5" />
                            Toutes les sections
                        </button>
                    )}
                    {empty > 0 && (
                        <label className="flex cursor-pointer items-center gap-2 text-sm text-[var(--dash-text-secondary)]">
                            <input
                                type="checkbox"
                                checked={onlyEmpty}
                                onChange={(e) => setOnlyEmpty(e.target.checked)}
                                className="h-4 w-4 accent-[var(--dash-accent)]"
                            />
                            Sections vides seulement
                        </label>
                    )}
                </div>
            </div>

            <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {visible.map((s) => {
                    const n = s[kind];
                    const isEmpty = n === 0;
                    const active = s._id === selectedSectionId;
                    const index = data.sections.indexOf(s) + 1;
                    return (
                        <li key={s._id} className="relative">
                            <button
                                type="button"
                                aria-pressed={active}
                                onClick={() => onSelectSection(active ? "" : s._id)}
                                className={`flex h-full w-full items-start gap-3 rounded-2xl border p-3 text-left transition-[border-color,background-color,box-shadow,transform] duration-150 ease-out active:scale-[0.98] ${
                                    active
                                        ? "border-[var(--dash-ink)] bg-white shadow-[0_0_0_1px_var(--dash-ink)]"
                                        : isEmpty
                                          ? "border-dashed border-[#f3c4a6] bg-[#fffaf6] hover:border-[var(--dash-accent)]"
                                          : "border-[var(--dash-border)] bg-white hover:border-[var(--dash-border-hover)]"
                                }`}
                            >
                                <span
                                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-[family-name:var(--dash-font-display)] text-sm tabular-nums ${
                                        active
                                            ? "bg-[var(--dash-ink)] text-[var(--dash-on-ink)]"
                                            : isEmpty
                                              ? "bg-[var(--dash-accent-light)] text-[var(--dash-accent-hover)]"
                                              : "bg-[var(--dash-bg-secondary)] text-[var(--dash-text-secondary)]"
                                    }`}
                                >
                                    {index}
                                </span>
                                <span className={`min-w-0 flex-1 ${isEmpty && onAdd ? "pr-20" : ""}`}>
                                    <span className="line-clamp-2 text-sm font-semibold leading-snug text-[var(--dash-text)]">
                                        {s.title}
                                    </span>
                                    <span
                                        className={`mt-1 block text-xs font-medium tabular-nums ${
                                            isEmpty ? "text-[var(--dash-accent-hover)]" : "text-[var(--dash-text-tertiary)]"
                                        }`}
                                    >
                                        {countLabel(kind, n)}
                                    </span>
                                    {kind === "exercises" && !isEmpty && (
                                        <DifficultyDistribution counts={s.difficulties} className="mt-2" />
                                    )}
                                </span>
                            </button>
                            {isEmpty && onAdd && (
                                <button
                                    type="button"
                                    onClick={() => onAdd(s)}
                                    className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-[var(--dash-accent)] px-2.5 py-1 text-xs font-semibold text-white transition-[background-color,transform] duration-150 ease-out hover:bg-[var(--dash-accent-hover)] active:scale-[0.97]"
                                    aria-label={`Ajouter dans « ${s.title} »`}
                                >
                                    <Plus className="h-3.5 w-3.5" />
                                    Ajouter
                                </button>
                            )}
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}
