"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/Select";
import Image from "next/image";
import "katex/dist/katex.min.css";
import { useSession, signIn } from "next-auth/react";
import { Lightbulb, Loader2, Plus, X } from "lucide-react";
import { UploadButton } from "@/utils/uploadthing";
import dynamic from "next/dynamic";
import { DIFFICULTY_LEVELS } from "@/lib/difficulty";
import { MAX_HINTS } from "@/lib/exerciseHints";
import { DifficultyIcon, IntensityGauge } from "./DifficultyBadge";

// Éditeur Markdown au style Workyt, chargé à la demande (Tiptap + KaTeX)
const MarkdownEditor = dynamic(() => import("@/components/ui/MarkdownEditor"), {
  ssr: false,
  loading: () => <div className="h-[203px] animate-pulse rounded-[14px] border border-[#e6e0d6] bg-white" />,
});

interface ICourse {
    _id: string;
    title: string;
    sections: { _id: string; title: string }[];
}

/** Extrait un id depuis une valeur qui peut être une string ou un objet peuplé {_id}. */
/** Indice du formulaire : l'id stable garde chaque éditeur à sa place quand on en retire un. */
type HintDraft = { id: number; text: string };
let hintSeq = 0;
const toDrafts = (hints?: string[]): HintDraft[] => (hints || []).map((text) => ({ id: ++hintSeq, text }));

const extractId = (value: any): string => {
    if (!value) return "";
    if (typeof value === "object") return String(value._id || "");
    return String(value);
};

interface ExerciseFormProps {
    exercise?: any;
    onSuccess: (exercise: any) => void;
    /**
     * Quand on édite depuis une section connue (structure du cours), on verrouille
     * la section : on n'affiche pas le sélecteur cours/section, comme pour QuizForm.
     */
    lockedSectionId?: string;
    lockedSectionLabel?: string;
}

export default function ExerciseForm({ exercise, onSuccess, lockedSectionId, lockedSectionLabel }: ExerciseFormProps) {
    const { data: session } = useSession();
    const [courses, setCourses] = useState<ICourse[]>([]);
    const [filteredCourses, setFilteredCourses] = useState<ICourse[]>([]);
    const [courseSearch, setCourseSearch] = useState<string>("");
    const [courseId, setCourseId] = useState<string>("");
    const [sectionId, setSectionId] = useState<string>(lockedSectionId || extractId(exercise?.sectionId));
    const [formData, setFormData] = useState({
        title: exercise?.title || "",
        content: exercise?.content || "",
        correctionText: exercise?.correction?.text || "",
        difficulty: exercise?.difficulty || "",
    });

    // Stocker les URLs d'image issues d'Uploadthing
    const [imagePreview, setImagePreview] = useState<string>(exercise?.image || "");
    const [correctionImagePreview, setCorrectionImagePreview] = useState<string>(exercise?.correction?.image || "");
    const [hints, setHints] = useState<HintDraft[]>(() => toDrafts(exercise?.hints));
    const [loading, setLoading] = useState(false);
    const [loadingCourses, setLoadingCourses] = useState(false);

    // Mise à jour si la prop exercise change
    useEffect(() => {
        if (exercise) {
            setFormData({
                title: exercise.title || "",
                content: exercise.content || "",
                correctionText: exercise.correction?.text || "",
                difficulty: exercise.difficulty || "",
            });
            setSectionId(extractId(exercise.sectionId));
            setImagePreview(exercise.image || "");
            setCorrectionImagePreview(exercise.correction?.image || "");
            setHints(toDrafts(exercise.hints));
        }
    }, [exercise]);

    // Charger les cours une seule fois (inutile si la section est verrouillée)
    useEffect(() => {
        if (lockedSectionId) return;
        async function fetchCourses() {
            setLoadingCourses(true);
            try {
                const res = await fetch("/api/courses?limit=200");
                if (res.ok) {
                    const data = await res.json();
                    setCourses(data.courses || []);
                    setFilteredCourses(data.courses || []);
                } else {
                    console.error("Erreur lors du chargement des cours :", await res.text());
                }
            } catch (error) {
                console.error("Erreur réseau :", error);
            } finally {
                setLoadingCourses(false);
            }
        }
        fetchCourses();
    }, [lockedSectionId]);

    // Recherche dynamique des cours
    useEffect(() => {
        if (!courseSearch.trim()) {
            setFilteredCourses(courses);
        } else {
            const filtered = courses.filter((course) =>
                course.title.toLowerCase().includes(courseSearch.toLowerCase())
            );
            setFilteredCourses(filtered);
        }
    }, [courseSearch, courses]);

    // Déterminer le cours associé à l'exercice (si existant)
    useEffect(() => {
        if (exercise && courses.length > 0) {
            const sid = extractId(exercise.sectionId);
            const courseFound = courses.find(course =>
                course.sections.some(section => section._id === sid)
            );
            if (courseFound) {
                setCourseId(courseFound._id);
            }
        }
    }, [exercise, courses]);

    // Soumission du formulaire
    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);

        if (!session || !session.accessToken) {
            console.error("Erreur d'authentification : Aucun token fourni.");
            await signIn();
            return;
        }

        if (!sectionId || !formData.title || !formData.content || !formData.difficulty) {
            console.error("Veuillez remplir tous les champs obligatoires.");
            setLoading(false);
            return;
        }

        // Création d'un FormData incluant les données et les URLs d'image
        const formDataToSend = new FormData();
        formDataToSend.append("sectionId", sectionId);
        formDataToSend.append("title", formData.title);
        formDataToSend.append("content", formData.content);
        formDataToSend.append("correctionText", formData.correctionText);
        formDataToSend.append("difficulty", formData.difficulty);
        formDataToSend.append("hints", JSON.stringify(hints.map((h) => h.text.trim()).filter(Boolean)));

        if (imagePreview) {
            formDataToSend.append("image", imagePreview);
        }
        if (correctionImagePreview) {
            formDataToSend.append("correctionImage", correctionImagePreview);
        }

        const method = exercise ? "PUT" : "POST";
        const url = exercise ? `/api/exercises/${exercise._id}` : "/api/exercises";

        try {
            const res = await fetch(url, {
                method,
                body: formDataToSend,
                headers: { Authorization: `Bearer ${session.accessToken}` },
            });

            if (res.ok) {
                const data = await res.json();
                onSuccess(data);
            } else {
                console.error("Erreur lors de la création/modification de l'exercice :", await res.text());
            }
        } catch (error) {
            console.error("Erreur réseau :", error);
        } finally {
            setLoading(false);
        }
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-4 max-h-[80vh] overflow-y-auto p-4">
            {lockedSectionId ? (
                lockedSectionLabel && (
                    <p className="text-sm text-gray-500">
                        Section : <span className="font-medium text-gray-700">{lockedSectionLabel}</span>
                    </p>
                )
            ) : (
                <>
                    {/* 🔍 Recherche de cours */}
                    <label className="block text-sm font-medium text-gray-700">Rechercher un cours</label>
                    <Input
                        placeholder="Tapez le nom d'un cours..."
                        value={courseSearch}
                        onChange={(e) => setCourseSearch(e.target.value)}
                    />

                    <label className="block text-sm font-medium text-gray-700">Sélectionner un cours</label>
                    <Select value={courseId} onValueChange={setCourseId} disabled={loadingCourses}>
                        <SelectTrigger>
                            <SelectValue placeholder="Choisissez un cours" />
                        </SelectTrigger>
                        <SelectContent>
                            {filteredCourses.map((course) => (
                                <SelectItem key={course._id} value={course._id}>
                                    {course.title}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>

                    {/* 📌 Sélection de la section */}
                    <label className="block text-sm font-medium text-gray-700">Sélectionner une section</label>
                    <Select onValueChange={setSectionId} value={sectionId} disabled={!courseId}>
                        <SelectTrigger>
                            <SelectValue placeholder="Choisissez une section" />
                        </SelectTrigger>
                        <SelectContent>
                            {filteredCourses
                                .find((course) => course._id === courseId)
                                ?.sections.map((section) => (
                                    <SelectItem key={section._id} value={section._id}>
                                        {section.title}
                                    </SelectItem>
                                ))}
                        </SelectContent>
                    </Select>
                </>
            )}

            {/* 📌 Titre de l'exercice */}
            <Input
                placeholder="Titre de l'exercice"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
            />

            {/* Énoncé — Markdown + LaTeX, comme sur la page de l'exercice */}
            <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">Énoncé</label>
                <MarkdownEditor
                    value={formData.content}
                    onChange={(value) => setFormData({ ...formData, content: value })}
                    placeholder="Écris l'énoncé. Le bouton Σ insère une formule."
                    ariaLabel="Énoncé de l'exercice"
                    minHeight={200}
                />
            </div>

            {/* Coup de pouce : indices dévoilés un par un avant le corrigé */}
            <fieldset className="rounded-2xl border border-[#e6e0d6] bg-[#fdfaf4] p-4">
                <legend className="sr-only">Coup de pouce</legend>
                <div className="mb-3 flex items-start gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#fff4e0] text-[#9a5d00]">
                        <Lightbulb className="h-[18px] w-[18px]" />
                    </span>
                    <div>
                        <p className="text-sm font-semibold text-[#1a1512]">Coup de pouce <span className="font-normal text-gray-500">(facultatif)</span></p>
                        <p className="text-xs text-gray-500">
                            Jusqu&apos;à {MAX_HINTS} indices, du plus léger au plus précis. L&apos;élève les dévoile un par un avant de voir le corrigé.
                        </p>
                    </div>
                </div>
                <div className="space-y-3">
                    {hints.map((hint, i) => (
                        <div key={hint.id}>
                            <div className="mb-1.5 flex items-center justify-between">
                                <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[#9a5d00]">Indice {i + 1}</span>
                                <button
                                    type="button"
                                    onClick={() => setHints((prev) => prev.filter((h) => h.id !== hint.id))}
                                    className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium text-gray-500 transition-colors duration-150 hover:bg-[#fdecec] hover:text-[#c2272d]"
                                >
                                    <X className="h-3.5 w-3.5" /> Retirer
                                </button>
                            </div>
                            <MarkdownEditor
                                value={hint.text}
                                onChange={(value) => setHints((prev) => prev.map((h) => (h.id === hint.id ? { ...h, text: value } : h)))}
                                placeholder={i === 0 ? "Ex. : « Commence par les multiplications et les divisions. »" : "Un indice un peu plus précis…"}
                                ariaLabel={`Indice ${i + 1}`}
                                minHeight={64}
                            />
                        </div>
                    ))}
                    {hints.length < MAX_HINTS && (
                        <button
                            type="button"
                            onClick={() => setHints((prev) => [...prev, { id: ++hintSeq, text: "" }])}
                            className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-[#d6cec2] bg-white px-3.5 py-2 text-sm font-semibold text-[#1a1512] transition-[border-color,transform] duration-150 ease-out hover:border-[#9a5d00] active:scale-[0.97]"
                        >
                            <Plus className="h-4 w-4" /> {hints.length === 0 ? "Ajouter un coup de pouce" : "Ajouter un indice"}
                        </button>
                    )}
                </div>
            </fieldset>

            {/* Correction */}
            <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">Correction</label>
                <MarkdownEditor
                    value={formData.correctionText}
                    onChange={(value) => setFormData({ ...formData, correctionText: value })}
                    placeholder="Écris la correction détaillée."
                    ariaLabel="Correction de l'exercice"
                    minHeight={200}
                />
            </div>

            {/* 📌 Sélection de la difficulté */}
            <fieldset>
                <legend className="mb-2 block text-sm font-medium text-gray-700">Difficulté</legend>
                <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
                    {DIFFICULTY_LEVELS.map((level) => {
                        const active = formData.difficulty === level;
                        return (
                            <label
                                key={level}
                                className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-2xl border px-1 pb-2 pt-2.5 text-center text-xs font-semibold transition-[border-color,background-color,transform] duration-150 ease-out active:scale-[0.97] has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[#ff6a1a] ${
                                    active
                                        ? "border-[#1a1512] bg-white shadow-[0_0_0_1px_#1a1512]"
                                        : "border-[#e6e0d6] bg-[#fdfaf4] hover:border-[#d6cec2]"
                                }`}
                            >
                                <input
                                    type="radio"
                                    name="difficulty"
                                    value={level}
                                    checked={active}
                                    onChange={() => setFormData({ ...formData, difficulty: level })}
                                    className="sr-only"
                                />
                                <DifficultyIcon level={level} size={36} />
                                <span className="leading-tight text-[#1a1512]">{level}</span>
                                <IntensityGauge level={level} />
                            </label>
                        );
                    })}
                </div>
            </fieldset>

            {/* Upload d'image d'exercice via Uploadthing */}
            <label className="block text-sm font-medium text-gray-700">Ajouter une image d&apos;exercice</label>
            <UploadButton
                endpoint="imageUploader"
                onClientUploadComplete={(res) => {
                    if (res && res.length > 0) {
                        const imageUrl = res[0].url;
                        setImagePreview(imageUrl);
                    }
                }}
                onUploadError={(error: Error) => {
                    console.error("Erreur lors de l'upload d'image d'exercice:", error.message);
                }}
            />
            {imagePreview && <Image src={imagePreview} alt="Exercice" width={200} height={100} />}

            {/* Upload d'image de correction via Uploadthing */}
            <label className="block text-sm font-medium text-gray-700">Ajouter une image de correction</label>
            <UploadButton
                endpoint="imageUploader"
                onClientUploadComplete={(res) => {
                    if (res && res.length > 0) {
                        const imageUrl = res[0].url;
                        setCorrectionImagePreview(imageUrl);
                    }
                }}
                onUploadError={(error: Error) => {
                    console.error("Erreur lors de l'upload d'image de correction:", error.message);
                }}
            />
            {correctionImagePreview && <Image src={correctionImagePreview} alt="Correction" width={200} height={100} />}

            <Button type="submit">{exercise ? "Modifier" : "Créer"} l&apos;exercice</Button>
            {loading && <Loader2 className="animate-spin" />}
        </form>
    );
}
