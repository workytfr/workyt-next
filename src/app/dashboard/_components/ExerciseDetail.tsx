"use client";

import ReactMarkdown from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkMath from "remark-math";
import remarkGfm from "remark-gfm";
import { CheckCircle } from "lucide-react";
import { markdownCodeComponents } from "@/components/ui/CodeBlock";
import DifficultyBadge from "./DifficultyBadge";
import "katex/dist/katex.min.css";

interface IExercise {
    _id: string;
    sectionId: string;
    title: string;
    content: string;
    correction: {
        text: string;
        image?: string | null;
    };
    difficulty: string;
    image?: string;
}

interface ExerciseDetailProps {
    exercise: IExercise;
    onClose: () => void;
}

const PROSE =
    "prose max-w-none text-[var(--dash-text)] leading-relaxed prose-headings:font-[family-name:var(--dash-font-display)] prose-headings:font-normal prose-p:my-3";

function Markdown({ children }: { children: string }) {
    return (
        <div className={PROSE}>
            <ReactMarkdown rehypePlugins={[rehypeKatex]} remarkPlugins={[remarkMath, remarkGfm]} components={markdownCodeComponents}>
                {children}
            </ReactMarkdown>
        </div>
    );
}

/** Aperçu d'un exercice tel que l'élève le lit : énoncé, puis correction. */
export default function ExerciseDetail({ exercise, onClose }: ExerciseDetailProps) {
    return (
        <div className="space-y-6 pt-2">
            <DifficultyBadge level={exercise.difficulty} />

            <section>
                <p className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--dash-text-tertiary)]">Énoncé</p>
                <Markdown>{exercise.content}</Markdown>
                {exercise.image && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={exercise.image} alt="Illustration de l'exercice" className="mt-4 w-full rounded-2xl border border-[var(--dash-border)] object-contain" />
                )}
            </section>

            {(exercise.correction?.text || exercise.correction?.image) && (
                <section className="rounded-2xl border border-[var(--dash-border)] bg-[var(--dash-bg-secondary)] p-5">
                    <p className="mb-2 flex items-center gap-2 font-semibold">
                        <CheckCircle className="h-4 w-4 text-[#2c7a1c]" />
                        Correction
                    </p>
                    {exercise.correction.text && <Markdown>{exercise.correction.text}</Markdown>}
                    {exercise.correction.image && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={exercise.correction.image} alt="Illustration de la correction" className="mt-4 w-full rounded-2xl border border-[var(--dash-border)] object-contain" />
                    )}
                </section>
            )}

            <div className="flex justify-end">
                <button type="button" onClick={onClose} className="dash-button dash-button-secondary active:scale-[0.97]">
                    Fermer
                </button>
            </div>
        </div>
    );
}
