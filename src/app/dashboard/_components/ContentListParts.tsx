"use client";

import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { Search } from "lucide-react";

/** Bouton rond d'action dans une ligne de liste (voir, modifier, supprimer…). */
export const IconAction = forwardRef<
    HTMLButtonElement,
    ButtonHTMLAttributes<HTMLButtonElement> & { label: string; tone?: "default" | "danger" | "success" }
>(function IconAction({ label, tone = "default", className = "", children, ...props }, ref) {
    const toneClass =
        tone === "danger"
            ? "hover:bg-[var(--dash-danger-light)] hover:text-[var(--dash-danger)]"
            : tone === "success"
              ? "text-[#2c7a1c] hover:bg-[#eaf7e4]"
              : "hover:bg-[var(--dash-bg-secondary)] hover:text-[var(--dash-text)]";
    return (
        <button
            ref={ref}
            type="button"
            aria-label={label}
            title={label}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--dash-text-tertiary)] transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.94] disabled:pointer-events-none disabled:opacity-40 ${toneClass} ${className}`}
            {...props}
        >
            {children}
        </button>
    );
});

/** Recherche en pilule, cohérente avec le reste du tableau de bord. */
export function SearchField({
    value,
    onChange,
    placeholder,
}: {
    value: string;
    onChange: (v: string) => void;
    placeholder: string;
}) {
    return (
        <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--dash-text-tertiary)]" />
            <input
                type="search"
                value={value}
                onChange={(e) => onChange(e.target.value)}
                placeholder={placeholder}
                className="h-10 w-full rounded-full border border-[var(--dash-border)] bg-white pl-10 pr-4 text-sm text-[var(--dash-text)] outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-[var(--dash-text-muted)] focus:border-[var(--dash-accent)] focus:shadow-[0_0_0_3px_rgba(255,106,26,0.12)]"
            />
        </div>
    );
}

/** Interrupteur « Mes contenus uniquement ». */
export function MineToggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
    return (
        <label className="flex h-10 cursor-pointer select-none items-center gap-2 whitespace-nowrap rounded-full border border-[var(--dash-border)] bg-white px-4 text-sm font-medium text-[var(--dash-text-secondary)] transition-[border-color,color] duration-150 has-[:checked]:border-[var(--dash-ink)] has-[:checked]:text-[var(--dash-text)]">
            <input
                type="checkbox"
                checked={checked}
                onChange={(e) => onChange(e.target.checked)}
                className="h-4 w-4 accent-[var(--dash-accent)]"
            />
            {label}
        </label>
    );
}

/** Pilule de filtre (même dessin que la page Compétences). */
export function FilterPill({
    active,
    onClick,
    children,
    title,
}: {
    active: boolean;
    onClick: () => void;
    children: ReactNode;
    title?: string;
}) {
    return (
        <button
            type="button"
            aria-pressed={active}
            onClick={onClick}
            title={title}
            className={`inline-flex items-center gap-2 rounded-full border py-1 pl-1.5 pr-3 text-sm font-semibold whitespace-nowrap transition-[background-color,color,border-color,transform] duration-150 ease-out active:scale-[0.97] ${
                active
                    ? "border-[var(--dash-ink)] bg-[var(--dash-ink)] text-[var(--dash-on-ink)]"
                    : "border-[var(--dash-border)] bg-white text-[var(--dash-text)] hover:border-[var(--dash-border-hover)]"
            }`}
        >
            {children}
        </button>
    );
}

/** Lignes fantômes pendant le chargement. */
export function ListSkeleton({ rows = 5 }: { rows?: number }) {
    return (
        <ul className="divide-y divide-[var(--dash-border-light)]" aria-busy="true" aria-label="Chargement">
            {Array.from({ length: rows }, (_, i) => (
                <li key={i} className="flex items-center gap-4 px-4 py-3.5">
                    <div className="wk-skel h-10 w-10 rounded-xl" />
                    <div className="flex-1 space-y-2">
                        <div className="wk-skel h-3.5 w-2/5 rounded-full" />
                        <div className="wk-skel h-3 w-1/4 rounded-full" />
                    </div>
                    <div className="wk-skel hidden h-6 w-28 rounded-full md:block" />
                </li>
            ))}
        </ul>
    );
}

/** État vide d'une liste. */
export function ListEmpty({ icon, title, text, action }: { icon: ReactNode; title: string; text: string; action?: ReactNode }) {
    return (
        <div className="dash-empty">
            <div className="dash-empty-icon">{icon}</div>
            <p className="dash-empty-title">{title}</p>
            <p className="dash-empty-text">{text}</p>
            {action}
        </div>
    );
}

/** Fil « Cours › Section » sous le titre d'un contenu. */
export function CoursePath({ course, section }: { course?: string; section?: string }) {
    return (
        <p className="mt-0.5 truncate text-xs text-[var(--dash-text-tertiary)]">
            {course || "Cours inconnu"}
            <span className="mx-1.5 text-[var(--dash-text-muted)]">›</span>
            <span className="text-[var(--dash-text-secondary)]">{section || "Section inconnue"}</span>
        </p>
    );
}
