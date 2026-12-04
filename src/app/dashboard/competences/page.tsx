"use client";

import { useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import Link from "next/link";
import { ChevronDown, PenLine } from "lucide-react";
import "../styles/dashboard-theme.css";
import { LEVEL_LABEL, LEVEL_TO_NIVEAU, SUBJECT_TO_MATIERE, subjectLabel } from "@/lib/curriculumLabels";

/*
 * Espace des rédacteurs : le programme officiel d'un niveau, chapitre par
 * chapitre, avec ce que Workyt traite déjà. On choisit un chapitre sans cours
 * et on l'écrit (le formulaire de création arrive prérempli).
 */

type SkillState = "done" | "pending" | "todo";
interface Skill { id: string; description: string; state: SkillState }
interface CourseRef { id: string; title: string; status: string }
interface Chapter {
  nodeId: string;
  subject: string;
  theme: string;
  chapter: string;
  examFrequency: number;
  version: string;
  courses: CourseRef[];
  quizzes: number;
  skills: Skill[];
}
interface LevelTotal { level: string; total: number; todo: number }
interface Coverage { levels: LevelTotal[]; chapters: Chapter[]; unlinked: (CourseRef & { matiere: string })[] }

const STATE: Record<SkillState, { label: string; dot: string }> = {
  todo: { label: "à traiter", dot: "bg-[var(--dash-accent)]" },
  pending: { label: "cours en préparation", dot: "bg-[#f2b84b]" },
  done: { label: "traitées", dot: "bg-[#3fae2a]" },
};

const COURSE_STATUS: Record<string, string> = {
  publie: "publié",
  en_attente_publication: "en attente de publication",
  en_attente_verification: "en attente de vérification",
};

const LEVEL_KEY = "wk-dash-competences-level";

const count = (skills: Skill[], s: SkillState) => skills.filter((k) => k.state === s).length;

export default function CompetencesPage() {
  const { data: session } = useSession();
  const token = session?.accessToken;

  const [level, setLevel] = useState<string | null>(null);
  const [data, setData] = useState<Coverage | null>(null);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [subject, setSubject] = useState("");
  const [onlyTodo, setOnlyTodo] = useState(true);

  // Niveau : celui choisi la dernière fois, sinon le premier qui a du travail
  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(LEVEL_KEY);
    } catch {
      /* navigation privée : pas de mémoire */
    }
    fetch("/api/curriculum/coverage", { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d: Coverage) => {
        if (cancelled) return;
        const known = d.levels.map((l) => l.level);
        setLevel(saved && known.includes(saved) ? saved : d.levels.find((l) => l.todo > 0)?.level ?? known[0] ?? null);
      })
      .catch(() => !cancelled && setError(true));
    return () => {
      cancelled = true;
    };
  }, [token]);

  useEffect(() => {
    if (!token || !level) return;
    let cancelled = false;
    fetch(`/api/curriculum/coverage?level=${encodeURIComponent(level)}`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d: Coverage) => {
        if (cancelled) return;
        setData(d);
        setLoadedFor(level);
      })
      .catch(() => !cancelled && setError(true));
    return () => {
      cancelled = true;
    };
  }, [token, level]);

  const chooseLevel = (l: string) => {
    setLevel(l);
    setSubject("");
    try {
      localStorage.setItem(LEVEL_KEY, l);
    } catch {
      /* rien */
    }
  };

  const chapters = useMemo(() => (loadedFor === level ? data?.chapters ?? [] : []), [data, loadedFor, level]);
  const subjects = useMemo(() => [...new Set(chapters.map((c) => c.subject))], [chapters]);
  const visible = chapters.filter((c) => (!subject || c.subject === subject) && (!onlyTodo || count(c.skills, "todo") > 0));
  const allSkills = chapters.filter((c) => !subject || c.subject === subject).flatMap((c) => c.skills);
  const loading = !error && (level === null || loadedFor !== level);

  // Regroupement matière → chapitres, dans l'ordre du programme
  const groups = useMemo(() => {
    const m = new Map<string, Chapter[]>();
    for (const c of visible) m.set(c.subject, [...(m.get(c.subject) || []), c]);
    return [...m];
  }, [visible]);

  return (
    <div className="dash-container pb-16">
      <div className="dash-main-header">
        <h1 className="dash-main-title">Compétences à traiter</h1>
        <p className="dash-main-subtitle">
          Le programme officiel, niveau par niveau. Choisis un chapitre que Workyt ne traite pas encore et écris son cours.
        </p>
      </div>

      {error && (
        <div className="dash-empty">
          <p className="dash-empty-title">Impossible de charger le programme</p>
          <p className="dash-empty-text">Recharge la page. Si ça continue, préviens un administrateur.</p>
        </div>
      )}

      {/* Niveaux */}
      {data && (
        <div className="-mx-4 mb-6 overflow-x-auto px-4 sm:mx-0 sm:px-0" role="tablist" aria-label="Niveau">
          <div className="flex w-max gap-2">
            {data.levels.map((l) => {
              const active = l.level === level;
              return (
                <button
                  key={l.level}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => chooseLevel(l.level)}
                  className={`flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition-[background-color,color,border-color,transform] duration-150 ease-out active:scale-[0.97] ${
                    active
                      ? "border-[var(--dash-ink)] bg-[var(--dash-ink)] text-[var(--dash-on-ink)]"
                      : "border-[var(--dash-border)] bg-white text-[var(--dash-text)] hover:border-[var(--dash-border-hover)]"
                  }`}
                >
                  {LEVEL_LABEL[l.level] ?? l.level}
                  <span
                    className={`rounded-full px-1.5 text-xs tabular-nums ${
                      l.todo === 0
                        ? "bg-[#eaf7e4] text-[#2c7a1c]"
                        : active
                          ? "bg-[var(--dash-accent)] text-white"
                          : "bg-[var(--dash-accent-light)] text-[var(--dash-accent-hover)]"
                    }`}
                    title={`${l.todo} compétences à traiter sur ${l.total}`}
                  >
                    {l.todo}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {loading && !error && (
        <div className="space-y-3">
          <div className="wk-skel h-32 rounded-2xl" />
          <div className="wk-skel h-16 rounded-2xl" />
          <div className="wk-skel h-16 rounded-2xl" />
        </div>
      )}

      {!loading && data && level && (
        <>
          <Summary skills={allSkills} level={level} subject={subject} />

          <div className="mb-5 mt-6 flex flex-wrap items-center gap-2">
            <Pill active={!subject} onClick={() => setSubject("")}>
              Toutes les matières
            </Pill>
            {subjects.map((s) => (
              <Pill key={s} active={subject === s} onClick={() => setSubject(s)}>
                {subjectLabel(s)}
                <span className="ml-1.5 tabular-nums opacity-60">
                  {chapters.filter((c) => c.subject === s).reduce((n, c) => n + count(c.skills, "todo"), 0)}
                </span>
              </Pill>
            ))}
            <label className="ml-auto flex cursor-pointer items-center gap-2 text-sm text-[var(--dash-text-secondary)]">
              <input
                type="checkbox"
                checked={onlyTodo}
                onChange={(e) => setOnlyTodo(e.target.checked)}
                className="h-4 w-4 accent-[var(--dash-accent)]"
              />
              Seulement ce qui reste à traiter
            </label>
          </div>

          {groups.length === 0 ? (
            <div className="dash-empty">
              <p className="dash-empty-title">Tout est traité ici</p>
              <p className="dash-empty-text">Décoche « Seulement ce qui reste à traiter » pour revoir les chapitres déjà couverts.</p>
            </div>
          ) : (
            <div className="space-y-8">
              {groups.map(([s, list]) => (
                <section key={s}>
                  <h2 className="mb-3 flex items-baseline justify-between gap-3 font-[family-name:var(--dash-font-display)] text-xl">
                    {subjectLabel(s)}
                    <span className="text-sm font-semibold text-[var(--dash-text-tertiary)]">
                      {list.length} chapitre{list.length > 1 ? "s" : ""}
                    </span>
                  </h2>
                  <div className="space-y-2">
                    {list.map((c) => (
                      <ChapterRow key={c.nodeId} chapter={c} level={level} />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}

          {data.unlinked.length > 0 && (
            <section className="mt-12">
              <h2 className="font-[family-name:var(--dash-font-display)] text-xl">Cours de ce niveau sans chapitre</h2>
              <p className="mt-1 text-sm text-[var(--dash-text-secondary)]">
                Ils ne sont rattachés à aucun chapitre du programme : leurs quiz ne font pas avancer la progression des élèves.
                Un administrateur peut les rattacher depuis Programmes.
              </p>
              <ul className="mt-3 divide-y divide-[var(--dash-border)] rounded-2xl border border-[var(--dash-border)] bg-white">
                {data.unlinked.map((c) => (
                  <li key={c.id} className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-3 text-sm">
                    <Link href={`/dashboard/cours/${c.id}`} className="font-medium hover:text-[var(--dash-accent-hover)]">
                      {c.title}
                    </Link>
                    <span className="text-[var(--dash-text-tertiary)]">
                      {c.matiere} · {COURSE_STATUS[c.status] ?? c.status}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}

function Pill({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-full px-3.5 py-1.5 text-sm font-semibold transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.97] ${
        active ? "bg-[var(--dash-accent-light)] text-[var(--dash-accent-hover)]" : "text-[var(--dash-text-secondary)] hover:bg-[var(--dash-bg-secondary)]"
      }`}
    >
      {children}
    </button>
  );
}

function Summary({ skills, level, subject }: { skills: Skill[]; level: string; subject: string }) {
  const total = skills.length;
  const todo = count(skills, "todo");
  const parts: SkillState[] = ["done", "pending", "todo"];
  return (
    <div className="rounded-2xl border border-[var(--dash-border)] bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <p>
          <span className="font-[family-name:var(--dash-font-display)] text-5xl leading-none tabular-nums">{todo}</span>
          <span className="ml-2 text-[var(--dash-text-secondary)]">
            compétence{todo > 1 ? "s" : ""} à traiter sur {total}
          </span>
        </p>
        <p className="text-sm text-[var(--dash-text-tertiary)]">
          {LEVEL_LABEL[level] ?? level}
          {subject ? ` · ${subjectLabel(subject)}` : ""}
        </p>
      </div>
      {total > 0 && (
        <div className="mt-4 flex h-2.5 overflow-hidden rounded-full bg-[var(--dash-bg-secondary)]" aria-hidden="true">
          {parts.map((p) => {
            const n = count(skills, p);
            return n ? <div key={p} className={STATE[p].dot} style={{ width: `${(n / total) * 100}%` }} /> : null;
          })}
        </div>
      )}
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
        {parts.map((p) => (
          <li key={p} className="flex items-center gap-2">
            <span className={`h-2.5 w-2.5 rounded-full ${STATE[p].dot}`} />
            <span className="font-semibold tabular-nums">{count(skills, p)}</span>
            <span className="text-[var(--dash-text-secondary)]">{STATE[p].label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ChapterRow({ chapter, level }: { chapter: Chapter; level: string }) {
  const [open, setOpen] = useState(false);
  const todo = count(chapter.skills, "todo");
  const total = chapter.skills.length;
  const hasCourse = chapter.courses.length > 0;

  // Le formulaire de création arrive avec le niveau, la matière et le titre
  const createHref = `/dashboard/cours/nouveau?${new URLSearchParams({
    titre: chapter.chapter,
    niveau: LEVEL_TO_NIVEAU[level] ?? "",
    matiere: SUBJECT_TO_MATIERE[chapter.subject] ?? "",
  })}`;

  return (
    <div className="rounded-2xl border border-[var(--dash-border)] bg-white">
      <div className="flex items-center gap-3 px-4 py-3">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="flex min-w-0 flex-1 items-center gap-3 text-left"
        >
          <ChevronDown
            className={`h-4 w-4 shrink-0 text-[var(--dash-text-tertiary)] transition-transform duration-200 ease-out motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
          />
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">{chapter.chapter}</span>
            <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--dash-text-tertiary)]">
              {chapter.theme}
              <span>·</span>
              <span className={todo ? "font-semibold text-[var(--dash-accent-hover)]" : ""}>
                {todo ? `${todo}/${total} à traiter` : `${total} traitée${total > 1 ? "s" : ""}`}
              </span>
              {chapter.examFrequency > 70 && (
                <span className="rounded-full bg-[var(--dash-accent-light)] px-2 py-0.5 font-semibold text-[var(--dash-accent-hover)]">
                  Souvent à l&apos;examen
                </span>
              )}
            </span>
          </span>
        </button>
        {!hasCourse && (
          <Link
            href={createHref}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--dash-ink)] px-3.5 py-2 text-xs font-semibold text-[var(--dash-on-ink)] transition-transform duration-150 ease-out active:scale-[0.97]"
          >
            <PenLine className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Écrire ce cours</span>
            <span className="sm:hidden">Écrire</span>
          </Link>
        )}
      </div>

      {open && (
        <div className="border-t border-[var(--dash-border)] px-4 pb-4 pt-3">
          {hasCourse && (
            <p className="mb-2 text-sm text-[var(--dash-text-secondary)]">
              {chapter.courses.map((c, i) => (
                <span key={c.id}>
                  {i > 0 && ", "}
                  <Link href={`/dashboard/cours/${c.id}`} className="font-medium text-[var(--dash-text)] hover:text-[var(--dash-accent-hover)]">
                    {c.title}
                  </Link>{" "}
                  ({COURSE_STATUS[c.status] ?? c.status})
                </span>
              ))}
              {chapter.quizzes > 0 && ` · ${chapter.quizzes} quiz rattaché${chapter.quizzes > 1 ? "s" : ""}`}
            </p>
          )}
          <ul className="space-y-1.5">
            {chapter.skills.map((s) => (
              <li key={s.id} className="flex items-start gap-2.5 text-sm">
                <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${STATE[s.state].dot}`} title={STATE[s.state].label} />
                <span className={s.state === "done" ? "text-[var(--dash-text-tertiary)]" : ""}>{s.description}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
