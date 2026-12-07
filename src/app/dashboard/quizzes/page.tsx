"use client";

import { hasRole } from "@/lib/userRoles";
import React, { useState, useEffect, useCallback } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Pencil, Trash2, Plus, ListChecks } from "lucide-react";
import {
    ToastProvider,
    ToastViewport,
    Toast,
    ToastTitle,
    ToastClose,
} from "@/components/ui/UseToast";
import { useSession } from "next-auth/react";
import QuizForm from "./../_components/QuizForm";
import AdvancedPagination from "@/components/ui/AdvancedPagination";
import CourseHierarchyNav from "../_components/CourseHierarchyNav";
import SectionCoverage, { useSectionCoverage, type SectionCoverageRow } from "../_components/SectionCoverage";
import {
    IconAction,
    SearchField,
    MineToggle,
    FilterPill,
    ListSkeleton,
    ListEmpty,
    CoursePath,
} from "../_components/ContentListParts";

interface Quiz {
    _id: string;
    title: string;
    description: string;
    sectionId?: {
        _id: string;
        title?: string;
        courseId?: {
            _id: string;
            title?: string;
        };
    };
    questions: Array<{
        question: string;
        questionType: string;
        point: number;
    }>;
    createdAt: string;
}

type FormState =
    | { mode: "create"; section?: SectionCoverageRow }
    | { mode: "edit"; quiz: Quiz }
    | null;

const SORTS = [
    { value: "createdAt", label: "Plus récents", order: "desc" },
    { value: "title", label: "A → Z", order: "asc" },
] as const;

export default function QuizzesPage() {
    const { data: session } = useSession();
    const [quizzes, setQuizzes] = useState<Quiz[]>([]);
    const [form, setForm] = useState<FormState>(null);
    const [loading, setLoading] = useState(true);
    const [page, setPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(10);
    const [totalQuizzes, setTotalQuizzes] = useState(0);
    const [totalPages, setTotalPages] = useState(0);
    const [reloadKey, setReloadKey] = useState(0);

    // Hierarchy nav state
    const [selectedCourseId, setSelectedCourseId] = useState("");
    const [selectedSectionId, setSelectedSectionId] = useState("");

    // Secondary filters
    const [query, setQuery] = useState("");
    const [sortBy, setSortBy] = useState<(typeof SORTS)[number]["value"]>("createdAt");
    // « Mes quiz » coché par défaut pour les non-Admins, tant que l'utilisateur n'a pas choisi
    const [mineChoice, setMyQuizzes] = useState<boolean | null>(null);
    const myQuizzes = mineChoice ?? (!!session?.user && !hasRole(session.user, "Admin"));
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
        const sort = SORTS.find((s) => s.value === sortBy) ?? SORTS[0];
        const params = new URLSearchParams({
            page: page.toString(),
            limit: itemsPerPage.toString(),
            search: query,
            courseId: selectedCourseId,
            sectionId: selectedSectionId,
            sortBy: sort.value,
            sortOrder: sort.order,
            authorId: myQuizzes && userId ? userId : "",
        });
        return `/api/quizzes?${params.toString()}`;
    }, [page, itemsPerPage, query, selectedCourseId, selectedSectionId, sortBy, myQuizzes, userId]);

    // Charger les quiz
    useEffect(() => {
        let cancelled = false;
        async function fetchQuizzes() {
            if (!session?.accessToken) return;
            setLoading(true);
            try {
                const res = await fetch(buildApiUrl(), {
                    headers: { Authorization: `Bearer ${session.accessToken}` },
                });
                if (cancelled) return;
                if (res.ok) {
                    const data = await res.json();
                    setQuizzes(data.quizzes || []);
                    setTotalQuizzes(data.total || 0);
                    setTotalPages(data.totalPages || 0);
                } else {
                    console.error("Erreur lors du chargement des quiz");
                    showToast({ title: "Erreur de chargement", variant: "destructive" });
                }
            } catch (error) {
                console.error("Erreur lors du chargement des quiz:", error);
            } finally {
                if (!cancelled) setLoading(false);
            }
        }
        fetchQuizzes();
        return () => {
            cancelled = true;
        };
    }, [session?.accessToken, buildApiUrl, reloadKey]);

    const handleCourseChange = (courseId: string) => {
        setSelectedCourseId(courseId);
        setSelectedSectionId("");
        setPage(1);
    };

    const handleSectionChange = (sectionId: string) => {
        setSelectedSectionId(sectionId);
        setPage(1);
    };

    // Supprimer un quiz
    const handleDelete = async (id: string) => {
        if (!confirm("Êtes-vous sûr de vouloir supprimer ce quiz ?")) return;
        try {
            const res = await fetch(`/api/quizzes/${id}`, {
                method: 'DELETE',
                headers: { Authorization: `Bearer ${session?.accessToken}` },
            });
            if (res.ok) {
                setQuizzes(prev => prev.filter(quiz => quiz._id !== id));
                setReloadKey(k => k + 1);
                showToast({ title: "Quiz supprimé avec succès" });
            } else {
                const error = await res.json();
                showToast({ title: error.error || "Erreur lors de la suppression", variant: "destructive" });
            }
        } catch (error) {
            console.error('Erreur lors de la suppression:', error);
            showToast({ title: "Erreur lors de la suppression", variant: "destructive" });
        }
    };

    // Sauvegarder un quiz
    const handleSaveQuiz = async (quizData: any) => {
        const editing = form?.mode === "edit" ? form.quiz : null;
        try {
            const method = editing ? 'PUT' : 'POST';
            const url = editing ? `/api/quizzes/${editing._id}` : '/api/quizzes';
            const res = await fetch(url, {
                method,
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${session?.accessToken}`,
                },
                body: JSON.stringify(quizData),
            });
            if (res.ok) {
                showToast({ title: editing ? "Quiz modifié avec succès" : "Quiz créé avec succès" });
                setForm(null);
                setReloadKey(k => k + 1);
            } else {
                const error = await res.json();
                showToast({ title: error.error || "Erreur lors de la sauvegarde", variant: "destructive" });
            }
        } catch (error) {
            console.error('Erreur lors de la sauvegarde du quiz:', error);
            showToast({ title: "Erreur lors de la sauvegarde", variant: "destructive" });
        }
    };

    const filtersActive = query !== "" || selectedSectionId !== "";
    const summary = coverage.data?.summary;

    return (
        <ToastProvider>
            <div className="space-y-6 pb-12">
                {/* En-tête */}
                <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                    <div>
                        <h1 className="dash-main-title">Quiz</h1>
                        <p className="dash-main-subtitle">
                            {summary
                                ? `${summary.quizzes} quiz ${selectedCourseId ? "dans ce cours" : "sur Workyt"} · ${summary.emptyQuizzes} section${summary.emptyQuizzes > 1 ? "s" : ""} sans quiz`
                                : "Les questions qui font réviser les élèves, section par section."}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => setForm({ mode: "create" })}
                        className="dash-button dash-button-primary self-start active:scale-[0.97] lg:self-auto"
                    >
                        <Plus className="h-4 w-4" /> Ajouter un quiz
                    </button>
                </div>

                <CourseHierarchyNav
                    selectedCourseId={selectedCourseId}
                    selectedSectionId={selectedSectionId}
                    onCourseChange={handleCourseChange}
                    onSectionChange={handleSectionChange}
                    showSectionFilter={false}
                />

                {selectedCourseId && (
                    <SectionCoverage
                        kind="quizzes"
                        data={coverage.data}
                        loading={coverage.loading}
                        selectedSectionId={selectedSectionId}
                        onSelectSection={handleSectionChange}
                        onAdd={(section) => setForm({ mode: "create", section })}
                    />
                )}

                {/* Liste */}
                <section className="overflow-hidden rounded-3xl border border-[var(--dash-border)] bg-white">
                    <div className="flex flex-col gap-2 border-b border-[var(--dash-border-light)] p-3 lg:flex-row lg:items-center">
                        <SearchField
                            value={query}
                            onChange={(v) => { setQuery(v); setPage(1); }}
                            placeholder="Rechercher un quiz…"
                        />
                        <div className="flex flex-wrap items-center gap-2">
                            {SORTS.map((s) => (
                                <FilterPill
                                    key={s.value}
                                    active={sortBy === s.value}
                                    onClick={() => { setSortBy(s.value); setPage(1); }}
                                >
                                    <span className="px-1.5">{s.label}</span>
                                </FilterPill>
                            ))}
                            <MineToggle
                                checked={myQuizzes}
                                onChange={(v) => { setMyQuizzes(v); setPage(1); }}
                                label="Mes quiz"
                            />
                            <span className="px-2 text-sm tabular-nums text-[var(--dash-text-tertiary)]">
                                {loading ? "…" : `${totalQuizzes} résultat${totalQuizzes > 1 ? "s" : ""}`}
                            </span>
                        </div>
                    </div>

                    {loading ? (
                        <ListSkeleton />
                    ) : quizzes.length === 0 ? (
                        <ListEmpty
                            icon={<ListChecks className="h-7 w-7" />}
                            title="Aucun quiz ici"
                            text={
                                filtersActive || myQuizzes
                                    ? "Aucun quiz ne correspond à ces filtres. Élargis la recherche ou décoche « Mes quiz »."
                                    : "Pas encore de quiz. Crée le premier pour faire réviser les élèves."
                            }
                            action={
                                <button
                                    type="button"
                                    onClick={() => setForm({ mode: "create" })}
                                    className="dash-button dash-button-secondary dash-button-sm active:scale-[0.97]"
                                >
                                    <Plus className="h-4 w-4" /> Ajouter un quiz
                                </button>
                            }
                        />
                    ) : (
                        <ul className="divide-y divide-[var(--dash-border-light)]">
                            {quizzes.map((quiz) => {
                                const count = quiz.questions?.length ?? 0;
                                const points = quiz.questions?.reduce((sum, q) => sum + (q.point || 0), 0) ?? 0;
                                return (
                                    <li
                                        key={quiz._id}
                                        className="flex items-center gap-3 px-4 py-3 transition-colors duration-150 hover:bg-[var(--dash-paper)] sm:gap-4"
                                    >
                                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--dash-accent-light)] text-[var(--dash-accent)]">
                                            <ListChecks className="h-5 w-5" />
                                        </span>
                                        <div className="min-w-0 flex-1">
                                            <button
                                                type="button"
                                                onClick={() => setForm({ mode: "edit", quiz })}
                                                className="block max-w-full truncate text-left text-[0.9375rem] font-semibold text-[var(--dash-text)] hover:text-[var(--dash-accent-hover)]"
                                            >
                                                {quiz.title}
                                            </button>
                                            <CoursePath course={quiz.sectionId?.courseId?.title} section={quiz.sectionId?.title} />
                                        </div>
                                        <div className="hidden items-center gap-1.5 md:flex">
                                            <span
                                                className={`rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums ${
                                                    count === 0
                                                        ? "bg-[var(--dash-danger-light)] text-[var(--dash-danger)]"
                                                        : "bg-[var(--dash-bg-secondary)] text-[var(--dash-text)]"
                                                }`}
                                            >
                                                {count} question{count > 1 ? "s" : ""}
                                            </span>
                                            <span className="rounded-full border border-[var(--dash-border)] px-2.5 py-1 text-xs font-semibold tabular-nums text-[var(--dash-text-secondary)]">
                                                {points} pts
                                            </span>
                                        </div>
                                        <div className="hidden w-24 text-right text-xs tabular-nums text-[var(--dash-text-tertiary)] lg:block">
                                            {quiz.createdAt ? new Date(quiz.createdAt).toLocaleDateString("fr-FR") : ""}
                                        </div>
                                        <div className="flex shrink-0 items-center">
                                            <IconAction label="Modifier le quiz" onClick={() => setForm({ mode: "edit", quiz })}>
                                                <Pencil className="h-4 w-4" />
                                            </IconAction>
                                            <IconAction label="Supprimer le quiz" tone="danger" onClick={() => handleDelete(quiz._id)}>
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
                        onPageChange={(newPage) => setPage(newPage)}
                        itemsPerPage={itemsPerPage}
                        onItemsPerPageChange={(n) => { setItemsPerPage(n); setPage(1); }}
                        totalItems={totalQuizzes}
                        isLoading={loading}
                    />
                )}

                {/* Formulaire */}
                <Dialog open={form !== null} onOpenChange={(open) => { if (!open) setForm(null); }}>
                    <DialogContent overlayClassName="dash-dialog-overlay" className="dash-dialog max-w-4xl w-full max-h-[90vh] overflow-y-auto">
                        <DialogHeader className="dash-dialog-header">
                            <DialogTitle>
                                {form?.mode === "edit"
                                    ? "Modifier le quiz"
                                    : form?.section
                                      ? `Nouveau quiz · ${form.section.title}`
                                      : "Nouveau quiz"}
                            </DialogTitle>
                            <DialogDescription className="sr-only">Titre, section et questions du quiz.</DialogDescription>
                        </DialogHeader>
                        {form && (
                            <QuizForm
                                key={form.mode === "edit" ? form.quiz._id : form.section?._id ?? "new"}
                                sectionId={form.mode === "create" ? form.section?._id : undefined}
                                onSave={handleSaveQuiz}
                                onCancel={() => setForm(null)}
                                initialData={form.mode === "edit" ? form.quiz : null}
                            />
                        )}
                    </DialogContent>
                </Dialog>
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
