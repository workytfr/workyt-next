"use client";

import { hasRole } from "@/lib/userRoles";
import React, { useState, useEffect, useCallback } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Pencil, Trash2, Plus, Loader2, Download, BookOpen, Paperclip, Volume2, VolumeX } from "lucide-react";
import { useSession } from "next-auth/react";
import { handleApiError } from "@/utils/apiErrorHandler";
import LessonForm from "./../_components/LessonForm";
import { ILesson } from "@/models/Lesson";
import AdvancedPagination from "@/components/ui/AdvancedPagination";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/Select";
import {
    ToastProvider,
    ToastViewport,
    Toast,
    ToastTitle,
    ToastClose,
} from "@/components/ui/UseToast";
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

const STATUSES = ["Validée", "En attente de correction", "En cours de rédaction", "Brouillon"] as const;

/** Couleurs des statuts, dans la palette Workyt (vert validé, orange en attente…). */
const STATUS_STYLE: Record<string, { bg: string; fg: string; dot: string }> = {
    "Validée": { bg: "#eaf7e4", fg: "#2c7a1c", dot: "#3f8a1f" },
    "En attente de correction": { bg: "var(--dash-warning-light)", fg: "var(--dash-warning)", dot: "#f59e0b" },
    "En cours de rédaction": { bg: "var(--dash-info-light)", fg: "var(--dash-info)", dot: "#2f86b3" },
    "Brouillon": { bg: "var(--dash-bg-secondary)", fg: "var(--dash-text-secondary)", dot: "#97938e" },
};

const SORTS = [
    { value: "order", label: "Ordre du cours", order: "asc" },
    { value: "updatedAt", label: "Modifiées récemment", order: "desc" },
] as const;

type FormState =
    | { mode: "create"; section?: SectionCoverageRow }
    | { mode: "edit"; lesson: ILesson }
    | null;

function StatusDot({ status }: { status: string }) {
    return (
        <span
            className="h-2 w-2 shrink-0 rounded-full"
            style={{ background: STATUS_STYLE[status]?.dot ?? "#97938e" }}
        />
    );
}

export default function LessonsPage() {
    const { data: session, update } = useSession();
    const [lessons, setLessons] = useState<ILesson[]>([]);
    const [form, setForm] = useState<FormState>(null);
    const [isFormDirty, setIsFormDirty] = useState(false);
    const [loadingLessons, setLoadingLessons] = useState(true);
    const [ttsLoading, setTtsLoading] = useState<string | null>(null);
    const [page, setPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(10);
    const [totalLessons, setTotalLessons] = useState(0);
    const [totalPages, setTotalPages] = useState(0);
    const [reloadKey, setReloadKey] = useState(0);
    const isAdmin = hasRole(session?.user, "Admin");
    const canChangeStatus = hasRole(session?.user, "Admin", "Correcteur");
    // « Mes leçons » coché par défaut pour les non-Admins, tant que l'utilisateur n'a pas choisi
    const [mineChoice, setMyLessonsOnly] = useState<boolean | null>(null);
    const myLessonsOnly = mineChoice ?? (!!session?.user && !isAdmin);
    const userId = session?.user?.id;

    // Hierarchy nav state
    const [selectedCourseId, setSelectedCourseId] = useState("");
    const [selectedSectionId, setSelectedSectionId] = useState("");

    // Filtres
    const [query, setQuery] = useState("");
    const [status, setStatus] = useState("all");
    const [sortBy, setSortBy] = useState<(typeof SORTS)[number]["value"]>("order");

    const coverage = useSectionCoverage(selectedCourseId, reloadKey);

    // Gestion du Toast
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
            status: status === "all" ? "" : status,
            courseId: selectedCourseId,
            sectionId: selectedSectionId,
            authorId: myLessonsOnly && userId ? userId : "",
            sortBy: sort.value,
            sortOrder: sort.order,
        });
        return `/api/lessons?${params.toString()}`;
    }, [page, itemsPerPage, query, status, selectedCourseId, selectedSectionId, myLessonsOnly, userId, sortBy]);

    // Chargement des leçons avec pagination et filtres
    useEffect(() => {
        let cancelled = false;
        async function fetchLessons() {
            if (!session?.accessToken) return;
            setLoadingLessons(true);
            try {
                const res = await fetch(buildApiUrl(), {
                    headers: {
                        Authorization: `Bearer ${session.accessToken}`,
                    },
                });

                // Vérifier si le JWT est expiré et forcer la déconnexion si nécessaire
                const wasLoggedOut = await handleApiError(res);
                if (wasLoggedOut || cancelled) return;

                if (res.ok) {
                    const data = await res.json();
                    setLessons(data.lessons || []);
                    setTotalLessons(data.total || 0);
                    setTotalPages(data.totalPages || 0);
                } else {
                    console.error("Erreur lors du chargement des leçons :", await res.text());
                }
            } catch (error) {
                console.error("Erreur lors du chargement des leçons :", error);
            } finally {
                if (!cancelled) setLoadingLessons(false);
            }
        }
        fetchLessons();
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

    // Suppression d'une leçon
    const handleDelete = async (id: string) => {
        if (!confirm("Voulez-vous vraiment supprimer cette leçon ?")) return;
        try {
            const res = await fetch(`/api/lessons/${id}`, {
                method: "DELETE",
                headers: {
                    Authorization: `Bearer ${session?.accessToken}`,
                },
            });
            if (res.status === 401) {
                console.error("JWT expiré, rafraîchissement de la session...");
                await update();
                return;
            }
            if (res.ok) {
                setLessons((prev) => prev.filter((lesson) => String(lesson._id) !== id));
                setReloadKey((k) => k + 1);
                showToast({ title: "Leçon supprimée" });
            } else {
                console.error("Erreur lors de la suppression :", await res.text());
                showToast({ title: "Erreur lors de la suppression", variant: "destructive" });
            }
        } catch (error) {
            console.error("Erreur réseau lors de la suppression :", error);
            showToast({ title: "Erreur réseau", variant: "destructive" });
        }
    };

    // Mettre à jour le statut d'une leçon
    const handleStatusChange = async (lessonId: string, newStatus: string) => {
        if (!session?.accessToken) return;

        try {
            const res = await fetch("/api/lessons", {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${session.accessToken}`,
                },
                body: JSON.stringify({ lessonId, newStatus }),
            });

            if (res.status === 401) {
                console.error("JWT expiré, rafraîchissement de la session...");
                await update();
                return;
            }

            if (!res.ok) {
                const data = await res.json();
                console.error("Erreur lors de la mise à jour du statut :", data.error);
                showToast({ title: "Erreur lors de la mise à jour du statut", variant: "destructive" });
                return;
            }

            const { lesson: updatedLesson } = await res.json();

            setLessons((prev) =>
                prev.map((l) => (String(l._id) === lessonId ? { ...l, status: updatedLesson.status } as ILesson : l))
            );

            showToast({ title: "Statut mis à jour avec succès" });

        } catch (err) {
            console.error("Erreur réseau :", err);
            showToast({ title: "Erreur réseau", variant: "destructive" });
        }
    };

    // Génération TTS
    const handleGenerateTTS = async (lessonId: string) => {
        if (!session?.accessToken) return;
        if (!confirm("Générer l'audio pour cette leçon ? (utilise un crédit ElevenLabs)")) return;

        setTtsLoading(lessonId);
        try {
            const res = await fetch("/api/tts", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${session.accessToken}`,
                },
                body: JSON.stringify({ lessonId }),
            });

            if (!res.ok) {
                const data = await res.json();
                showToast({ title: data.error || "Erreur lors de la génération", variant: "destructive" });
                return;
            }

            const data = await res.json();
            setLessons((prev) =>
                prev.map((l) => (String(l._id) === lessonId ? { ...l, audioUrl: data.audioUrl } as ILesson : l))
            );
            showToast({ title: `Audio généré ! (${data.remaining} générations restantes aujourd'hui)` });
        } catch (err) {
            console.error("Erreur TTS :", err);
            showToast({ title: "Erreur réseau", variant: "destructive" });
        } finally {
            setTtsLoading(null);
        }
    };

    // Suppression TTS
    const handleDeleteTTS = async (lessonId: string) => {
        if (!session?.accessToken) return;
        if (!confirm("Supprimer l'audio de cette leçon ?")) return;

        setTtsLoading(lessonId);
        try {
            const res = await fetch("/api/tts", {
                method: "DELETE",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${session.accessToken}`,
                },
                body: JSON.stringify({ lessonId }),
            });

            if (!res.ok) {
                showToast({ title: "Erreur lors de la suppression", variant: "destructive" });
                return;
            }

            setLessons((prev) =>
                prev.map((l) => (String(l._id) === lessonId ? { ...l, audioUrl: undefined } as ILesson : l))
            );
            showToast({ title: "Audio supprimé" });
        } catch (err) {
            console.error("Erreur suppression TTS :", err);
            showToast({ title: "Erreur réseau", variant: "destructive" });
        } finally {
            setTtsLoading(null);
        }
    };

    // Export des données
    const handleExport = () => {
        const csvContent = [
            ['Ordre', 'Titre', 'Statut', 'Cours', 'Section', 'Auteur', 'Média', 'Date de création'],
            ...lessons.map(lesson => [
                lesson.order?.toString() || '',
                lesson.title || '',
                lesson.status || '',
                (lesson.sectionId as any)?.courseId?.title || '',
                (lesson.sectionId as any)?.title || '',
                (lesson.author as any)?.name || '',
                lesson.media?.length?.toString() || '0',
                lesson.createdAt ? new Date(lesson.createdAt).toLocaleDateString('fr-FR') : ''
            ])
        ].map(row => row.map(cell => `"${cell}"`).join(',')).join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', `lecons_${new Date().toISOString().split('T')[0]}.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const closeForm = () => {
        if (isFormDirty && !window.confirm("Vous avez des modifications non sauvegardées. Voulez-vous vraiment fermer ?")) {
            return;
        }
        setForm(null);
        setIsFormDirty(false);
    };

    const filtersActive = query !== "" || status !== "all" || selectedSectionId !== "";
    const summary = coverage.data?.summary;

    return (
        <ToastProvider>
            <div className="space-y-6 pb-12">
            {/* En-tête */}
            <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                <div>
                    <h1 className="dash-main-title">Leçons</h1>
                    <p className="dash-main-subtitle">
                        {summary
                            ? `${summary.lessons} leçon${summary.lessons > 1 ? "s" : ""} ${selectedCourseId ? "dans ce cours" : "sur Workyt"} · ${summary.emptyLessons} section${summary.emptyLessons > 1 ? "s" : ""} sans leçon`
                            : "Le cœur des cours : ce que les élèves lisent, section par section."}
                    </p>
                </div>

                <div className="flex gap-2">
                    <button
                        type="button"
                        onClick={handleExport}
                        disabled={loadingLessons || lessons.length === 0}
                        className="dash-button dash-button-secondary active:scale-[0.97] disabled:opacity-50"
                    >
                        <Download className="h-4 w-4" />
                        <span className="hidden sm:inline">Exporter</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => setForm({ mode: "create" })}
                        className="dash-button dash-button-primary active:scale-[0.97]"
                    >
                        <Plus className="h-4 w-4" /> Ajouter une leçon
                    </button>
                </div>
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
                    kind="lessons"
                    data={coverage.data}
                    loading={coverage.loading}
                    selectedSectionId={selectedSectionId}
                    onSelectSection={handleSectionChange}
                    onAdd={(section) => setForm({ mode: "create", section })}
                />
            )}

            {/* Liste */}
            <section className="overflow-hidden rounded-3xl border border-[var(--dash-border)] bg-white">
                <div className="space-y-2 border-b border-[var(--dash-border-light)] p-3">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                        <SearchField
                            value={query}
                            onChange={(v) => { setQuery(v); setPage(1); }}
                            placeholder="Rechercher une leçon…"
                        />
                        <MineToggle
                            checked={myLessonsOnly}
                            onChange={(v) => { setMyLessonsOnly(v); setPage(1); }}
                            label="Mes leçons"
                        />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <FilterPill active={status === "all"} onClick={() => { setStatus("all"); setPage(1); }}>
                            <span className="px-1.5">Tous les statuts</span>
                        </FilterPill>
                        {STATUSES.map((s) => (
                            <FilterPill
                                key={s}
                                active={status === s}
                                onClick={() => { setStatus(status === s ? "all" : s); setPage(1); }}
                            >
                                <span className="flex items-center gap-2 px-1.5">
                                    <StatusDot status={s} />
                                    {s}
                                </span>
                            </FilterPill>
                        ))}
                        <span className="mx-1 hidden h-5 w-px bg-[var(--dash-border)] sm:block" aria-hidden />
                        {SORTS.map((s) => (
                            <FilterPill key={s.value} active={sortBy === s.value} onClick={() => { setSortBy(s.value); setPage(1); }}>
                                <span className="px-1.5">{s.label}</span>
                            </FilterPill>
                        ))}
                        <span className="ml-auto px-2 text-sm tabular-nums text-[var(--dash-text-tertiary)]">
                            {loadingLessons ? "…" : `${totalLessons} résultat${totalLessons > 1 ? "s" : ""}`}
                        </span>
                    </div>
                </div>

                {loadingLessons ? (
                    <ListSkeleton />
                ) : lessons.length === 0 ? (
                    <ListEmpty
                        icon={<BookOpen className="h-7 w-7" />}
                        title="Aucune leçon ici"
                        text={
                            filtersActive || myLessonsOnly
                                ? "Aucune leçon ne correspond à ces filtres. Élargis la recherche ou décoche « Mes leçons »."
                                : "Pas encore de leçon. Écris la première."
                        }
                        action={
                            <button
                                type="button"
                                onClick={() => setForm({ mode: "create" })}
                                className="dash-button dash-button-secondary dash-button-sm active:scale-[0.97]"
                            >
                                <Plus className="h-4 w-4" /> Ajouter une leçon
                            </button>
                        }
                    />
                ) : (
                    <ul className="divide-y divide-[var(--dash-border-light)]">
                        {lessons.map((lesson) => {
                            const id = String(lesson._id);
                            const section = lesson.sectionId as any;
                            const style = STATUS_STYLE[lesson.status] ?? STATUS_STYLE["Brouillon"];
                            const media = lesson.media?.length || 0;
                            return (
                                <li
                                    key={id}
                                    className="flex items-center gap-3 px-4 py-3 transition-colors duration-150 hover:bg-[var(--dash-paper)] sm:gap-4"
                                >
                                    <span
                                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--dash-bg-secondary)] font-[family-name:var(--dash-font-display)] text-base tabular-nums text-[var(--dash-text-secondary)]"
                                        title={`Ordre dans la section : ${lesson.order}`}
                                    >
                                        {lesson.order}
                                    </span>
                                    <div className="min-w-0 flex-1">
                                        <button
                                            type="button"
                                            onClick={() => setForm({ mode: "edit", lesson })}
                                            className="block max-w-full truncate text-left text-[0.9375rem] font-semibold text-[var(--dash-text)] hover:text-[var(--dash-accent-hover)]"
                                        >
                                            {lesson.title}
                                        </button>
                                        <CoursePath course={section?.courseId?.title} section={section?.title} />
                                    </div>

                                    {/* Statut */}
                                    <div className="hidden md:block">
                                        {canChangeStatus ? (
                                            <Select
                                                value={lesson.status}
                                                onValueChange={(v) => handleStatusChange(id, v)}
                                            >
                                                <SelectTrigger
                                                    aria-label="Statut de la leçon"
                                                    className="h-8 w-auto gap-2 rounded-full border-0 px-3 text-xs font-semibold shadow-none focus:ring-2 focus:ring-[var(--dash-accent)]"
                                                    style={{ background: style.bg, color: style.fg }}
                                                >
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {STATUSES.map((s) => (
                                                        <SelectItem key={s} value={s}>{s}</SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                        ) : (
                                            <span
                                                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold"
                                                style={{ background: style.bg, color: style.fg }}
                                            >
                                                <StatusDot status={lesson.status} />
                                                {lesson.status}
                                            </span>
                                        )}
                                    </div>

                                    {/* Médias + audio */}
                                    <div className="hidden w-16 items-center gap-2 text-xs tabular-nums text-[var(--dash-text-tertiary)] lg:flex">
                                        <span
                                            className="inline-flex items-center gap-1"
                                            title={media ? lesson.media!.map((m) => m.split("/").pop()).join("\n") : "Aucun fichier"}
                                        >
                                            <Paperclip className="h-3.5 w-3.5" />
                                            {media}
                                        </span>
                                        {lesson.audioUrl && (
                                            <span title="Audio disponible" className="text-[#2c7a1c]">
                                                <Volume2 className="h-3.5 w-3.5" />
                                            </span>
                                        )}
                                    </div>

                                    <div className="hidden w-32 truncate text-sm text-[var(--dash-text-secondary)] xl:block">
                                        {(lesson.author as any)?.name || "Auteur inconnu"}
                                    </div>

                                    <div className="flex shrink-0 items-center">
                                        <IconAction label="Modifier la leçon" onClick={() => setForm({ mode: "edit", lesson })}>
                                            <Pencil className="h-4 w-4" />
                                        </IconAction>
                                        {isAdmin && (
                                            <IconAction
                                                label={lesson.audioUrl ? "Supprimer l'audio" : "Générer l'audio TTS"}
                                                tone={lesson.audioUrl ? "success" : "default"}
                                                onClick={() => (lesson.audioUrl ? handleDeleteTTS(id) : handleGenerateTTS(id))}
                                                disabled={ttsLoading === id}
                                            >
                                                {ttsLoading === id ? (
                                                    <Loader2 className="h-4 w-4 animate-spin" />
                                                ) : lesson.audioUrl ? (
                                                    <Volume2 className="h-4 w-4" />
                                                ) : (
                                                    <VolumeX className="h-4 w-4" />
                                                )}
                                            </IconAction>
                                        )}
                                        <IconAction label="Supprimer la leçon" tone="danger" onClick={() => handleDelete(id)}>
                                            <Trash2 className="h-4 w-4" />
                                        </IconAction>
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </section>

            {/* Pagination avancée */}
            {totalPages > 1 && (
                <AdvancedPagination
                    currentPage={page}
                    totalPages={totalPages}
                    totalItems={totalLessons}
                    itemsPerPage={itemsPerPage}
                    onPageChange={setPage}
                    onItemsPerPageChange={(n) => { setItemsPerPage(n); setPage(1); }}
                    isLoading={loadingLessons}
                />
            )}

            {/* Formulaire */}
            <Dialog open={form !== null} onOpenChange={(open) => { if (!open) closeForm(); }}>
                <DialogContent overlayClassName="dash-dialog-overlay" className="dash-dialog max-w-[95vw] w-[95vw] h-[95vh] max-h-[95vh] p-0 flex flex-col gap-0 overflow-hidden">
                    <DialogHeader className="dash-dialog-header shrink-0">
                        <DialogTitle>
                            {form?.mode === "edit"
                                ? "Modifier la leçon"
                                : form?.section
                                  ? `Nouvelle leçon · ${form.section.title}`
                                  : "Nouvelle leçon"}
                        </DialogTitle>
                        {/* Lue par les lecteurs d'écran ; sans elle, Radix signale un dialogue sans description */}
                        <DialogDescription className="sr-only">
                            Choisis le cours et la section, écris la leçon, puis enregistre.
                        </DialogDescription>
                    </DialogHeader>
                    {form && (
                        <LessonForm
                            key={form.mode === "edit" ? String(form.lesson._id) : form.section?._id ?? "new"}
                            lesson={form.mode === "edit" ? form.lesson : undefined}
                            lockedSectionId={form.mode === "create" ? form.section?._id : undefined}
                            lockedSectionLabel={form.mode === "create" ? form.section?.title : undefined}
                            onDirtyChange={setIsFormDirty}
                            onSuccess={() => {
                                const editing = form.mode === "edit";
                                setIsFormDirty(false);
                                setForm(null);
                                setReloadKey((k) => k + 1);
                                showToast({ title: editing ? "Leçon mise à jour" : "Leçon créée" });
                            }}
                        />
                    )}
                </DialogContent>
            </Dialog>

            {/* Affichage du Toast */}
            <ToastViewport>
                {toastOpen && (
                    <Toast open={toastOpen} onOpenChange={setToastOpen} variant={toastVariant}>
                        <ToastTitle>{toastMessage}</ToastTitle>
                        <ToastClose />
                    </Toast>
                )}
            </ToastViewport>
        </div>
        </ToastProvider>
    );
}
