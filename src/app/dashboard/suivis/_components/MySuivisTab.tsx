"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
    Loader2,
    MessageCircle,
    AlertTriangle,
    Pause,
    LayoutGrid,
    List,
    Check,
    ArrowRight,
    Mail,
    EyeOff,
    Eye,
} from "lucide-react";
import { toast } from "sonner";
import { BoussoleIcon, CoursIcon, FlammeIcon, ForumAttenteIcon, ForumIcon, HorlogeIcon, ObjectifIcon, ValideIcon } from "@/components/ui/WkIcons";
import { GHOST_CLOSE_DAYS, MOOD_LABELS, OUTCOME_LABELS, MENTOR_REMINDER_DAYS } from "@/lib/mentorship/config";
import { GUIDE_READ_KEY } from "./GuideTab";
import { api, ApiError, daysSince, formatDate, formatDuration, type MentorProfileView, type MentorshipSummary } from "@/app/suivi/_lib/client";

interface Data {
    asMentor: { current: MentorshipSummary[]; past: MentorshipSummary[] } | null;
}

type View = "cards" | "list";
type Sort = "urgency" | "messages" | "duration" | "recent";

const SORTS: Record<Sort, { label: string; score: (m: MentorshipSummary) => number }> = {
    urgency: { label: "Urgence", score: (m) => urgency(m) },
    messages: { label: "Messages", score: (m) => m.activity?.messages || 0 },
    duration: { label: "Durée", score: (m) => m.activity?.durationDays || 0 },
    recent: { label: "Dernier message", score: (m) => (m.activity?.lastMessageAt ? new Date(m.activity.lastMessageAt).getTime() : 0) },
};

/**
 * Les suivis du bénévole, les plus urgents en premier : un élève qui attend
 * une réponse passe devant tout le reste. En vue liste, on peut aussi trier
 * par volume de messages, durée ou dernier échange.
 */
export default function MySuivisTab({
    goToQueue,
    goToProfile,
    goToGuide,
}: {
    goToQueue: () => void;
    goToProfile: () => void;
    goToGuide: () => void;
}) {
    const [data, setData] = useState<Data | null>(null);
    const [view, setView] = useState<View>("cards");
    const [sort, setSort] = useState<Sort>("urgency");
    // Incrémenté après une action sur une carte (suivi clos) : la liste se recharge
    const [version, setVersion] = useState(0);

    useEffect(() => {
        api<Data>("/api/suivi")
            .then((d) => {
                const saved = localStorage.getItem("suivis-view");
                if (saved === "cards" || saved === "list") setView(saved);
                setData(d);
            })
            .catch(() => setData({ asMentor: null }));
    }, [version]);
    const reload = () => setVersion((v) => v + 1);

    const changeView = (v: View) => {
        setView(v);
        localStorage.setItem("suivis-view", v);
    };

    if (!data) {
        return (
            <div className="flex justify-center py-16">
                <Loader2 className="h-6 w-6 animate-spin text-[var(--dash-accent)]" />
            </div>
        );
    }

    const current = [...(data.asMentor?.current || [])].sort((a, b) => SORTS[sort].score(b) - SORTS[sort].score(a));
    const past = data.asMentor?.past || [];

    return (
        <div className="space-y-8">
            {current.length === 0 && past.length === 0 ? (
                <StarterChecklist goToQueue={goToQueue} goToProfile={goToProfile} goToGuide={goToGuide} />
            ) : current.length === 0 ? (
                <div className="dash-card">
                    <div className="dash-empty">
                        <ForumAttenteIcon className="mx-auto mb-3 h-10 w-10" />
                        <p className="dash-empty-title">Aucun suivi en cours</p>
                        <p className="dash-empty-text">Des élèves attendent peut-être dans la file.</p>
                        <button type="button" onClick={goToQueue} className="dash-button dash-button-primary mt-4 active:scale-[0.97]">
                            Voir la file d&apos;attente
                        </button>
                    </div>
                </div>
            ) : (
                <>
                    <Overview current={current} />

                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <label className="flex items-center gap-2 text-sm text-[var(--dash-text-secondary)]">
                            Trier par
                            <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="dash-input w-auto py-1.5">
                                {(Object.keys(SORTS) as Sort[]).map((k) => (
                                    <option key={k} value={k}>
                                        {SORTS[k].label}
                                    </option>
                                ))}
                            </select>
                        </label>
                        <div className="flex gap-1">
                            <button
                                type="button"
                                onClick={() => changeView("cards")}
                                aria-label="Vue en cartes"
                                aria-pressed={view === "cards"}
                                className={`dash-button ${view === "cards" ? "dash-button-primary" : ""}`}
                            >
                                <LayoutGrid className="h-4 w-4" />
                            </button>
                            <button
                                type="button"
                                onClick={() => changeView("list")}
                                aria-label="Vue en liste"
                                aria-pressed={view === "list"}
                                className={`dash-button ${view === "list" ? "dash-button-primary" : ""}`}
                            >
                                <List className="h-4 w-4" />
                            </button>
                        </div>
                    </div>

                    {view === "list" ? (
                        <CurrentTable list={current} />
                    ) : (
                        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                            {current.map((m) => (
                                <SuiviCard key={m.id} m={m} onChanged={reload} />
                            ))}
                        </div>
                    )}
                </>
            )}

            {past.length > 0 && (
                <section>
                    <h2 className="mb-3 text-sm font-semibold text-[var(--dash-text-secondary)]">Suivis terminés</h2>
                    <div className="dash-table-container">
                        <table className="dash-table">
                            <thead>
                                <tr>
                                    <th>Élève</th>
                                    <th>Matière</th>
                                    <th>Issue</th>
                                    <th>Messages</th>
                                    <th>Durée</th>
                                    <th>Terminé le</th>
                                </tr>
                            </thead>
                            <tbody>
                                {past.map((m) => (
                                    <tr key={m.id}>
                                        <td>{m.student?.username}</td>
                                        <td>{m.subject} · {m.level}</td>
                                        <td>{m.outcome ? OUTCOME_LABELS[m.outcome] : m.status === "cancelled" ? "Annulé" : "—"}</td>
                                        <td><Messages m={m} /></td>
                                        <td>{m.activity ? formatDuration(m.activity.durationDays) : "—"}</td>
                                        <td>{formatDate(m.closedAt)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </section>
            )}
        </div>
    );
}

/** L'élève a parlé en dernier : c'est au bénévole de répondre, même depuis quelques minutes */
function studentWaiting(m: MentorshipSummary) {
    if (m.status !== "active" || !m.lastStudentActivityAt) return false;
    const mt = m.lastMentorActivityAt ? new Date(m.lastMentorActivityAt).getTime() : 0;
    return new Date(m.lastStudentActivityAt).getTime() > mt;
}

/** Jours depuis lesquels l'élève attend une réponse (0 s'il n'attend pas) */
function waitingDays(m: MentorshipSummary) {
    if (!m.lastStudentActivityAt) return 0;
    const s = new Date(m.lastStudentActivityAt).getTime();
    const mt = m.lastMentorActivityAt ? new Date(m.lastMentorActivityAt).getTime() : 0;
    return s > mt ? daysSince(m.lastStudentActivityAt) || 0 : 0;
}

function urgency(m: MentorshipSummary) {
    return (m.unread > 0 ? 100 : 0) + (studentWaiting(m) ? 50 : 0) + waitingDays(m) * 10 + (m.checkinPending ? 5 : 0) - (m.status === "paused" ? 1000 : 0);
}

function messagesTitle(m: MentorshipSummary) {
    return m.activity ? `${m.activity.studentMessages} de l'élève, ${m.activity.mentorMessages} du bénévole` : undefined;
}

/** Total des messages, le détail élève · bénévole à côté */
function Messages({ m }: { m: MentorshipSummary }) {
    if (!m.activity) return <>—</>;
    const a = m.activity;
    return (
        <span title={messagesTitle(m)}>
            {a.messages} <span className="text-[var(--dash-text-tertiary)]">({a.studentMessages} · {a.mentorMessages})</span>
        </span>
    );
}

/** Quelques chiffres en tête, pour voir d'un coup d'œil où en est son engagement */
function Overview({ current }: { current: MentorshipSummary[] }) {
    const messages = current.reduce((n, m) => n + (m.activity?.messages || 0), 0);
    const waiting = current.filter(studentWaiting).length;
    const silent = current.filter((m) => silenceOf(m)).length;
    const stats = [
        { label: "Suivis en cours", value: String(current.length) },
        { label: "Messages (en cours)", value: String(messages) },
        { label: "Attendent ta réponse", value: String(waiting), alert: waiting > 0 },
        { label: "Tu attends l'élève", value: String(silent), hint: "Tu as répondu, l'élève n'a pas encore réagi" },
    ];
    return (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {stats.map((s) => (
                <div key={s.label} className="dash-card p-4" title={"hint" in s ? s.hint : undefined}>
                    <div className="text-xs text-[var(--dash-text-tertiary)]">{s.label}</div>
                    <div className={`mt-1 text-2xl font-semibold ${s.alert ? "text-amber-600" : "text-[var(--dash-text)]"}`}>{s.value}</div>
                </div>
            ))}
        </div>
    );
}

function CurrentTable({ list }: { list: MentorshipSummary[] }) {
    return (
        <div className="dash-table-container">
            <table className="dash-table">
                <thead>
                    <tr>
                        <th>Élève</th>
                        <th>Matière</th>
                        <th>Messages</th>
                        <th>Durée</th>
                        <th>Dernier message</th>
                        <th>État</th>
                    </tr>
                </thead>
                <tbody>
                    {list.map((m) => {
                        const waiting = waitingDays(m);
                        const last = daysSince(m.activity?.lastMessageAt);
                        return (
                            <tr key={m.id}>
                                <td>
                                    <Link href={`/suivi/${m.id}`} className="font-medium text-[var(--dash-accent)] hover:underline">
                                        {m.student?.username}
                                    </Link>
                                </td>
                                <td>{m.subject} · {m.level}</td>
                                <td><Messages m={m} /></td>
                                <td>{m.activity ? formatDuration(m.activity.durationDays) : "—"}</td>
                                <td>{last === null ? "—" : last === 0 ? "Aujourd'hui" : `Il y a ${last} j`}</td>
                                <td>
                                    <div className="flex flex-wrap gap-1">
                                        {m.status === "paused" && <span className="dash-badge dash-badge-info">Pause</span>}
                                        {m.unread > 0 && (
                                            <span className="dash-badge dash-badge-primary">
                                                {m.unread} non lu{m.unread > 1 ? "s" : ""}
                                            </span>
                                        )}
                                        {silenceOf(m) && (
                                            <span className="dash-badge" title={silenceText(silenceOf(m)!)}>
                                                {silenceOf(m)!.unseen ? "Pas encore lu" : "Lu, sans réponse"}
                                            </span>
                                        )}
                                        {studentWaiting(m) && (
                                            <span className={`dash-badge ${waiting >= MENTOR_REMINDER_DAYS ? "dash-badge-danger" : "dash-badge-warning"}`}>
                                                {waiting >= 1 ? `À toi de répondre · ${waiting} j` : "À toi de répondre"}
                                            </span>
                                        )}
                                    </div>
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
}

function SuiviCard({ m, onChanged }: { m: MentorshipSummary; onChanged: () => void }) {
    const waiting = waitingDays(m);
    const quiet = daysSince(m.lastStudentActivityAt);
    const next = nextStep(m);
    return (
        // Lien étiré sur toute la carte : le bouton de relance reste un vrai bouton, pas un bouton dans un lien
        <div className="dash-card dash-card-interactive relative p-5">
            <div className="flex items-start justify-between gap-3">
                <div>
                    <div className="text-xs font-medium text-[var(--dash-text-tertiary)]">{m.level}</div>
                    <Link
                        href={`/suivi/${m.id}`}
                        className="text-lg font-semibold text-[var(--dash-text)] after:absolute after:inset-0 after:content-[''] focus-visible:outline-none"
                    >
                        {m.subject}
                    </Link>
                    <div className="text-sm text-[var(--dash-text-secondary)]">avec {m.student?.username}</div>
                </div>
                {m.status === "paused" ? (
                    <span className="dash-badge dash-badge-info"><Pause className="mr-1 h-3 w-3" /> Pause</span>
                ) : m.unread > 0 ? (
                    <span className="dash-badge dash-badge-primary"><MessageCircle className="mr-1 h-3 w-3" /> {m.unread}</span>
                ) : null}
            </div>

            {studentWaiting(m) && (
                <p className={`mt-3 flex items-center gap-1.5 text-xs font-semibold ${waiting >= MENTOR_REMINDER_DAYS ? "text-red-600" : "text-amber-600"}`}>
                    <AlertTriangle className="h-3.5 w-3.5" />
                    {waiting >= 1 ? `À toi de répondre · l'élève attend depuis ${waiting} jour${waiting > 1 ? "s" : ""}` : "À toi de répondre"}
                </p>
            )}
            <StudentSilence m={m} onClosed={onChanged} />
            {!silenceOf(m) && !studentWaiting(m) && quiet !== null && quiet >= 7 && m.status === "active" && (
                <p className="mt-3 text-xs text-[var(--dash-text-tertiary)]">Pas de nouvelles de l&apos;élève depuis {quiet} jours.</p>
            )}
            {next && (
                <p className="mt-3 flex items-start gap-1.5 text-xs text-[var(--dash-text)]">
                    <ArrowRight className="mt-px h-3.5 w-3.5 shrink-0 text-[var(--dash-accent)]" />
                    <span>
                        <span className="font-semibold">Prochaine étape :</span> {next}
                    </span>
                </p>
            )}

            <div className="mt-4 flex flex-wrap gap-2 text-xs">
                <span className="dash-badge" title="Objectifs atteints / objectifs du plan">
                    <ObjectifIcon className="mr-1 h-3.5 w-3.5" /> Objectifs {m.goals.done}/{m.goals.total}
                </span>
                <span className="dash-badge" title="Ressources terminées / ressources assignées">
                    <CoursIcon className="mr-1 h-3.5 w-3.5" /> Ressources {m.assignments.done}/{m.assignments.total}
                </span>
                {m.duoStreak > 0 && (
                    <span className="dash-badge dash-badge-warning" title="Semaines d'affilée où vous avez tous les deux été actifs">
                        <FlammeIcon className="mr-1 h-3 w-3" /> Série {m.duoStreak} sem.
                    </span>
                )}
                {m.checkinMood && (
                    <span className={`dash-badge ${m.checkinMood === "bloque" ? "dash-badge-danger" : m.checkinMood === "bien" ? "dash-badge-success" : "dash-badge-warning"}`}>
                        <ValideIcon className="mr-1 h-3.5 w-3.5" /> {MOOD_LABELS[m.checkinMood]}
                    </span>
                )}
                {m.resumed && (
                    <span className="dash-badge" title="Suivi repris après un relais : lis le mot du bénévole précédent">
                        Repris
                    </span>
                )}
            </div>

            {m.activity && (
                <div className="mt-4 flex items-center justify-between border-t border-[var(--dash-border)] pt-3 text-xs text-[var(--dash-text-secondary)]">
                    <span className="flex items-center gap-1.5" title={messagesTitle(m)}>
                        <ForumIcon className="h-3.5 w-3.5" />
                        {m.activity.messages} message{m.activity.messages > 1 ? "s" : ""}
                    </span>
                    <span
                        className="flex items-center gap-1.5"
                        title={m.activity.since ? `Depuis le ${formatDate(m.activity.since, { day: "numeric", month: "long", year: "numeric" })}` : undefined}
                    >
                        <HorlogeIcon className="h-3.5 w-3.5" />
                        {formatDuration(m.activity.durationDays)}
                    </span>
                </div>
            )}
        </div>
    );
}

/**
 * Ce qu'il reste à faire pour que le suivi tourne bien, dans l'ordre du
 * parcours. Rien quand l'élève attend une réponse : ce message-là prime.
 */
function nextStep(m: MentorshipSummary): string | null {
    if (m.status !== "active" || studentWaiting(m)) return null;
    if (m.checkinMood === "bloque") return "l'élève dit bloquer, envoie-lui une Méthode ou un Indice.";
    if (m.goals.total === 0) return "pose le plan avec 2 à 4 objectifs concrets.";
    if (m.assignments.total === 0) return "assigne une première ressource (cours, exercice, quiz).";
    if (m.goals.total > 0 && m.goals.done === m.goals.total) return "objectifs atteints : termine le suivi ou fixe-en un nouveau.";
    return null;
}

interface StarterData {
    queue: MentorshipSummary[];
    profile: MentorProfileView;
}

/**
 * Premier passage d'un bénévole qui n'a encore jamais suivi d'élève : au lieu
 * d'un « aucun suivi » muet, ce qui reste à faire pour démarrer, coché au fur
 * et à mesure.
 */
function StarterChecklist({
    goToQueue,
    goToProfile,
    goToGuide,
}: {
    goToQueue: () => void;
    goToProfile: () => void;
    goToGuide: () => void;
}) {
    const [data, setData] = useState<StarterData | null>(null);
    const [guideRead, setGuideRead] = useState(false);

    useEffect(() => {
        api<StarterData>("/api/suivi/queue?mine=1")
            .then((d) => {
                setGuideRead(localStorage.getItem(GUIDE_READ_KEY) === "1");
                setData(d);
            })
            .catch(() => setData(null));
    }, []);

    const p = data?.profile;
    const waiting = data?.queue.length ?? 0;
    const specialties =
        p && (p.subjects.length || p.levels.length)
            ? [p.subjects.join(", ") || "toutes les matières", p.levels.join(", ") || "tous les niveaux"].join(" · ")
            : "toutes les matières, tous les niveaux";

    const items: { done: boolean; title: string; text: string; action?: { label: string; onClick: () => void; primary?: boolean } }[] = [
        {
            done: !!p?.charterAccepted,
            title: "Accepter la charte",
            text: p?.charterAccepted ? "C'est fait : elle conditionne la prise de tout suivi." : "Sans elle, tu ne peux prendre aucune demande.",
            action: p && !p.charterAccepted ? { label: "Lire la charte", onClick: goToProfile, primary: true } : undefined,
        },
        {
            done: true,
            title: "Choisir tes spécialités",
            text: `Tu reçois les demandes en ${specialties}.`,
            action: { label: "Modifier", onClick: goToProfile },
        },
        {
            done: p?.status !== "paused",
            title: p?.status === "paused" ? "Repasser disponible" : "Être disponible",
            text: p?.status === "paused" ? "Tu es en pause : personne ne peut te confier de demande." : "Tu es visible pour les nouvelles demandes.",
            action: p?.status === "paused" ? { label: "Me rendre disponible", onClick: goToProfile, primary: true } : undefined,
        },
        {
            done: guideRead,
            title: "Lire le parcours d'un suivi",
            text: "Cinq étapes et les situations délicates, en cinq minutes.",
            action: { label: guideRead ? "Relire le guide" : "Ouvrir le guide", onClick: goToGuide },
        },
        {
            done: false,
            title: "Prendre ta première demande",
            text: !data
                ? "Recherche des élèves qui attendent…"
                : waiting > 0
                  ? `${waiting} élève${waiting > 1 ? "s attendent" : " attend"} dans tes matières en ce moment.`
                  : "Personne n'attend dans tes matières pour l'instant. Tu seras notifié dès qu'une demande arrive.",
            action: { label: "Voir la file d'attente", onClick: goToQueue, primary: waiting > 0 },
        },
    ];
    const doneCount = items.filter((i) => i.done).length;

    return (
        <section className="dash-card p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                    <h2 className="flex items-center gap-2 text-lg font-semibold">
                        <BoussoleIcon className="h-6 w-6" /> Pour bien démarrer
                    </h2>
                    <p className="mt-1 text-sm text-[var(--dash-text-secondary)]">
                        Tu n&apos;as pas encore accompagné d&apos;élève. Voici ce qu&apos;il reste avant ton premier suivi.
                    </p>
                </div>
                <span className="text-sm tabular-nums text-[var(--dash-text-tertiary)]">
                    {doneCount}/{items.length}
                </span>
            </div>
            <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-[var(--dash-bg-secondary)]">
                <div
                    className="h-full origin-left rounded-full bg-[var(--dash-accent)] transition-transform duration-300 ease-out"
                    style={{ transform: `scaleX(${doneCount / items.length})` }}
                />
            </div>

            <ol className="mt-5 space-y-1">
                {items.map((item, i) => (
                    <li key={item.title} className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl px-2 py-2.5 sm:flex-nowrap">
                        <span
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums ${
                                item.done
                                    ? "bg-[var(--dash-success)] text-white"
                                    : "border border-[var(--dash-border)] text-[var(--dash-text-secondary)]"
                            }`}
                        >
                            {item.done ? <Check className="h-3.5 w-3.5" /> : i + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                            <div className={`text-sm font-medium ${item.done ? "text-[var(--dash-text-secondary)]" : "text-[var(--dash-text)]"}`}>
                                {item.title}
                            </div>
                            <div className="text-xs text-[var(--dash-text-tertiary)]">{item.text}</div>
                        </div>
                        {item.action && (
                            <button
                                type="button"
                                onClick={item.action.onClick}
                                className={`dash-button dash-button-sm shrink-0 active:scale-[0.97] ${
                                    item.action.primary ? "dash-button-primary" : "dash-button-secondary"
                                }`}
                            >
                                {item.action.label}
                            </button>
                        )}
                    </li>
                ))}
            </ol>
        </section>
    );
}

interface Silence {
    /** L'élève n'a pas ouvert le suivi depuis ta dernière réponse */
    unseen: boolean;
    /** Jours depuis ta dernière réponse */
    days: number;
    /** Revenu sur Workyt depuis ta réponse, sans ouvrir le suivi */
    cameBack: boolean;
    /** Jours depuis sa dernière visite sur Workyt (null : inconnu) */
    siteDays: number | null;
    seenDays: number | null;
}

/**
 * Tu as écrit en dernier et l'élève n'a pas répondu : ce qu'on sait de son
 * silence. Null tant qu'il n'y a pas de quoi s'inquiéter (moins d'un jour).
 */
function silenceOf(m: MentorshipSummary): Silence | null {
    if (m.status !== "active" || !m.reach || !m.lastMentorActivityAt || studentWaiting(m)) return null;
    const mentorAt = new Date(m.lastMentorActivityAt).getTime();
    const days = daysSince(m.lastMentorActivityAt) ?? 0;
    if (days < 1) return null;
    const { seenAt, siteAt } = m.reach;
    const unseen = !seenAt || new Date(seenAt).getTime() < mentorAt;
    return {
        unseen,
        days,
        cameBack: !!siteAt && new Date(siteAt).getTime() > mentorAt,
        siteDays: daysSince(siteAt),
        seenDays: daysSince(seenAt),
    };
}

const ago = (d: number) => (d === 0 ? "aujourd'hui" : d === 1 ? "hier" : `il y a ${d} jours`);

function silenceText(s: Silence): string {
    if (!s.unseen) return `A lu ta réponse ${ago(s.seenDays ?? 0)}, sans répondre pour l'instant.`;
    if (s.cameBack) return `N'a pas ouvert ton suivi, mais est passé sur Workyt ${ago(s.siteDays ?? 0)} : il n'a sans doute pas vu ta réponse.`;
    return s.siteDays === null
        ? "N'a pas encore lu ta réponse et n'est pas revenu sur Workyt depuis."
        : `N'a pas encore lu ta réponse. Dernière visite sur Workyt ${ago(s.siteDays)}.`;
}

/**
 * Ce que le bénévole voit d'un élève silencieux, avec la relance par e-mail à
 * portée de clic : un élève qui ne revient pas sur le site ne voit ni la
 * cloche ni les messages, l'e-mail est souvent le seul moyen de le joindre.
 */
function StudentSilence({ m, onClosed }: { m: MentorshipSummary; onClosed: () => void }) {
    const [sentAt, setSentAt] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const [confirmClose, setConfirmClose] = useState(false);
    const s = silenceOf(m);
    if (!s || !m.reach) return null;

    const emailAt = sentAt || m.reach.emailAt;
    const emailedSinceReply = !!emailAt && !!m.lastMentorActivityAt && new Date(emailAt) > new Date(m.lastMentorActivityAt);
    const canEmail = !sentAt && m.reach.canEmail;
    // Sans nouvelles depuis 3 semaines alors qu'il a été relancé (ou refuse les e-mails) :
    // inutile de laisser traîner, on propose de clore proprement
    const quietDays = daysSince(m.lastStudentActivityAt) ?? 0;
    const relaunched = m.reach.emailOff || (!!emailAt && !!m.lastStudentActivityAt && new Date(emailAt) > new Date(m.lastStudentActivityAt));
    const ghosted = quietDays >= GHOST_CLOSE_DAYS && relaunched;

    const close = async () => {
        setBusy(true);
        try {
            await api(`/api/suivi/${m.id}`, {
                method: "PATCH",
                json: {
                    action: "close",
                    outcome: "no_response",
                    summary:
                        "Je n'ai plus eu de nouvelles depuis un moment, alors je clôture ce suivi. Si tu as encore besoin d'aide, refais une demande quand tu veux : un bénévole sera là.",
                },
            });
            toast.success("Suivi terminé : élève sans nouvelles");
            onClosed();
        } catch (err) {
            toast.error(err instanceof ApiError ? err.message : "Clôture impossible");
            setBusy(false);
        }
    };

    const send = async () => {
        setBusy(true);
        try {
            await api(`/api/suivi/${m.id}`, { method: "PATCH", json: { action: "email_reminder" } });
            setSentAt(new Date().toISOString());
            toast.success(`E-mail envoyé à ${m.student?.username || "l'élève"}`);
        } catch (err) {
            toast.error(err instanceof ApiError ? err.message : "Envoi impossible");
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="mt-3 rounded-xl bg-[var(--dash-bg-secondary)] p-3 text-xs leading-relaxed">
            <p className="flex items-start gap-1.5 text-[var(--dash-text-secondary)]">
                {s.unseen ? <EyeOff className="mt-px h-3.5 w-3.5 shrink-0" /> : <Eye className="mt-px h-3.5 w-3.5 shrink-0" />}
                <span>{silenceText(s)}</span>
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
                {emailedSinceReply ? (
                    <span className="text-[var(--dash-text-tertiary)]">Relancé par e-mail {ago(daysSince(emailAt) ?? 0)}.</span>
                ) : m.reach.emailOff ? (
                    <span className="text-[var(--dash-text-tertiary)]">L&apos;élève a refusé les e-mails : il ne verra ta réponse qu&apos;en revenant sur Workyt.</span>
                ) : canEmail ? (
                    <button
                        type="button"
                        onClick={send}
                        disabled={busy}
                        className="relative z-10 inline-flex items-center gap-1.5 rounded-full border border-[var(--dash-border)] bg-[var(--dash-bg)] px-3 py-1.5 font-medium text-[var(--dash-text)] transition-[border-color,transform] duration-150 ease-out hover:border-[var(--dash-accent)] active:scale-[0.97] disabled:opacity-60"
                    >
                        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Mail className="h-3.5 w-3.5" />}
                        Relancer par e-mail
                    </button>
                ) : m.reach.nextEmailAt ? (
                    <span className="text-[var(--dash-text-tertiary)]">Prochaine relance possible le {formatDate(m.reach.nextEmailAt)}.</span>
                ) : null}
            </div>
            {ghosted && (
                <div className="mt-3 border-t border-[var(--dash-border)] pt-3">
                    <p className="text-[var(--dash-text-secondary)]">
                        Sans nouvelles depuis {quietDays} jours malgré la relance. Tu peux clore le suivi : l&apos;élève reçoit un mot gentil et
                        peut refaire une demande quand il veut.
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                        {confirmClose ? (
                            <>
                                <button
                                    type="button"
                                    onClick={close}
                                    disabled={busy}
                                    className="relative z-10 inline-flex items-center gap-1.5 rounded-full bg-[var(--dash-text)] px-3 py-1.5 font-medium text-[var(--dash-bg)] transition-transform duration-150 ease-out active:scale-[0.97] disabled:opacity-60"
                                >
                                    {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                                    Confirmer la clôture
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setConfirmClose(false)}
                                    className="relative z-10 px-2 py-1.5 text-[var(--dash-text-tertiary)] hover:text-[var(--dash-text)]"
                                >
                                    Annuler
                                </button>
                            </>
                        ) : (
                            <button
                                type="button"
                                onClick={() => setConfirmClose(true)}
                                className="relative z-10 inline-flex items-center gap-1.5 rounded-full border border-[var(--dash-border)] bg-[var(--dash-bg)] px-3 py-1.5 font-medium transition-[border-color,transform] duration-150 ease-out hover:border-[var(--dash-border-hover)] active:scale-[0.97]"
                            >
                                Terminer : élève sans nouvelles
                            </button>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
