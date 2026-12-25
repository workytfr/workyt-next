"use client";

import React, { useEffect, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import dynamic from "next/dynamic";
import { ArrowLeft, FileText, FileUp, Image as ImageIcon, Loader2, X } from "lucide-react";
import { educationData } from "@/data/educationData";
import { compressImage } from "@/app/fiches/_components/imageCompression";
import { checkWkt } from "@/lib/workytUltra";
import UltraHint from "./UltraHint";
import "./creer.css";

const FicheEditor = dynamic(() => import("@/app/fiches/_components/FicheEditor"), {
    ssr: false,
    loading: () => <div className="min-h-[162px]" />,
});

// Même clé qu'avant : un brouillon commencé avec l'ancien éditeur n'est pas perdu.
const DRAFT_KEY = "fiche-creer-draft-v3";
type Draft = { title: string; content: string; subject: string; level: string };

// Mêmes limites que l'API /api/fiches
const ACCEPTED = /\.(pdf|png|jpe?g|webp|gif|wkt)$/i;
const MAX_FILES = 10;
const MAX_BYTES = 20 * 1024 * 1024;

const field =
    "w-full rounded-2xl border border-[rgba(26,21,18,0.2)] bg-white p-4 text-[var(--wk-ink)] outline-none transition-[border-color,box-shadow] focus:border-[var(--wk-accent)] focus:ring-4 focus:ring-[rgba(255,106,26,0.18)]";
const label = "mb-1.5 block text-sm font-semibold";
const hint = "text-sm text-[rgba(26,21,18,0.68)]";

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
    const [draftLoaded, setDraftLoaded] = useState(false);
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
        if (!draftLoaded) return;
        const t = setTimeout(() => {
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

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (files.length === 0) return showErrors(["Ajoute le fichier de ta fiche avant de la publier."]);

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
            try {
                localStorage.removeItem(DRAFT_KEY);
            } catch {}
            router.push("/fiches");
        } catch (error) {
            const offline = error instanceof TypeError;
            showErrors([offline ? "Connexion impossible. Vérifie ton accès à internet, puis réessaie." : (error as Error).message]);
            setIsSubmitting(false);
        }
    };

    return (
        <div className="min-h-screen bg-[var(--wk-paper)] text-[var(--wk-ink)]">
            <div className="mx-auto w-full max-w-[760px] px-4 pb-16 pt-8 sm:px-6">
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
                        <form onSubmit={handleSubmit} className="space-y-7">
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

                            <div>
                                <label
                                    onDragOver={(e) => {
                                        e.preventDefault();
                                        setIsDragging(true);
                                    }}
                                    onDragLeave={() => setIsDragging(false)}
                                    onDrop={(e) => {
                                        e.preventDefault();
                                        setIsDragging(false);
                                        void addFiles(Array.from(e.dataTransfer.files));
                                    }}
                                    className={`fiche-depot flex cursor-pointer flex-col items-center rounded-2xl border-2 border-dashed px-4 py-9 text-center focus-within:border-[var(--wk-accent)] focus-within:ring-4 focus-within:ring-[rgba(255,106,26,0.18)] ${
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
                                    <FileUp className="h-7 w-7 text-[#c24a0a]" aria-hidden />
                                    <span className="mt-3 text-lg font-semibold">Choisis le fichier de ta fiche</span>
                                    <span className={`${hint} mt-1`}>PDF, photo ou fiche Workyt Ultra (.wkt), 20 Mo maximum</span>
                                </label>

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
                                        <option value="" disabled>Choisir une matière</option>
                                        {educationData.subjects.map((s) => <option key={s} value={s}>{s}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label htmlFor="level" className={label}>Niveau</label>
                                    <select id="level" required value={level} onChange={(e) => setLevel(e.target.value)} className={field}>
                                        <option value="" disabled>Choisir un niveau</option>
                                        {educationData.levels.map((l) => <option key={l} value={l}>{l}</option>)}
                                    </select>
                                </div>
                            </div>

                            <div>
                                <span id="presentation" className={label}>
                                    Présentation <span className="font-normal text-[rgba(26,21,18,0.68)]">(facultatif)</span>
                                </span>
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

                            <div>
                                <button
                                    type="submit"
                                    disabled={isSubmitting}
                                    className="ultra-press inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[var(--wk-ink)] px-8 font-semibold text-[var(--wk-paper)] disabled:cursor-wait disabled:opacity-70 sm:w-auto"
                                >
                                    {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
                                    {isSubmitting ? "Envoi en cours…" : "Publier la fiche"}
                                </button>
                                <p className={`${hint} mt-3`}>Ta fiche sera visible par tout le monde.</p>
                            </div>
                        </form>
                    )}
                </section>
            </div>
        </div>
    );
}

function FileMark({ file }: { file: File }) {
    if (isWkt(file.name)) {
        // eslint-disable-next-line @next/next/no-img-element
        return <img src="/workyt-ultra/wkt-file/wkt-file-icon-small.svg" alt="" className="h-5 w-5 shrink-0" />;
    }
    const Icon = file.type.startsWith("image/") ? ImageIcon : FileText;
    return <Icon className="h-5 w-5 shrink-0 text-[rgba(26,21,18,0.6)]" aria-hidden />;
}
