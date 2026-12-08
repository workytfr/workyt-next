"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";
import { Award, ChevronDown, Download, Pencil, Plus, Shield, Users } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectTrigger, SelectContent, SelectItem, SelectValue } from "@/components/ui/Select";
import { ToastProvider, ToastViewport, Toast, ToastTitle, ToastClose } from "@/components/ui/UseToast";
import ProfileAvatar from "@/components/ui/profile";
import AdvancedPagination from "@/components/ui/AdvancedPagination";
import UserForm from "../_components/UserForm";
import { IconAction, SearchField, FilterPill, ListSkeleton, ListEmpty } from "../_components/ContentListParts";

const ROLES = ["Apprenti", "Helpeur", "Rédacteur", "Correcteur", "Modérateur", "Admin"] as const;
type Role = (typeof ROLES)[number];

interface User {
    _id: string;
    name: string;
    email: string;
    username: string;
    role: Role;
    roles?: string[];
    points: number;
    badges: string[];
    bio: string;
    createdAt: string;
    lastSeenAt?: string;
}

interface Stats {
    all: number;
    roles: Record<Role, number>;
    withBadges: number;
    active: number;
    recent: {
        days: number;
        count: number;
        avgPoints: number;
        medianPoints: number;
        maxPoints: number;
        moved: number;
    };
}

const SORTS = [
    { value: "createdAt:desc", label: "Plus récents" },
    { value: "createdAt:asc", label: "Plus anciens" },
    { value: "points:desc", label: "Plus de points" },
    { value: "lastSeenAt:desc", label: "Vus récemment" },
    { value: "username:asc", label: "Pseudo (A → Z)" },
];

// Accès et permissions par rôle (basé sur l'analyse du code)
const ROLE_ACCESS: Record<Role, string[]> = {
    Apprenti: [
        "Création de fiches de révision (statut Non Certifiée)",
        "Cours, quiz, fiches : lecture et utilisation",
        "Forum : poser des questions, répondre",
        "Profil, points, badges",
        "Pas d'accès au dashboard",
    ],
    Helpeur: [
        "Dashboard : vue d'ensemble, stats, exercices, quiz, certificats",
        "Fiches : création (Certifiée auto), modification, changement de statut",
        "Exercices et quiz : création et modification",
        "Forum : valider les réponses des autres",
        "Upload de fichiers",
        "Pas : cours, leçons, sections — Pas : Utilisateurs, Partenaires, Statistiques, Modération, suppression de cours",
    ],
    Rédacteur: [
        "Tous les accès Helpeur",
        "Cours, leçons, sections : création et modification (ses contenus)",
        "Réordonnancement des sections et leçons",
        "Pas : suppression de cours/leçons/sections — Pas : MaitreRenardAI (Admin uniquement)",
    ],
    Correcteur: [
        "Tous les accès Rédacteur",
        "Modification des leçons et contenus des autres (pas seulement les siens)",
        "Changement du statut des leçons (validation)",
        "Pas : suppression (réservée Admin)",
    ],
    Modérateur: [
        "Dashboard : accès complet au menu",
        "Modération : voir et traiter les signalements (reports)",
        "Section Modération du dashboard",
        "Pas : création de cours, leçons, sections, exercices, quiz",
        "Fiches : peut créer (Non Certifiée) mais pas modifier celles des autres",
    ],
    Admin: [
        "Accès total à la plateforme",
        "Suppression de cours, leçons, sections",
        "Gestion utilisateurs, Partenaires, Statistiques",
        "Certificats : création et génération PDF",
        "Génération de cours avec MaitreRenardAI (PDF → cours structuré)",
        "Modifier le profil de tout utilisateur",
    ],
};

const nf = new Intl.NumberFormat("fr-FR");
const pct = (n: number, total: number) => (total > 0 ? Math.round((n / total) * 100) : 0);

/** « il y a 3 j », « aujourd'hui »… pour la dernière visite. */
function since(date?: string) {
    if (!date) return null;
    const days = Math.floor((Date.now() - new Date(date).getTime()) / 86_400_000);
    if (days <= 0) return "aujourd'hui";
    if (days === 1) return "hier";
    if (days < 30) return `il y a ${days} j`;
    if (days < 365) return `il y a ${Math.floor(days / 30)} mois`;
    return `il y a ${Math.floor(days / 365)} an${days >= 730 ? "s" : ""}`;
}

/** Tuile de chiffre clé, même dessin que les sections du dashboard. */
function Kpi({ label, value, hint, accent = false }: { label: string; value: React.ReactNode; hint: React.ReactNode; accent?: boolean }) {
    return (
        <div className="rounded-3xl border border-[var(--dash-border)] bg-white p-4 sm:p-5">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--dash-text-tertiary)]">{label}</p>
            <p
                className={`mt-2 font-[family-name:var(--dash-font-display)] text-[2rem] leading-none tabular-nums ${
                    accent ? "text-[var(--dash-accent-hover)]" : "text-[var(--dash-text)]"
                }`}
            >
                {value}
            </p>
            <p className="mt-2 text-xs leading-relaxed text-[var(--dash-text-secondary)]">{hint}</p>
        </div>
    );
}

export default function UsersPage() {
    const { data: session } = useSession();
    const [users, setUsers] = useState<User[]>([]);
    const [form, setForm] = useState<{ user: User | null } | null>(null);
    const [loading, setLoading] = useState(true);
    const [page, setPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(10);
    const [totalUsers, setTotalUsers] = useState(0);
    const [totalPages, setTotalPages] = useState(0);
    const [stats, setStats] = useState<Stats | null>(null);

    const [queryInput, setQueryInput] = useState("");
    const [query, setQuery] = useState("");
    const [role, setRole] = useState<Role | "all">("all");
    const [sort, setSort] = useState(SORTS[0].value);
    const [hasBadges, setHasBadges] = useState(false);

    // Toast
    const [toastOpen, setToastOpen] = useState(false);
    const [toastMessage, setToastMessage] = useState("");
    const [toastVariant, setToastVariant] = useState<"default" | "destructive">("default");
    const showToast = ({ title, variant }: { title: string; variant?: "default" | "destructive" }) => {
        setToastMessage(title);
        setToastVariant(variant || "default");
        setToastOpen(true);
        setTimeout(() => setToastOpen(false), 3000);
    };

    // Recherche : on attend une courte pause dans la frappe avant de recharger
    useEffect(() => {
        const t = setTimeout(() => {
            setQuery(queryInput.trim());
            setPage(1);
        }, 300);
        return () => clearTimeout(t);
    }, [queryInput]);

    const buildApiUrl = useCallback(() => {
        const [sortBy, sortOrder] = sort.split(":");
        const params = new URLSearchParams({
            page: page.toString(),
            limit: itemsPerPage.toString(),
            search: query,
            role: role === "all" ? "" : role,
            sortBy,
            sortOrder,
            hasBadges: hasBadges.toString(),
        });
        return `/api/dashboard/users?${params.toString()}`;
    }, [page, itemsPerPage, query, role, sort, hasBadges]);

    useEffect(() => {
        let cancelled = false;
        async function fetchUsers() {
            if (!session?.accessToken) return;
            setLoading(true);
            try {
                const res = await fetch(buildApiUrl(), { headers: { Authorization: `Bearer ${session.accessToken}` } });
                if (!res.ok) throw new Error(await res.text());
                const data = await res.json();
                if (cancelled) return;
                setUsers(data.users || []);
                setTotalUsers(data.total || 0);
                setTotalPages(data.totalPages || 0);
                setStats(data.stats || null);
            } catch (error) {
                console.error("Erreur lors du chargement des utilisateurs :", error);
                if (!cancelled) showToast({ title: "Erreur de chargement", variant: "destructive" });
            } finally {
                if (!cancelled) setLoading(false);
            }
        }
        fetchUsers();
        return () => {
            cancelled = true;
        };
    }, [buildApiUrl, session?.accessToken]);

    const handleUserSaved = (saved: User) => {
        const editing = !!form?.user;
        setUsers((prev) => (editing ? prev.map((u) => (u._id === saved._id ? saved : u)) : [saved, ...prev]));
        setForm(null);
        showToast({ title: editing ? "Utilisateur mis à jour" : "Utilisateur créé" });
    };

    const handleRoleChange = async (userId: string, newRole: string) => {
        if (!session?.accessToken) return;
        try {
            const res = await fetch("/api/dashboard/users", {
                method: "PATCH",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.accessToken}` },
                body: JSON.stringify({ userId, role: newRole }),
            });
            if (!res.ok) {
                console.error("Erreur lors de la mise à jour du rôle :", (await res.json()).error);
                showToast({ title: "Erreur de mise à jour", variant: "destructive" });
                return;
            }
            const { user: updated } = await res.json();
            setUsers((prev) => prev.map((u) => (u._id === userId ? updated : u)));
            showToast({ title: `Rôle changé en ${newRole}` });
        } catch (err) {
            console.error("Erreur réseau :", err);
            showToast({ title: "Erreur réseau", variant: "destructive" });
        }
    };

    // Export CSV de la page affichée
    const handleExport = () => {
        const csv = [
            ["Nom", "Email", "Username", "Rôle", "Rôles secondaires", "Points", "Badges", "Bio", "Date de création"],
            ...users.map((u) => [
                u.name,
                u.email,
                u.username,
                u.role,
                (u.roles || []).join(", "),
                u.points.toString(),
                u.badges.join(", "),
                u.bio || "",
                new Date(u.createdAt).toLocaleDateString("fr-FR"),
            ]),
        ]
            .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
            .join("\n");
        const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
        const link = document.createElement("a");
        link.href = url;
        link.download = `utilisateurs_${new Date().toISOString().split("T")[0]}.csv`;
        link.click();
        URL.revokeObjectURL(url);
    };

    const recent = stats?.recent;
    const team = stats ? ROLES.filter((r) => r !== "Apprenti").reduce((n, r) => n + (stats.roles[r] || 0), 0) : 0;
    const filtersActive = query !== "" || role !== "all" || hasBadges;

    return (
        <ToastProvider>
            <div className="space-y-6 pb-12">
                {/* En-tête */}
                <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                    <div>
                        <h1 className="dash-main-title">Utilisateurs</h1>
                        <p className="dash-main-subtitle">Élèves et bénévoles de Workyt : rôles, points et activité.</p>
                    </div>
                    <div className="flex gap-2 self-start lg:self-auto">
                        <button
                            type="button"
                            onClick={handleExport}
                            disabled={loading || users.length === 0}
                            className="dash-button dash-button-secondary active:scale-[0.97] disabled:opacity-50"
                            title="Exporte les utilisateurs affichés sur cette page"
                        >
                            <Download className="h-4 w-4" /> Exporter
                        </button>
                        <button
                            type="button"
                            onClick={() => setForm({ user: null })}
                            className="dash-button dash-button-primary active:scale-[0.97]"
                        >
                            <Plus className="h-4 w-4" /> Ajouter
                        </button>
                    </div>
                </div>

                {/* Chiffres clés */}
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                    <Kpi
                        label="Inscrits"
                        value={stats ? nf.format(stats.all) : "–"}
                        hint={recent ? <>+{nf.format(recent.count)} ces {recent.days} derniers jours</> : "…"}
                    />
                    <Kpi
                        label={`Actifs · ${recent?.days ?? 30} j`}
                        value={stats ? nf.format(stats.active) : "–"}
                        hint={stats ? `${pct(stats.active, stats.all)} % des inscrits sont passés sur le site` : "…"}
                    />
                    <Kpi
                        accent
                        label="Points des nouveaux"
                        value={recent ? nf.format(Math.round(recent.avgPoints)) : "–"}
                        hint={
                            recent && recent.count > 0 ? (
                                <>
                                    Moyenne des {nf.format(recent.count)} inscrits des {recent.days} derniers jours · médiane{" "}
                                    {nf.format(Math.round(recent.medianPoints))} · {pct(recent.moved, recent.count)} % ont gagné ou dépensé des points
                                </>
                            ) : recent ? (
                                `Aucune inscription ces ${recent.days} derniers jours`
                            ) : (
                                "…"
                            )
                        }
                    />
                    <Kpi
                        label="Équipe"
                        value={stats ? nf.format(team) : "–"}
                        hint={stats ? `bénévoles avec un rôle · ${nf.format(stats.withBadges)} comptes ont un badge` : "…"}
                    />
                </div>

                {/* Rôles : filtre + nombre de comptes par rôle */}
                <section aria-label="Filtrer par rôle" className="rounded-3xl border border-[var(--dash-border)] bg-white p-4">
                    <div className="mb-3 flex items-baseline justify-between gap-3">
                        <h2 className="font-[family-name:var(--dash-font-display)] text-lg">Rôle</h2>
                        <span className="text-xs text-[var(--dash-text-tertiary)]">Rôle principal ou secondaire</span>
                    </div>
                    <div className="-mx-4 overflow-x-auto px-4 pb-1">
                        <div className="flex w-max gap-2">
                            <FilterPill active={role === "all"} onClick={() => { setRole("all"); setPage(1); }}>
                                <span className="pl-1.5">Tous</span>
                                <span className="tabular-nums opacity-60">{stats ? nf.format(stats.all) : "–"}</span>
                            </FilterPill>
                            {ROLES.map((r) => (
                                <FilterPill
                                    key={r}
                                    active={role === r}
                                    onClick={() => { setRole(role === r ? "all" : r); setPage(1); }}
                                >
                                    <span className="pl-1.5">{r}</span>
                                    <span className="tabular-nums opacity-60">{stats ? nf.format(stats.roles[r] ?? 0) : "–"}</span>
                                </FilterPill>
                            ))}
                        </div>
                    </div>
                </section>

                {/* Liste */}
                <section className="overflow-hidden rounded-3xl border border-[var(--dash-border)] bg-white">
                    <div className="flex flex-col gap-2 border-b border-[var(--dash-border-light)] p-3 sm:flex-row sm:items-center">
                        <SearchField value={queryInput} onChange={setQueryInput} placeholder="Pseudo, nom, e-mail…" />
                        <div className="flex gap-2">
                            <label className="relative">
                                <span className="sr-only">Trier</span>
                                <select
                                    value={sort}
                                    onChange={(e) => { setSort(e.target.value); setPage(1); }}
                                    className="h-10 cursor-pointer appearance-none rounded-full border border-[var(--dash-border)] bg-white pl-4 pr-9 text-sm font-medium text-[var(--dash-text)] outline-none transition-[border-color] duration-150 hover:border-[var(--dash-border-hover)] focus:border-[var(--dash-accent)]"
                                >
                                    {SORTS.map((s) => (
                                        <option key={s.value} value={s.value}>{s.label}</option>
                                    ))}
                                </select>
                                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--dash-text-tertiary)]" />
                            </label>
                            <label className="flex h-10 cursor-pointer select-none items-center gap-2 whitespace-nowrap rounded-full border border-[var(--dash-border)] bg-white px-4 text-sm font-medium text-[var(--dash-text-secondary)] transition-[border-color,color] duration-150 has-[:checked]:border-[var(--dash-ink)] has-[:checked]:text-[var(--dash-text)]">
                                <input
                                    type="checkbox"
                                    checked={hasBadges}
                                    onChange={(e) => { setHasBadges(e.target.checked); setPage(1); }}
                                    className="h-4 w-4 accent-[var(--dash-accent)]"
                                />
                                Avec badges
                            </label>
                        </div>
                        <span className="px-2 text-sm tabular-nums text-[var(--dash-text-tertiary)] sm:ml-auto">
                            {loading ? "…" : `${nf.format(totalUsers)} résultat${totalUsers > 1 ? "s" : ""}`}
                        </span>
                    </div>

                    {loading ? (
                        <ListSkeleton />
                    ) : users.length === 0 ? (
                        <ListEmpty
                            icon={<Users className="h-7 w-7" />}
                            title="Aucun utilisateur"
                            text={filtersActive ? "Personne ne correspond à ces filtres. Élargis la recherche." : "Aucun compte pour l'instant."}
                        />
                    ) : (
                        <ul className="divide-y divide-[var(--dash-border-light)]">
                            {users.map((user) => {
                                const seen = since(user.lastSeenAt);
                                return (
                                    <li
                                        key={user._id}
                                        className="flex items-center gap-3 px-4 py-3 transition-colors duration-150 hover:bg-[var(--dash-paper)] sm:gap-4"
                                    >
                                        <div className="shrink-0">
                                            <ProfileAvatar username={user.username} userId={user._id} role={user.role} size="small" showPoints={false} />
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <p className="flex items-baseline gap-2">
                                                <span className="truncate text-[0.9375rem] font-semibold text-[var(--dash-text)]">{user.username}</span>
                                                {user.name && user.name !== user.username && (
                                                    <span className="hidden truncate text-xs text-[var(--dash-text-tertiary)] sm:inline">{user.name}</span>
                                                )}
                                            </p>
                                            <p className="mt-0.5 truncate text-xs text-[var(--dash-text-tertiary)]">
                                                {user.email}
                                                <span className="mx-1.5 text-[var(--dash-text-muted)]">·</span>
                                                inscrit le {new Date(user.createdAt).toLocaleDateString("fr-FR")}
                                                {seen && (
                                                    <>
                                                        <span className="mx-1.5 text-[var(--dash-text-muted)]">·</span>
                                                        <span className="text-[var(--dash-text-secondary)]">vu {seen}</span>
                                                    </>
                                                )}
                                            </p>
                                        </div>

                                        <div className="hidden w-24 text-right md:block">
                                            <span className="font-[family-name:var(--dash-font-display)] text-lg tabular-nums">{nf.format(user.points)}</span>
                                            <span className="ml-1 text-xs text-[var(--dash-text-tertiary)]">pts</span>
                                        </div>

                                        <div
                                            className="hidden w-16 items-center justify-end gap-1 text-sm tabular-nums text-[var(--dash-text-secondary)] lg:flex"
                                            title={user.badges?.length ? user.badges.join(", ") : "Aucun badge"}
                                        >
                                            <Award className="h-4 w-4 text-[var(--dash-text-tertiary)]" />
                                            {user.badges?.length || 0}
                                        </div>

                                        <div className="shrink-0">
                                            <Select value={user.role} onValueChange={(r) => handleRoleChange(user._id, r)}>
                                                <SelectTrigger className="h-8 w-[132px] rounded-full border-[var(--dash-border)] bg-white text-xs font-semibold">
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {ROLES.map((r) => (
                                                        <SelectItem key={r} value={r}>{r}</SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                            {user.roles && user.roles.length > 0 && (
                                                <p className="mt-1 truncate text-center text-[11px] text-[var(--dash-text-tertiary)]" title={user.roles.join(", ")}>
                                                    + {user.roles.join(", ")}
                                                </p>
                                            )}
                                        </div>

                                        <IconAction label={`Modifier ${user.username}`} onClick={() => setForm({ user })}>
                                            <Pencil className="h-4 w-4" />
                                        </IconAction>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </section>

                {totalPages > 1 && (
                    <AdvancedPagination
                        currentPage={page}
                        totalPages={totalPages}
                        totalItems={totalUsers}
                        itemsPerPage={itemsPerPage}
                        onPageChange={setPage}
                        onItemsPerPageChange={(n) => { setItemsPerPage(n); setPage(1); }}
                        isLoading={loading}
                    />
                )}

                {/* Référence des accès par rôle */}
                <details className="group rounded-3xl border border-[var(--dash-border)] bg-white">
                    <summary className="flex cursor-pointer list-none items-center gap-3 px-5 py-4 [&::-webkit-details-marker]:hidden">
                        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--dash-bg-secondary)]">
                            <Shield className="h-4 w-4" />
                        </span>
                        <span className="flex-1">
                            <span className="block font-[family-name:var(--dash-font-display)] text-lg leading-tight">Ce que permet chaque rôle</span>
                            <span className="text-xs text-[var(--dash-text-tertiary)]">Référence avant de changer un rôle</span>
                        </span>
                        <ChevronDown className="h-4 w-4 text-[var(--dash-text-tertiary)] transition-transform duration-200 ease-out group-open:rotate-180" />
                    </summary>
                    <div className="grid grid-cols-1 gap-3 border-t border-[var(--dash-border-light)] p-4 md:grid-cols-2 lg:grid-cols-3">
                        {ROLES.map((r) => (
                            <div key={r} className="rounded-2xl bg-[var(--dash-paper)] p-4">
                                <p className="mb-2 flex items-baseline justify-between font-semibold">
                                    {r}
                                    <span className="text-xs font-normal tabular-nums text-[var(--dash-text-tertiary)]">
                                        {stats ? `${nf.format(stats.roles[r] ?? 0)} compte${(stats.roles[r] ?? 0) > 1 ? "s" : ""}` : ""}
                                    </span>
                                </p>
                                <ul className="space-y-1 text-sm text-[var(--dash-text-secondary)]">
                                    {ROLE_ACCESS[r].map((access, i) => (
                                        <li key={i} className="flex gap-2">
                                            <span className="text-[var(--dash-text-muted)]">•</span>
                                            <span>{access}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        ))}
                    </div>
                </details>

                {/* Formulaire (ajout / modification) */}
                <Dialog open={form !== null} onOpenChange={(open) => { if (!open) setForm(null); }}>
                    <DialogContent overlayClassName="dash-dialog-overlay" className="dash-dialog max-w-4xl w-full max-h-[85vh] overflow-y-auto">
                        <DialogHeader className="dash-dialog-header">
                            <DialogTitle>{form?.user ? `Modifier ${form.user.username}` : "Nouvel utilisateur"}</DialogTitle>
                            <DialogDescription className="sr-only">Identité, rôle, points et badges du compte.</DialogDescription>
                        </DialogHeader>
                        {form && <UserForm key={form.user?._id ?? "new"} user={form.user} onSuccess={handleUserSaved} />}
                    </DialogContent>
                </Dialog>
            </div>

            <ToastViewport>
                {toastOpen && (
                    <Toast open={toastOpen} onOpenChange={setToastOpen} variant={toastVariant}>
                        <ToastTitle>{toastMessage}</ToastTitle>
                        <ToastClose />
                    </Toast>
                )}
            </ToastViewport>
        </ToastProvider>
    );
}
