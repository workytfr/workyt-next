"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useSession } from "next-auth/react";
import { useRouter, useParams } from "next/navigation";
import { evalFileUrl } from "@/lib/evalFile";
import EvaluationIntro from "@/app/evaluation/_components/EvaluationIntro";
import Mascot from "@/components/ui/Mascot";
import ReactMarkdown from "react-markdown";
import { sharedRemarkPlugins, sharedRehypePlugins } from "@/lib/markdownPlugins";
import { difficultyConfig, difficultyBadge } from "@/lib/difficulty";
import "katex/dist/katex.min.css";
import {
    Clock,
    Send,
    Loader2,
    AlertTriangle,
    FileText,
    CheckCircle2,
    ExternalLink,
    Camera,
    X,
    Upload,
    ImageIcon,
    ChevronLeft,
    ChevronRight,
    Eye,
    EyeOff,
    Save,
} from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export default function EvaluationPage() {
    const { data: session } = useSession();
    const router = useRouter();
    const { drawId } = useParams<{ drawId: string }>();

    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [draw, setDraw] = useState<any>(null);
    const [evaluation, setEvaluation] = useState<any>(null);
    const [timeLeft, setTimeLeft] = useState(0);
    const [isExpired, setIsExpired] = useState(false);
    const [submitted, setSubmitted] = useState(false);
    const [showIntro, setShowIntro] = useState(true);

    // Ne pas réafficher l'intro après un rafraîchissement de page (le chrono, lui, continue).
    useEffect(() => {
        if (!drawId) return;
        if (typeof window !== "undefined" && sessionStorage.getItem(`eval-intro-seen-${drawId}`)) {
            setShowIntro(false);
        }
    }, [drawId]);

    const dismissIntro = useCallback(() => {
        if (typeof window !== "undefined" && drawId) {
            sessionStorage.setItem(`eval-intro-seen-${drawId}`, "1");
        }
        setShowIntro(false);
    }, [drawId]);

    // Form answers (formulaire OU PDF hybride répondu en ligne)
    const [answers, setAnswers] = useState<Record<number, string>>({});
    // Mode de rendu pour un PDF hybride : réponse en ligne ou photos
    const [answerMode, setAnswerMode] = useState<"online" | "photo">("photo");

    // Photos de copie (URLs R2 apres upload)
    const [uploadedFiles, setUploadedFiles] = useState<string[]>([]);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const cameraInputRef = useRef<HTMLInputElement>(null);
    const dropZoneRef = useRef<HTMLDivElement>(null);
    const [isDragging, setIsDragging] = useState(false);

    const deadlineRef = useRef<number>(0);

    // Récapitulatif avant envoi, sujet affiché dans la page, dernière sauvegarde du brouillon
    const [reviewOpen, setReviewOpen] = useState(false);
    const [showSubject, setShowSubject] = useState(false);
    const draftKey = `eval-draft-${drawId}`;

    // Fetch draw data
    useEffect(() => {
        if (!session?.accessToken || !drawId) return;

        fetch(`/api/evaluations/draws/${drawId}`, {
            headers: { Authorization: `Bearer ${session.accessToken}` },
        })
            .then((r) => r.json())
            .then((data) => {
                if (data.error) {
                    setError(data.error);
                } else {
                    setDraw(data.draw);
                    setEvaluation(data.evaluation);
                    deadlineRef.current = new Date(data.draw.mustSubmitBefore).getTime();
                    // Temps restant affiché tout de suite (sinon « 00:00 » en rouge pendant la première seconde)
                    setTimeLeft(Math.max(0, deadlineRef.current - Date.now()));

                    if (data.draw.status === 'submitted' || data.draw.status === 'timeout') {
                        setSubmitted(true);
                    }
                    if (data.draw.isExpired) {
                        setIsExpired(true);
                    }
                    // Brouillon sauvegardé sur cet appareil (page rechargée, onglet fermé par erreur…)
                    try {
                        const draft = JSON.parse(localStorage.getItem(`eval-draft-${drawId}`) || "null");
                        if (draft) {
                            if (draft.answers) setAnswers(draft.answers);
                            if (Array.isArray(draft.files)) setUploadedFiles(draft.files);
                            if (draft.mode === "online" || draft.mode === "photo") setAnswerMode(draft.mode);
                        }
                    } catch {
                        /* stockage indisponible : on continue sans brouillon */
                    }
                }
            })
            .catch(() => setError("Erreur de chargement."))
            .finally(() => setLoading(false));
    }, [session?.accessToken, drawId]);

    // Timer
    useEffect(() => {
        if (!deadlineRef.current || submitted || isExpired) return;

        const interval = setInterval(() => {
            const remaining = deadlineRef.current - Date.now();
            if (remaining <= 0) {
                setTimeLeft(0);
                setIsExpired(true);
                clearInterval(interval);
            } else {
                setTimeLeft(remaining);
            }
        }, 1000);

        return () => clearInterval(interval);
    }, [submitted, isExpired, draw]);

    // Beforeunload warning
    useEffect(() => {
        if (submitted || isExpired) return;
        const handler = (e: BeforeUnloadEvent) => {
            e.preventDefault();
        };
        window.addEventListener("beforeunload", handler);
        return () => window.removeEventListener("beforeunload", handler);
    }, [submitted, isExpired]);

    // Sauvegarde automatique du brouillon à chaque changement (réponses, photos, mode)
    useEffect(() => {
        if (loading || submitted) return;
        const hasContent = Object.values(answers).some((v) => v?.trim()) || uploadedFiles.length > 0;
        if (!hasContent) return;
        try {
            localStorage.setItem(draftKey, JSON.stringify({ answers, files: uploadedFiles, mode: answerMode }));
        } catch {
            /* stockage plein ou bloqué */
        }
    }, [answers, uploadedFiles, answerMode, loading, submitted, draftKey]);

    // Upload de fichiers vers R2
    const handleFileUpload = useCallback(async (files: FileList | File[]) => {
        if (!session?.accessToken || uploading) return;

        const fileArray = Array.from(files);
        const remaining = 5 - uploadedFiles.length;
        if (remaining <= 0) {
            setError("Maximum 5 fichiers.");
            return;
        }
        const toUpload = fileArray.slice(0, remaining);

        // Validation cote client
        const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'application/pdf'];
        for (const f of toUpload) {
            if (!allowed.includes(f.type)) {
                setError(`Type non autorisé : ${f.name}. Acceptés : JPEG, PNG, WebP, HEIC, PDF.`);
                return;
            }
            if (f.size > 10 * 1024 * 1024) {
                setError(`${f.name} est trop lourd (max 10 Mo).`);
                return;
            }
        }

        setUploading(true);
        setError(null);

        try {
            const formData = new FormData();
            toUpload.forEach((f) => formData.append('files', f));

            const res = await fetch('/api/evaluations/upload?context=submission', {
                method: 'POST',
                headers: { Authorization: `Bearer ${session.accessToken}` },
                body: formData,
            });

            const data = await res.json();
            if (!res.ok) {
                setError(data.error || "Erreur upload.");
                return;
            }

            setUploadedFiles((prev) => [...prev, ...data.urls]);
        } catch {
            setError("Erreur réseau lors de l'upload.");
        } finally {
            setUploading(false);
        }
    }, [session?.accessToken, uploading, uploadedFiles.length]);

    const removeFile = (index: number) => {
        setUploadedFiles((prev) => prev.filter((_, i) => i !== index));
    };

    // Réordonner les pages (l'ordre = ordre de la copie envoyée au correcteur).
    const moveFile = (index: number, dir: -1 | 1) => {
        setUploadedFiles((prev) => {
            const j = index + dir;
            if (j < 0 || j >= prev.length) return prev;
            const next = [...prev];
            [next[index], next[j]] = [next[j], next[index]];
            return next;
        });
    };

    // Drag & drop handlers
    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(true);
    };
    const handleDragLeave = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
    };
    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
        if (e.dataTransfer.files.length) {
            handleFileUpload(e.dataTransfer.files);
        }
    };

    const token = session?.accessToken;
    const handleSubmit = useCallback(async () => {
        if (!token || !drawId || submitting) return;

        setSubmitting(true);
        setError(null);

        try {
            const body: any = { submittedFiles: uploadedFiles };

            // Réponses tapées (formulaire OU PDF hybride répondu en ligne)
            const typed = Object.entries(answers)
                .filter(([, v]) => typeof v === "string" && v.trim().length > 0)
                .map(([idx, answer]) => ({ questionIndex: parseInt(idx), answer }));
            if (typed.length > 0) {
                body.answers = typed;
            }

            const res = await fetch(`/api/evaluations/draws/${drawId}/submit`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify(body),
            });

            const data = await res.json();
            if (!res.ok) {
                setError(data.error || "Erreur de soumission.");
                setSubmitting(false);
                return;
            }

            setReviewOpen(false);
            setSubmitted(true);
            try {
                localStorage.removeItem(draftKey);
            } catch {
                /* rien */
            }
            setTimeout(() => {
                router.push(`/evaluation/result/${data.submission._id}`);
            }, 2000);
        } catch {
            setError("Erreur réseau.");
            setSubmitting(false);
        }
    }, [token, drawId, answers, uploadedFiles, submitting, router, draftKey]);

    if (loading) {
        return (
            <div className="flex items-center justify-center py-20">
                <Loader2 className="w-8 h-8 animate-spin text-orange-500" />
            </div>
        );
    }

    if (error && !draw) {
        return (
            <div className="text-center py-20">
                <AlertTriangle className="w-12 h-12 text-red-400 mx-auto mb-4" />
                <p className="text-red-600">{error}</p>
            </div>
        );
    }

    if (submitted) {
        return (
            <div className="flex flex-col items-center py-20">
                <CheckCircle2 className="w-16 h-16 text-emerald-500 mb-4" />
                <h2 className="text-xl font-bold text-gray-900 mb-2">Évaluation soumise !</h2>
                <p className="text-gray-500 mb-6">Un correcteur la notera bientôt. Redirection...</p>
                <Mascot name="foxy" emotion="amoureux" message="Bravo, ta copie est bien envoyée ! Fier de toi 🎉" />
            </div>
        );
    }

    if (isExpired) {
        return (
            <div className="flex flex-col items-center py-20">
                <Clock className="w-16 h-16 text-red-400 mb-4" />
                <h2 className="text-xl font-bold text-gray-900 mb-2">Temps écoulé</h2>
                <p className="text-gray-500 mb-6">
                    Le temps imparti est dépassé. Note automatique : 0/20.
                </p>
                <Mascot name="foxy" emotion="triste" message="Oh non, le temps est écoulé… On se rattrape au prochain tirage 💪" />
                <button
                    onClick={() => router.push("/")}
                    className="mt-6 text-sm text-orange-600 hover:text-orange-700 font-medium"
                >
                    Retour à l&apos;accueil
                </button>
            </div>
        );
    }

    // Écran d'introduction animé (process + timing) avant de composer
    if (showIntro && evaluation) {
        return (
            <EvaluationIntro
                evaluation={evaluation}
                timeLeftMs={timeLeft || (deadlineRef.current ? deadlineRef.current - Date.now() : 0)}
                onStart={dismissIntro}
            />
        );
    }

    // Timer display
    const minutes = Math.floor(timeLeft / 60000);
    const seconds = Math.floor((timeLeft % 60000) / 1000);
    const isLow = timeLeft < 5 * 60 * 1000;
    const isCritical = timeLeft < 60 * 1000;

    // PDF hybride : l'élève peut répondre en ligne (champ par exo) ou joindre des photos.
    const pdfExercises: { enonce: string; points: number; difficulty?: string }[] = evaluation?.pdfExercises ?? [];
    const hasOnlineOption = evaluation?.type === "pdf" && pdfExercises.length > 0;

    // Phase « dépôt » : les dernières depositMinutes sont réservées au scan + envoi.
    const depositMin = evaluation?.depositMinutes ?? 10;
    const compositionEndMs = deadlineRef.current - depositMin * 60_000;
    const inDeposit = depositMin > 0 && Date.now() >= compositionEndMs && timeLeft > 0;

    // Progression : questions (ou exercices en ligne) déjà répondus
    const answerable = evaluation.type === "form"
        ? (evaluation.questions?.length ?? 0)
        : hasOnlineOption && answerMode === "online" ? pdfExercises.length : 0;
    const answeredIdx = Array.from({ length: answerable }, (_, i) => i).filter((i) => answers[i]?.trim());
    const missingIdx = Array.from({ length: answerable }, (_, i) => i).filter((i) => !answers[i]?.trim());
    const photoMode = evaluation.type === "pdf" && (!hasOnlineOption || answerMode === "photo");
    // Même règle que le serveur : une copie PDF a besoin d'au moins une photo ou d'une réponse en ligne
    const blocker =
        evaluation.type === "pdf" && uploadedFiles.length === 0 && answeredIdx.length === 0
            ? photoMode
                ? "Ajoute au moins une photo de ta copie."
                : "Réponds à au moins un exercice."
            : evaluation.type === "form" && answeredIdx.length === 0
              ? "Réponds à au moins une question."
              : null;
    const goTo = (i: number) => {
        setReviewOpen(false);
        document.getElementById(`q-${i}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    };

    return (
        <div>
            {/* Timer bar */}
            <div className={`sticky top-0 z-10 py-3 px-4 rounded-xl mb-6 flex items-center justify-between ${
                isCritical ? "bg-red-100 border border-red-300" :
                isLow ? "bg-amber-100 border border-amber-300" :
                inDeposit ? "bg-indigo-50 border border-indigo-200" :
                "bg-white border border-gray-200"
            }`}>
                <div>
                    <h1 className="font-semibold text-gray-800 text-sm">{evaluation.title}</h1>
                    {inDeposit ? (
                        <p className="text-xs font-medium text-indigo-600">
                            ⏱ Phase de dépôt — scanne et envoie tes copies maintenant
                        </p>
                    ) : (
                        <p className="text-xs text-gray-500">
                            Composition &middot; {evaluation.duration} min
                            {depositMin > 0 && <> · +{depositMin} min de dépôt</>}
                        </p>
                    )}
                </div>
                <div className="ml-auto mr-4 hidden text-right text-xs text-gray-500 sm:block">
                    {answerable > 0 && (
                        <p className="font-semibold text-gray-700">
                            {answeredIdx.length}/{answerable} réponse{answerable > 1 ? "s" : ""}
                        </p>
                    )}
                    {photoMode && (
                        <p className="font-semibold text-gray-700">
                            {uploadedFiles.length} photo{uploadedFiles.length > 1 ? "s" : ""}
                        </p>
                    )}
                    {(answeredIdx.length > 0 || uploadedFiles.length > 0) && (
                        <p className="inline-flex items-center gap-1 text-gray-400">
                            <Save className="h-3 w-3" /> Brouillon gardé sur cet appareil
                        </p>
                    )}
                </div>
                <div className={`flex items-center gap-2 font-mono text-lg font-bold ${
                    isCritical ? "text-red-600" : isLow ? "text-amber-600" : inDeposit ? "text-indigo-600" : "text-gray-700"
                }`}>
                    <Clock className="w-4 h-4" />
                    {String(minutes).padStart(2, "0")}:{String(seconds).padStart(2, "0")}
                </div>
            </div>

            {/* Bannière phase dépôt + Foxy */}
            {inDeposit && (
                <div className="mb-6 rounded-xl border border-indigo-200 bg-indigo-50 p-4">
                    <Mascot
                        name="foxy"
                        emotion="surpris"
                        message="C'est la phase de dépôt ! Prends tes copies en photo (une par page) et envoie-les avant la fin du chrono ⏱"
                    />
                </div>
            )}

            {error && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-3 mb-4">
                    <p className="text-sm text-red-600">{error}</p>
                </div>
            )}

            {/* Form type */}
            {evaluation.type === "form" && evaluation.questions && (
                <div className="space-y-4">
                    {evaluation.questions
                        .sort((a: any, b: any) => (a.order || 0) - (b.order || 0))
                        .map((q: any, idx: number) => (
                        <div key={idx} id={`q-${idx}`} className="scroll-mt-24 bg-white rounded-xl border border-gray-200 p-5">
                            <div className="flex items-start gap-3 mb-3">
                                <span className="w-7 h-7 bg-orange-100 text-orange-600 rounded-lg flex items-center justify-center text-sm font-bold shrink-0">
                                    {idx + 1}
                                </span>
                                <div className="flex-1">
                                    <p className="font-medium text-gray-800">{q.questionText}</p>
                                    {q.points > 0 && (
                                        <p className="text-xs text-gray-400 mt-0.5">{q.points} point(s)</p>
                                    )}
                                </div>
                            </div>

                            {q.questionType === "multiple_choice" && q.options?.length > 0 ? (
                                <div className="space-y-2 pl-10">
                                    {q.options.map((opt: string, oi: number) => (
                                        <label
                                            key={oi}
                                            className={`flex items-center gap-2 p-2.5 rounded-lg border cursor-pointer transition-colors ${
                                                answers[idx] === opt
                                                    ? "border-orange-300 bg-orange-50"
                                                    : "border-gray-200 hover:bg-gray-50"
                                            }`}
                                        >
                                            <input
                                                type="radio"
                                                name={`q-${idx}`}
                                                value={opt}
                                                checked={answers[idx] === opt}
                                                onChange={() => setAnswers({ ...answers, [idx]: opt })}
                                                className="accent-orange-500"
                                            />
                                            <span className="text-sm text-gray-700">{opt}</span>
                                        </label>
                                    ))}
                                </div>
                            ) : q.questionType === "number" ? (
                                <div className="pl-10">
                                    <input
                                        type="number"
                                        value={answers[idx] || ""}
                                        onChange={(e) => setAnswers({ ...answers, [idx]: e.target.value })}
                                        className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                                        placeholder="Votre réponse..."
                                    />
                                </div>
                            ) : q.questionType === "file_link" ? (
                                <div className="pl-10">
                                    <input
                                        type="url"
                                        value={answers[idx] || ""}
                                        onChange={(e) => setAnswers({ ...answers, [idx]: e.target.value })}
                                        className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                                        placeholder="https://..."
                                    />
                                </div>
                            ) : (
                                <div className="pl-10">
                                    <textarea
                                        value={answers[idx] || ""}
                                        onChange={(e) => setAnswers({ ...answers, [idx]: e.target.value })}
                                        rows={3}
                                        className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 resize-y"
                                        placeholder="Votre réponse..."
                                    />
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}

            {/* PDF type - Sujet */}
            {evaluation.type === "pdf" && (
                <div className="bg-white rounded-xl border border-gray-200 p-6 mb-4">
                    <div className="flex items-start gap-3">
                        <FileText className="w-6 h-6 text-orange-500 shrink-0" />
                        <div>
                            <h3 className="font-semibold text-gray-800">Sujet de l&apos;évaluation</h3>
                            <p className="text-sm text-gray-500 mt-1">
                                Ouvre le sujet, compose sur une feuille (ou imprime-le){hasOnlineOption ? ", ou réponds directement en ligne ci-dessous" : ""}.
                            </p>
                        </div>
                    </div>

                    {evaluation.pdfUrl && (
                        <>
                            <div className="mt-3 flex flex-wrap gap-2">
                                {/* Lire le sujet sans quitter la page (ordinateur) */}
                                <button
                                    type="button"
                                    onClick={() => setShowSubject(!showSubject)}
                                    className="hidden items-center gap-2 rounded-xl bg-[#1a1512] px-4 py-2 text-sm font-medium text-white transition-transform active:scale-[0.97] sm:inline-flex"
                                >
                                    {showSubject ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                    {showSubject ? "Masquer le sujet" : "Afficher le sujet ici"}
                                </button>
                                <a
                                    href={evalFileUrl(evaluation.pdfUrl)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-2 rounded-xl border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:border-orange-300"
                                >
                                    <ExternalLink className="h-4 w-4" />
                                    Ouvrir dans un onglet / imprimer
                                </a>
                            </div>
                            {showSubject && (
                                <iframe
                                    src={evalFileUrl(evaluation.pdfUrl)}
                                    title="Sujet de l'évaluation"
                                    className="mt-4 hidden h-[75vh] w-full rounded-xl border border-gray-200 sm:block"
                                />
                            )}
                        </>
                    )}
                </div>
            )}

            {/* PDF hybride : choix du mode de rendu */}
            {hasOnlineOption && (
                <div className="bg-white rounded-xl border border-gray-200 p-4 mb-4">
                    <p className="text-sm font-medium text-gray-700 mb-2">Comment veux-tu rendre ta copie&nbsp;?</p>
                    <div className="flex gap-2">
                        <button
                            type="button"
                            onClick={() => setAnswerMode("online")}
                            className={`flex-1 rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${answerMode === "online" ? "border-orange-400 bg-orange-50 text-orange-700" : "border-gray-200 text-gray-600 hover:border-orange-200"}`}
                        >
                            ✍️ Répondre en ligne
                        </button>
                        <button
                            type="button"
                            onClick={() => setAnswerMode("photo")}
                            className={`flex-1 rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${answerMode === "photo" ? "border-orange-400 bg-orange-50 text-orange-700" : "border-gray-200 text-gray-600 hover:border-orange-200"}`}
                        >
                            📷 Joindre mes copies
                        </button>
                    </div>
                    <p className="mt-2 text-xs text-gray-400">
                        Pas d&apos;imprimante ni de scanner&nbsp;? Réponds directement en ligne — parfait sur ordinateur.
                    </p>
                </div>
            )}

            {/* Réponses en ligne (PDF hybride) — même design que les exercices de cours */}
            {hasOnlineOption && answerMode === "online" && (
                <div className="space-y-5 mb-4">
                    {pdfExercises.map((ex, idx) => {
                        const diff = ex.difficulty || "Moyen 1";
                        const cfg = difficultyConfig[diff] || difficultyConfig["Moyen 1"];
                        return (
                            <div key={idx} id={`q-${idx}`} className="scroll-mt-24 overflow-hidden rounded-3xl border border-gray-100 bg-white shadow-sm">
                                {/* Header dégradé par difficulté */}
                                <div
                                    className={`px-6 py-4 flex items-center justify-between bg-gradient-to-r ${cfg.gradient}`}
                                    style={{ backgroundImage: "url('/noise.png')", backgroundBlendMode: "multiply" }}
                                >
                                    <div className="flex items-center gap-4">
                                        <div
                                            className="w-10 h-10 rounded-2xl flex items-center justify-center text-sm font-bold text-white shadow-md"
                                            style={{ backgroundColor: cfg.color }}
                                        >
                                            {idx + 1}
                                        </div>
                                        <h3 className="font-semibold text-gray-800">Exercice {idx + 1}</h3>
                                    </div>
                                    <div className="flex items-center gap-2 bg-white/80 backdrop-blur-sm px-3 py-1.5 rounded-full shadow-sm">
                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                        <img src={difficultyBadge(diff)} alt={diff} className="h-6 w-6" />
                                        <span className="text-sm font-medium" style={{ color: cfg.color }}>{diff}</span>
                                        {ex.points > 0 && <span className="text-xs font-medium" style={{ color: cfg.color }}>· {ex.points} pts</span>}
                                    </div>
                                </div>
                                {/* Contenu : énoncé + réponse */}
                                <div className="p-6">
                                    {ex.enonce && (
                                        <div className="prose max-w-none text-[#37352f] leading-relaxed mb-3">
                                            <ReactMarkdown remarkPlugins={sharedRemarkPlugins} rehypePlugins={sharedRehypePlugins as any}>
                                                {ex.enonce}
                                            </ReactMarkdown>
                                        </div>
                                    )}
                                    <textarea
                                        value={answers[idx] || ""}
                                        onChange={(e) => setAnswers({ ...answers, [idx]: e.target.value })}
                                        rows={4}
                                        placeholder="Ta réponse…"
                                        className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 resize-y"
                                    />
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Zone d'upload photos de copie */}
            {(!hasOnlineOption || answerMode === "photo") && (
            <div className="bg-white rounded-xl border border-gray-200 p-6 mt-4">
                <div className="flex items-center gap-2 mb-3">
                    <Camera className="w-5 h-5 text-orange-500" />
                    <h3 className="font-semibold text-gray-800">
                        Photos de votre copie
                        {evaluation.type === "pdf" && <span className="text-red-500"> *</span>}
                    </h3>
                </div>
                <p className="text-sm text-gray-500 mb-4">
                    Prends chaque feuille en photo (une photo par page){evaluation.type === "form" ? " — optionnel" : ""}.
                    Max 5 pages, 10 Mo chacune. Formats : JPEG, PNG, WebP, HEIC, PDF.
                </p>

                {/* Zone de drop + boutons capture/fichiers */}
                <div
                    ref={dropZoneRef}
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    className={`border-2 border-dashed rounded-xl p-6 text-center transition-colors ${
                        isDragging ? "border-orange-400 bg-orange-50" : "border-gray-300"
                    }`}
                >
                    <input
                        ref={fileInputRef}
                        type="file"
                        multiple
                        accept="image/jpeg,image/png,image/webp,image/heic,image/heif,application/pdf"
                        onChange={(e) => e.target.files && handleFileUpload(e.target.files)}
                        className="hidden"
                    />
                    {/* Entrée caméra dédiée (mobile : ouvre l'appareil photo) */}
                    <input
                        ref={cameraInputRef}
                        type="file"
                        accept="image/*"
                        capture="environment"
                        onChange={(e) => e.target.files && handleFileUpload(e.target.files)}
                        className="hidden"
                    />
                    {uploading ? (
                        <div className="flex flex-col items-center gap-2 py-2">
                            <Loader2 className="w-8 h-8 animate-spin text-orange-500" />
                            <p className="text-sm text-gray-500">Upload en cours...</p>
                        </div>
                    ) : (
                        <div className="flex flex-col items-center gap-3 py-2">
                            <Upload className="w-8 h-8 text-gray-300" />
                            <p className="hidden text-sm text-gray-600 sm:block">Glisse tes photos ici, ou :</p>
                            <div className="flex flex-wrap items-center justify-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => cameraInputRef.current?.click()}
                                    disabled={uploadedFiles.length >= 5}
                                    className="inline-flex items-center gap-2 rounded-xl bg-orange-500 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-orange-600 disabled:opacity-50"
                                >
                                    <Camera className="h-4 w-4" /> Prendre une photo
                                </button>
                                <button
                                    type="button"
                                    onClick={() => fileInputRef.current?.click()}
                                    disabled={uploadedFiles.length >= 5}
                                    className="inline-flex items-center gap-2 rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 transition-colors hover:border-orange-300 disabled:opacity-50"
                                >
                                    <ImageIcon className="h-4 w-4" /> Choisir des fichiers
                                </button>
                            </div>
                            <p className="text-xs text-gray-400">{uploadedFiles.length}/5 page(s)</p>
                        </div>
                    )}
                </div>

                {/* Aperçu des pages (réordonnables) */}
                {uploadedFiles.length > 0 && (
                    <div className="mt-4">
                        <p className="mb-2 text-xs text-gray-500">
                            Vérifie l&apos;ordre des pages — c&apos;est l&apos;ordre envoyé au correcteur.
                        </p>
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                            {uploadedFiles.map((url, i) => {
                                const isPdf = /\.pdf(\?|$)/i.test(url);
                                return (
                                    <div key={i} className="relative overflow-hidden rounded-lg border border-gray-200 bg-white">
                                        {isPdf ? (
                                            <div className="flex h-32 items-center justify-center bg-gray-50">
                                                <FileText className="h-8 w-8 text-gray-400" />
                                                <span className="ml-2 text-xs text-gray-500">PDF</span>
                                            </div>
                                        ) : (
                                            // eslint-disable-next-line @next/next/no-img-element
                                            <img src={evalFileUrl(url)} alt={`Page ${i + 1}`} className="h-32 w-full object-cover" />
                                        )}
                                        <span className="absolute left-1 top-1 rounded-md bg-black/60 px-1.5 py-0.5 text-[11px] font-semibold text-white">
                                            Page {i + 1}/{uploadedFiles.length}
                                        </span>
                                        <button
                                            onClick={() => removeFile(i)}
                                            title="Supprimer cette page"
                                            className="absolute right-1 top-1 rounded-full bg-red-500 p-1 text-white hover:bg-red-600"
                                        >
                                            <X className="h-3.5 w-3.5" />
                                        </button>
                                        <div className="absolute inset-x-1 bottom-1 flex items-center justify-between">
                                            <button
                                                onClick={() => moveFile(i, -1)}
                                                disabled={i === 0}
                                                title="Déplacer avant"
                                                className="rounded-md bg-white/90 p-1 shadow-sm transition-opacity hover:bg-white disabled:opacity-30"
                                            >
                                                <ChevronLeft className="h-3.5 w-3.5 text-gray-700" />
                                            </button>
                                            <button
                                                onClick={() => moveFile(i, 1)}
                                                disabled={i === uploadedFiles.length - 1}
                                                title="Déplacer après"
                                                className="rounded-md bg-white/90 p-1 shadow-sm transition-opacity hover:bg-white disabled:opacity-30"
                                            >
                                                <ChevronRight className="h-3.5 w-3.5 text-gray-700" />
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}
            </div>
            )}

            {/* Envoi : on passe d'abord par un récapitulatif */}
            <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
                {blocker && <p className="text-sm text-amber-700">{blocker}</p>}
                <button
                    onClick={() => setReviewOpen(true)}
                    disabled={submitting || uploading}
                    className="flex items-center gap-2 px-6 py-3 bg-orange-500 hover:bg-orange-600 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium rounded-xl transition-[background-color,transform] active:scale-[0.97]"
                >
                    <Send className="w-4 h-4" />
                    Rendre ma copie
                </button>
            </div>

            <Dialog open={reviewOpen} onOpenChange={setReviewOpen}>
                <DialogContent className="max-w-md rounded-3xl">
                    <DialogHeader>
                        <DialogTitle>Rendre ta copie ?</DialogTitle>
                        <DialogDescription>
                            Une fois envoyée, tu ne pourras plus la modifier. Il te reste{" "}
                            <strong>{String(minutes).padStart(2, "0")}:{String(seconds).padStart(2, "0")}</strong>.
                        </DialogDescription>
                    </DialogHeader>

                    <ul className="space-y-2 text-sm">
                        {answerable > 0 && (
                            <li className={`rounded-xl p-3 ${missingIdx.length === 0 ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>
                                <p className="font-semibold">
                                    {answeredIdx.length}/{answerable} {evaluation.type === "form" ? "question" : "exercice"}{answerable > 1 ? "s" : ""} répondu{evaluation.type === "form" ? "e" : ""}{answeredIdx.length > 1 ? "s" : ""}
                                </p>
                                {missingIdx.length > 0 && (
                                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                        <span className="text-xs">Sans réponse :</span>
                                        {missingIdx.map((i) => (
                                            <button key={i} type="button" onClick={() => goTo(i)} className="rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-amber-200 hover:ring-amber-400">
                                                n° {i + 1}
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </li>
                        )}
                        {(photoMode || uploadedFiles.length > 0) && (
                            <li className={`rounded-xl p-3 ${uploadedFiles.length > 0 ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>
                                <p className="font-semibold">
                                    {uploadedFiles.length === 0 ? "Aucune photo jointe" : `${uploadedFiles.length} photo${uploadedFiles.length > 1 ? "s" : ""} jointe${uploadedFiles.length > 1 ? "s" : ""}`}
                                </p>
                                {uploadedFiles.length > 0 && <p className="mt-0.5 text-xs">Vérifie que chaque page est lisible et dans l&apos;ordre.</p>}
                            </li>
                        )}
                    </ul>

                    {blocker && <p className="text-sm font-medium text-red-600">{blocker}</p>}
                    {error && <p className="text-sm text-red-600">{error}</p>}

                    <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                        <button type="button" onClick={() => setReviewOpen(false)} className="rounded-xl border border-gray-200 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50">
                            Continuer à répondre
                        </button>
                        <button
                            type="button"
                            onClick={handleSubmit}
                            disabled={submitting || !!blocker}
                            className="inline-flex items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 py-2.5 text-sm font-semibold text-white transition-[background-color,transform] hover:bg-orange-600 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                            {submitting ? "Envoi…" : "Envoyer ma copie"}
                        </button>
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
}
