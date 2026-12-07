"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { Check, Dices, Loader2, Pencil, Plus, Power, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import BADGES from "@/data/badges";
import { useConfirm } from "../_components/useConfirm";
import { ListEmpty, ListSkeleton } from "../_components/ContentListParts";

interface Mission {
    id: string;
    name: string;
    description: string;
    proofPrompt: string;
    startDate: string;
    endDate: string;
    isActive: boolean;
    rewards: { type: string; amount?: number; chestType?: string; badgeSlug?: string }[];
    raffle: { prize: string; winner: { id: string; username: string } | null; drawnAt: string | null } | null;
    counts: { pending: number; approved: number; rejected: number; consent: number; participants: number };
}

interface Submission {
    id: string;
    user: { id: string; username: string; name?: string } | null;
    photoUrl: string;
    comment: string;
    publishConsent: boolean;
    status: "pending" | "approved" | "rejected";
    rejectReason: string | null;
    createdAt: string;
}

type Form = {
    name: string;
    description: string;
    proofPrompt: string;
    startDate: string;
    endDate: string;
    points: string;
    gems: string;
    mushrooms: string;
    chestType: string;
    badgeSlug: string;
    rafflePrize: string;
    isActive: boolean;
};

const SPECIAL_BADGES = BADGES.filter((b) => b.category === "special");
const CHESTS = [
    { value: "", label: "Aucun coffre" },
    { value: "common", label: "Coffre commun" },
    { value: "rare", label: "Coffre rare" },
    { value: "epic", label: "Coffre épique" },
    { value: "legendary", label: "Coffre légendaire" },
];

const pad = (n: number) => String(n).padStart(2, "0");
const toLocal = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
const fmt = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });

const emptyForm = (): Form => ({
    name: "",
    description: "",
    proofPrompt: "",
    startDate: toLocal(new Date()),
    endDate: "",
    points: "",
    gems: "",
    mushrooms: "",
    chestType: "",
    badgeSlug: "",
    rafflePrize: "",
    isActive: true,
});

/** Modèle prêt à l'emploi : le concours photo des fêtes proposé par l'équipe */
const holidayTemplate = (): Form => {
    const now = new Date();
    const end = new Date(now.getMonth() === 0 ? now.getFullYear() : now.getFullYear() + 1, 0, 4, 23, 59);
    return {
        name: "Workyt chez toi : édition des fêtes",
        description: "Montre-nous comment tu bosses avec Workyt : ton PC, un article en cours, l'espace cours… Des points pour tout le monde et un badge collector.",
        proofPrompt:
            "Prends en photo ton coin de travail avec Workyt ouvert (un cours, une fiche, le forum…). Pas besoin de montrer ton visage ni d'infos personnelles.",
        startDate: toLocal(now),
        endDate: toLocal(end),
        points: "100",
        gems: "",
        mushrooms: "",
        chestType: "",
        badgeSlug: SPECIAL_BADGES.some((b) => b.slug === "noel_2026") ? "noel_2026" : "",
        rafflePrize: "Le livre « 365 nouveaux jours avec Jamy »",
        isActive: true,
    };
};

function toForm(m: Mission): Form {
    const amount = (type: string) => String(m.rewards.find((r) => r.type === type)?.amount ?? "");
    return {
        name: m.name,
        description: m.description,
        proofPrompt: m.proofPrompt,
        startDate: toLocal(new Date(m.startDate)),
        endDate: toLocal(new Date(m.endDate)),
        points: amount("points"),
        gems: amount("gems"),
        mushrooms: amount("mushrooms"),
        chestType: m.rewards.find((r) => r.type === "chest")?.chestType ?? "",
        badgeSlug: m.rewards.find((r) => r.type === "badge")?.badgeSlug ?? "",
        rafflePrize: m.raffle?.prize ?? "",
        isActive: m.isActive,
    };
}

function status(m: Mission) {
    const now = Date.now();
    if (!m.isActive) return { label: "Désactivée", cls: "bg-gray-100 text-gray-500" };
    if (new Date(m.startDate).getTime() > now) return { label: "À venir", cls: "bg-sky-50 text-sky-700" };
    if (new Date(m.endDate).getTime() < now) return { label: "Terminée", cls: "bg-gray-100 text-gray-600" };
    return { label: "En cours", cls: "bg-emerald-50 text-emerald-700" };
}

export default function MissionsAdminClient() {
    const [missions, setMissions] = useState<Mission[] | null>(null);
    const [editing, setEditing] = useState<{ id: string | null; form: Form } | null>(null);
    const [openId, setOpenId] = useState<string | null>(null);
    const { confirm, confirmDialog } = useConfirm();

    const load = useCallback(async () => {
        const res = await fetch("/api/admin/missions");
        if (!res.ok) {
            setMissions([]);
            if (res.status === 403) toast.error("Il te faut la permission « Gérer les missions ponctuelles ».");
            return;
        }
        setMissions((await res.json()).missions);
    }, []);

    // Premier chargement : setState dans la promesse, pas dans le corps de l'effet
    useEffect(() => {
        let cancelled = false;
        fetch("/api/admin/missions")
            .then(async (res) => {
                if (cancelled) return;
                if (!res.ok) {
                    setMissions([]);
                    if (res.status === 403) toast.error("Il te faut la permission « Gérer les missions ponctuelles ».");
                    return;
                }
                setMissions((await res.json()).missions);
            })
            .catch(() => {
                if (!cancelled) setMissions([]);
            });
        return () => {
            cancelled = true;
        };
    }, []);

    const toggle = async (m: Mission) => {
        const res = await fetch(`/api/admin/missions/${m.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ isActive: !m.isActive }),
        });
        if (res.ok) load();
        else toast.error("Impossible de modifier la mission");
    };

    const draw = async (m: Mission) => {
        const ok = await confirm({
            title: "Lancer le tirage au sort ?",
            description: `${m.counts.participants} participant${m.counts.participants > 1 ? "s" : ""} validé${m.counts.participants > 1 ? "s" : ""}. Le gagnant est tiré une seule fois et prévenu par notification.`,
            confirmLabel: "Tirer au sort",
        });
        if (!ok) return;
        const res = await fetch(`/api/admin/missions/${m.id}/draw`, { method: "POST" });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) return toast.error(data.error || "Tirage impossible");
        toast.success("Tirage effectué !");
        load();
    };

    return (
        <div className="dash-container pb-16">
            {confirmDialog}
            <div className="dash-main-header flex flex-wrap items-end justify-between gap-4">
                <div>
                    <h1 className="dash-main-title">Missions ponctuelles</h1>
                    <p className="dash-main-subtitle">
                        Des missions datées (Noël, rentrée…) avec photo à valider, badge collector et tirage au sort.
                    </p>
                </div>
                {!editing && (
                    <div className="flex flex-wrap gap-2">
                        <button type="button" className="dash-button dash-button-secondary" onClick={() => setEditing({ id: null, form: holidayTemplate() })}>
                            <Sparkles className="h-4 w-4" /> Modèle des fêtes
                        </button>
                        <button type="button" className="dash-button dash-button-primary" onClick={() => setEditing({ id: null, form: emptyForm() })}>
                            <Plus className="h-4 w-4" /> Nouvelle mission
                        </button>
                    </div>
                )}
            </div>

            {editing && (
                <MissionForm
                    initial={editing.form}
                    missionId={editing.id}
                    onCancel={() => setEditing(null)}
                    onSaved={() => {
                        setEditing(null);
                        load();
                    }}
                />
            )}

            {missions === null ? (
                <ListSkeleton rows={3} />
            ) : missions.length === 0 ? (
                <ListEmpty
                    icon={<Sparkles className="h-5 w-5" />}
                    title="Aucune mission ponctuelle"
                    text="Crée la première, ou pars du modèle des fêtes (concours photo, badge collector, tirage au sort)."
                />
            ) : (
                <ul className="space-y-3">
                    {missions.map((m) => {
                        const st = status(m);
                        const open = openId === m.id;
                        return (
                            <li key={m.id} className="dash-card overflow-hidden">
                                <div className="flex flex-wrap items-start gap-4 p-4">
                                    <div className="min-w-0 flex-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <h2 className="text-base font-semibold text-[var(--dash-text)]">{m.name}</h2>
                                            <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${st.cls}`}>{st.label}</span>
                                        </div>
                                        <p className="mt-0.5 text-sm text-[var(--dash-text-secondary)]">
                                            Du {fmt(m.startDate)} au {fmt(m.endDate)}
                                        </p>
                                        <dl className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm tabular-nums">
                                            <Stat label="À valider" value={m.counts.pending} strong={m.counts.pending > 0} />
                                            <Stat label="Validées" value={m.counts.approved} />
                                            <Stat label="Refusées" value={m.counts.rejected} />
                                            <Stat label="Accord de publication" value={m.counts.consent} />
                                        </dl>
                                        {m.raffle && (
                                            <p className="mt-2 text-sm text-[var(--dash-text-secondary)]">
                                                Tirage : <span className="font-medium text-[var(--dash-text)]">{m.raffle.prize}</span>
                                                {m.raffle.winner && (
                                                    <> · gagnant <strong className="text-[var(--dash-text)]">@{m.raffle.winner.username}</strong></>
                                                )}
                                            </p>
                                        )}
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2">
                                        {m.raffle && !m.raffle.winner && (
                                            <button
                                                type="button"
                                                className="dash-button dash-button-secondary dash-button-sm"
                                                disabled={m.counts.participants === 0}
                                                title={m.counts.participants === 0 ? "Aucun participant validé" : undefined}
                                                onClick={() => draw(m)}
                                            >
                                                <Dices className="h-4 w-4" /> Tirer au sort
                                            </button>
                                        )}
                                        <button type="button" className="dash-button dash-button-ghost dash-button-sm" onClick={() => setEditing({ id: m.id, form: toForm(m) })}>
                                            <Pencil className="h-4 w-4" /> Modifier
                                        </button>
                                        <button type="button" className="dash-button dash-button-ghost dash-button-sm" onClick={() => toggle(m)}>
                                            <Power className="h-4 w-4" /> {m.isActive ? "Désactiver" : "Activer"}
                                        </button>
                                        <button
                                            type="button"
                                            className="dash-button dash-button-primary dash-button-sm"
                                            aria-expanded={open}
                                            onClick={() => setOpenId(open ? null : m.id)}
                                        >
                                            {open ? "Fermer" : `Photos${m.counts.pending ? ` (${m.counts.pending})` : ""}`}
                                        </button>
                                    </div>
                                </div>
                                {open && <Submissions missionId={m.id} onReviewed={load} />}
                            </li>
                        );
                    })}
                </ul>
            )}
        </div>
    );
}

function Stat({ label, value, strong = false }: { label: string; value: number; strong?: boolean }) {
    return (
        <div className="flex items-baseline gap-1.5">
            <dt className="text-[var(--dash-text-tertiary)]">{label}</dt>
            <dd className={strong ? "font-bold text-orange-600" : "font-semibold text-[var(--dash-text)]"}>{value}</dd>
        </div>
    );
}

function MissionForm({
    initial,
    missionId,
    onCancel,
    onSaved,
}: {
    initial: Form;
    missionId: string | null;
    onCancel: () => void;
    onSaved: () => void;
}) {
    const [form, setForm] = useState<Form>(initial);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));

    const save = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        setError(null);
        try {
            const res = await fetch(missionId ? `/api/admin/missions/${missionId}` : "/api/admin/missions", {
                method: missionId ? "PATCH" : "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    ...form,
                    startDate: new Date(form.startDate).toISOString(),
                    endDate: form.endDate ? new Date(form.endDate).toISOString() : "",
                }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) return setError(data.error || "Enregistrement impossible");
            toast.success(missionId ? "Mission modifiée" : "Mission créée");
            onSaved();
        } finally {
            setSaving(false);
        }
    };

    const badge = SPECIAL_BADGES.find((b) => b.slug === form.badgeSlug);

    return (
        <form onSubmit={save} className="dash-card mb-6 space-y-5 p-5">
            <h2 className="text-base font-semibold text-[var(--dash-text)]">{missionId ? "Modifier la mission" : "Nouvelle mission ponctuelle"}</h2>

            <div className="grid gap-4 md:grid-cols-2">
                <Field label="Nom" className="md:col-span-2">
                    <input className="dash-input" value={form.name} onChange={(e) => set("name", e.target.value)} maxLength={120} required />
                </Field>
                <Field label="Description (ce que voit l'élève)" className="md:col-span-2">
                    <textarea className="dash-input min-h-[72px]" value={form.description} onChange={(e) => set("description", e.target.value)} maxLength={600} required />
                </Field>
                <Field label="Consigne pour la photo" hint="Affichée au-dessus du bouton d'envoi." className="md:col-span-2">
                    <textarea className="dash-input min-h-[60px]" value={form.proofPrompt} onChange={(e) => set("proofPrompt", e.target.value)} maxLength={600} />
                </Field>
                <Field label="Début">
                    <input type="datetime-local" className="dash-input" value={form.startDate} onChange={(e) => set("startDate", e.target.value)} required />
                </Field>
                <Field label="Fin" hint="Après cette date, plus d'envoi de photo.">
                    <input type="datetime-local" className="dash-input" value={form.endDate} onChange={(e) => set("endDate", e.target.value)} required />
                </Field>
            </div>

            <fieldset>
                <legend className="dash-label mb-2">Récompenses (pour chaque participation validée)</legend>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <Field label="Points" icon="/badge/coin.svg">
                        <input type="number" min={0} max={2000} className="dash-input" value={form.points} onChange={(e) => set("points", e.target.value)} />
                    </Field>
                    <Field label="Diamants" icon="/badge/braise.svg">
                        <input type="number" min={0} max={50} className="dash-input" value={form.gems} onChange={(e) => set("gems", e.target.value)} />
                    </Field>
                    <Field label="Champignons" icon="/badge/champignon.svg">
                        <input type="number" min={0} max={10} className="dash-input" value={form.mushrooms} onChange={(e) => set("mushrooms", e.target.value)} />
                    </Field>
                    <Field label="Coffre">
                        <select className="dash-input" value={form.chestType} onChange={(e) => set("chestType", e.target.value)}>
                            {CHESTS.map((c) => (
                                <option key={c.value} value={c.value}>{c.label}</option>
                            ))}
                        </select>
                    </Field>
                </div>
            </fieldset>

            <div className="grid gap-4 md:grid-cols-2">
                <Field label="Badge collector" hint="Badges de la catégorie « événement » (src/data/badges.ts).">
                    <div className="flex items-center gap-3">
                        {badge?.icon && <Image src={badge.icon} alt="" width={36} height={36} className="shrink-0" />}
                        <select className="dash-input" value={form.badgeSlug} onChange={(e) => set("badgeSlug", e.target.value)}>
                            <option value="">Aucun badge</option>
                            {SPECIAL_BADGES.map((b) => (
                                <option key={b.slug} value={b.slug}>{b.name}</option>
                            ))}
                        </select>
                    </div>
                </Field>
                <Field label="Lot du tirage au sort" hint="Laisse vide s'il n'y a pas de tirage.">
                    <input className="dash-input" value={form.rafflePrize} onChange={(e) => set("rafflePrize", e.target.value)} maxLength={200} placeholder="Ex. : un livre, une carte cadeau…" />
                </Field>
            </div>

            <label className="flex items-center gap-2 text-sm text-[var(--dash-text)]">
                <input type="checkbox" checked={form.isActive} onChange={(e) => set("isActive", e.target.checked)} className="h-4 w-4 accent-orange-500" />
                Visible par les élèves pendant ses dates
            </label>

            {error && <p role="alert" className="text-sm font-medium text-[var(--dash-danger)]">{error}</p>}

            <div className="flex justify-end gap-2">
                <button type="button" className="dash-button dash-button-ghost" onClick={onCancel}>Annuler</button>
                <button type="submit" className="dash-button dash-button-primary" disabled={saving}>
                    {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                    {missionId ? "Enregistrer" : "Créer la mission"}
                </button>
            </div>
        </form>
    );
}

function Field({ label, hint, icon, className = "", children }: { label: string; hint?: string; icon?: string; className?: string; children: React.ReactNode }) {
    return (
        <label className={`block ${className}`}>
            <span className="dash-label mb-1.5 flex items-center gap-1.5">
                {icon && <Image src={icon} alt="" width={14} height={14} />}
                {label}
            </span>
            {children}
            {hint && <span className="mt-1 block text-xs text-[var(--dash-text-tertiary)]">{hint}</span>}
        </label>
    );
}

const TABS = [
    { id: "pending", label: "À valider" },
    { id: "approved", label: "Validées" },
    { id: "rejected", label: "Refusées" },
] as const;

function Submissions({ missionId, onReviewed }: { missionId: string; onReviewed: () => void }) {
    const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("pending");
    const [rows, setRows] = useState<Submission[] | null>(null);
    const [busy, setBusy] = useState<string | null>(null);
    const [rejecting, setRejecting] = useState<{ id: string; reason: string } | null>(null);
    const [consentOnly, setConsentOnly] = useState(false);

    useEffect(() => {
        let cancelled = false;
        fetch(`/api/admin/missions/${missionId}/submissions?status=${tab}`)
            .then(async (res) => {
                const data = res.ok ? (await res.json()).submissions : [];
                if (!cancelled) setRows(data);
            })
            .catch(() => {
                if (!cancelled) setRows([]);
            });
        return () => {
            cancelled = true;
        };
    }, [missionId, tab]);

    const review = async (id: string, decision: "approve" | "reject", reason?: string) => {
        setBusy(id);
        try {
            const res = await fetch(`/api/admin/missions/submissions/${id}`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ decision, reason }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) return toast.error(data.error || "Action impossible");
            // Retrait immédiat de la carte : on enchaîne la validation sans recharger la liste
            setRows((r) => r?.filter((s) => s.id !== id) ?? null);
            setRejecting(null);
            onReviewed();
        } finally {
            setBusy(null);
        }
    };

    const shown = useMemo(() => (rows ?? []).filter((s) => !consentOnly || s.publishConsent), [rows, consentOnly]);

    return (
        <div className="border-t border-[var(--dash-border)] bg-[var(--dash-bg-secondary)] p-4">
            <div className="mb-4 flex flex-wrap items-center gap-3">
                <div className="inline-flex rounded-full bg-[var(--dash-bg)] p-1 ring-1 ring-inset ring-[var(--dash-border)]" role="tablist">
                    {TABS.map((t) => (
                        <button
                            key={t.id}
                            role="tab"
                            aria-selected={tab === t.id}
                            onClick={() => {
                                if (t.id === tab) return;
                                setRows(null);
                                setTab(t.id);
                            }}
                            className={`rounded-full px-3 py-1 text-sm font-medium transition-[background-color,color] duration-150 ${
                                tab === t.id ? "bg-gray-900 text-white" : "text-[var(--dash-text-secondary)] hover:text-[var(--dash-text)]"
                            }`}
                        >
                            {t.label}
                        </button>
                    ))}
                </div>
                {tab === "approved" && (
                    <label className="flex items-center gap-2 text-sm text-[var(--dash-text-secondary)]">
                        <input type="checkbox" checked={consentOnly} onChange={(e) => setConsentOnly(e.target.checked)} className="h-4 w-4 accent-orange-500" />
                        Seulement les photos publiables
                    </label>
                )}
            </div>

            {rows === null ? (
                <div className="py-8 text-center"><Loader2 className="mx-auto h-5 w-5 animate-spin text-[var(--dash-text-tertiary)]" /></div>
            ) : shown.length === 0 ? (
                <p className="py-6 text-center text-sm text-[var(--dash-text-secondary)]">
                    {tab === "pending" ? "Rien à valider pour l'instant." : "Aucune photo ici."}
                </p>
            ) : (
                <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {shown.map((s) => (
                        <li key={s.id} className="overflow-hidden rounded-xl bg-[var(--dash-bg)] ring-1 ring-inset ring-[var(--dash-border)]">
                            <a href={s.photoUrl} target="_blank" rel="noreferrer" className="block bg-gray-100">
                                {/* eslint-disable-next-line @next/next/no-img-element -- photo privée relayée par l'API */}
                                <img src={s.photoUrl} alt={`Photo de ${s.user?.username ?? "un élève"}`} loading="lazy" className="aspect-[4/3] w-full object-cover" />
                            </a>
                            <div className="space-y-2 p-3">
                                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                                    <span className="font-semibold text-[var(--dash-text)]">@{s.user?.username ?? "compte supprimé"}</span>
                                    <span
                                        className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                                            s.publishConsent ? "bg-emerald-50 text-emerald-700" : "bg-gray-100 text-gray-500"
                                        }`}
                                    >
                                        {s.publishConsent ? "Publication OK" : "Ne pas publier"}
                                    </span>
                                </div>
                                {s.comment && <p className="text-sm text-[var(--dash-text-secondary)]">« {s.comment} »</p>}
                                {s.rejectReason && <p className="text-xs text-[var(--dash-danger)]">Refus : {s.rejectReason}</p>}

                                {s.status === "pending" &&
                                    (rejecting?.id === s.id ? (
                                        <div className="space-y-2">
                                            <input
                                                autoFocus
                                                className="dash-input"
                                                placeholder="Raison (vue par l'élève), facultatif"
                                                value={rejecting.reason}
                                                maxLength={300}
                                                onChange={(e) => setRejecting({ id: s.id, reason: e.target.value })}
                                            />
                                            <div className="flex gap-2">
                                                <button type="button" className="dash-button dash-button-ghost dash-button-sm" onClick={() => setRejecting(null)}>Annuler</button>
                                                <button
                                                    type="button"
                                                    className="dash-button dash-button-sm bg-[var(--dash-danger)] text-white"
                                                    disabled={busy === s.id}
                                                    onClick={() => review(s.id, "reject", rejecting.reason)}
                                                >
                                                    Refuser
                                                </button>
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="flex gap-2">
                                            <button
                                                type="button"
                                                className="dash-button dash-button-primary dash-button-sm flex-1"
                                                disabled={busy === s.id}
                                                onClick={() => review(s.id, "approve")}
                                            >
                                                {busy === s.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} Valider
                                            </button>
                                            <button
                                                type="button"
                                                className="dash-button dash-button-secondary dash-button-sm"
                                                disabled={busy === s.id}
                                                onClick={() => setRejecting({ id: s.id, reason: "" })}
                                            >
                                                <X className="h-4 w-4" /> Refuser
                                            </button>
                                        </div>
                                    ))}
                            </div>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
