"use client";

import { hasRole } from "@/lib/userRoles";
import React, { useState, useEffect, useCallback } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Pencil, Trash2, Plus, Eye, FileText } from "lucide-react";
import {
    ToastProvider,
    ToastViewport,
    Toast,
    ToastTitle,
    ToastClose,
} from "@/components/ui/UseToast";
import { useSession } from "next-auth/react";
import ExerciseForm from "./../_components/ExerciceForm";
import ExerciseDetail from "./../_components/ExerciseDetail";
import AdvancedPagination from "@/components/ui/AdvancedPagination";
import CourseHierarchyNav from "../_components/CourseHierarchyNav";
import SectionCoverage, { useSectionCoverage, type SectionCoverageRow } from "../_components/SectionCoverage";
import DifficultyBadge, { DifficultyIcon } from "../_components/DifficultyBadge";
import {
    IconAction,
    SearchField,
    MineToggle,
    FilterPill,
    ListSkeleton,
    ListEmpty,
    CoursePath,
} from "../_components/ContentListParts";
import { DIFFICULTY_LEVELS } from "@/lib/difficulty";

interface IExercise {
    _id: string;
    sectionId: {
        _id: string;
        title: string;
        courseId?: {
            _id: string;
            title: string;
        };
    } | string;
    author?: {
        _id: string;
        name: string;
    };
    title: string;
    content: string;
    correction: {
        text: string;
        image?: string | null;
    };
    difficulty: string;
    image?: string;
}

/** Formulaire ouvert : nouvel exercice (éventuellement dans une section donnée) ou modification. */
type FormState =
    | { mode: "create"; section?: SectionCoverageRow }
    | { mode: "edit"; exercise: IExercise }
    | null;

export default function ExercisePage() {
    const { data: session } = useSession();
    const [exercises, setExercises] = useState<IExercise[]>([]);
    const [form, setForm] = useState<FormState>(null);
    const [viewExercise, setViewExercise] = useState<IExercise | null>(null);
    const [loading, setLoading] = useState(true);
    const [page, setPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(10);
    const [totalExercises, setTotalExercises] = useState(0);
    const [totalPages, setTotalPages] = useState(0);
    // Incrémenté après un ajout/suppression : recharge la liste et la couverture
    const [reloadKey, setReloadKey] = useState(0);

    const isAdmin = hasRole(session?.user, "Admin");

    // Hierarchy nav state
    const [selectedCourseId, setSelectedCourseId] = useState("");
    const [selectedSectionId, setSelectedSectionId] = useState("");

    // Secondary filters
    const [query, setQuery] = useState("");
    const [difficulty, setDifficulty] = useState("all");
    // « Mes exercices » coché par défaut pour les non-Admins, tant que l'utilisateur n'a pas choisi
    const [mineChoice, setMyExercises] = useState<boolean | null>(null);
    const myExercises = mineChoice ?? (!!session?.user && !isAdmin);
    const userId = session?.user?.id;

    const coverage = useSectionCoverage(selectedCourseId, reloadKey);

    // Toast
    const [toastOpen, setToastOpen] = useState(false);
    const [toastMessage, setToastMessage] = useState("");
    const [toastVariant, setToastVariant] = useState<"default" | "destructive">("default");

    const showToast = ({ title, variant }: { title: string; variant?: "default" | "destructive" }) => {
        setToastMessage(title);
        setToastVariant(variant || "default");
        setToastOpen(true);
        setTimeout(() => setToastOpen(false), 3000);
    };

    const buildApiUrl = useCallback(() => {
        const params = new URLSearchParams({
            page: page.toString(),
            limit: itemsPerPage.toString(),
            search: query,
            courseId: selectedCourseId,
            sectionId: selectedSectionId,
            difficulty: difficulty === "all" ? "" : difficulty,
            authorId: myExercises && userId ? userId : "",
        });
        return `/api/exercises?${params.toString()}`;
    }, [page, itemsPerPage, query, selectedCourseId, selectedSectionId, difficulty, myExercises, userId]);

    // Charger les exercices
    useEffect(() => {
        let cancelled = false;
        async function fetchExercises() {
            if (!session?.accessToken) return;
            setLoading(true);
            try {
                const res = await fetch(buildApiUrl(), {
                    headers: { Authorization: `Bearer ${session.accessToken}` },
                });
                if (cancelled) return;
                if (res.ok) {
                    const data = await res.json();
                    setExercises(data.exercises || []);
                    setTotalExercises(data.total || 0);
                    setTotalPages(data.totalPages || 0);
                } else {
                    console.error("Erreur lors du chargement des exercices :", await res.text());
                    showToast({ title: "Erreur de chargement", variant: "destructive" });
                }
            } catch (error) {
                console.error("Erreur réseau :", error);
                if (!cancelled) showToast({ title: "Erreur réseau", variant: "destructive" });
            } finally {
                if (!cancelled) setLoading(false);
            }
        }
        fetchExercises();
        return () => {
            cancelled = true;
        };
    }, [buildApiUrl, session?.accessToken, reloadKey]);

    const handleCourseChange = (courseId: string) => {
        setSelectedCourseId(courseId);
        setSelectedSectionId("");
        setPage(1);
    };

    const handleSectionChange = (sectionId: string) => {
        setSelectedSectionId(sectionId);
        setPage(1);
    };

    const handleDelete = async (id: string) => {
        if (!confirm("Voulez-vous vraiment supprimer cet exercice ?")) return;
        try {
            const res = await fetch(`/api/exercises/${id}`, {
                method: "DELETE",
                headers: { Authorization: `Bearer ${session?.accessToken}` },
            });
            if (res.ok) {
                setExercises(prev => prev.filter(ex => ex._id !== id));
                setReloadKey(k => k + 1);
                showToast({ title: "Exercice supprimé avec succès" });
            } else {
                console.error("Erreur lors de la suppression :", await res.text());
                showToast({ title: "Erreur lors de la suppression", variant: "destructive" });
            }
        } catch (error) {
            console.error("Erreur réseau lors de la suppression :", error);
            showToast({ title: "Erreur réseau", variant: "destructive" });
        }
    };

    // Compteurs par difficulté : ceux du cours choisi, sinon de toute la plateforme
    const levelCounts = coverage.data?.summary.difficulties ?? {};
    const scopeLabel = selectedCourseId ? "dans ce cours" : "sur Workyt";
    const filtersActive = query !== "" || difficulty !== "all" || selectedSectionId !== "";

    return (
        <ToastProvider>
            <div className="space-y-6 pb-12">
                {/* En-tête */}
                <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                    <div>
                        <h1 className="dash-main-title">Exercices</h1>
                        <p className="dash-main-subtitle">
                            Classés du plus doux au plus corsé, de Facile 1 à Élite.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => setForm({ mode: "create" })}
                        className="dash-button dash-button-primary self-start active:scale-[0.97] lg:self-auto"
                    >
                        <Plus className="h-4 w-4" /> Ajouter un exercice
                    </button>
                </div>

                {/* Navigation hiérarchique : les sections sont gérées par SectionCoverage */}
                <CourseHierarchyNav
                    selectedCourseId={selectedCourseId}
                    selectedSectionId={selectedSectionId}
                    onCourseChange={handleCourseChange}
                    onSectionChange={handleSectionChange}
                    showSectionFilter={false}
                />

                {selectedCourseId && (
                    <SectionCoverage
                        kind="exercises"
                        data={coverage.data}
                        loading={coverage.loading}
                        selectedSectionId={selectedSectionId}
                        onSelectSection={handleSectionChange}
                        onAdd={(section) => setForm({ mode: "create", section })}
                    />
                )}

                {/* Difficultés : icônes Workyt + nombre d'exercices par niveau */}
                <section aria-label="Filtrer par difficulté" className="rounded-3xl border border-[var(--dash-border)] bg-white p-4">
                    <div className="mb-3 flex items-baseline justify-between gap-3">
                        <h2 className="font-[family-name:var(--dash-font-display)] text-lg">Difficulté</h2>
                        <span className="text-xs text-[var(--dash-text-tertiary)]">
                            Nombre d&apos;exercices {scopeLabel}
                        </span>
                    </div>
                    <div className="-mx-4 overflow-x-auto px-4 pb-1">
                        <div className="flex w-max gap-2">
                            <FilterPill active={difficulty === "all"} onClick={() => { setDifficulty("all"); setPage(1); }}>
                                <span className="pl-1.5">Toutes</span>
                                <span className="tabular-nums opacity-60">{coverage.data?.summary.exercises ?? "–"}</span>
                            </FilterPill>
                            {DIFFICULTY_LEVELS.map((level) => {
                                const n = levelCounts[level] || 0;
                                return (
                                    <FilterPill
                                        key={level}
                                        active={difficulty === level}
                                        onClick={() => { setDifficulty(difficulty === level ? "all" : level); setPage(1); }}
                                        title={`${n} exercice${n > 1 ? "s" : ""} ${level} ${scopeLabel}`}
                                    >
                                        <DifficultyIcon level={level} size={24} />
                                        {level}
                                        <span className={`tabular-nums ${n === 0 ? "opacity-35" : "opacity-60"}`}>
                                            {coverage.data ? n : "–"}
                                        </span>
                                    </FilterPill>
                                );
                            })}
                        </div>
                    </div>
                </section>

                {/* Liste */}
                <section className="overflow-hidden rounded-3xl border border-[var(--dash-border)] bg-white">
                    <div className="flex flex-col gap-2 border-b border-[var(--dash-border-light)] p-3 sm:flex-row sm:items-center">
                        <SearchField
                            value={query}
                            onChange={(v) => { setQuery(v); setPage(1); }}
                            placeholder="Rechercher un exercice…"
                        />
                        <MineToggle
                            checked={myExercises}
                            onChange={(v) => { setMyExercises(v); setPage(1); }}
                            label="Mes exercices"
                        />
                        <span className="px-2 text-sm tabular-nums text-[var(--dash-text-tertiary)] sm:ml-1">
                            {loading ? "…" : `${totalExercises} résultat${totalExercises > 1 ? "s" : ""}`}
                        </span>
                    </div>

                    {loading ? (
                        <ListSkeleton />
                    ) : exercises.length === 0 ? (
                        <ListEmpty
                            icon={<FileText className="h-7 w-7" />}
                            title="Aucun exercice ici"
                            text={
                                filtersActive || myExercises
                                    ? "Aucun exercice ne correspond à ces filtres. Élargis la recherche ou décoche « Mes exercices »."
                                    : "Ce cours n'a pas encore d'exercice. Lance-toi avec le premier."
                            }
                            action={
                                <button
                                    type="button"
                                    onClick={() => setForm({ mode: "create" })}
                                    className="dash-button dash-button-secondary dash-button-sm active:scale-[0.97]"
                                >
                                    <Plus className="h-4 w-4" /> Ajouter un exercice
                                </button>
                            }
                        />
                    ) : (
                        <ul className="divide-y divide-[var(--dash-border-light)]">
                            {exercises.map((exercise) => {
                                const section = typeof exercise.sectionId === "object" ? exercise.sectionId : null;
                                return (
                                    <li
                                        key={exercise._id}
                                        className="flex items-center gap-3 px-4 py-3 transition-colors duration-150 hover:bg-[var(--dash-paper)] sm:gap-4"
                                    >
                                        <DifficultyIcon level={exercise.difficulty} size={40} />
                                        <div className="min-w-0 flex-1">
                                            <button
                                                type="button"
                                                onClick={() => setViewExercise(exercise)}
                                                className="block max-w-full truncate text-left text-[0.9375rem] font-semibold text-[var(--dash-text)] hover:text-[var(--dash-accent-hover)]"
                                            >
                                                {exercise.title}
                                            </button>
                                            <CoursePath course={section?.courseId?.title} section={section?.title} />
                                        </div>
                                        <div className="hidden md:block">
                                            <DifficultyBadge level={exercise.difficulty} />
                                        </div>
                                        <div className="hidden w-36 truncate text-sm text-[var(--dash-text-secondary)] lg:block">
                                            {exercise.author && typeof exercise.author === "object" ? exercise.author.name : "Inconnu"}
                                        </div>
                                        <div className="flex shrink-0 items-center">
                                            <IconAction label="Voir l'exercice" onClick={() => setViewExercise(exercise)}>
                                                <Eye className="h-4 w-4" />
                                            </IconAction>
                                            <IconAction label="Modifier l'exercice" onClick={() => setForm({ mode: "edit", exercise })}>
                                                <Pencil className="h-4 w-4" />
                                            </IconAction>
                                            <IconAction label="Supprimer l'exercice" tone="danger" onClick={() => handleDelete(exercise._id)}>
                                                <Trash2 className="h-4 w-4" />
                                            </IconAction>
                                        </div>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </section>

                {/* Pagination */}
                {totalPages > 1 && (
                    <AdvancedPagination
                        currentPage={page}
                        totalPages={totalPages}
                        totalItems={totalExercises}
                        itemsPerPage={itemsPerPage}
                        onPageChange={(newPage) => setPage(newPage)}
                        onItemsPerPageChange={(newItems) => { setItemsPerPage(newItems); setPage(1); }}
                        isLoading={loading}
                    />
                )}

                {/* Formulaire (ajout / modification) */}
                <Dialog open={form !== null} onOpenChange={(open) => { if (!open) setForm(null); }}>
                    <DialogContent overlayClassName="dash-dialog-overlay" className="dash-dialog max-w-4xl w-full max-h-[85vh] overflow-y-auto">
                        <DialogHeader className="dash-dialog-header">
                            <DialogTitle>
                                {form?.mode === "edit"
                                    ? "Modifier l'exercice"
                                    : form?.section
                                      ? `Nouvel exercice · ${form.section.title}`
                                      : "Nouvel exercice"}
                            </DialogTitle>
                            <DialogDescription className="sr-only">Renseigne le cours, l&apos;énoncé et la correction de l&apos;exercice.</DialogDescription>
                        </DialogHeader>
                        {form && (
                            <ExerciseForm
                                key={form.mode === "edit" ? form.exercise._id : form.section?._id ?? "new"}
                                exercise={form.mode === "edit" ? form.exercise : null}
                                lockedSectionId={form.mode === "create" ? form.section?._id : undefined}
                                lockedSectionLabel={form.mode === "create" ? form.section?.title : undefined}
                                onSuccess={() => {
                                    const editing = form.mode === "edit";
                                    setForm(null);
                                    setReloadKey(k => k + 1);
                                    showToast({ title: editing ? "Exercice mis à jour" : "Exercice créé" });
                                }}
                            />
                        )}
                    </DialogContent>
                </Dialog>

                {/* Détail exercice */}
                {viewExercise && (
                    <Dialog open onOpenChange={() => setViewExercise(null)}>
                        <DialogContent overlayClassName="dash-dialog-overlay" className="dash-dialog max-w-4xl w-full max-h-[90vh] overflow-y-auto">
                            <DialogHeader className="dash-dialog-header">
                                <DialogTitle>Aperçu élève</DialogTitle>
                                <DialogDescription className="text-xs text-[var(--dash-text-tertiary)]">
                                    {typeof viewExercise.sectionId === "object"
                                        ? [viewExercise.sectionId.courseId?.title, viewExercise.sectionId.title].filter(Boolean).join(" · ")
                                        : viewExercise.title}
                                </DialogDescription>
                            </DialogHeader>
                            <ExerciseDetail exercise={{
                                ...viewExercise,
                                sectionId: typeof viewExercise.sectionId === "object" ? viewExercise.sectionId._id : viewExercise.sectionId,
                            }} onClose={() => setViewExercise(null)} />
                        </DialogContent>
                    </Dialog>
                )}
            </div>

            <ToastViewport>
                {toastOpen && (
                    <Toast open={toastOpen} onOpenChange={setToastOpen} variant={toastVariant}>
                        <ToastTitle>{toastMessage}</ToastTitle>
                        <ToastClose />
                    </Toast>
                )}
            </ToastViewport>
        </ToastProvider>
    );
}
