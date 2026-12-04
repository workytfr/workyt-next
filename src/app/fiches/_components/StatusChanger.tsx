"use client";

import React, { useState } from "react";
import Image from "next/image";
import { useSession } from "next-auth/react";

type Status = "Non Certifiée" | "Certifiée" | "Vérifiée";

interface StatusChangerProps {
    ficheId: string;
    currentStatus: Status;
    onStatusChange: (newStatus: Status) => void;
}

/*
 * Statut d'une fiche, en contrôle segmenté. L'indicateur glisse sous l'option
 * choisie (transform seulement, 200 ms) : le changement de statut est visible
 * sans attendre le serveur, et revient en arrière si l'enregistrement échoue.
 */
const STATUSES: { value: Status; label: string; tint: string; text: string }[] = [
    { value: "Non Certifiée", label: "À relire", tint: "bg-white", text: "text-[#6b625c]" },
    { value: "Certifiée", label: "Certifiée", tint: "bg-[#eaf6fb]", text: "text-[#2f86b3]" },
    { value: "Vérifiée", label: "Vérifiée", tint: "bg-[#ecfdf5]", text: "text-[#065f46]" },
];

const StatusChanger: React.FC<StatusChangerProps> = ({ ficheId, currentStatus, onStatusChange }) => {
    const { data: session } = useSession();
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const index = Math.max(0, STATUSES.findIndex((s) => s.value === currentStatus));
    const active = STATUSES[index];

    const change = async (next: Status) => {
        if (saving || next === currentStatus) return;
        const previous = currentStatus;
        onStatusChange(next); // tout de suite à l'écran
        setSaving(true);
        setError(null);
        try {
            const res = await fetch(`/api/fiches/${ficheId}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${(session as any)?.accessToken || ""}` },
                body: JSON.stringify({ status: next }),
            });
            if (!res.ok) throw new Error((await res.json().catch(() => ({}))).message || "Le statut n'a pas pu être enregistré.");
        } catch (err) {
            onStatusChange(previous);
            setError((err as Error).message);
        } finally {
            setSaving(false);
        }
    };

    return (
        <div>
            <div role="radiogroup" aria-label="Statut de la fiche" className="relative grid grid-cols-3 rounded-full bg-[var(--wk-paper-2)] p-1">
                <span
                    aria-hidden="true"
                    className={`absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/3)] rounded-full shadow-[0_1px_2px_rgba(26,21,18,0.12)] ring-1 ring-[rgba(26,21,18,0.06)] transition-[transform,background-color] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none ${active.tint}`}
                    style={{ transform: `translateX(${index * 100}%)` }}
                />
                {STATUSES.map((s) => {
                    const on = s.value === currentStatus;
                    return (
                        <button
                            key={s.value}
                            type="button"
                            role="radio"
                            aria-checked={on}
                            onClick={() => change(s.value)}
                            disabled={saving}
                            className={`relative z-10 flex items-center justify-center gap-1 rounded-full px-1.5 py-1.5 text-xs font-semibold transition-[color,transform] duration-150 ease-out active:scale-[0.97] disabled:cursor-wait ${
                                on ? s.text : "text-[rgba(26,21,18,0.55)] hover:text-[var(--wk-ink)]"
                            }`}
                        >
                            {s.value !== "Non Certifiée" && (
                                <Image src={`/badge/${s.value}.svg`} alt="" width={16} height={16} className={`h-4 w-4 transition-opacity duration-150 ${on ? "opacity-100" : "opacity-40"}`} />
                            )}
                            {s.label}
                        </button>
                    );
                })}
            </div>
            {error && <p className="mt-2 text-xs text-[#c2272d]">{error}</p>}
        </div>
    );
};

export default StatusChanger;
