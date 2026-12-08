"use client";

import { useId, useState, type CSSProperties, type ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkMath from "remark-math";
import remarkGfm from "remark-gfm";
import { CheckCircle2, Eye, EyeOff, Lightbulb } from "lucide-react";
import { markdownCodeComponents } from "@/components/ui/CodeBlock";
import { foxyForText } from "@/components/foxy/Foxy";
import { DIFFICULTY_LEVELS, difficultyBadge, difficultyConfig } from "@/lib/difficulty";
import "katex/dist/katex.min.css";
import "./manual-exercise.css";

/* ─────────────── Paliers du manuel ─────────────── */

export interface ExerciseTier {
    key: "facile" | "moyen" | "difficile" | "elite";
    label: string;
    color: string;
    soft: string;
}

const TIERS: Record<ExerciseTier["key"], ExerciseTier> = {
    facile: { key: "facile", label: "Pour démarrer", color: "#10b981", soft: "#ecfdf5" },
    moyen: { key: "moyen", label: "Pour s'entraîner", color: "#f59e0b", soft: "#fffbeb" },
    difficile: { key: "difficile", label: "Pour approfondir", color: "#ef4444", soft: "#fef2f2" },
    elite: { key: "elite", label: "Défi", color: "#8b5cf6", soft: "#f5f3ff" },
};

/** Palier (rubrique du manuel) d'un niveau de difficulté Workyt. */
export function exerciseTier(level: string): ExerciseTier {
    if (level.startsWith("Moyen")) return TIERS.moyen;
    if (level.startsWith("Difficile")) return TIERS.difficile;
    if (level === "Élite") return TIERS.elite;
    return TIERS.facile;
}

/** Variables CSS de couleur d'un palier, à poser sur un conteneur. */
export function tierStyle(level: string): CSSProperties {
    const t = exerciseTier(level);
    const tone = difficultyConfig[level]?.color ?? t.color;
    return { "--ex-tone": tone, "--ex-tone-soft": t.soft } as CSSProperties;
}

/* ─────────────── Exercice ─────────────── */

export interface ManualExerciseData {
    _id: string;
    title: string;
    content: string;
    difficulty: string;
    image?: string | null;
    correction?: { text?: string | null; image?: string | null } | null;
    /** « Coup de pouce » : indices dévoilés un par un avant le corrigé */
    hints?: string[] | null;
}

interface ManualExerciseProps {
    exercise: ManualExerciseData;
    /** Numéro affiché dans la pastille (1, 2, 3…). Sans numéro : « Ex. ». */
    number?: number;
    /** Boutons discrets en haut à droite (favori, question…). */
    actions?: ReactNode;
    /** Ligne du bas (auteur…). */
    footer?: ReactNode;
    /** Corrigé et indices ouverts d'emblée (aperçu côté dashboard). */
    defaultShowCorrection?: boolean;
    id?: string;
}

function Markdown({ children }: { children: string }) {
    return (
        <div className="wk-ex__prose prose max-w-none text-[#1a1512] prose-headings:font-serif-display prose-headings:font-normal prose-h1:text-2xl prose-h2:text-xl prose-h3:text-lg prose-p:my-3 prose-li:my-1">
            <ReactMarkdown rehypePlugins={[rehypeKatex]} remarkPlugins={[remarkMath, remarkGfm]} components={markdownCodeComponents}>
                {children}
            </ReactMarkdown>
        </div>
    );
}

function Figure({ src, caption }: { src: string; caption: string }) {
    return (
        <figure className="wk-ex__figure">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt={caption} loading="lazy" />
            <figcaption>{caption}</figcaption>
        </figure>
    );
}

/** Échelle 1 → 7 en points (Facile 1 = 1 point, Élite = 7). */
function DifficultyScale({ level }: { level: string }) {
    const rank = DIFFICULTY_LEVELS.indexOf(level as never) + 1;
    return (
        <span className="wk-ex__scale" role="img" aria-label={`Difficulté ${rank} sur ${DIFFICULTY_LEVELS.length}`}>
            {DIFFICULTY_LEVELS.map((_, i) => (
                <span key={i} data-on={i < rank ? "" : undefined} />
            ))}
        </span>
    );
}

/** Un exercice présenté comme dans un manuel scolaire : pastille numérotée, énoncé, corrigé à déplier. */
export default function ManualExercise({ exercise, number, actions, footer, defaultShowCorrection = false, id }: ManualExerciseProps) {
    const [open, setOpen] = useState(defaultShowCorrection);
    const solutionId = useId();
    const tier = exerciseTier(exercise.difficulty);
    const correction = exercise.correction;
    const hasCorrection = !!(correction?.text || correction?.image);
    const hints = (exercise.hints ?? []).filter(Boolean);
    // Nombre d'indices dévoilés : un clic = un indice de plus, jamais tous d'un coup
    const [shownHints, setShownHints] = useState(defaultShowCorrection ? hints.length : 0);
    const hintsId = useId();

    return (
        <article id={id} className="wk-ex" style={tierStyle(exercise.difficulty)}>
            <header className="wk-ex__head">
                <span className="wk-ex__num" aria-hidden>
                    {number ?? "Ex."}
                </span>
                <div className="wk-ex__meta">
                    <p className="wk-ex__kicker">
                        Exercice{number ? ` ${number}` : ""} · <span className="wk-ex__kicker-tone">{tier.label}</span>
                    </p>
                    <p className="wk-ex__level">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={difficultyBadge(exercise.difficulty)} alt="" aria-hidden width={18} height={18} draggable={false} />
                        <span>{exercise.difficulty}</span>
                        <DifficultyScale level={exercise.difficulty} />
                    </p>
                </div>
                {actions && <div className="wk-ex__actions">{actions}</div>}
                <h3 className="wk-ex__title">{exercise.title}</h3>
            </header>

            <div className="wk-ex__body">
                <Markdown>{exercise.content}</Markdown>
                {exercise.image && <Figure src={exercise.image} caption="Document" />}

                {shownHints > 0 && (
                    <ol id={hintsId} className="wk-ex__hints" aria-label="Coup de pouce">
                        {hints.slice(0, shownHints).map((hint, i) => {
                            // Un Foxy différent selon le texte de l'indice (toujours le même pour un même texte)
                            const foxy = foxyForText(hint);
                            return (
                                <li key={i} className="wk-ex__hint">
                                    <div className="wk-ex__hint-text">
                                        <p className="wk-ex__hint-label">
                                            <Lightbulb className="h-4 w-4" aria-hidden />
                                            {hints.length > 1 ? `Coup de pouce ${i + 1}` : "Coup de pouce"}
                                        </p>
                                        <Markdown>{hint}</Markdown>
                                    </div>
                                    {/* eslint-disable-next-line @next/next/no-img-element -- SVG statique */}
                                    <img className="wk-ex__hint-foxy" src={foxy.src} alt="" width={84} height={86} loading="lazy" draggable={false} />
                                </li>
                            );
                        })}
                    </ol>
                )}

                {(hasCorrection || hints.length > 0) && (
                    <div className="wk-ex__cut">
                        {shownHints < hints.length && (
                            <button
                                type="button"
                                className="wk-ex__toggle wk-ex__toggle--hint"
                                aria-controls={hintsId}
                                onClick={() => setShownHints((n) => n + 1)}
                            >
                                <Lightbulb className="h-4 w-4" />
                                {shownHints === 0 ? "Coup de pouce" : "Un autre indice"}
                                {hints.length > 1 && (
                                    <span className="wk-ex__toggle-count">
                                        {shownHints + 1}/{hints.length}
                                    </span>
                                )}
                            </button>
                        )}
                        {hasCorrection && (
                            <button
                                type="button"
                                className="wk-ex__toggle"
                                aria-expanded={open}
                                aria-controls={solutionId}
                                onClick={() => setOpen((v) => !v)}
                            >
                                {open ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                {open ? "Masquer le corrigé" : "Voir le corrigé"}
                            </button>
                        )}
                    </div>
                )}
                {hasCorrection && open && (
                    <section id={solutionId} className="wk-ex__solution" aria-label="Corrigé">
                        <p className="wk-ex__solution-head">
                            <CheckCircle2 className="h-5 w-5" />
                            Corrigé
                        </p>
                        {correction?.text && <Markdown>{correction.text}</Markdown>}
                        {correction?.image && <Figure src={correction.image} caption="Corrigé · document" />}
                    </section>
                )}

                {footer && <div className="wk-ex__foot">{footer}</div>}
            </div>
        </article>
    );
}
