import type { Metadata } from "next";
import Link from "next/link";
import dbConnect from "@/lib/mongodb";
import { loadCoverage } from "@/lib/curriculumCoverage";
import { LEVEL_LABEL, levelRank, subjectLabel } from "@/lib/curriculumLabels";
import { Eyebrow } from "@/components/wk/primitives";

/*
 * Page publique « Nos programmes » : la preuve que Workyt suit les programmes
 * officiels en vigueur (agrément, dossiers de subvention, parents, profs).
 * Tout vient de la base : texte officiel suivi, date de mise à jour et part des
 * compétences déjà couvertes (même règle que l'espace rédacteurs).
 */

export const revalidate = 3600;

export const metadata: Metadata = {
    title: "Nos programmes 2026-2027",
    description:
        "Les programmes officiels de l'Éducation nationale suivis par Workyt, du collège au lycée : texte de référence, date de mise à jour et part des compétences couvertes.",
    alternates: { canonical: "https://workyt.fr/programmes" },
};

interface SubjectRow {
    subject: string;
    chapters: number;
    skills: number;
    done: number;
    sources: string[];
}

const CYCLE_GROUPS: { title: string; levels: string[] }[] = [
    { title: "Collège", levels: ["6eme", "5eme", "4eme", "3eme"] },
    { title: "Lycée général et technologique", levels: ["2nde", "1ere", "terminale"] },
    { title: "Supérieur", levels: ["bts1", "bts2", "l1", "l2", "l3", "master1", "master2"] },
];

/**
 * Référence courte d'un texte officiel : « Arrêté du … · BO n° … du … ».
 * Les sources en base contiennent parfois des notes de travail : on n'en
 * garde que les références vérifiables.
 */
const MONTHS = "janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre";
function shortSource(ref: string): string {
    const date = String.raw`(?:1er|\d{1,2})\s+(?:${MONTHS})\s+\d{4}`;
    const arrete = ref.match(new RegExp(String.raw`arrêté du\s+${date}`, "i"))?.[0];
    const bo = ref.match(new RegExp(String.raw`BO(?:\s+spécial)?\s+n\s?°\s?\d+\s+du\s+${date}`, "i"))?.[0];
    const parts = [arrete && arrete.charAt(0).toUpperCase() + arrete.slice(1), bo].filter(Boolean) as string[];
    if (parts.length) return parts.join(" · ").replace(/n\s?°\s?/g, "n°");
    return ref.length > 90 ? `${ref.slice(0, 87).trimEnd()}…` : ref;
}

const dateFr = (d: Date) => d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
const pct = (done: number, total: number) => (total ? Math.round((done / total) * 100) : 0);

export default async function ProgrammesPage() {
    await dbConnect();
    const chapters = await loadCoverage();

    // Niveau → matière → totaux
    const byLevel = new Map<string, Map<string, SubjectRow>>();
    let lastUpdate = new Date(0);
    for (const ch of chapters) {
        if (ch.updatedAt && new Date(ch.updatedAt) > lastUpdate) lastUpdate = new Date(ch.updatedAt);
        const subjects = byLevel.get(ch.level) || new Map<string, SubjectRow>();
        const row = subjects.get(ch.subject) || { subject: ch.subject, chapters: 0, skills: 0, done: 0, sources: [] };
        row.chapters += 1;
        row.skills += ch.skills.length;
        row.done += ch.skills.filter((s) => s.state === "done").length;
        const ref = ch.sourceReference ? shortSource(ch.sourceReference) : "";
        if (ref && !row.sources.includes(ref)) row.sources.push(ref);
        subjects.set(ch.subject, row);
        byLevel.set(ch.level, subjects);
    }

    const totalSkills = chapters.reduce((n, c) => n + c.skills.length, 0);
    const totalDone = chapters.reduce((n, c) => n + c.skills.filter((s) => s.state === "done").length, 0);
    const schoolLevels = [...byLevel.keys()].filter((l) => levelRank(l) <= levelRank("terminale")).length;
    const subjectsCount = new Set(chapters.map((c) => c.subject)).size;

    return (
        <div className="min-h-screen bg-[var(--wk-paper)] text-[var(--wk-ink)]">
            <header className="border-b border-[rgba(26,21,18,0.08)]">
                <div className="mx-auto w-full max-w-5xl px-4 pb-10 pt-10 sm:px-6 md:pb-14">
                    <Eyebrow>Programmes officiels</Eyebrow>
                    <h1 className="font-serif-display mt-5 text-[clamp(2.4rem,6vw,4rem)] leading-[0.95]">
                        Nos programmes <span className="text-[var(--wk-accent)]">2026-2027</span>
                    </h1>
                    <p className="mt-5 max-w-[62ch] text-lg leading-relaxed text-[rgba(26,21,18,0.7)]">
                        Workyt suit les programmes de l&apos;Éducation nationale en vigueur cette année, de la 6e à la Terminale.
                        Pour chaque classe et chaque matière : le texte officiel de référence et la part du programme que nos
                        cours, quiz et fiches couvrent déjà.
                    </p>

                    <dl className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
                        {[
                            [String(schoolLevels), "classes, de la 6e à la Terminale"],
                            [String(subjectsCount), "matières"],
                            [totalSkills.toLocaleString("fr-FR"), "compétences du programme"],
                            [dateFr(lastUpdate), "dernière mise à jour"],
                        ].map(([value, label]) => (
                            <div key={label} className="rounded-2xl border border-[rgba(26,21,18,0.08)] bg-white px-4 py-3">
                                <dt className="sr-only">{label}</dt>
                                <dd>
                                    <span className="font-serif-display block text-[clamp(1.4rem,3vw,2rem)] leading-tight">{value}</span>
                                    <span className="text-sm text-[rgba(26,21,18,0.6)]">{label}</span>
                                </dd>
                            </div>
                        ))}
                    </dl>
                </div>
            </header>

            <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6">
                {/* Méthode */}
                <section aria-labelledby="methode" className="rounded-3xl border border-[rgba(26,21,18,0.08)] bg-white p-6 sm:p-8">
                    <h2 id="methode" className="font-serif-display text-2xl">Notre méthode</h2>
                    <ol className="mt-5 grid gap-5 sm:grid-cols-3">
                        {[
                            ["Repris des textes officiels", "Chaque programme est repris du Bulletin officiel de l'Éducation nationale (arrêtés et annexes), découpé en chapitres et en compétences. La référence exacte est indiquée pour chaque matière."],
                            ["Mis à jour à chaque réforme", "Quand un nouveau programme entre en vigueur, nous le remplaçons pour la classe concernée. En 2026-2027, notamment : maths et français en 5e, maths en Seconde et en Première, EMC et technologie en 3e."],
                            ["Relu par l'équipe pédagogique", "La relecture des programmes par nos bénévoles correcteurs est en cours. Chaque cours est vérifié par un correcteur avant sa publication, et les fiches certifiées sont relues par l'équipe."],
                        ].map(([title, text], i) => (
                            <li key={title}>
                                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--wk-accent)] text-sm font-bold text-white">{i + 1}</span>
                                <p className="mt-3 font-semibold">{title}</p>
                                <p className="mt-1 text-sm leading-relaxed text-[rgba(26,21,18,0.65)]">{text}</p>
                            </li>
                        ))}
                    </ol>
                    <p className="mt-6 border-t border-[rgba(26,21,18,0.06)] pt-4 text-sm text-[rgba(26,21,18,0.65)]">
                        Couverture actuelle : <strong className="text-[var(--wk-ink)]">{pct(totalDone, totalSkills)} %</strong> des compétences
                        ont déjà un cours, un quiz ou une fiche certifiée. Le reste constitue la feuille de route de nos rédacteurs
                        bénévoles.{" "}
                        <Link href="/adhesion" className="font-semibold text-[var(--wk-accent)] hover:underline">
                            Rejoindre l&apos;équipe
                        </Link>
                    </p>
                </section>

                {/* Niveaux */}
                {CYCLE_GROUPS.map((group) => {
                    const levels = group.levels.filter((l) => byLevel.has(l));
                    if (levels.length === 0) return null;
                    return (
                        <section key={group.title} className="mt-12" aria-labelledby={`g-${group.title}`}>
                            <h2 id={`g-${group.title}`} className="font-serif-display text-3xl">{group.title}</h2>
                            {group.title === "Supérieur" && (
                                <p className="mt-2 text-sm text-[rgba(26,21,18,0.6)]">
                                    Il n&apos;existe pas de programme national dans le supérieur : nous suivons les référentiels nationaux de diplômes.
                                </p>
                            )}
                            <div className="mt-6 space-y-8">
                                {levels.map((level) => {
                                    const rows = [...byLevel.get(level)!.values()].sort((a, b) => subjectLabel(a.subject).localeCompare(subjectLabel(b.subject), "fr"));
                                    return (
                                        <div key={level} id={level} className="scroll-mt-24">
                                            <h3 className="mb-3 text-lg font-semibold">{LEVEL_LABEL[level] ?? level}</h3>
                                            <ul className="divide-y divide-[rgba(26,21,18,0.06)] overflow-hidden rounded-2xl border border-[rgba(26,21,18,0.08)] bg-white">
                                                {rows.map((r) => {
                                                    const p = pct(r.done, r.skills);
                                                    return (
                                                        <li key={r.subject} className="grid gap-x-6 gap-y-2 px-5 py-4 sm:grid-cols-[minmax(0,10rem)_minmax(0,1fr)_9rem] sm:items-center">
                                                            <span className="font-semibold">{subjectLabel(r.subject)}</span>
                                                            <span className="text-sm text-[rgba(26,21,18,0.6)]">
                                                                {r.sources.join(" ; ") || "Référence à préciser"}
                                                                <span className="block text-xs text-[rgba(26,21,18,0.45)]">
                                                                    {r.chapters} chapitre{r.chapters > 1 ? "s" : ""} · {r.skills} compétences
                                                                </span>
                                                            </span>
                                                            <span className="flex items-center gap-2">
                                                                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-[rgba(26,21,18,0.08)]" aria-hidden="true">
                                                                    <span className="block h-full rounded-full bg-[var(--wk-accent)]" style={{ width: `${Math.max(p, p > 0 ? 4 : 0)}%` }} />
                                                                </span>
                                                                <span className="w-16 text-right text-sm font-semibold tabular-nums">{p} %</span>
                                                            </span>
                                                        </li>
                                                    );
                                                })}
                                            </ul>
                                        </div>
                                    );
                                })}
                            </div>
                        </section>
                    );
                })}

                <p className="mt-12 text-sm text-[rgba(26,21,18,0.55)]">
                    Une erreur ou un programme qui manque ? Écris-nous à{" "}
                    <a href="mailto:admin@workyt.fr" className="font-semibold text-[var(--wk-ink)] hover:text-[var(--wk-accent)]">admin@workyt.fr</a>.
                </p>
            </div>
        </div>
    );
}
