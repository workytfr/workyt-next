"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getRankProgress, RANKS } from "@/lib/rankSystem";
import RankIcon from "@/components/ui/RankIcon";
import Foxy from "@/components/foxy/Foxy";
import { Eyebrow } from "@/components/wk/primitives";
import { slugToSubject } from "@/utils/subjectSlug";

/*
 * Ma progression, racontée comme dans la Légende : d'abord le monde où l'on
 * se trouve (rang tiré des points), ensuite ce que l'on maîtrise du programme.
 * Le réglage de la classe vit sur /compte/profil-scolaire : on y renvoie
 * au lieu de dupliquer le formulaire ici.
 */

type CompetencyStatus = "not_started" | "in_progress" | "failed" | "mastered";

interface SkillProgress {
  skillId: string;
  description: string;
  status: CompetencyStatus;
  bestScore: number;
  nextReview: string | null;
}

interface ChapterData {
  nodeId: string;
  chapter: string;
  examFrequency: number;
  skills: SkillProgress[];
}

/*
 * La carte du programme. Comme dans la Légende, la Brume recouvre ce qu'on ne
 * connaît pas encore et revient sur ce qu'on n'entretient pas :
 *   lit        maîtrisée, révision pas encore due      → terre éclairée
 *   rising     en cours                                → la Brume se lève
 *   returning  ratée, ou révision arrivée à échéance  → la Brume revient
 *   fog        pas encore vue                          → sous la Brume
 */
type Light = "lit" | "rising" | "returning" | "fog";

const LIGHT: Record<Light, { label: string; dot: string }> = {
  lit: { label: "éclairées", dot: "bg-[var(--wk-accent)]" },
  rising: { label: "en cours", dot: "bg-[#ffc58f]" },
  returning: { label: "la Brume revient", dot: "bg-[#8d87ad]" },
  fog: { label: "sous la Brume", dot: "bg-[rgba(26,21,18,0.15)]" },
};
const LIGHT_ORDER: Light[] = ["lit", "rising", "returning", "fog"];

type Skill = SkillProgress & { light: Light };
type Counts = Record<Light, number>;
interface Place {
  nodeId: string;
  chapter: string;
  examFrequency: number;
  skills: Skill[];
  counts: Counts;
  total: number;
}
interface Province {
  theme: string;
  places: Place[];
}
interface Region {
  provinces: Province[];
  counts: Counts;
  total: number;
  /** Où la Brume revient : les ratées d'abord, puis les révisions dues */
  returning: (Skill & { chapter: string })[];
}

const emptyCounts = (): Counts => ({ lit: 0, rising: 0, returning: 0, fog: 0 });

function lightOf(s: SkillProgress, now: number): Light {
  if (s.status === "failed") return "returning";
  if (s.status !== "not_started" && s.nextReview && new Date(s.nextReview).getTime() <= now) return "returning";
  if (s.status === "mastered") return "lit";
  if (s.status === "in_progress") return "rising";
  return "fog";
}

function buildRegion(themes: Record<string, ChapterData[]>, now: number): Region {
  const counts = emptyCounts();
  const returning: Region["returning"] = [];
  const provinces = Object.entries(themes).map(([theme, chapters]) => ({
    theme,
    places: chapters.map((ch) => {
      const placeCounts = emptyCounts();
      const skills = ch.skills.map((sk) => {
        const light = lightOf(sk, now);
        placeCounts[light]++;
        counts[light]++;
        if (light === "returning") returning.push({ ...sk, light, chapter: ch.chapter });
        return { ...sk, light };
      });
      return { nodeId: ch.nodeId, chapter: ch.chapter, examFrequency: ch.examFrequency, skills, counts: placeCounts, total: skills.length };
    }),
  }));
  returning.sort((a, b) => (a.status === "failed" ? 0 : 1) - (b.status === "failed" ? 0 : 1));
  return { provinces, counts, total: LIGHT_ORDER.reduce((n, l) => n + counts[l], 0), returning: returning.slice(0, 5) };
}

/** Les mondes dans l'ordre du voyage */
const WORLDS = Array.from(new Map(RANKS.map((r) => [r.world, r])).values()).sort((a, b) => a.level - b.level);

const muted = "text-[rgba(26,21,18,0.6)]";
const card = "rounded-3xl border border-[rgba(26,21,18,0.08)] bg-white";

/** « mathematiques » → « Mathématiques » quand la matière est connue du site */
const formatSubject = (s: string) => slugToSubject(s) ?? s.charAt(0).toUpperCase() + s.slice(1).replace(/-/g, " ");

export default function ProgressionClient() {
  const { data: session, status: sessionStatus } = useSession();
  const token = session?.accessToken;

  const [hasProfile, setHasProfile] = useState<boolean | null>(null);
  const [cycle, setCycle] = useState("");
  const [grade, setGrade] = useState("");
  const [subjects, setSubjects] = useState<string[]>([]);
  const [subject, setSubject] = useState("");
  const [region, setRegion] = useState<Region | null>(null);
  const [selected, setSelected] = useState<string | null>(null);

  // Profil scolaire et matières : une seule fois
  useEffect(() => {
    if (!token) return;
    const headers = { Authorization: `Bearer ${token}` };
    Promise.all([
      fetch("/api/student-profile", { headers }).then((r) => r.json()),
      fetch("/api/curriculum/subjects", { headers }).then((r) => r.json()),
    ])
      .then(([profileData, subjectsData]) => {
        const ok = Boolean(profileData.exists && profileData.profile?.currentGrade);
        setHasProfile(ok);
        setCycle(profileData.profile?.cycle || "");
        setGrade(profileData.profile?.currentGrade || "");
        const list: string[] = subjectsData.subjects || [];
        setSubjects(list);
        setSubject(list.includes("mathematiques") ? "mathematiques" : list[0] || "");
      })
      .catch(() => setHasProfile(false));
  }, [token]);

  // Les compétences de la matière choisie. `loadedFor` dit pour quelle requête
  // les données affichées sont valables : tant qu'il diffère, on charge.
  const query = hasProfile && subject ? `${subject}|${grade}|${cycle}` : "";
  const [loadedFor, setLoadedFor] = useState("");

  useEffect(() => {
    if (!token || !query) return;
    let cancelled = false;
    const params = new URLSearchParams({ subject });
    if (grade) params.set("level", grade);
    if (cycle) params.set("cycle", cycle);
    fetch(`/api/competencies?${params}`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null)
      .then((data) => {
        if (cancelled) return;
        setRegion(data?.themes ? buildRegion(data.themes, Date.now()) : null);
        setSelected(null);
        setLoadedFor(query);
      });
    return () => {
      cancelled = true;
    };
  }, [token, query, subject, grade, cycle]);

  const loading = hasProfile === null || (hasProfile && loadedFor !== query);

  if (sessionStatus === "loading") {
    return (
      <Shell>
        <div className="wk-skel mt-10 h-56 rounded-3xl" />
      </Shell>
    );
  }

  if (!session) {
    return (
      <Shell>
        <div className={`${card} mt-10 flex flex-col items-center px-6 py-14 text-center`}>
          <Foxy pose="bonjour" size={130} eager />
          <p className="font-serif-display mt-5 text-3xl">Ton voyage commence ici</p>
          <p className={`mt-2 max-w-[42ch] ${muted}`}>
            Connecte-toi pour voir ton monde, ton rang et les compétences que tu maîtrises déjà.
          </p>
          <Link href="/connexion" className="wk-btn-orange mt-6">
            Se connecter <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </Shell>
    );
  }

  return (
    <Shell>
      <Journey points={session.user.points ?? 0} />

      {/* Compétences */}
      <section className="mt-14" aria-labelledby="competences-titre">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <Eyebrow>La carte du programme</Eyebrow>
            <h2 id="competences-titre" className="font-serif-display mt-3 text-[clamp(1.8rem,4vw,2.5rem)] leading-none">
              Ce que tu maîtrises
            </h2>
          </div>
          {hasProfile && (
            <Link href="/compte/profil-scolaire" className={`text-sm font-semibold ${muted} hover:text-[var(--wk-accent)]`}>
              Changer de classe
            </Link>
          )}
        </div>

        {hasProfile === false ? (
          <div className={`${card} mt-6 flex flex-col items-center gap-6 px-6 py-10 text-center sm:flex-row sm:text-left`}>
            <Foxy pose="reflechit" size={110} />
            <div className="flex-1">
              <p className="font-serif-display text-2xl">Dis-nous en quelle classe tu es</p>
              <p className={`mt-1.5 ${muted}`}>On t&apos;affichera les compétences du programme officiel de ton niveau.</p>
            </div>
            <Link href="/compte/profil-scolaire" className="wk-btn-orange shrink-0">
              Choisir ma classe <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <>
            {subjects.length > 1 && (
              <div className="-mx-4 mt-6 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" role="tablist" aria-label="Matière">
                {subjects.map((s) => (
                  <button
                    key={s}
                    type="button"
                    role="tab"
                    aria-selected={s === subject}
                    onClick={() => setSubject(s)}
                    className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.97] ${
                      s === subject
                        ? "bg-[var(--wk-ink)] text-[var(--wk-paper)]"
                        : "border border-[rgba(26,21,18,0.12)] bg-white text-[rgba(26,21,18,0.75)] hover:border-[rgba(26,21,18,0.3)]"
                    }`}
                  >
                    {formatSubject(s)}
                  </button>
                ))}
              </div>
            )}

            {loading ? (
              <div className="mt-6 space-y-3">
                <div className="wk-skel h-36 rounded-3xl" />
                <div className="wk-skel h-16 rounded-2xl" />
                <div className="wk-skel h-16 rounded-2xl" />
              </div>
            ) : !region || region.total === 0 ? (
              <div className={`${card} mt-6 flex flex-col items-center px-6 py-12 text-center`}>
                <Foxy pose="pause" size={110} />
                <p className="font-serif-display mt-4 text-2xl">Rien à suivre ici pour l&apos;instant</p>
                <p className={`mt-1.5 ${muted}`}>Le programme de cette matière n&apos;est pas encore disponible.</p>
              </div>
            ) : (
              <>
                <RegionSummary region={region} />
                {region.returning.length > 0 && <Returning items={region.returning} />}
                <div className="mt-10 space-y-10">
                  {region.provinces.map((p) => (
                    <ProvinceMap
                      key={p.theme}
                      province={p}
                      selected={selected}
                      onSelect={(id) => setSelected((cur) => (cur === id ? null : id))}
                    />
                  ))}
                </div>
              </>
            )}
          </>
        )}
      </section>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[var(--wk-paper)] text-[var(--wk-ink)]">
      <div className="mx-auto w-full max-w-4xl px-4 pb-20 pt-10 sm:px-6">
        <Eyebrow>Ma progression</Eyebrow>
        <h1 className="font-serif-display mt-4 text-[clamp(2.4rem,6vw,4rem)] leading-[0.95]">
          De monde <span className="italic text-[rgba(26,21,18,0.45)]">en monde</span>
        </h1>
        {children}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Le voyage : monde actuel, rang et carte des mondes                  */
/* ------------------------------------------------------------------ */

function Journey({ points }: { points: number }) {
  const { currentRank, nextRank, progress, pointsNeeded } = getRankProgress(points);
  const worldIndex = WORLDS.findIndex((w) => w.world === currentRank.world);

  // La barre se remplit à l'arrivée : un seul mouvement, rare, qui montre le chemin parcouru
  const [filled, setFilled] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setFilled(true));
    return () => cancelAnimationFrame(id);
  }, []);

  return (
    <section className="mt-8" aria-label="Ton monde et ton rang">
      <div className={`${card} overflow-hidden`}>
        <div className="flex flex-col gap-6 p-6 sm:flex-row sm:items-center sm:p-8">
          <div
            className="flex h-20 w-20 shrink-0 items-center justify-center rounded-3xl"
            style={{ backgroundColor: `${currentRank.color}1f`, boxShadow: `inset 0 0 0 1px ${currentRank.color}40` }}
          >
            <RankIcon level={currentRank.level} color={currentRank.color} size={38} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-mono-ui text-[11px] uppercase tracking-[0.16em] text-[rgba(26,21,18,0.5)]">
              Monde {worldIndex + 1} sur {WORLDS.length} · Niveau {currentRank.level}
            </p>
            <p className="font-serif-display mt-1.5 text-3xl leading-tight">{currentRank.world}</p>
            <p className={`mt-1 ${muted}`}>
              Tu y portes le rang de <strong className="text-[var(--wk-ink)]">{currentRank.name}</strong>.
            </p>
          </div>
        </div>

        <div className="border-t border-[rgba(26,21,18,0.06)] bg-[var(--wk-paper)] px-6 py-5 sm:px-8">
          {nextRank ? (
            <>
              <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                <p className={muted}>
                  Encore <strong className="text-[var(--wk-ink)]">{pointsNeeded.toLocaleString("fr-FR")} points</strong> pour devenir{" "}
                  <strong className="text-[var(--wk-ink)]">{nextRank.name}</strong>
                </p>
                <p className="font-semibold tabular-nums">{points.toLocaleString("fr-FR")} pts</p>
              </div>
              <div className="wk-xp-bar mt-3">
                <div
                  className="h-full origin-left rounded-full bg-gradient-to-r from-[var(--wk-accent)] to-[var(--wk-accent-2)] transition-transform duration-700 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none"
                  style={{ transform: `scaleX(${filled ? Math.max(progress, 3) / 100 : 0})` }}
                />
              </div>
            </>
          ) : (
            <p className="text-sm font-semibold">Tu as traversé tous les mondes. Il reste le Prestige.</p>
          )}
        </div>
      </div>

      {/* Carte des mondes : les dix étapes du voyage */}
      <ol className="-mx-4 mt-5 flex gap-1.5 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0" aria-label="Carte des mondes">
        {WORLDS.map((w, i) => {
          const state = i < worldIndex ? "done" : i === worldIndex ? "here" : "next";
          return (
            <li
              key={w.world}
              title={w.world}
              className={`flex min-w-[2.25rem] flex-1 flex-col items-center gap-1.5 ${state === "next" ? "opacity-35" : ""}`}
            >
              <span
                className={`h-1.5 w-full rounded-full ${state === "next" ? "bg-[rgba(26,21,18,0.15)]" : ""}`}
                style={state === "next" ? undefined : { backgroundColor: w.color }}
              />
              <span className={`font-mono-ui text-[10px] tabular-nums ${state === "here" ? "font-bold text-[var(--wk-ink)]" : "text-[rgba(26,21,18,0.5)]"}`}>
                {i + 1}
              </span>
            </li>
          );
        })}
      </ol>

      <div className="mt-6 flex gap-3 rounded-2xl border border-dashed border-[rgba(26,21,18,0.15)] px-5 py-4">
        <Foxy pose="serie" size={44} className="shrink-0" />
        <p className="text-sm leading-relaxed text-[rgba(26,21,18,0.75)]">
          <span className="italic">« Le chemin ne demande pas d&apos;être fort. Il demande d&apos;être là. Tous les jours. »</span>{" "}
          <Link href="/legende" className="whitespace-nowrap font-semibold text-[var(--wk-accent)] hover:underline">
            Lire la Légende
          </Link>
        </p>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* La carte du programme et la Brume                                    */
/* ------------------------------------------------------------------ */

function RegionSummary({ region }: { region: Region }) {
  const { counts, total } = region;
  const percent = Math.round((counts.lit / total) * 100);
  return (
    <div className={`${card} mt-6 p-6 sm:p-8`}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-serif-display text-6xl leading-none tabular-nums">
            {percent}
            <span className="text-3xl text-[rgba(26,21,18,0.4)]"> %</span>
          </p>
          <p className={`mt-2 text-sm ${muted}`}>de la carte éclairée</p>
        </div>
        <p className={`text-sm ${muted}`}>
          {counts.lit} compétence{counts.lit > 1 ? "s" : ""} maîtrisée{counts.lit > 1 ? "s" : ""} sur {total}
        </p>
      </div>
      <div className="mt-5 flex h-2.5 overflow-hidden rounded-full bg-[rgba(26,21,18,0.08)]">
        {(["lit", "rising", "returning"] as Light[]).map((l) =>
          counts[l] > 0 ? <div key={l} className={LIGHT[l].dot} style={{ width: `${(counts[l] / total) * 100}%` }} /> : null
        )}
      </div>
      <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
        {LIGHT_ORDER.map((l) => (
          <li key={l} className="flex items-center gap-2">
            <span className={`h-2.5 w-2.5 rounded-full ${LIGHT[l].dot}`} />
            <span className="font-semibold tabular-nums">{counts[l]}</span>
            <span className={muted}>{LIGHT[l].label}</span>
          </li>
        ))}
      </ul>
      <div className="mt-6 flex gap-3 rounded-2xl bg-[var(--wk-paper)] px-4 py-3">
        <Foxy pose="reflechit" size={40} className="shrink-0" />
        <p className="text-sm leading-relaxed text-[rgba(26,21,18,0.75)]">
          Chaque compétence maîtrisée repousse la Brume. Mais elle revient sur ce que tu ne révises pas : repasse
          dessus au bon moment, et la carte reste éclairée.
        </p>
      </div>
    </div>
  );
}

function Returning({ items }: { items: Region["returning"] }) {
  return (
    <div className="relative mt-6 overflow-hidden rounded-3xl bg-[#efedf5] p-6 sm:p-7">
      <span className="wk-brume wk-brume-drift opacity-60" aria-hidden="true" />
      <div className="relative">
        <p className="font-serif-display text-xl">La Brume revient ici</p>
        <p className={`mt-1 text-sm ${muted}`}>À revoir en priorité.</p>
        <ul className="mt-3 divide-y divide-[rgba(26,21,18,0.08)]">
          {items.map((s) => (
            <li key={s.skillId} className="flex items-start gap-3 py-3">
              <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${LIGHT.returning.dot}`} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{s.description}</p>
                <p className={`mt-0.5 text-xs ${muted}`}>
                  {s.chapter} · {s.status === "failed" ? "à retravailler" : "révision à faire"}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function ProvinceMap({
  province,
  selected,
  onSelect,
}: {
  province: Province;
  selected: string | null;
  onSelect: (nodeId: string) => void;
}) {
  const total = province.places.reduce((n, p) => n + p.total, 0);
  const lit = province.places.reduce((n, p) => n + p.counts.lit, 0);
  const open = province.places.find((p) => p.nodeId === selected);

  return (
    <div>
      <div className="mb-3 flex items-baseline justify-between gap-3 px-1">
        <h3 className="font-serif-display text-xl">{province.theme}</h3>
        <span className={`text-sm font-semibold tabular-nums ${muted}`}>{total > 0 ? Math.round((lit / total) * 100) : 0} %</span>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {province.places.map((p) => (
          <PlaceTile key={p.nodeId} place={p} active={p.nodeId === selected} onClick={() => onSelect(p.nodeId)} />
        ))}
      </div>
      {open && <PlacePanel key={open.nodeId} place={open} />}
    </div>
  );
}

function PlaceTile({ place, active, onClick }: { place: Place; active: boolean; onClick: () => void }) {
  const { counts, total } = place;
  const litRatio = total ? counts.lit / total : 0;
  // Brume pleine sur ce qui n'est pas vu ou revient, à moitié sur ce qui est en cours
  const fogRatio = total ? (counts.fog + counts.returning + counts.rising * 0.5) / total : 1;
  const done = total > 0 && counts.lit === total;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={active}
      className={`relative flex min-h-[7.5rem] flex-col justify-between overflow-hidden rounded-2xl border bg-white p-4 text-left transition-transform duration-150 ease-out active:scale-[0.98] ${
        active ? "border-[var(--wk-ink)] ring-1 ring-[var(--wk-ink)]" : "border-[rgba(26,21,18,0.08)]"
      }`}
    >
      {/* Lumière de la lanterne, puis Brume par-dessus */}
      <span
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_25%_20%,rgba(255,181,71,0.5),transparent_65%)] transition-opacity duration-500"
        style={{ opacity: litRatio }}
        aria-hidden="true"
      />
      <span
        className={`wk-brume ${counts.returning > 0 ? "wk-brume-drift" : ""}`}
        style={{ opacity: Math.min(fogRatio, 0.9) }}
        aria-hidden="true"
      />

      <span className="relative line-clamp-3 text-sm font-semibold leading-snug">{place.chapter}</span>
      <span className="relative mt-3 flex flex-wrap items-center gap-1.5">
        <span className="text-xs font-semibold tabular-nums text-[rgba(26,21,18,0.65)]">
          {counts.lit}/{total}
        </span>
        {done ? (
          <span className="rounded-full bg-[var(--wk-accent)] px-2 py-0.5 text-[11px] font-semibold text-white">Éclairé</span>
        ) : counts.returning > 0 ? (
          <span className="rounded-full bg-[#8d87ad] px-2 py-0.5 text-[11px] font-semibold text-white">La Brume revient</span>
        ) : null}
      </span>
    </button>
  );
}

function PlacePanel({ place }: { place: Place }) {
  return (
    <div className={`${card} wk-place-in mt-3 p-5 sm:p-6`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-serif-display text-lg">{place.chapter}</p>
        {place.examFrequency > 70 && (
          <span className="rounded-full bg-[#fff1e6] px-2.5 py-0.5 text-xs font-semibold text-[#c24a0a]">Souvent à l&apos;examen</span>
        )}
      </div>
      <ul className="mt-3 space-y-1">
        {place.skills.map((s) => (
          <li key={s.skillId} className="flex items-start gap-3 rounded-xl py-2">
            <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${LIGHT[s.light].dot}`} title={LIGHT[s.light].label} />
            <span className="flex-1 text-sm">{s.description}</span>
            {s.bestScore > 0 && <span className={`text-xs font-semibold tabular-nums ${muted}`}>{s.bestScore} %</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}
