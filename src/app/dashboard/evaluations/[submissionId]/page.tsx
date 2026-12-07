"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import { useSession } from "next-auth/react";
import { useRouter, useParams } from "next/navigation";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import { sharedRemarkPlugins, sharedRehypePlugins } from "@/lib/markdownPlugins";
import { evalFileUrl } from "@/lib/evalFile";
import "katex/dist/katex.min.css";
import {
    ArrowLeft,
    Loader2,
    Send,
    FileText,
    ExternalLink,
    CheckCircle2,
    XCircle,
    X,
    Target,
    Upload,
    RotateCw,
    ChevronLeft,
    ChevronRight,
    Maximize2,
    Plus,
} from "lucide-react";

/** Remarques fréquentes, ajoutées en un clic. */
const FEEDBACK_SNIPPETS = [
    "Très bon travail, continue comme ça !",
    "Bonne méthode, attention aux erreurs de calcul.",
    "Justifie davantage chaque étape de ton raisonnement.",
    "Revois la partie du cours sur ce chapitre avant la prochaine évaluation.",
    "Copie difficile à lire par endroits : soigne l'écriture et la photo.",
];

type CompState = "ok" | "ko" | "none";

/** Compare une réponse d'élève à la réponse attendue (sans tenir compte de la casse, des accents ni des espaces). */
function sameAnswer(given: string | undefined, expected: string, type: string): boolean {
    if (!given) return false;
    if (type === "number") {
        const a = parseFloat(given.replace(",", "."));
        const b = parseFloat(expected.replace(",", "."));
        return !Number.isNaN(a) && !Number.isNaN(b) && Math.abs(a - b) < 1e-9;
    }
    const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase().replace(/\s+/g, " ");
    return norm(given) === norm(expected);
}

const isPdfUrl = (url: string) => /\.pdf(\?|$)/i.test(url);

function Md({ children }: { children: string }) {
    return (
        <div className="prose prose-sm max-w-none text-[var(--dash-text)]">
            <ReactMarkdown remarkPlugins={sharedRemarkPlugins} rehypePlugins={sharedRehypePlugins as any}>
                {children}
            </ReactMarkdown>
        </div>
    );
}

/** Visionneuse de la copie : une page en grand, miniatures, rotation (les photos arrivent souvent de travers). */
function CopyViewer({ files }: { files: string[] }) {
    const [index, setIndex] = useState(0);
    const [rotations, setRotations] = useState<Record<number, number>>({});
    const url = files[index];
    const rotation = rotations[index] || 0;
    const sideways = rotation % 180 !== 0;

    return (
        <section className="overflow-hidden rounded-3xl border border-[var(--dash-border)] bg-white">
            <div className="flex items-center gap-2 border-b border-[var(--dash-border-light)] px-4 py-2.5">
                <p className="text-sm font-semibold">
                    Copie · page {index + 1}/{files.length}
                </p>
                <div className="ml-auto flex items-center">
                    <button type="button" onClick={() => setIndex(Math.max(0, index - 1))} disabled={index === 0} aria-label="Page précédente" className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--dash-text-secondary)] hover:bg-[var(--dash-bg-secondary)] disabled:opacity-30">
                        <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button type="button" onClick={() => setIndex(Math.min(files.length - 1, index + 1))} disabled={index === files.length - 1} aria-label="Page suivante" className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--dash-text-secondary)] hover:bg-[var(--dash-bg-secondary)] disabled:opacity-30">
                        <ChevronRight className="h-4 w-4" />
                    </button>
                    {!isPdfUrl(url) && (
                        <button type="button" onClick={() => setRotations({ ...rotations, [index]: (rotation + 90) % 360 })} title="Tourner la page" aria-label="Tourner la page d'un quart de tour" className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--dash-text-secondary)] hover:bg-[var(--dash-bg-secondary)]">
                            <RotateCw className="h-4 w-4" />
                        </button>
                    )}
                    <a href={evalFileUrl(url)} target="_blank" rel="noopener noreferrer" title="Ouvrir en grand" aria-label="Ouvrir la page en grand dans un nouvel onglet" className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--dash-text-secondary)] hover:bg-[var(--dash-bg-secondary)]">
                        <Maximize2 className="h-4 w-4" />
                    </a>
                </div>
            </div>

            <div className="flex items-center justify-center overflow-hidden bg-[var(--dash-paper)]" style={{ height: "70vh" }}>
                {isPdfUrl(url) ? (
                    <iframe src={evalFileUrl(url)} title={`Page ${index + 1}`} className="h-full w-full" />
                ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                        src={evalFileUrl(url)}
                        alt={`Copie, page ${index + 1}`}
                        className="object-contain transition-transform duration-200 ease-out"
                        style={{
                            transform: `rotate(${rotation}deg)`,
                            // Une page tournée de 90° doit tenir dans la hauteur disponible
                            maxWidth: sideways ? "70vh" : "100%",
                            maxHeight: sideways ? "100%" : "70vh",
                        }}
                    />
                )}
            </div>

            {files.length > 1 && (
                <div className="flex gap-2 overflow-x-auto border-t border-[var(--dash-border-light)] p-2">
                    {files.map((f, i) => (
                        <button
                            key={i}
                            type="button"
                            onClick={() => setIndex(i)}
                            aria-label={`Voir la page ${i + 1}`}
                            aria-current={i === index}
                            className={`relative h-16 w-12 shrink-0 overflow-hidden rounded-lg border-2 transition-[border-color] duration-150 ${i === index ? "border-[var(--dash-ink)]" : "border-transparent opacity-70 hover:opacity-100"}`}
                        >
                            {isPdfUrl(f) ? (
                                <span className="flex h-full w-full items-center justify-center bg-[var(--dash-bg-secondary)]"><FileText className="h-4 w-4 text-[var(--dash-text-tertiary)]" /></span>
                            ) : (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={evalFileUrl(f)} alt="" className="h-full w-full object-cover" />
                            )}
                            <span className="absolute bottom-0 left-0 rounded-tr-md bg-black/60 px-1 text-[10px] font-semibold text-white">{i + 1}</span>
                        </button>
                    ))}
                </div>
            )}
        </section>
    );
}

export default function GradingPage() {
    const { data: session } = useSession();
    const router = useRouter();
    const { submissionId } = useParams<{ submissionId: string }>();
    const token = session?.accessToken;

    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [data, setData] = useState<any>(null);
    const [error, setError] = useState<string | null>(null);

    // Correction
    const [scores, setScores] = useState<Record<number, number>>({});
    const [manualGrade, setManualGrade] = useState<number | null>(null);
    const [feedback, setFeedback] = useState("");
    const [appendDetail, setAppendDetail] = useState(true);
    const [photoLinks, setPhotoLinks] = useState<string[]>([]);
    const [compStates, setCompStates] = useState<Record<string, CompState>>({});
    const [compDetails, setCompDetails] = useState<Record<string, string>>({});

    const fileInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (!token || !submissionId) return;
        fetch(`/api/submissions/${submissionId}`, { headers: { Authorization: `Bearer ${token}` } })
            .then((r) => r.json())
            .then((d) => {
                if (d.error) {
                    setError(d.error);
                    return;
                }
                setData(d);
                if (d.grade) {
                    setManualGrade(d.grade.grade);
                    setFeedback(d.grade.feedback || "");
                    setPhotoLinks(d.grade.photoLinks || []);
                    const states: Record<string, CompState> = {};
                    (d.grade.validatedCompetencies || []).forEach((s: string) => (states[s] = "ok"));
                    (d.grade.invalidatedCompetencies || []).forEach((s: string) => (states[s] = "ko"));
                    setCompStates(states);
                } else {
                    // Pré-correction automatique des questions fermées (QCM, nombre) qui ont une réponse attendue
                    const ev = d.submission.evaluationId;
                    if (d.submission.type === "form" && ev?.questions) {
                        const auto: Record<number, number> = {};
                        [...ev.questions]
                            .sort((a: any, b: any) => (a.order || 0) - (b.order || 0))
                            .forEach((q: any, idx: number) => {
                                if (!q.correctAnswer || !["multiple_choice", "number"].includes(q.questionType)) return;
                                const given = d.submission.answers?.find((a: any) => a.questionIndex === idx)?.answer;
                                auto[idx] = sameAnswer(given, q.correctAnswer, q.questionType) ? q.points || 0 : 0;
                            });
                        setScores(auto);
                    }
                }
            })
            .catch(() => setError("Erreur de chargement."))
            .finally(() => setLoading(false));
    }, [token, submissionId]);

    // Codes de compétences → descriptions lisibles
    useEffect(() => {
        const skills: string[] = data?.submission?.evaluationId?.linkedCompetencies || [];
        if (!skills.length || !token) return;
        fetch(`/api/competencies/by-skills?skills=${encodeURIComponent(skills.join(","))}`, {
            headers: { Authorization: `Bearer ${token}` },
        })
            .then((r) => r.json())
            .then((d) => {
                const map: Record<string, string> = {};
                (d.competencies || []).forEach((c: any) => {
                    if (c?.skillId && c?.description) map[c.skillId] = c.description;
                });
                setCompDetails(map);
            })
            .catch(() => {});
    }, [data, token]);

    const submission = data?.submission;
    const evaluation = submission?.evaluationId;

    // Barème : questions du formulaire, ou exercices du sujet PDF
    const items = useMemo<{ label: string; max: number }[]>(() => {
        if (!evaluation) return [];
        if (submission.type === "form" && evaluation.questions) {
            return [...evaluation.questions]
                .sort((a: any, b: any) => (a.order || 0) - (b.order || 0))
                .map((q: any, i: number) => ({ label: `Question ${i + 1}`, max: q.points || 0 }));
        }
        return (evaluation.pdfExercises || []).map((ex: any, i: number) => ({ label: `Exercice ${i + 1}`, max: ex.points || 0 }));
    }, [evaluation, submission?.type]);

    const totalMax = items.reduce((s, it) => s + it.max, 0);
    const hasScale = items.length > 0 && totalMax > 0;
    const earned = items.reduce((s, _, i) => s + (scores[i] ?? 0), 0);
    const unscored = items.filter((it, i) => it.max > 0 && scores[i] === undefined).length;
    // Note /20 calculée depuis le barème, arrondie au demi-point
    const computedGrade = hasScale ? Math.round((earned / totalMax) * 20 * 2) / 2 : 0;
    const grade = manualGrade ?? computedGrade;

    if (loading) {
        return (
            <div className="flex items-center justify-center py-20">
                <Loader2 className="h-8 w-8 animate-spin text-[var(--dash-accent)]" />
            </div>
        );
    }
    if (!data) {
        return <div className="p-6 text-center text-[var(--dash-danger)]">{error || "Copie introuvable."}</div>;
    }

    const { draw } = data;
    const student = submission.userId;
    const isGraded = submission.status === "graded";
    const competencies: string[] = evaluation?.linkedCompetencies || [];
    const questions: any[] = evaluation?.questions ? [...evaluation.questions].sort((a: any, b: any) => (a.order || 0) - (b.order || 0)) : [];
    const files: string[] = submission.submittedFiles?.length
        ? submission.submittedFiles
        : submission.submittedPdfUrl
          ? [submission.submittedPdfUrl]
          : [];

    const setScore = (i: number, value: number | undefined) => {
        const next = { ...scores };
        if (value === undefined || Number.isNaN(value)) delete next[i];
        else next[i] = Math.max(0, Math.min(items[i].max, value));
        setScores(next);
    };

    const addSnippet = (s: string) => setFeedback((f) => (f.trim() ? `${f.trim()}\n${s}` : s));

    const handlePhotoUpload = async (fileList: FileList) => {
        if (!token || uploading) return;
        const remaining = 10 - photoLinks.length;
        if (remaining <= 0) {
            setError("10 photos maximum.");
            return;
        }
        setUploading(true);
        setError(null);
        try {
            const formData = new FormData();
            Array.from(fileList).slice(0, remaining).forEach((f) => formData.append("files", f));
            const res = await fetch("/api/evaluations/upload?context=correction", {
                method: "POST",
                headers: { Authorization: `Bearer ${token}` },
                body: formData,
            });
            const result = await res.json();
            if (!res.ok) setError(result.error || "Erreur d'envoi.");
            else setPhotoLinks((prev) => [...prev, ...result.urls]);
        } catch {
            setError("Erreur réseau pendant l'envoi.");
        } finally {
            setUploading(false);
        }
    };

    const handleSubmit = async () => {
        if (!token || submitting) return;
        const warn = unscored > 0 ? `\n\n⚠ ${unscored} ${submission.type === "form" ? "question" : "exercice"}${unscored > 1 ? "s" : ""} sans points (compté${unscored > 1 ? "s" : ""} 0).` : "";
        if (!confirm(`Valider ${grade}/20 pour ${student?.username || "cet élève"} ?\nUne correction validée ne peut plus être modifiée.${warn}`)) return;

        setSubmitting(true);
        setError(null);

        // Détail des points ajouté aux remarques, pour que l'élève comprenne sa note
        let finalFeedback = feedback.trim();
        if (appendDetail && hasScale) {
            const detail = items.map((it, i) => `${it.label} : ${scores[i] ?? 0}/${it.max}`).join("\n");
            finalFeedback = `${finalFeedback}${finalFeedback ? "\n\n" : ""}Détail des points :\n${detail}`;
        }

        try {
            const res = await fetch(`/api/submissions/${submissionId}/grade`, {
                method: "POST",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
                body: JSON.stringify({
                    grade,
                    feedback: finalFeedback,
                    photoLinks,
                    validatedCompetencies: competencies.filter((s) => compStates[s] === "ok"),
                    invalidatedCompetencies: competencies.filter((s) => compStates[s] === "ko"),
                }),
            });
            const result = await res.json();
            if (!res.ok) {
                setError(result.error || "Erreur de correction.");
                setSubmitting(false);
                return;
            }

            // Enchaîner sur la copie suivante en attente, s'il y en a une
            const next = await fetch(`/api/submissions?status=pending_review&sort=oldest&limit=2`, {
                headers: { Authorization: `Bearer ${token}` },
            })
                .then((r) => (r.ok ? r.json() : null))
                .catch(() => null);
            const nextSub = next?.submissions?.find((s: any) => s._id !== submissionId);
            router.push(nextSub ? `/dashboard/evaluations/${nextSub._id}` : "/dashboard/evaluations");
        } catch {
            setError("Erreur réseau.");
            setSubmitting(false);
        }
    };

    const gradeColor = grade >= 14 ? "text-[#2c7a1c]" : grade >= 10 ? "text-[var(--dash-warning)]" : "text-[var(--dash-danger)]";

    return (
        <div className="space-y-5 pb-12">
            {/* En-tête */}
            <div className="flex flex-wrap items-center gap-3">
                <Link href="/dashboard/evaluations" className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-sm font-medium text-[var(--dash-text-secondary)] hover:bg-[var(--dash-bg-secondary)] hover:text-[var(--dash-text)]">
                    <ArrowLeft className="h-4 w-4" /> Corrections
                </Link>
                <div className="min-w-0 flex-1">
                    <h1 className="truncate font-[family-name:var(--dash-font-display)] text-2xl">
                        {student?.username || "Élève"} <span className="text-[var(--dash-text-tertiary)]">· {evaluation?.title}</span>
                    </h1>
                    <p className="text-xs text-[var(--dash-text-tertiary)]">
                        {submission.courseId?.title} · {draw?.trimester} {draw?.schoolYear} · rendue le{" "}
                        {new Date(submission.submittedAt).toLocaleDateString("fr-FR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })} · {Math.round(submission.timeSpent / 60)} min de composition
                    </p>
                </div>
                {evaluation?.pdfUrl && (
                    <a href={evalFileUrl(evaluation.pdfUrl)} target="_blank" rel="noopener noreferrer" className="dash-button dash-button-secondary dash-button-sm">
                        <ExternalLink className="h-4 w-4" /> Ouvrir le sujet
                    </a>
                )}
            </div>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
                {/* ===== La copie ===== */}
                <div className="min-w-0 space-y-4">
                    {files.length > 0 && <CopyViewer files={files} />}

                    {/* Réponses du formulaire, avec la réponse attendue */}
                    {submission.type === "form" && questions.length > 0 && (
                        <section className="space-y-2">
                            {questions.map((q: any, idx: number) => {
                                const given = submission.answers?.find((a: any) => a.questionIndex === idx)?.answer;
                                const checkable = !!q.correctAnswer && ["multiple_choice", "number"].includes(q.questionType);
                                const right = checkable && sameAnswer(given, q.correctAnswer, q.questionType);
                                return (
                                    <div key={idx} className="rounded-2xl border border-[var(--dash-border)] bg-white p-4">
                                        <div className="mb-2 flex items-start gap-3">
                                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--dash-bg-secondary)] font-[family-name:var(--dash-font-display)] text-sm">{idx + 1}</span>
                                            <div className="min-w-0 flex-1"><Md>{q.questionText}</Md></div>
                                            <span className="shrink-0 text-xs text-[var(--dash-text-tertiary)]">{q.points} pt{q.points > 1 ? "s" : ""}</span>
                                        </div>
                                        <div className="ml-10 space-y-1.5">
                                            <p className={`whitespace-pre-wrap rounded-xl px-3 py-2 text-sm ${checkable ? (right ? "bg-[#eaf7e4]" : "bg-[var(--dash-danger-light)]") : "bg-[var(--dash-bg-secondary)]"}`}>
                                                {checkable && (right ? <CheckCircle2 className="mr-1.5 inline h-4 w-4 text-[#2c7a1c]" /> : <XCircle className="mr-1.5 inline h-4 w-4 text-[var(--dash-danger)]" />)}
                                                {given || <span className="italic text-[var(--dash-text-tertiary)]">Pas de réponse</span>}
                                            </p>
                                            {q.correctAnswer && !right && (
                                                <p className="text-xs text-[var(--dash-text-secondary)]">
                                                    Attendu : <span className="font-semibold text-[#2c7a1c]">{q.correctAnswer}</span>
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </section>
                    )}

                    {/* Réponses en ligne d'un PDF hybride */}
                    {submission.type === "pdf" && submission.answers?.length > 0 && (
                        <section className="space-y-2">
                            {[...submission.answers]
                                .sort((a: any, b: any) => (a.questionIndex || 0) - (b.questionIndex || 0))
                                .map((a: any) => {
                                    const enonce = evaluation?.pdfExercises?.[a.questionIndex]?.enonce;
                                    return (
                                        <div key={a.questionIndex} className="rounded-2xl border border-[var(--dash-border)] bg-white p-4">
                                            <p className="mb-2 text-sm font-semibold">Exercice {a.questionIndex + 1}</p>
                                            {enonce && (
                                                <details className="mb-2 text-xs text-[var(--dash-text-secondary)]">
                                                    <summary className="cursor-pointer">Énoncé</summary>
                                                    <div className="mt-1"><Md>{enonce}</Md></div>
                                                </details>
                                            )}
                                            <p className="whitespace-pre-wrap rounded-xl bg-[var(--dash-bg-secondary)] px-3 py-2 text-sm">
                                                {a.answer || <span className="italic text-[var(--dash-text-tertiary)]">Pas de réponse</span>}
                                            </p>
                                        </div>
                                    );
                                })}
                        </section>
                    )}

                    {files.length === 0 && !submission.answers?.length && (
                        <div className="dash-empty rounded-3xl border border-[var(--dash-border)] bg-white">
                            <p className="dash-empty-title">Copie vide</p>
                            <p className="dash-empty-text">L&apos;élève n&apos;a envoyé ni photo ni réponse.</p>
                        </div>
                    )}
                </div>

                {/* ===== Panneau de correction (reste visible en faisant défiler la copie) ===== */}
                <aside className="space-y-4 lg:sticky lg:top-4 lg:max-h-[calc(100vh-7rem)] lg:self-start lg:overflow-y-auto">
                    {/* Note */}
                    <section className="rounded-3xl border border-[var(--dash-border)] bg-white p-4">
                        <div className="flex items-end justify-between gap-3">
                            <div>
                                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--dash-text-tertiary)]">Note</p>
                                <p className={`font-[family-name:var(--dash-font-display)] text-5xl tabular-nums leading-none ${gradeColor}`}>
                                    {grade}<span className="text-2xl text-[var(--dash-text-tertiary)]">/20</span>
                                </p>
                            </div>
                            {hasScale && !isGraded && (
                                <p className="text-right text-xs text-[var(--dash-text-tertiary)]">
                                    {earned}/{totalMax} pts
                                    <br />
                                    {manualGrade === null ? "calculée depuis le barème" : (
                                        <button type="button" onClick={() => setManualGrade(null)} className="font-medium text-[var(--dash-accent-hover)] hover:underline">
                                            revenir au barème ({computedGrade})
                                        </button>
                                    )}
                                </p>
                            )}
                        </div>
                        {!isGraded && (
                            <input
                                type="range"
                                min={0}
                                max={20}
                                step={0.5}
                                value={grade}
                                onChange={(e) => setManualGrade(parseFloat(e.target.value))}
                                aria-label="Ajuster la note sur 20"
                                className="mt-3 w-full accent-[var(--dash-accent)]"
                            />
                        )}
                    </section>

                    {/* Barème */}
                    {hasScale && !isGraded && (
                        <section className="rounded-3xl border border-[var(--dash-border)] bg-white p-4">
                            <p className="mb-1 text-sm font-semibold">Barème</p>
                            <p className="mb-3 text-xs text-[var(--dash-text-tertiary)]">
                                {submission.type === "form" ? "Les QCM et réponses numériques sont pré-corrigés : vérifie et ajuste." : "Donne les points de chaque exercice, la note se calcule toute seule."}
                            </p>
                            <ul className="space-y-1.5">
                                {items.map((it, i) => {
                                    const v = scores[i];
                                    return (
                                        <li key={i} className="flex items-center gap-2">
                                            <span className="w-24 shrink-0 text-sm">{it.label}</span>
                                            <div className="flex gap-1">
                                                {[0, it.max / 2, it.max].map((preset, k) => (
                                                    <button
                                                        key={k}
                                                        type="button"
                                                        onClick={() => setScore(i, preset)}
                                                        className={`h-7 min-w-8 rounded-full px-2 text-xs font-semibold tabular-nums transition-[background-color,color,transform] duration-150 active:scale-[0.94] ${
                                                            v === preset
                                                                ? "bg-[var(--dash-ink)] text-[var(--dash-on-ink)]"
                                                                : "bg-[var(--dash-bg-secondary)] text-[var(--dash-text-secondary)] hover:bg-[var(--dash-bg-hover)]"
                                                        }`}
                                                    >
                                                        {k === 1 ? "½" : preset}
                                                    </button>
                                                ))}
                                            </div>
                                            <label className="ml-auto flex items-center gap-1 text-xs text-[var(--dash-text-tertiary)]">
                                                <input
                                                    type="number"
                                                    min={0}
                                                    max={it.max}
                                                    step={0.25}
                                                    value={v ?? ""}
                                                    placeholder="–"
                                                    onChange={(e) => setScore(i, e.target.value === "" ? undefined : parseFloat(e.target.value))}
                                                    aria-label={`Points ${it.label}`}
                                                    className="h-7 w-14 rounded-lg border border-[var(--dash-border)] text-center text-sm tabular-nums text-[var(--dash-text)] outline-none focus:border-[var(--dash-accent)]"
                                                />
                                                /{it.max}
                                            </label>
                                        </li>
                                    );
                                })}
                            </ul>
                            {unscored > 0 && (
                                <p className="mt-2 text-xs text-[var(--dash-warning)]">
                                    {unscored} sans points pour l&apos;instant (compté{unscored > 1 ? "s" : ""} 0).
                                </p>
                            )}
                        </section>
                    )}

                    {/* Remarques */}
                    <section className="rounded-3xl border border-[var(--dash-border)] bg-white p-4">
                        <label htmlFor="feedback" className="mb-1.5 block text-sm font-semibold">Remarques pour l&apos;élève</label>
                        <textarea
                            id="feedback"
                            value={feedback}
                            onChange={(e) => setFeedback(e.target.value)}
                            disabled={isGraded}
                            rows={4}
                            className="w-full resize-y rounded-xl border border-[var(--dash-border)] px-3 py-2 text-sm outline-none focus:border-[var(--dash-accent)] disabled:bg-[var(--dash-bg-secondary)]"
                            placeholder="Ce qui est réussi, ce qui reste à travailler…"
                        />
                        {!isGraded && (
                            <>
                                <div className="mt-2 flex flex-wrap gap-1.5">
                                    {FEEDBACK_SNIPPETS.map((s) => (
                                        <button key={s} type="button" onClick={() => addSnippet(s)} className="inline-flex items-center gap-1 rounded-full border border-dashed border-[var(--dash-border-hover)] px-2.5 py-1 text-left text-xs text-[var(--dash-text-secondary)] transition-[border-color,color,transform] duration-150 hover:border-[var(--dash-ink)] hover:text-[var(--dash-text)] active:scale-[0.97]">
                                            <Plus className="h-3 w-3 shrink-0" /> {s}
                                        </button>
                                    ))}
                                </div>
                                {hasScale && (
                                    <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs text-[var(--dash-text-secondary)]">
                                        <input type="checkbox" checked={appendDetail} onChange={(e) => setAppendDetail(e.target.checked)} className="h-4 w-4 accent-[var(--dash-accent)]" />
                                        Ajouter le détail des points aux remarques
                                    </label>
                                )}
                            </>
                        )}

                        {/* Photos de correction */}
                        <div className="mt-4">
                            <p className="mb-1.5 text-sm font-semibold">Copie annotée <span className="font-normal text-[var(--dash-text-tertiary)]">facultatif</span></p>
                            {photoLinks.length > 0 && (
                                <div className="mb-2 grid grid-cols-4 gap-1.5">
                                    {photoLinks.map((url, i) => (
                                        <div key={i} className="relative overflow-hidden rounded-lg border border-[var(--dash-border)]">
                                            {isPdfUrl(url) ? (
                                                <div className="flex h-14 items-center justify-center bg-[var(--dash-bg-secondary)]"><FileText className="h-4 w-4 text-[var(--dash-text-tertiary)]" /></div>
                                            ) : (
                                                // eslint-disable-next-line @next/next/no-img-element
                                                <img src={evalFileUrl(url)} alt={`Correction ${i + 1}`} className="h-14 w-full object-cover" />
                                            )}
                                            {!isGraded && (
                                                <button type="button" onClick={() => setPhotoLinks(photoLinks.filter((_, j) => j !== i))} aria-label="Retirer cette photo" className="absolute right-0.5 top-0.5 rounded-full bg-black/60 p-0.5 text-white hover:bg-[var(--dash-danger)]">
                                                    <X className="h-3 w-3" />
                                                </button>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}
                            {!isGraded && (
                                <>
                                    <input ref={fileInputRef} type="file" multiple accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(e) => e.target.files && handlePhotoUpload(e.target.files)} className="hidden" />
                                    <button type="button" onClick={() => fileInputRef.current?.click()} disabled={uploading} className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-[var(--dash-border-hover)] px-3 py-1.5 text-xs font-medium text-[var(--dash-text-secondary)] hover:border-[var(--dash-ink)] hover:text-[var(--dash-text)] disabled:opacity-50">
                                        {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                                        Ajouter des photos ({photoLinks.length}/10)
                                    </button>
                                </>
                            )}
                        </div>
                    </section>

                    {/* Compétences : trois choix explicites par compétence */}
                    {competencies.length > 0 && (
                        <section className="rounded-3xl border border-[var(--dash-border)] bg-white p-4">
                            <p className="mb-3 flex items-center gap-2 text-sm font-semibold">
                                <Target className="h-4 w-4 text-[var(--dash-accent)]" /> Compétences
                            </p>
                            <ul className="space-y-3">
                                {competencies.map((skillId) => {
                                    const state = compStates[skillId] ?? "none";
                                    return (
                                        <li key={skillId}>
                                            <p className="text-sm leading-snug">{compDetails[skillId] || skillId}</p>
                                            <div className="mt-1.5 grid grid-cols-3 gap-1 rounded-full bg-[var(--dash-bg-secondary)] p-0.5" role="radiogroup" aria-label={compDetails[skillId] || skillId}>
                                                {([
                                                    ["ok", "Acquise", "bg-[#3f8a1f] text-white"],
                                                    ["ko", "Non acquise", "bg-[var(--dash-danger)] text-white"],
                                                    ["none", "Pas évaluée", "bg-white text-[var(--dash-text)] shadow-sm"],
                                                ] as const).map(([value, label, activeClass]) => (
                                                    <button
                                                        key={value}
                                                        type="button"
                                                        role="radio"
                                                        aria-checked={state === value}
                                                        disabled={isGraded}
                                                        onClick={() => setCompStates({ ...compStates, [skillId]: value })}
                                                        className={`rounded-full py-1 text-xs font-semibold transition-[background-color,color] duration-150 ${state === value ? activeClass : "text-[var(--dash-text-tertiary)] enabled:hover:text-[var(--dash-text)]"}`}
                                                    >
                                                        {label}
                                                    </button>
                                                ))}
                                            </div>
                                        </li>
                                    );
                                })}
                            </ul>
                        </section>
                    )}

                    {error && (
                        <p className="rounded-2xl border border-[var(--dash-danger)] bg-[var(--dash-danger-light)] p-3 text-sm text-[var(--dash-danger)]">{error}</p>
                    )}

                    {isGraded ? (
                        <p className="flex items-center gap-2 rounded-2xl bg-[#eaf7e4] p-4 text-sm font-medium text-[#2c7a1c]">
                            <CheckCircle2 className="h-5 w-5" />
                            Corrigée{data.grade?.evaluatorId?.username ? ` par ${data.grade.evaluatorId.username}` : ""} : {submission.grade}/20
                        </p>
                    ) : (
                        // Collé en bas de la colonne : visible même quand le barème et les compétences dépassent l'écran
                        <div className="sticky bottom-0 bg-gradient-to-t from-[var(--dash-paper)] from-70% to-transparent pb-1 pt-4">
                            <button
                                type="button"
                                onClick={handleSubmit}
                                disabled={submitting || uploading}
                                className="dash-button dash-button-primary w-full active:scale-[0.98] disabled:opacity-50"
                            >
                                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                                {submitting ? "Envoi…" : `Valider ${grade}/20 et passer à la suivante`}
                            </button>
                        </div>
                    )}
                </aside>
            </div>
        </div>
    );
}
