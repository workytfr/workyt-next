"use client";

import ManualExercise from "@/components/exercises/ManualExercise";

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

/** Aperçu d'un exercice tel que l'élève le lit, sur la même page « manuel » que le site. */
export default function ExerciseDetail({ exercise, onClose }: ExerciseDetailProps) {
    return (
        <div className="space-y-4 pt-2">
            <div className="-mx-2 rounded-[28px] bg-[#fdfaf4] p-2 sm:-mx-1 sm:p-4">
                <ManualExercise exercise={exercise} defaultShowCorrection />
            </div>
            <div className="flex items-center justify-between gap-3">
                <p className="text-xs text-[var(--dash-text-tertiary)]">Aperçu élève · le corrigé est replié par défaut sur le site.</p>
                <button type="button" onClick={onClose} className="dash-button dash-button-secondary active:scale-[0.97]">
                    Fermer
                </button>
            </div>
        </div>
    );
}
