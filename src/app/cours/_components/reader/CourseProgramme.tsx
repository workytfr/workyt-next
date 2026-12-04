"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, ChevronDown, ScrollText } from "lucide-react";

/*
 * Mention « Programme officiel » d'un cours : la version suivie, le texte de
 * référence et les compétences du programme que le cours couvre. N'apparaît
 * que si le cours est rattaché à au moins un chapitre du programme.
 */
interface Programme {
    version: string | null;
    sources: string[];
    chapters: { chapter: string; skills: string[] }[];
}

export default function CourseProgramme({ courseId }: { courseId: string }) {
    const [data, setData] = useState<Programme | null>(null);
    const [open, setOpen] = useState(false);

    useEffect(() => {
        let cancelled = false;
        fetch(`/api/curriculum/for-course?courseId=${encodeURIComponent(courseId)}`)
            .then((r) => (r.ok ? r.json() : null))
            .then((d) => !cancelled && setData(d))
            .catch(() => {});
        return () => {
            cancelled = true;
        };
    }, [courseId]);

    if (!data || data.chapters.length === 0) return null;
    const skillsCount = data.chapters.reduce((n, c) => n + c.skills.length, 0);

    return (
        <div className="mt-4 max-w-3xl rounded-2xl border border-[rgba(26,21,18,0.08)] bg-white">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#fff1e6] px-2.5 py-1 text-xs font-semibold text-[#c24a0a]">
                    <ScrollText className="h-3.5 w-3.5" /> Programme officiel {data.version}
                </span>
                <span className="min-w-0 flex-1 text-xs text-[rgba(26,21,18,0.6)]">{data.sources.join(" ; ")}</span>
                <button
                    type="button"
                    onClick={() => setOpen((v) => !v)}
                    aria-expanded={open}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--wk-ink)] transition-transform duration-150 ease-out active:scale-[0.97]"
                >
                    {skillsCount} compétence{skillsCount > 1 ? "s" : ""} couverte{skillsCount > 1 ? "s" : ""}
                    <ChevronDown className={`h-3.5 w-3.5 transition-transform duration-200 ease-out motion-reduce:transition-none ${open ? "rotate-180" : ""}`} />
                </button>
            </div>
            {open && (
                <div className="border-t border-[rgba(26,21,18,0.06)] px-4 pb-4 pt-3">
                    {data.chapters.map((c) => (
                        <div key={c.chapter} className="mt-1 first:mt-0">
                            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[rgba(26,21,18,0.5)]">{c.chapter}</p>
                            <ul className="mt-2 space-y-1.5">
                                {c.skills.map((s) => (
                                    <li key={s} className="flex items-start gap-2 text-sm">
                                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--wk-accent)]" strokeWidth={3} />
                                        {s}
                                    </li>
                                ))}
                            </ul>
                        </div>
                    ))}
                    <Link href="/programmes" className="mt-3 inline-block text-xs font-semibold text-[rgba(26,21,18,0.6)] hover:text-[var(--wk-accent)]">
                        Comment nous suivons les programmes
                    </Link>
                </div>
            )}
        </div>
    );
}
