"use client";

import React, { useEffect, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import dynamic from "next/dynamic";
import { ArrowLeft, Check, FileText, FileUp, Loader2, Pencil, X } from "lucide-react";
import { educationData } from "@/data/educationData";
import { compressImage } from "@/app/fiches/_components/imageCompression";
import { checkWkt } from "@/lib/workytUltra";
import { loadDraftFiles, saveDraftFiles } from "./draftFiles";
import UltraHint from "./UltraHint";
import "./creer.css";

const FicheEditor = dynamic(() => import("@/app/fiches/_components/FicheEditor"), {
    ssr: false,
    loading: () => <div className="min-h-[162px]" />,
});

const DrawModal = dynamic(() => import("@/app/fiches/_components/DrawModal"), { ssr: false });

// Même clé qu'avant : un brouillon commencé avec l'ancien éditeur n'est pas perdu.
const DRAFT_KEY = "fiche-creer-draft-v3";
type Draft = { title: string; content: string; subject: string; level: string };

// Mêmes limites que l'API /api/fiches
const ACCEPTED = /\.(pdf|png|jpe?g|webp|gif|wkt)$/i;
const MAX_FILES = 10;
const MAX_BYTES = 20 * 1024 * 1024;

const field =
    "w-full rounded-2xl border border-[rgba(26,21,18,0.2)] bg-white p-4 text-[var(--wk-ink)] outline-none transition-[border-color,box-shadow] focus:border-[var(--wk-accent)] focus:ring-4 focus:ring-[rgba(255,106,26,0.18)]";
const choice =
    "fiche-choix flex min-h-[76px] cursor-pointer items-center gap-4 rounded-2xl border-2 px-5 py-4 text-left sm:min-h-[172px] sm:flex-col sm:justify-center sm:gap-3 sm:text-center";
const label = "mb-1.5 block text-sm font-semibold";
const hint = "text-sm text-[rgba(26,21,18,0.68)]";

const STEPS = [
    { title: "Décris ta fiche", text: "Un titre, une matière, un niveau et une petite présentation." },
    { title: "Ajoute le contenu", text: "Fais un dessin ou joins un fichier." },
    { title: "Publie", text: "Relis, puis appuie sur « Publier la fiche »." },
];

const openAuth = () => window.dispatchEvent(new Event("workyt:open-auth"));
const isWkt = (name: string) => /\.wkt$/i.test(name);

/** Raison du refus, ou null si le fichier peut être publié. */
async function refusal(file: File): Promise<string | null> {
    if (!ACCEPTED.test(file.name)) return `« ${file.name} » n'est pas accepté. Choisis un .wkt, un PDF ou une image.`;
    if (file.size > MAX_BYTES) return `« ${file.name} » est trop lourd (20 Mo maximum).`;
    if (!isWkt(file.name)) return null;
    const check = checkWkt(await file.text().catch(() => ""));
    if (check === "invalide") return `« ${file.name} » n'est pas une fiche Workyt Ultra valide.`;
    if (check === "sans-apercu") {
        return `« ${file.name} » ne pourrait pas s'afficher sur le site : ta version de Workyt Ultra ne le permet pas encore. Dans l'application, choisis « Exporter en PDF », puis ajoute le PDF ici.`;
    }
    return null;
}

export default function PublierFichePage() {
    const { data: session, status } = useSession();
    const router = useRouter();

    const [title, setTitle] = useState("");
    const [content, setContent] = useState("");
    const [subject, setSubject] = useState("");
    const [level, setLevel] = useState("");
    const [files, setFiles] = useState<File[]>([]);
    const [errors, setErrors] = useState<string[]>([]);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isDragging, setIsDragging] = useState(false);
    const [drawOpen, setDrawOpen] = useState(false);
    const [draftLoaded, setDraftLoaded] = useState(false);
    const owner = session?.user?.id || session?.user?.email || null;
    // Compte dont les fichiers ont été relus : rien n'est réécrit avant, sinon on effacerait le brouillon
    const [filesOwner, setFilesOwner] = useState<string | null>(null);
    const [filesKept, setFilesKept] = useState(true);
    const loadedOnce = useRef(false);
    const published = useRef(false);
    const errorRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        try {
            const d: Draft | null = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null");
            if (d) {
                setTitle(d.title || "");
                setContent(d.content || "");
                setSubject(d.subject || "");
                setLevel(d.level || "");
            }
        } catch {}
        setDraftLoaded(true);
    }, []);

    useEffect(() => {
        if (!owner) return;
        let cancelled = false;
        loadDraftFiles(owner)
            .catch(() => [])
            .then((saved) => {
                if (cancelled) return;
                // Ajoutés pendant la lecture : on les garde. Changement de compte : on repart de zéro.
                const switched = loadedOnce.current;
                loadedOnce.current = true;
                setFiles((prev) => [...saved, ...(switched ? [] : prev)].slice(0, MAX_FILES));
                setFilesOwner(owner);
            });
        return () => {
            cancelled = true;
        };
    }, [owner]);

    useEffect(() => {
        if (!filesOwner || filesOwner !== owner || published.current) return;
        let cancelled = false;
        saveDraftFiles(filesOwner, files).then(
            () => !cancelled && setFilesKept(true),
            // Navigation privée ou stockage plein : la publication marche, mais on ne promet rien
            () => !cancelled && setFilesKept(false),
        );
        return () => {
            cancelled = true;
        };
    }, [files, filesOwner, owner]);

    useEffect(() => {
        if (!draftLoaded) return;
        const t = setTimeout(() => {
            if (published.current) return;
            try {
                localStorage.setItem(DRAFT_KEY, JSON.stringify({ title, content, subject, level }));
            } catch {}
        }, 800);
        return () => clearTimeout(t);
    }, [title, content, subject, level, draftLoaded]);

    const showErrors = (list: string[]) => {
        setErrors(list);
        if (list.length) requestAnimationFrame(() => errorRef.current?.focus());
    };

    const addFiles = async (picked: File[]) => {
        const reasons = await Promise.all(picked.map(refusal));
        const problems = reasons.filter((r): r is string => r !== null);
        const valid = picked.filter((_, i) => reasons[i] === null);
        const room = MAX_FILES - files.length;
        if (valid.length > room) problems.push(`${MAX_FILES} fichiers maximum par fiche.`);
        setFiles((prev) => [...prev, ...valid].slice(0, MAX_FILES));
        showErrors(problems);
    };

    const openDraw = () => {
        // Prévenir avant de dessiner, pas après : le dessin serait perdu
        if (files.length >= MAX_FILES) return showErrors([`${MAX_FILES} fichiers maximum par fiche.`]);
        setErrors([]);
        setDrawOpen(true);
    };

    const addDrawing = (png: Blob) => {
        let n = 1;
        while (files.some((f) => f.name === `Dessin ${n}.png`)) n += 1;
        void addFiles([new File([png], `Dessin ${n}.png`, { type: "image/png" })]);
        setDrawOpen(false);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (files.length === 0) return showErrors(["Ajoute un dessin ou un fichier avant de publier ta fiche."]);

        setErrors([]);
        setIsSubmitting(true);
        try {
            const optimized = await Promise.all(
                files.map((f) => (f.type.startsWith("image/") ? compressImage(f).catch(() => f) : f)),
            );
            const formData = new FormData();
            formData.append("title", title);
            formData.append("content", content);
            formData.append("subject", subject);
            formData.append("level", level);
            optimized.forEach((file) => formData.append("file", file));

            const response = await fetch("/api/fiches", {
                method: "POST",
                headers: { Authorization: `Bearer ${(session as any)?.accessToken || ""}` },
                body: formData,
            });
            if (!response.ok) {
                const body = await response.json().catch(() => null);
                throw new Error(body?.error || "La fiche n'a pas pu être publiée. Réessaie dans un instant.");
            }
            published.current = true;
            try {
                localStorage.removeItem(DRAFT_KEY);
            } catch {}
            if (owner) await saveDraftFiles(owner, []).catch(() => {});
            router.push("/fiches");
        } catch (error) {
            const offline = error instanceof TypeError;
            showErrors([offline ? "Connexion impossible. Vérifie ton accès à internet, puis réessaie." : (error as Error).message]);
            setIsSubmitting(false);
        }
    };

    const described = Boolean(title.trim() && subject && level);

    return (
        <div className="min-h-screen bg-[var(--wk-paper)] text-[var(--wk-ink)]">
            <div className="mx-auto w-full max-w-[760px] lg:max-w-[1128px] px-4 pb-16 pt-8 sm:px-6">
                <Link
                    href="/fiches"
                    className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[rgba(26,21,18,0.68)] transition-colors hover:text-[var(--wk-ink)]"
                >
                    <ArrowLeft size={16} aria-hidden /> Retour aux fiches
                </Link>

                <header className="mb-8 mt-4 max-w-3xl">
                    <h1 className="font-serif-display text-[clamp(2.2rem,5vw,3.75rem)] leading-[1]">Publier une fiche</h1>
                    <p className="mt-4 max-w-[56ch] text-lg leading-relaxed text-[rgba(26,21,18,0.72)]">
                        Partage ta fiche avec les autres élèves et gagne des points.
                    </p>
                </header>

                <ol aria-label="Comment publier une fiche" className="mb-6 grid gap-4 sm:grid-cols-3 sm:gap-6">
                    {STEPS.map(({ title: name, text }, i) => (
                        <li key={name} className="flex gap-3">
                            <StepBadge n={i + 1} done={i === 0 ? described : i === 1 && files.length > 0} />
                            <div>
                                <p className="font-semibold leading-8">{name}</p>
                                <p className={`${hint} [text-wrap:balance]`}>{text}</p>
                            </div>
                        </li>
                    ))}
                </ol>

                <UltraHint />

                <section
                    aria-label="Ta fiche"
                    className="mt-4 rounded-3xl border border-[rgba(26,21,18,0.08)] bg-white p-6 sm:p-9"
                >
                    {status === "unauthenticated" && (
                        <div>
                            <p className={`${hint} max-w-[52ch] text-base`}>
                                Connecte-toi pour publier ta fiche.
                            </p>
                            <button
                                type="button"
                                onClick={openAuth}
                                className="ultra-press mt-5 inline-flex min-h-12 items-center rounded-full bg-[var(--wk-ink)] px-6 font-semibold text-[var(--wk-paper)]"
                            >
                                Se connecter
                            </button>
                        </div>
                    )}

                    {status === "loading" && <p className={hint}>Chargement…</p>}

                    {status === "authenticated" && (
                        <form onSubmit={handleSubmit} className="space-y-9">
                            {errors.length > 0 && (
                                <div
                                    ref={errorRef}
                                    role="alert"
                                    tabIndex={-1}
                                    className="space-y-1 rounded-2xl border border-[#f3c1bc] bg-[#fdecec] p-4 text-sm leading-relaxed text-[#8f1d14] outline-none"
                                >
                                    {errors.map((m) => (
                                        <p key={m}>{m}</p>
                                    ))}
                                </div>
                            )}

                            <div className="grid gap-10 lg:grid-cols-2 lg:gap-x-10">
                                <div className="min-w-0 space-y-6">
                                    <StepTitle n={1} done={described} />
                                    <div>
                                        <label htmlFor="title" className={label}>Titre</label>
                                        <input
                                            id="title"
                                            type="text"
                                            required
                                            maxLength={120}
                                            placeholder="Ex. Le théorème de Thalès"
                                            value={title}
                                            onChange={(e) => setTitle(e.target.value)}
                                            className={field}
                                        />
                                    </div>

                                    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                                        <div>
                                            <label htmlFor="subject" className={label}>Matière</label>
                                            <select id="subject" required value={subject} onChange={(e) => setSubject(e.target.value)} className={field}>
                                                <option value="" disabled>Choisir</option>
                                                {educationData.subjects.map((s) => <option key={s} value={s}>{s}</option>)}
                                            </select>
                                        </div>
                                        <div>
                                            <label htmlFor="level" className={label}>Niveau</label>
                                            <select id="level" required value={level} onChange={(e) => setLevel(e.target.value)} className={field}>
                                                <option value="" disabled>Choisir</option>
                                                {educationData.levels.map((l) => <option key={l} value={l}>{l}</option>)}
                                            </select>
                                        </div>
                                    </div>

                                <div>
                                    <span id="presentation" className={label}>
                                        Présentation <span className="font-normal text-[rgba(26,21,18,0.68)]">(très conseillée)</span>
                                    </span>
                                    <p id="presentation-aide" className={`${hint} mb-2`}>
                                        Explique en une ou deux phrases ce que contient ta fiche. Sans présentation, elle rapporte 1 point de moins.
                                    </p>
                                    <div className="overflow-hidden rounded-2xl border border-[rgba(26,21,18,0.2)] bg-white transition-[border-color,box-shadow] focus-within:border-[var(--wk-accent)] focus-within:ring-4 focus-within:ring-[rgba(255,106,26,0.18)]">
                                        <FicheEditor
                                            compact
                                            labelledBy="presentation"
                                            value={content}
                                            onChange={setContent}
                                            placeholder="En une ou deux phrases : ce que couvre ta fiche."
                                        />
                                    </div>
                                </div>
                                </div>

                                <div className="min-w-0">
                                    <StepTitle n={2} done={files.length > 0} className="mb-6" />
                                    <div
                                        role="group"
                                        aria-label="Ajouter le contenu de ta fiche"
                                        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1"
                                        onDragOver={(e) => {
                                            e.preventDefault();
                                            setIsDragging(true);
                                        }}
                                        onDragLeave={(e) => {
                                            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setIsDragging(false);
                                        }}
                                        onDrop={(e) => {
                                            e.preventDefault();
                                            setIsDragging(false);
                                            void addFiles(Array.from(e.dataTransfer.files));
                                        }}
                                    >
                                        <button
                                            type="button"
                                            onClick={openDraw}
                                            className={`${choice} border-[rgba(26,21,18,0.14)] bg-[var(--wk-paper)] outline-none focus-visible:border-[var(--wk-accent)] focus-visible:ring-4 focus-visible:ring-[rgba(255,106,26,0.18)]`}
                                        >
                                            <Pencil className="h-7 w-7 shrink-0 text-[#c24a0a]" aria-hidden />
                                            <span>
                                                <span className="block text-lg font-semibold">Dessiner</span>
                                                <span className={`${hint} block [text-wrap:balance]`}>Au doigt, au stylet ou à la souris</span>
                                            </span>
                                        </button>
                                        <label
                                            className={`${choice} border-dashed focus-within:border-[var(--wk-accent)] focus-within:ring-4 focus-within:ring-[rgba(255,106,26,0.18)] ${
                                                isDragging
                                                    ? "border-[var(--wk-accent)] bg-[#fff3ea]"
                                                    : "border-[rgba(26,21,18,0.22)] bg-[var(--wk-paper)]"
                                            }`}
                                        >
                                            <input
                                                type="file"
                                                multiple
                                                accept=".wkt,.pdf,.png,.jpg,.jpeg,.webp,.gif"
                                                className="sr-only"
                                                onChange={(e) => {
                                                    const picked = Array.from(e.target.files || []);
                                                    e.target.value = "";
                                                    void addFiles(picked);
                                                }}
                                            />
                                            <FileUp className="h-7 w-7 shrink-0 text-[#c24a0a]" aria-hidden />
                                            <span>
                                                <span className="block text-lg font-semibold">Joindre un fichier</span>
                                                <span className={`${hint} block [text-wrap:balance]`}>PDF, photo ou fiche .wkt, 20 Mo maximum</span>
                                            </span>
                                        </label>
                                    </div>

                                    {files.length > 0 && (
                                        <ul className="mt-4 space-y-2" aria-label="Fichiers ajoutés">
                                            {files.map((f, i) => (
                                                <li
                                                    key={`${f.name}-${f.lastModified}-${i}`}
                                                    className="flex items-center gap-3 rounded-2xl bg-[var(--wk-paper-2)] py-1.5 pl-4 pr-1.5 text-sm"
                                                >
                                                    <FileMark file={f} />
                                                    <span className="min-w-0 flex-1 truncate font-medium">{f.name}</span>
                                                    <span className="shrink-0 tabular-nums text-[rgba(26,21,18,0.68)]">
                                                        {isWkt(f.name) ? "Interactive" : `${Math.max(1, Math.round(f.size / 1024))} Ko`}
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={() => setFiles((prev) => prev.filter((_, j) => j !== i))}
                                                        className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-white"
                                                        aria-label={`Retirer ${f.name}`}
                                                    >
                                                        <X size={16} aria-hidden />
                                                    </button>
                                                </li>
                                            ))}
                                        </ul>
                                    )}
                                </div>
                            </div>

                            <div className="border-t border-[rgba(26,21,18,0.1)] pt-8">
                                <StepTitle n={3} className="mb-5" />
                                <button
                                    type="submit"
                                    disabled={isSubmitting}
                                    className="ultra-press inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[var(--wk-ink)] px-8 font-semibold text-[var(--wk-paper)] disabled:cursor-wait disabled:opacity-70 sm:w-auto"
                                >
                                    {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
                                    {isSubmitting ? "Envoi en cours…" : "Publier la fiche"}
                                </button>
                                <p className={`${hint} mt-3`}>
                                    Ta fiche sera visible par tout le monde.
                                    {filesKept
                                        ? " D'ici là, ton brouillon reste enregistré sur cet appareil."
                                        : " Attention : ce navigateur ne garde pas tes fichiers si tu quittes la page."}
                                </p>
                            </div>
                        </form>
                    )}
                </section>
            </div>

            <DrawModal
                open={drawOpen}
                onClose={() => setDrawOpen(false)}
                onPng={addDrawing}
                insertLabel="Ajouter à la fiche"
            />
        </div>
    );
}

/** Numéro d'étape, remplacé par une coche quand elle est terminée. */
function StepBadge({ n, done = false }: { n: number; done?: boolean }) {
    return (
        <span
            className={`etape inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white ${
                done ? "bg-[#2c7a1c]" : "bg-[var(--wk-ink)]"
            }`}
        >
            {done ? <Check size={16} strokeWidth={3} aria-hidden /> : <span aria-hidden>{n}</span>}
            <span className="sr-only">{`Étape ${n}${done ? ", terminée" : ""} : `}</span>
        </span>
    );
}

function StepTitle({ n, done, className = "" }: { n: number; done?: boolean; className?: string }) {
    return (
        <h2 className={`flex items-center gap-3 text-xl font-semibold ${className}`}>
            <StepBadge n={n} done={done} /> {STEPS[n - 1].title}
        </h2>
    );
}

function FileMark({ file }: { file: File }) {
    if (isWkt(file.name)) {
        // eslint-disable-next-line @next/next/no-img-element
        return <img src="/workyt-ultra/wkt-file/wkt-file-icon-small.svg" alt="" className="h-5 w-5 shrink-0" />;
    }
    if (file.type.startsWith("image/")) return <Thumbnail file={file} />;
    return <FileText className="h-5 w-5 shrink-0 text-[rgba(26,21,18,0.6)]" aria-hidden />;
}

function Thumbnail({ file }: { file: File }) {
    const ref = useRef<HTMLImageElement>(null);
    useEffect(() => {
        const url = URL.createObjectURL(file);
        if (ref.current) ref.current.src = url;
        return () => URL.revokeObjectURL(url);
    }, [file]);
    // eslint-disable-next-line @next/next/no-img-element
    return <img ref={ref} alt="" className="-ml-2 h-11 w-11 shrink-0 rounded-lg border border-[rgba(26,21,18,0.1)] bg-white object-cover" />;
}
