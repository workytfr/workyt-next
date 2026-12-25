"use client";

import { useEffect, useState } from "react";
import { FilterPill } from "../_components/ContentListParts";
import { answerRates, type QuizFigures } from "@/lib/dailyQuizStats";
import "./daily-quiz-stats.css";

interface StatsResponse {
    days: number;
    total: QuizFigures & { games: number };
    quizzes: (QuizFigures & { id: string; date: string; question: string })[];
}

const PERIODS = [7, 30, 90];
/** Jours visibles avant « Voir les autres jours ». */
const VISIBLE = 7;

/** « 3 tentatives d'origine inconnue » : jamais présentées comme un zéro. */
const unknownLabel = (n: number) => `${plural(n, "tentative")} d'origine inconnue`;

const big = "mt-1 font-[family-name:var(--dash-font-display)] text-3xl tabular-nums leading-tight";
const small = "mt-0.5 block font-[family-name:var(--dash-font)] text-xs leading-normal text-[var(--dash-text-secondary)]";

const plural = (n: number, word: string) => `${n.toLocaleString("fr-FR")} ${word}${n > 1 ? "s" : ""}`;

/** Décorative : les pourcentages sont toujours écrits à côté. */
function RateBar({ figures, className }: { figures: QuizFigures; className: string }) {
    const rates = answerRates(figures);
    return (
        <div aria-hidden="true" className={`quiz-bar ${rates ? "quiz-bar--jouee" : ""} ${className}`}>
            {rates && <span className="quiz-bar__bonnes" style={{ transform: `translateX(${rates.correct - 100}%)` }} />}
        </div>
    );
}

function Rate({ label, dot, value, detail }: { label: string; dot: string; value: string; detail: string }) {
    return (
        <div>
            <dt className="flex items-center gap-1.5 text-sm text-[var(--dash-text-secondary)]">
                <span aria-hidden="true" className={`h-2.5 w-2.5 shrink-0 rounded-full ${dot}`} />
                {label}
            </dt>
            <dd className={big}>
                {value}
                <span className={small}>{detail}</span>
            </dd>
        </div>
    );
}

/** Participation et réussite du quiz du jour, parties jouées sur le site. */
export default function DailyQuizStats() {
    const [days, setDays] = useState(30);
    const [retry, setRetry] = useState(0);
    const [showAll, setShowAll] = useState(false);
    const [result, setResult] = useState<{ days: number; data?: StatsResponse; error?: string } | null>(null);

    useEffect(() => {
        const controller = new AbortController();
        (async () => {
            try {
                const res = await fetch(`/api/daily-quiz/stats?days=${days}`, { signal: controller.signal });
                const data = await res.json();
                if (!res.ok) throw new Error(data.error);
                setResult({ days, data });
            } catch {
                if (!controller.signal.aborted) setResult({ days, error: "Les statistiques n'ont pas pu être chargées." });
            }
        })();
        return () => controller.abort();
    }, [days, retry]);

    const data = result?.data;
    // Au changement de période, les anciens chiffres restent, estompés, jusqu'aux nouveaux
    const stale = result !== null && result.days !== days;
    const rates = data && answerRates(data.total);
    // Rien de sûr à afficher, mais des tentatives existent : un tiret, pas un 0
    const onlyUnknown = !!data && data.total.games === 0 && data.total.unknownGames > 0;
    const rows = data ? (showAll ? data.quizzes : data.quizzes.slice(0, VISIBLE)) : [];

    return (
        <section className="overflow-hidden rounded-3xl border border-[var(--dash-border)] bg-white" aria-labelledby="quiz-stats-title">
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
                <div>
                    <h2 id="quiz-stats-title" className="font-[family-name:var(--dash-font-display)] text-lg">Statistiques</h2>
                    <p className="text-sm text-[var(--dash-text-secondary)]">Parties jouées sur le site, sans Discord ni l&apos;application.</p>
                </div>
                <div className="flex gap-1.5" role="group" aria-label="Période">
                    {PERIODS.map((p) => (
                        <FilterPill key={p} active={days === p} onClick={() => setDays(p)}>
                            <span className="py-1 pl-1.5">{p} jours</span>
                        </FilterPill>
                    ))}
                </div>
            </div>

            {result === null ? (
                <div className="px-4 pb-5 sm:px-5" role="status" aria-label="Chargement des statistiques">
                    <div className="wk-skel h-28 rounded-xl" />
                </div>
            ) : result.error ? (
                <p role="alert" className="flex flex-wrap items-center gap-3 px-4 pb-5 text-sm sm:px-5">
                    {result.error}
                    <button
                        type="button"
                        onClick={() => {
                            setResult(null);
                            setRetry((n) => n + 1);
                        }}
                        className="dash-button dash-button-secondary dash-button-sm active:scale-[0.97]"
                    >
                        Réessayer
                    </button>
                </p>
            ) : data ? (
                <div className={`transition-opacity duration-150 ${stale ? "opacity-50" : ""}`} aria-busy={stale}>
                    <div className="px-4 pb-5 sm:px-5">
                        {data.total.unknownGames > 0 && (
                            <p className="mb-5 rounded-xl bg-[var(--dash-warning-light)] px-3.5 py-2.5 text-sm text-[var(--dash-text)]">
                                <strong className="font-semibold">{unknownLabel(data.total.unknownGames)}, non {data.total.unknownGames > 1 ? "comptées" : "comptée"}.</strong>{" "}
                                Avant cette mise à jour, on n&apos;enregistrait pas si une partie venait du site ou de l&apos;application.
                            </p>
                        )}
                        <div className="grid gap-x-10 gap-y-6 md:grid-cols-[13rem_minmax(0,1fr)]">
                            <dl>
                                <dt className="text-sm text-[var(--dash-text-secondary)]">Joueurs différents</dt>
                                <dd className="mt-1 font-[family-name:var(--dash-font-display)] text-5xl tabular-nums leading-none">
                                    {onlyUnknown ? "–" : data.total.players.toLocaleString("fr-FR")}
                                    <span className="mt-2 block font-[family-name:var(--dash-font)] text-xs leading-normal text-[var(--dash-text-secondary)]">
                                        {onlyUnknown ? "origine inconnue" : `${plural(data.total.games, "partie")} en tout`}
                                    </span>
                                </dd>
                            </dl>
                            <div>
                                <RateBar figures={data.total} className="mb-3 h-3" />
                                <dl className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3">
                                    <Rate
                                        label="Bonnes réponses"
                                        dot="bg-[#3f8a1f]"
                                        value={rates ? `${rates.correct} %` : "–"}
                                        detail={onlyUnknown ? "origine inconnue" : `${data.total.correct.toLocaleString("fr-FR")} sur ${plural(data.total.answers, "réponse")}`}
                                    />
                                    <Rate
                                        label="Mauvaises réponses"
                                        dot="bg-[#f0a070]"
                                        value={rates ? `${rates.wrong} %` : "–"}
                                        detail={onlyUnknown ? "origine inconnue" : `${data.total.wrong.toLocaleString("fr-FR")} sur ${plural(data.total.answers, "réponse")}`}
                                    />
                                    <div className="col-span-2 sm:col-span-1">
                                        <dt className="text-sm text-[var(--dash-text-secondary)]">Trouvé du premier coup</dt>
                                        <dd className={big}>
                                            {data.total.games ? `${Math.round((data.total.firstTry / data.total.games) * 100)} %` : "–"}
                                            <span className={small}>
                                                {onlyUnknown ? "origine inconnue" : `${data.total.firstTry.toLocaleString("fr-FR")} sur ${plural(data.total.games, "partie")}`}
                                            </span>
                                        </dd>
                                    </div>
                                </dl>
                            </div>
                        </div>
                    </div>

                    {rows.length > 0 ? (
                        <ul className="divide-y divide-[var(--dash-border-light)] border-t border-[var(--dash-border-light)]">
                            {rows.map((q) => {
                                const r = answerRates(q);
                                return (
                                    <li key={q.id} className="grid gap-x-6 gap-y-2 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_15rem] sm:items-center sm:px-5">
                                        <div className="min-w-0">
                                            <p className="truncate text-[0.9375rem] font-semibold" title={q.question}>{q.question}</p>
                                            <p className="mt-0.5 text-xs text-[var(--dash-text-secondary)]">
                                                <span className="inline-block first-letter:uppercase">
                                                    {new Date(q.date).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })}
                                                </span>
                                                <span className="mx-1.5">·</span>
                                                {q.players > 0 && plural(q.players, "joueur")}
                                                {q.players > 0 && q.unknownGames > 0 && ", "}
                                                {q.unknownGames > 0 && `${unknownLabel(q.unknownGames)}, non ${q.unknownGames > 1 ? "comptées" : "comptée"}`}
                                                {q.players === 0 && q.unknownGames === 0 && "aucune partie sur le site"}
                                            </p>
                                        </div>
                                        {r && (
                                            <div>
                                                <p className="mb-1.5 flex justify-between text-xs tabular-nums text-[var(--dash-text-secondary)]">
                                                    <span>{r.correct} % bonnes</span>
                                                    <span>{r.wrong} % mauvaises</span>
                                                </p>
                                                <RateBar figures={q} className="h-2" />
                                            </div>
                                        )}
                                    </li>
                                );
                            })}
                        </ul>
                    ) : (
                        <p className="border-t border-[var(--dash-border-light)] px-4 py-4 text-sm text-[var(--dash-text-secondary)] sm:px-5">
                            Aucun quiz publié sur cette période.
                        </p>
                    )}

                    {data.quizzes.length > VISIBLE && (
                        <button
                            type="button"
                            aria-expanded={showAll}
                            onClick={() => setShowAll((v) => !v)}
                            className="quiz-plus w-full border-t border-[var(--dash-border-light)] px-4 py-3 text-sm font-semibold"
                        >
                            {showAll ? "Réduire la liste" : `Voir ${plural(data.quizzes.length - VISIBLE, "autre")} ${data.quizzes.length - VISIBLE > 1 ? "jours" : "jour"}`}
                        </button>
                    )}

                    <p className="border-t border-[var(--dash-border-light)] bg-[var(--dash-paper)] px-4 py-3 text-xs text-[var(--dash-text-secondary)] sm:px-5">
                        Une personne qui joue trois jours compte pour 1 joueur et 3 parties. Chaque essai compte comme une réponse :
                        trouver au 3e essai donne 1 bonne réponse et 2 mauvaises.
                    </p>
                </div>
            ) : null}
        </section>
    );
}
