"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Loader2, Inbox, HeartHandshake, Clock, Users, AlertTriangle, ShieldAlert, Flag, Copy, X } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { MENTOR_REMINDER_DAYS, MENTOR_TIMEOUT_DAYS } from "@/lib/mentorship/config";
import { api, ApiError, daysSince, formatDate, formatDuration, type MentorshipSummary, type PublicUser } from "@/app/suivi/_lib/client";
import type { Engagement } from "./ProfileTab";

interface MentorRow {
    user: PublicUser;
    status: "available" | "paused";
    maxActive: number;
    activeCount: number;
    subjects: string[];
    levels: string[];
    charterAccepted: boolean;
    charterAcceptedAt: string | null;
}

interface AdminData {
    stats: {
        pending: number;
        active: number;
        paused: number;
        closedLast30: number;
        goalReachedLast30: number;
        matchedLast30: number;
        avgWaitHours: number | null;
        mentorsReady: number;
        mentorsAvailable: number;
        freeSeats: number;
        openReports: number;
        firstContact: { month: string; matched: number; silent: number; autoEmails: number }[];
    };
    queue: MentorshipSummary[];
    open: (MentorshipSummary & { waitingForMentorDays: number })[];
    mentors: MentorRow[];
    blocked: { id: string; mentorshipId: string; author: PublicUser | null; authorRole: string; text: string; reasons: string[]; createdAt: string }[];
}

/** Action de pilotage en attente de confirmation */
type PendingAction =
    | { kind: "cancel"; m: MentorshipSummary }
    | { kind: "transfer"; m: MentorshipSummary; mentor: PublicUser }
    | { kind: "requeue"; m: MentorshipSummary };

/** Valeur spéciale du menu « Transférer à » : remettre le suivi dans la file */
const REQUEUE = "__file__";

/**
 * Le pilotage du dispositif. La question qui compte n'est pas technique :
 * y a-t-il assez de bénévoles pour la demande ? Les chiffres du haut y
 * répondent en un coup d'œil (demandes en attente vs places libres).
 */
export default function AdminTab() {
    const [data, setData] = useState<AdminData | null>(null);
    const [engagementOf, setEngagementOf] = useState<{ user: PublicUser; engagement: Engagement } | null>(null);
    const [pending, setPending] = useState<PendingAction | null>(null);
    const [reason, setReason] = useState("");
    const [busy, setBusy] = useState(false);

    const load = useCallback(async () => {
        try {
            setData(await api<AdminData>("/api/suivi/admin"));
        } catch (err) {
            toast.error(err instanceof ApiError ? err.message : "Pilotage indisponible");
        }
    }, []);

    useEffect(() => {
        api<AdminData>("/api/suivi/admin")
            .then(setData)
            .catch((err) => toast.error(err instanceof ApiError ? err.message : "Pilotage indisponible"));
    }, []);

    const assign = async (mentorshipId: string, mentorId: string) => {
        if (!mentorId) return;
        try {
            await api(`/api/suivi/${mentorshipId}`, { method: "PATCH", json: { action: "assign", mentorId } });
            toast.success("Suivi attribué");
            load();
        } catch (err) {
            toast.error(err instanceof ApiError ? err.message : "Attribution impossible");
        }
    };

    const askAction = (action: PendingAction) => {
        setReason("");
        setPending(action);
    };

    const confirmAction = async () => {
        if (!pending) return;
        setBusy(true);
        const json =
            pending.kind === "cancel"
                ? { action: "cancel", reason }
                : pending.kind === "transfer"
                  ? { action: "assign", mentorId: pending.mentor.id }
                  : { action: "release", note: reason };
        try {
            await api(`/api/suivi/${pending.m.id}`, { method: "PATCH", json });
            toast.success(
                pending.kind === "cancel" ? "Demande annulée" : pending.kind === "transfer" ? "Suivi transféré" : "Suivi remis dans la file",
            );
            setPending(null);
            load();
        } catch (err) {
            toast.error(err instanceof ApiError ? err.message : "Action impossible");
        } finally {
            setBusy(false);
        }
    };

    const showEngagement = async (user: PublicUser) => {
        try {
            const d = await api<{ engagement: Engagement }>(`/api/suivi/mentor?userId=${user.id}`);
            setEngagementOf({ user, engagement: d.engagement });
        } catch {
            toast.error("Engagement indisponible");
        }
    };

    if (!data) {
        return (
            <div className="flex justify-center py-16">
                <Loader2 className="h-6 w-6 animate-spin text-[var(--dash-accent)]" />
            </div>
        );
    }

    const { stats } = data;
    const ready = data.mentors.filter((m) => m.charterAccepted && m.status === "available" && m.activeCount < m.maxActive);
    const tension = stats.pending > stats.freeSeats;

    return (
        <div className="space-y-8">
            {/* ─── Chiffres ─── */}
            <div className="dash-stat-grid">
                <StatCard icon={Inbox} tone={tension ? "warning" : "primary"} value={stats.pending} label="demandes en attente" hint={`${stats.freeSeats} place${stats.freeSeats > 1 ? "s" : ""} libre${stats.freeSeats > 1 ? "s" : ""} chez les bénévoles`} />
                <StatCard icon={HeartHandshake} tone="success" value={stats.active} label="suivis en cours" hint={`${stats.paused} en pause`} />
                <StatCard icon={Clock} tone="info" value={stats.avgWaitHours === null ? "—" : `${stats.avgWaitHours} h`} label="attente moyenne (30 j)" hint={`${stats.matchedLast30} prises en charge`} />
                <StatCard icon={Users} tone="primary" value={stats.mentorsReady} label="bénévoles (charte signée)" hint={`${stats.mentorsAvailable} disponibles`} />
            </div>

            <FirstContact rows={stats.firstContact} />

            {tension && (
                <div className="dash-card flex items-start gap-3 border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    Plus de demandes que de places libres. Le levier n&apos;est pas technique : il faut recruter ou mobiliser des bénévoles.
                </div>
            )}
            {stats.openReports > 0 && (
                <Link href="/dashboard/moderation" className="dash-card flex items-center gap-3 border-red-200 bg-red-50 p-4 text-sm font-medium text-red-800">
                    <Flag className="h-4 w-4" /> {stats.openReports} signalement{stats.openReports > 1 ? "s" : ""} de suivi à traiter
                </Link>
            )}

            {/* ─── File ─── */}
            <section>
                <h2 className="mb-3 text-sm font-semibold text-[var(--dash-text-secondary)]">File d&apos;attente</h2>
                {data.queue.length === 0 ? (
                    <p className="text-sm text-[var(--dash-text-tertiary)]">Aucune demande en attente.</p>
                ) : (
                    <div className="dash-table-container">
                        <table className="dash-table">
                            <thead>
                                <tr>
                                    <th>Élève</th>
                                    <th>Matière</th>
                                    <th>Attente</th>
                                    <th>Attribuer à</th>
                                    <th />
                                </tr>
                            </thead>
                            <tbody>
                                {data.queue.map((m) => {
                                    const d = daysSince(m.createdAt) || 0;
                                    const candidates = ready.filter(
                                        (r) => r.user.id !== m.student?.id && (!r.subjects.length || r.subjects.includes(m.subject))
                                    );
                                    return (
                                        <tr key={m.id}>
                                            <td>
                                                <Link href={`/suivi/${m.id}`} className="font-medium hover:text-[var(--dash-accent)]">{m.student?.username}</Link>
                                                {m.resumed && <span className="dash-badge dash-badge-primary ml-2">Reprise</span>}
                                            </td>
                                            <td>{m.subject} · {m.level}</td>
                                            <td className={d >= 2 ? "font-semibold text-red-600" : ""}>{d === 0 ? "aujourd'hui" : `${d} j`}</td>
                                            <td>
                                                <select defaultValue="" onChange={(e) => assign(m.id, e.target.value)} className="dash-input !w-auto !py-1 text-sm">
                                                    <option value="">{candidates.length ? "Choisir…" : "Aucun bénévole libre"}</option>
                                                    {candidates.map((c) => (
                                                        <option key={c.user.id} value={c.user.id}>
                                                            {c.user.username} ({c.activeCount}/{c.maxActive})
                                                        </option>
                                                    ))}
                                                </select>
                                            </td>
                                            <td className="text-right">
                                                <button
                                                    type="button"
                                                    onClick={() => askAction({ kind: "cancel", m })}
                                                    className="dash-button dash-button-ghost dash-button-sm text-red-600"
                                                >
                                                    Annuler
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>

            {/* ─── Suivis en cours ─── */}
            <section>
                <h2 className="mb-3 text-sm font-semibold text-[var(--dash-text-secondary)]">Suivis en cours — les élèves qui attendent en premier</h2>
                {data.open.length === 0 ? (
                    <p className="text-sm text-[var(--dash-text-tertiary)]">Aucun suivi en cours.</p>
                ) : (
                    <div className="dash-table-container">
                        <table className="dash-table">
                            <thead>
                                <tr>
                                    <th>Élève</th>
                                    <th>Bénévole</th>
                                    <th>Matière</th>
                                    <th>Élève en attente</th>
                                    <th>Dernier message</th>
                                    <th>Transférer</th>
                                </tr>
                            </thead>
                            <tbody>
                                {data.open.map((m) => (
                                    <tr key={m.id}>
                                        <td>
                                            <Link href={`/suivi/${m.id}`} className="font-medium hover:text-[var(--dash-accent)]">{m.student?.username}</Link>
                                        </td>
                                        <td>{m.mentor?.username}{m.status === "paused" && <span className="dash-badge dash-badge-info ml-2">Pause</span>}</td>
                                        <td>{m.subject}</td>
                                        <td
                                            className={
                                                m.waitingForMentorDays >= MENTOR_TIMEOUT_DAYS - 1
                                                    ? "font-semibold text-red-600"
                                                    : m.waitingForMentorDays >= MENTOR_REMINDER_DAYS
                                                      ? "font-semibold text-amber-600"
                                                      : "text-[var(--dash-text-tertiary)]"
                                            }
                                        >
                                            {m.waitingForMentorDays ? `${m.waitingForMentorDays} j` : "—"}
                                        </td>
                                        <td>{m.lastMessageAt ? formatDate(m.lastMessageAt, { day: "numeric", month: "short" }) : "—"}</td>
                                        <td>
                                            <select
                                                value=""
                                                onChange={(e) => {
                                                    const v = e.target.value;
                                                    if (v === REQUEUE) return askAction({ kind: "requeue", m });
                                                    const target = ready.find((r) => r.user.id === v);
                                                    if (target) askAction({ kind: "transfer", m, mentor: target.user });
                                                }}
                                                className="dash-input !w-auto !py-1 text-sm"
                                                aria-label={`Transférer le suivi de ${m.student?.username}`}
                                            >
                                                <option value="">Transférer à…</option>
                                                {ready
                                                    .filter(
                                                        (r) =>
                                                            r.user.id !== m.mentor?.id &&
                                                            r.user.id !== m.student?.id &&
                                                            (!r.subjects.length || r.subjects.includes(m.subject)),
                                                    )
                                                    .map((c) => (
                                                        <option key={c.user.id} value={c.user.id}>
                                                            {c.user.username} ({c.activeCount}/{c.maxActive})
                                                        </option>
                                                    ))}
                                                <option value={REQUEUE}>↩ Remettre dans la file</option>
                                            </select>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>

            {/* ─── Bénévoles ─── */}
            <section>
                <h2 className="mb-3 text-sm font-semibold text-[var(--dash-text-secondary)]">Bénévoles accompagnants</h2>
                {data.mentors.length === 0 ? (
                    <p className="text-sm text-[var(--dash-text-tertiary)]">
                        Aucun bénévole n&apos;a encore ouvert son profil. Les Helpeurs le font depuis l&apos;onglet « Profil & charte ».
                    </p>
                ) : (
                    <div className="dash-table-container">
                        <table className="dash-table">
                            <thead>
                                <tr>
                                    <th>Bénévole</th>
                                    <th>Charte</th>
                                    <th>Statut</th>
                                    <th>Charge</th>
                                    <th>Matières</th>
                                    <th />
                                </tr>
                            </thead>
                            <tbody>
                                {data.mentors.map((m) => (
                                    <tr key={m.user.id}>
                                        <td className="font-medium">{m.user.username}</td>
                                        <td>
                                            {m.charterAccepted ? (
                                                <span className="dash-badge dash-badge-success">Signée</span>
                                            ) : (
                                                <span className="dash-badge dash-badge-warning">Non signée</span>
                                            )}
                                        </td>
                                        <td>{m.status === "available" ? "Disponible" : "En pause"}</td>
                                        <td>{m.activeCount}/{m.maxActive}</td>
                                        <td className="max-w-[260px] truncate text-xs text-[var(--dash-text-secondary)]">
                                            {m.subjects.length ? m.subjects.join(", ") : "Toutes"}
                                        </td>
                                        <td>
                                            <button type="button" onClick={() => showEngagement(m.user)} className="dash-button dash-button-ghost dash-button-sm">
                                                Engagement
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>

            {/* ─── Messages bloqués ─── */}
            <section>
                <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-[var(--dash-text-secondary)]">
                    <ShieldAlert className="h-4 w-4" /> Messages bloqués (coordonnées)
                </h2>
                {data.blocked.length === 0 ? (
                    <p className="text-sm text-[var(--dash-text-tertiary)]">Aucun message bloqué.</p>
                ) : (
                    <ul className="space-y-2">
                        {data.blocked.map((b) => (
                            <li key={b.id} className="dash-card p-4 text-sm">
                                <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--dash-text-tertiary)]">
                                    <strong className="text-[var(--dash-text)]">{b.author?.username || "?"}</strong>
                                    <span>({b.authorRole === "mentor" ? "bénévole" : b.authorRole === "student" ? "élève" : b.authorRole})</span>
                                    <span>· {formatDate(b.createdAt, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
                                    {b.reasons.map((r) => (
                                        <span key={r} className="dash-badge dash-badge-danger">{r}</span>
                                    ))}
                                    <Link href={`/suivi/${b.mentorshipId}`} className="ml-auto font-medium text-[var(--dash-accent)]">
                                        Ouvrir le suivi
                                    </Link>
                                </div>
                                <p className="mt-2 whitespace-pre-line text-[var(--dash-text-secondary)]">{b.text}</p>
                            </li>
                        ))}
                    </ul>
                )}
            </section>

            <Dialog open={!!pending} onOpenChange={(o) => !o && !busy && setPending(null)}>
                {pending && (
                    <DialogContent className="max-w-lg">
                        <DialogHeader>
                            <DialogTitle>
                                {pending.kind === "cancel"
                                    ? `Annuler la demande de ${pending.m.student?.username}`
                                    : pending.kind === "transfer"
                                      ? `Transférer le suivi à ${pending.mentor.username}`
                                      : "Remettre le suivi dans la file"}
                            </DialogTitle>
                            <DialogDescription>
                                {pending.kind === "cancel"
                                    ? `La demande en ${pending.m.subject} sort de la file. L'élève est prévenu et peut en refaire une.`
                                    : pending.kind === "transfer"
                                      ? `${pending.m.mentor?.username || "Le bénévole actuel"} ne suivra plus ${pending.m.student?.username}. Tout l'historique est conservé ; les deux bénévoles et l'élève sont prévenus.`
                                      : `${pending.m.mentor?.username || "Le bénévole actuel"} ne suivra plus ${pending.m.student?.username}. Le suivi repart dans la file avec tout son historique.`}
                            </DialogDescription>
                        </DialogHeader>
                        {pending.kind !== "transfer" && (
                            <textarea
                                value={reason}
                                onChange={(e) => setReason(e.target.value.slice(0, pending.kind === "cancel" ? 300 : 500))}
                                rows={3}
                                placeholder={
                                    pending.kind === "cancel"
                                        ? "Motif montré à l'élève (facultatif). Ex. : demande en double, hors du champ de l'association…"
                                        : "Un mot pour le bénévole suivant (facultatif)"
                                }
                                className="dash-input w-full text-sm"
                            />
                        )}
                        <div className="flex justify-end gap-2">
                            <button type="button" onClick={() => setPending(null)} disabled={busy} className="dash-button dash-button-ghost dash-button-sm">
                                Retour
                            </button>
                            <button
                                type="button"
                                onClick={confirmAction}
                                disabled={busy}
                                className={`dash-button dash-button-primary dash-button-sm ${pending.kind === "cancel" ? "!bg-red-600 hover:!bg-red-700" : ""}`}
                            >
                                {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                                {pending.kind === "cancel" ? "Annuler la demande" : pending.kind === "transfer" ? "Transférer" : "Remettre dans la file"}
                            </button>
                        </div>
                    </DialogContent>
                )}
            </Dialog>

            <Dialog open={!!engagementOf} onOpenChange={(o) => !o && setEngagementOf(null)}>
                {engagementOf && (
                    <DialogContent className="max-w-lg">
                        <DialogHeader>
                            <DialogTitle>Engagement de {engagementOf.user.username}</DialogTitle>
                        </DialogHeader>
                        <div className="grid grid-cols-3 gap-2 text-center text-sm">
                            {[
                                { value: engagementOf.engagement.students, label: "élèves" },
                                { value: engagementOf.engagement.students ? formatDuration(engagementOf.engagement.days) : "—", label: "d'engagement" },
                                { value: engagementOf.engagement.messages, label: "messages" },
                                { value: engagementOf.engagement.active, label: "en cours" },
                                { value: engagementOf.engagement.completed, label: "menés à terme" },
                                {
                                    value: engagementOf.engagement.feedbacks
                                        ? `${engagementOf.engagement.helpful}/${engagementOf.engagement.feedbacks}`
                                        : "—",
                                    label: "avis positifs",
                                },
                            ].map((s) => (
                                <div key={s.label} className="rounded-xl bg-[var(--dash-bg-secondary)] p-3">
                                    <div className="text-xl font-bold">{s.value}</div>
                                    {s.label}
                                </div>
                            ))}
                        </div>
                        <p className="text-xs text-[var(--dash-text-secondary)]">
                            À reporter dans les contributions de son attestation (Certificats) :
                        </p>
                        <ul className="space-y-1.5 rounded-xl bg-[var(--dash-bg-secondary)] p-3 text-sm">
                            {engagementOf.engagement.certificateLines.length
                                ? engagementOf.engagement.certificateLines.map((l) => <li key={l}>{l}</li>)
                                : <li>Pas encore de suivi.</li>}
                        </ul>
                        <div className="flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={async () => {
                                    await navigator.clipboard.writeText(engagementOf.engagement.certificateLines.join("\n"));
                                    toast.success("Copié");
                                }}
                                className="dash-button dash-button-secondary dash-button-sm"
                            >
                                <Copy className="h-4 w-4" /> Copier
                            </button>
                            <button type="button" onClick={() => setEngagementOf(null)} className="dash-button dash-button-ghost dash-button-sm">
                                <X className="h-4 w-4" /> Fermer
                            </button>
                        </div>
                    </DialogContent>
                )}
            </Dialog>
        </div>
    );
}

/**
 * Part des élèves qui n'ont jamais répondu après la prise en charge, mois par
 * mois. Les e-mails automatiques « un bénévole t'a répondu » doivent la faire baisser.
 */
function FirstContact({ rows }: { rows: { month: string; matched: number; silent: number; autoEmails: number }[] }) {
    if (!rows?.length) return null;
    const label = (key: string) => {
        const [y, mo] = key.split("-").map(Number);
        return new Date(y, mo - 1, 1).toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
    };
    return (
        <section className="dash-card p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-semibold">Élèves sans réponse après la prise en charge</h3>
                <span className="text-xs text-[var(--dash-text-tertiary)]">par mois de prise en charge · l&apos;élève a 3 jours pour répondre</span>
            </div>
            <ul className="mt-4 space-y-3">
                {rows.map((r) => {
                    const rate = r.matched ? Math.round((r.silent / r.matched) * 100) : null;
                    return (
                        <li key={r.month} className="grid grid-cols-[7.5rem_1fr_auto] items-center gap-3 text-sm">
                            <span className="capitalize text-[var(--dash-text-secondary)]">{label(r.month)}</span>
                            <span className="h-2 overflow-hidden rounded-full bg-[var(--dash-bg-secondary)]" aria-hidden>
                                <span
                                    className="block h-full origin-left rounded-full bg-amber-500 transition-transform duration-300 ease-out"
                                    style={{ transform: `scaleX(${rate === null ? 0 : rate / 100})` }}
                                />
                            </span>
                            <span className="text-right tabular-nums">
                                {rate === null ? (
                                    <span className="text-[var(--dash-text-tertiary)]">aucune prise en charge</span>
                                ) : (
                                    <>
                                        <strong>{rate} %</strong>{" "}
                                        <span className="text-[var(--dash-text-tertiary)]">
                                            ({r.silent}/{r.matched}){r.autoEmails > 0 ? ` · ${r.autoEmails} e-mail${r.autoEmails > 1 ? "s" : ""} auto.` : ""}
                                        </span>
                                    </>
                                )}
                            </span>
                        </li>
                    );
                })}
            </ul>
            <p className="mt-4 text-xs leading-relaxed text-[var(--dash-text-tertiary)]">
                Un élève est compté « sans réponse » s&apos;il n&apos;a écrit aucun message depuis la prise en charge. Les e-mails automatiques
                « ton bénévole t&apos;a répondu » existent depuis fin décembre 2026 : ce taux doit baisser à partir de janvier.
            </p>
        </section>
    );
}

function StatCard({
    icon: Icon,
    tone,
    value,
    label,
    hint,
}: {
    icon: React.ComponentType<{ className?: string }>;
    tone: "primary" | "success" | "warning" | "info";
    value: number | string;
    label: string;
    hint?: string;
}) {
    return (
        <div className="dash-stat-card">
            <div className={`dash-stat-icon ${tone}`}>
                <Icon className="h-5 w-5" />
            </div>
            <div className="dash-stat-content">
                <div className="dash-stat-value">{value}</div>
                <div className="dash-stat-label">{label}</div>
                {hint && <div className="mt-1 text-xs text-[var(--dash-text-tertiary)]">{hint}</div>}
            </div>
        </div>
    );
}
