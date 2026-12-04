"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Check, ChevronDown, Target } from "lucide-react";
import { MATIERE_TO_SUBJECTS, NIVEAU_TO_LEVEL } from "@/lib/curriculumLabels";
import { suggestCompetencies, type Suggestion } from "@/lib/suggestCompetencies";

/*
 * Compétences d'une fiche de révision.
 *
 * - FicheCompetencyList : ce que la fiche fait travailler, montré à tous une
 *   fois la fiche certifiée par l'équipe.
 * - FicheCompetencyPicker : l'équipe coche les compétences du programme que la
 *   fiche traite. Les plus probables sont proposées d'après le titre et le
 *   texte, et précochées tant que rien n'a été enregistré. Elles comptent alors comme « traitées » dans l'espace
 *   rédacteurs (Compétences à traiter) tant que la fiche est certifiée.
 */

export interface FicheSkill {
    id: string;
    description: string;
    chapter: string;
}

export const isCertified = (status?: string) => status === "Certifiée" || status === "Vérifiée";

export function FicheCompetencyList({ skills }: { skills: FicheSkill[] }) {
    const byChapter = useMemo(() => {
        const m = new Map<string, FicheSkill[]>();
        for (const s of skills) m.set(s.chapter, [...(m.get(s.chapter) || []), s]);
        return [...m];
    }, [skills]);

    if (skills.length === 0) return null;
    return (
        <section className="rounded-3xl border border-[rgba(26,21,18,0.08)] bg-white p-5 sm:p-6" aria-labelledby="fiche-competences">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 id="fiche-competences" className="font-serif-display flex items-center gap-2 text-xl">
                    <Target className="h-5 w-5 text-[var(--wk-accent)]" />
                    Ce que cette fiche fait travailler
                </h2>
                <Link href="/progression" className="text-sm font-semibold text-[rgba(26,21,18,0.6)] hover:text-[var(--wk-accent)]">
                    Voir ma progression
                </Link>
            </div>
            <div className="mt-4 space-y-4">
                {byChapter.map(([chapter, list]) => (
                    <div key={chapter}>
                        <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[rgba(26,21,18,0.5)]">{chapter}</p>
                        <ul className="mt-2 space-y-1.5">
                            {list.map((s) => (
                                <li key={s.id} className="flex items-start gap-2.5 text-sm">
                                    <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#fff1e6] text-[var(--wk-accent)]">
                                        <Check className="h-3 w-3" strokeWidth={3} />
                                    </span>
                                    {s.description}
                                </li>
                            ))}
                        </ul>
                    </div>
                ))}
            </div>
            <p className="mt-4 text-xs text-[rgba(26,21,18,0.5)]">Compétences du programme officiel, vérifiées par l&apos;équipe Workyt.</p>
        </section>
    );
}

interface Node {
    nodeId: string;
    chapter: string;
    theme: string;
    skills: { skillId: string; description: string; keywords?: string[] }[];
}

export function FicheCompetencyPicker({
    ficheId,
    title,
    content,
    level,
    subject,
    status,
    selected,
    token,
    onSaved,
}: {
    ficheId: string;
    title: string;
    content: string;
    level: string;
    subject: string;
    status: string;
    selected: FicheSkill[];
    token?: string;
    onSaved: (skills: FicheSkill[]) => void;
}) {
    const programmeLevel = NIVEAU_TO_LEVEL[level];
    const programmeSubjects = MATIERE_TO_SUBJECTS[subject] ?? [];
    const query = programmeLevel && programmeSubjects.length ? `${programmeLevel}|${programmeSubjects.join(",")}` : "";

    const [nodes, setNodes] = useState<Node[]>([]);
    const [loadedFor, setLoadedFor] = useState<string | null>(null);
    const [picked, setPicked] = useState<Set<string>>(() => new Set(selected.map((s) => s.id)));
    const [open, setOpen] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState<string | null>(null);
    const [suggestions, setSuggestions] = useState<Suggestion[]>([]);

    useEffect(() => {
        if (!query) return;
        let cancelled = false;
        Promise.all(
            programmeSubjects.map((s) =>
                fetch(`/api/curriculum?level=${encodeURIComponent(programmeLevel)}&subject=${encodeURIComponent(s)}`)
                    .then((r) => (r.ok ? r.json() : { nodes: [] }))
                    .then((d) => (d.nodes || []) as Node[])
                    .catch(() => [] as Node[])
            )
        ).then((lists) => {
            if (cancelled) return;
            const all = lists.flat();
            const sugg = suggestCompetencies(title, content || "", all);
            setNodes(all);
            setSuggestions(sugg);
            // Rien d'enregistré : on précoche les suggestions, à vérifier avant d'enregistrer
            setPicked((prev) => (prev.size ? prev : new Set(sugg.map((x) => x.skillId))));
            setLoadedFor(query);
        });
        return () => {
            cancelled = true;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps -- `query` résume niveau et matières
    }, [query]);

    const suggested = selected.length === 0 && suggestions.length > 0;
    const initial = useMemo(() => new Set(selected.map((s) => s.id)), [selected]);
    const dirty = picked.size !== initial.size || [...picked].some((id) => !initial.has(id));

    if (!query) {
        return <p className="text-sm text-[rgba(26,21,18,0.6)]">Pas de programme en base pour ce niveau ou cette matière.</p>;
    }
    if (loadedFor !== query) return <div className="wk-skel h-24 rounded-2xl" />;
    if (nodes.length === 0) {
        return <p className="text-sm text-[rgba(26,21,18,0.6)]">Pas de programme en base pour ce niveau ou cette matière.</p>;
    }

    const toggle = (id: string) =>
        setPicked((prev) => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });

    const save = async () => {
        setSaving(true);
        setMessage(null);
        try {
            const res = await fetch(`/api/fiches/${ficheId}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${token || ""}` },
                body: JSON.stringify({ competencies: [...picked] }),
            });
            if (!res.ok) throw new Error();
            const skills = nodes.flatMap((n) =>
                n.skills.filter((s) => picked.has(s.skillId)).map((s) => ({ id: s.skillId, description: s.description, chapter: n.chapter }))
            );
            onSaved(skills);
            setMessage("Enregistré");
        } catch {
            setMessage("L'enregistrement a échoué, réessaie.");
        } finally {
            setSaving(false);
        }
    };

    return (
        <div>
            <p className="text-xs text-[rgba(26,21,18,0.6)]">
                Coche ce que la fiche traite vraiment.{" "}
                {isCertified(status)
                    ? "Les élèves les verront sur la fiche."
                    : "Elles s'afficheront et compteront une fois la fiche certifiée."}
            </p>
            {suggestions.length > 0 && (
                <div className="mt-3 rounded-xl bg-[#fff1e6] p-3">
                    <p className="text-xs font-semibold text-[#c24a0a]">
                        {suggested ? "Proposées d'après le contenu, déjà cochées : vérifie puis enregistre" : "Proposées d'après le contenu"}
                    </p>
                    <ul className="mt-2 space-y-1.5">
                        {suggestions.map((x) => (
                            <li key={x.skillId}>
                                <label className="flex cursor-pointer items-start gap-2 text-xs leading-snug">
                                    <input
                                        type="checkbox"
                                        checked={picked.has(x.skillId)}
                                        onChange={() => toggle(x.skillId)}
                                        className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-[var(--wk-accent)]"
                                    />
                                    <span>
                                        {x.description}
                                        <span className="mt-0.5 block text-[11px] text-[rgba(26,21,18,0.5)]">{x.chapter}</span>
                                    </span>
                                </label>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
            <p className="mt-3 text-xs font-semibold text-[rgba(26,21,18,0.5)]">Tout le programme</p>
            <ul className="mt-1.5 max-h-80 space-y-1 overflow-y-auto pr-1">
                {nodes.map((n) => {
                    const count = n.skills.filter((s) => picked.has(s.skillId)).length;
                    const isOpen = open === n.nodeId;
                    return (
                        <li key={n.nodeId} className="rounded-xl border border-[rgba(26,21,18,0.08)]">
                            <button
                                type="button"
                                onClick={() => setOpen(isOpen ? null : n.nodeId)}
                                aria-expanded={isOpen}
                                className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm"
                            >
                                <ChevronDown
                                    className={`h-3.5 w-3.5 shrink-0 text-[rgba(26,21,18,0.4)] transition-transform duration-200 ease-out motion-reduce:transition-none ${isOpen ? "rotate-180" : ""}`}
                                />
                                <span className="min-w-0 flex-1 font-medium">{n.chapter}</span>
                                {count > 0 && (
                                    <span className="rounded-full bg-[var(--wk-accent)] px-1.5 text-xs font-semibold tabular-nums text-white">{count}</span>
                                )}
                            </button>
                            {isOpen && (
                                <ul className="space-y-1 px-3 pb-3">
                                    {n.skills.map((s) => (
                                        <li key={s.skillId}>
                                            <label className="flex cursor-pointer items-start gap-2 text-xs leading-snug">
                                                <input
                                                    type="checkbox"
                                                    checked={picked.has(s.skillId)}
                                                    onChange={() => toggle(s.skillId)}
                                                    className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-[var(--wk-accent)]"
                                                />
                                                {s.description}
                                            </label>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </li>
                    );
                })}
            </ul>
            <div className="mt-3 flex items-center gap-3">
                <button
                    type="button"
                    onClick={save}
                    disabled={!dirty || saving}
                    className="rounded-full bg-[var(--wk-ink)] px-4 py-2 text-xs font-semibold text-[var(--wk-paper)] transition-[transform,opacity] duration-150 ease-out active:scale-[0.97] disabled:opacity-40"
                >
                    {saving ? "Enregistrement…" : `Enregistrer${picked.size ? ` (${picked.size})` : ""}`}
                </button>
                {message && <span className="text-xs text-[rgba(26,21,18,0.6)]">{message}</span>}
            </div>
        </div>
    );
}
