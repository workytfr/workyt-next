"use client"

import { useState, useEffect, useCallback, useMemo, type ReactNode } from 'react';
import { useSession } from 'next-auth/react';
import { Trophy, Clock, Calendar, Award, Medal, Target, Search, ArrowRight, Gift, CalendarRange, X } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import AdventureBoard from '@/components/adventure/AdventureBoard';
import BattleModal from '@/components/adventure/rpg/BattleModal';
import GuildQuests from '@/components/adventure/rpg/GuildQuests';
import NoSSR from '@/components/NoSSR';
import ClanWarStrip from '@/components/clan/ClanWarStrip';
import Image from 'next/image';
import Link from 'next/link';

interface Reward {
    _id: string;
    title: string;
    description?: string;
    imageUrl?: string;
    startDate: string;
    endDate: string;
    method: string;
    category?: string;
    prize: string;
    createdAt: string;
}

type StatusFilter = 'active' | 'upcoming' | 'ended';

const STATUS_TABS: { value: StatusFilter; label: string }[] = [
    { value: 'active', label: 'En cours' },
    { value: 'upcoming', label: 'À venir' },
    { value: 'ended', label: 'Terminés' },
];

const EMPTY_COPY: Record<StatusFilter, { title: string; text: string }> = {
    active: { title: 'Aucun concours en cours', text: 'Le prochain arrive bientôt. Jette un œil à ceux qui sont à venir.' },
    upcoming: { title: 'Rien de prévu pour l’instant', text: 'Les prochains concours seront annoncés ici et sur le Discord.' },
    ended: { title: 'Aucun concours terminé', text: 'Les six derniers concours terminés apparaîtront ici.' },
};

const formatShort = (date: string) =>
    new Date(date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });

function getMethod(method: string) {
    switch (method) {
        case 'highestPoints': return { icon: Target, label: 'Plus de points' };
        case 'mostRevisions': return { icon: Award, label: 'Plus de révisions' };
        case 'mostRevisionsInCategory': return { icon: Medal, label: 'Révisions par catégorie' };
        default: return { icon: Trophy, label: method };
    }
}

function getStatus(reward: Reward) {
    const now = Date.now();
    if (new Date(reward.startDate).getTime() > now) {
        return { label: 'À venir', className: 'bg-amber-50 text-amber-800 ring-amber-200', dot: 'bg-amber-500' };
    }
    if (new Date(reward.endDate).getTime() < now) {
        return { label: 'Terminé', className: 'bg-gray-100 text-gray-600 ring-gray-200', dot: 'bg-gray-400' };
    }
    return { label: 'En cours', className: 'bg-emerald-50 text-emerald-800 ring-emerald-200', dot: 'bg-emerald-500' };
}

function getRemaining(reward: Reward) {
    const now = Date.now();
    const start = new Date(reward.startDate).getTime();
    const end = new Date(reward.endDate).getTime();
    if (end <= now) return null;
    const target = start > now ? start : end;
    const diff = target - now;
    const days = Math.floor(diff / 864e5);
    const hours = Math.floor((diff / 36e5) % 24);
    const span = days > 0 ? `${days} j ${hours} h` : `${hours} h`;
    return start > now ? `Commence dans ${span}` : `Encore ${span}`;
}

export default function RewardsListPage() {
    const { data: session, status: sessionStatus } = useSession();
    const [rewards, setRewards] = useState<Reward[]>([]);
    // Le squelette ne s'affiche qu'au premier chargement : ensuite la grille
    // reste en place (atténuée) pendant que les filtres rechargent.
    const [initialLoading, setInitialLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [showDates, setShowDates] = useState(false);
    const [statusFilter, setStatusFilter] = useState<StatusFilter>('active');
    // Incrémenté à la résolution du quiz du jour pour remonter le calendrier
    const [calendarKey, setCalendarKey] = useState(0);

    const fetchRewards = useCallback(async () => {
        try {
            setRefreshing(true);
            const params = new URLSearchParams();
            if (statusFilter) params.append('status', statusFilter);
            if (startDate) params.append('startDate', startDate);
            if (endDate) params.append('endDate', endDate);

            const response = await fetch(`/api/recompenses?${params.toString()}`);
            if (response.ok) {
                setRewards(await response.json());
            }
        } catch (error) {
            console.error('Erreur lors du chargement des récompenses:', error);
        } finally {
            setRefreshing(false);
            setInitialLoading(false);
        }
    }, [statusFilter, startDate, endDate]);

    useEffect(() => {
        fetchRewards();
    }, [fetchRewards]);

    // Statut et dates sont filtrés côté serveur ; seule la recherche texte l'est ici
    const filteredRewards = useMemo(() => {
        const q = searchTerm.trim().toLowerCase();
        if (!q) return rewards;
        return rewards.filter((r) =>
            r.title.toLowerCase().includes(q) ||
            r.description?.toLowerCase().includes(q) ||
            r.prize.toLowerCase().includes(q)
        );
    }, [rewards, searchTerm]);

    const hasExtraFilters = Boolean(searchTerm || startDate || endDate);

    const clearFilters = () => {
        setSearchTerm('');
        setStartDate('');
        setEndDate('');
    };

    if (initialLoading) {
        return (
            <div className="min-h-screen bg-white">
                <div className="max-w-[1400px] mx-auto px-6 py-12 space-y-8">
                    <div className="max-w-2xl space-y-3">
                        <Skeleton className="h-7 w-40 rounded-full" />
                        <Skeleton className="h-9 w-80 rounded-lg" />
                        <Skeleton className="h-4 w-full max-w-xl rounded" />
                    </div>
                    <Skeleton className="h-11 w-full max-w-xl rounded-full" />
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {[...Array(3)].map((_, i) => (
                            <Skeleton key={i} className="h-80 w-full rounded-2xl" />
                        ))}
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-white">
            {/* En-tête, au format des pages /cours, /fiches et /forum */}
            <header className="border-b border-gray-100 bg-gradient-to-b from-orange-50/40 to-white">
                <div className="max-w-[1400px] mx-auto px-6 pt-12 pb-10 sm:pt-16 sm:pb-12">
                    <div className="max-w-2xl">
                        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-orange-50 text-orange-600 text-xs font-medium mb-4">
                            <Trophy className="w-3.5 h-3.5" />
                            Workyt Quest
                        </div>
                        <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 tracking-tight mb-3">
                            Jeu &amp; récompenses
                        </h1>
                        <p className="text-gray-500 text-base sm:text-lg leading-relaxed">
                            Ton héros progresse à chaque quiz résolu, chaque quête accomplie et
                            chaque case réclamée sur le plateau. Rejoins ton clan, défie tes amis,
                            et tente ta chance aux concours de l&apos;association.
                        </p>
                        <nav aria-label="Raccourcis" className="mt-5 flex flex-wrap gap-2">
                            {session && (
                                <a href="#calendar-section" className="inline-flex items-center gap-1.5 rounded-full bg-gray-900 px-3.5 py-1.5 text-sm font-medium text-white transition-colors hover:bg-gray-800">
                                    <Gift className="w-3.5 h-3.5" />
                                    Récompense du jour
                                </a>
                            )}
                            <a href="#concours" className="inline-flex items-center rounded-full border border-gray-200 bg-white px-3.5 py-1.5 text-sm font-medium text-gray-700 transition-colors hover:border-orange-300 hover:text-orange-600">
                                Concours
                            </a>
                            <Link href="/clan" className="inline-flex items-center rounded-full border border-gray-200 bg-white px-3.5 py-1.5 text-sm font-medium text-gray-700 transition-colors hover:border-orange-300 hover:text-orange-600">
                                Guerre des Clans
                            </Link>
                            <Link href="/amis" className="inline-flex items-center rounded-full border border-gray-200 bg-white px-3.5 py-1.5 text-sm font-medium text-gray-700 transition-colors hover:border-orange-300 hover:text-orange-600">
                                Mes amis
                            </Link>
                        </nav>
                    </div>
                </div>
            </header>

            <div className="max-w-[1400px] mx-auto px-6 py-10 space-y-12">
                {/* ---- Concours de l'association ---- */}
                <section id="concours" className="scroll-mt-24 space-y-6" aria-labelledby="concours-title">
                    <div>
                        <h2 id="concours-title" className="text-xl font-bold text-gray-900 mb-1">Concours &amp; événements</h2>
                        <p className="text-sm text-gray-500">
                            Les concours organisés par l&apos;association, avec de vrais lots à gagner.
                        </p>
                    </div>

                    {/* Barre de filtres compacte : statut en onglets, recherche, dates repliées */}
                    <div className="space-y-3">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                            <div role="group" aria-label="Statut des concours" className="inline-flex shrink-0 rounded-full bg-gray-100 p-1">
                                {STATUS_TABS.map((tab) => {
                                    const selected = statusFilter === tab.value;
                                    return (
                                        <button
                                            key={tab.value}

                                            aria-pressed={selected}
                                            onClick={() => setStatusFilter(tab.value)}
                                            className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                                                selected ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-800'
                                            }`}
                                        >
                                            {tab.label}
                                        </button>
                                    );
                                })}
                            </div>

                            <div className="flex flex-1 gap-2 sm:max-w-md">
                            <div className="relative flex-1">
                                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                                <input
                                    type="search"
                                    aria-label="Rechercher un concours"
                                    placeholder="Concours, lot…"
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    className="h-10 w-full rounded-full border border-gray-200 bg-white pl-10 pr-4 text-sm text-gray-900 placeholder:text-gray-400 focus:border-orange-400 focus:outline-none focus:ring-2 focus:ring-orange-100"
                                />
                            </div>

                            <button
                                type="button"
                                onClick={() => setShowDates((v) => !v)}
                                aria-expanded={showDates}
                                className={`inline-flex h-10 shrink-0 items-center gap-2 rounded-full border px-3 text-sm sm:px-4 font-medium transition-colors ${
                                    showDates || startDate || endDate
                                        ? 'border-orange-300 bg-orange-50 text-orange-700'
                                        : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300'
                                }`}
                            >
                                <CalendarRange className="h-4 w-4" />
                                <span className="sr-only sm:not-sr-only">Période</span>
                            </button>
                            </div>

                            <p className="text-sm text-gray-500 sm:ml-auto" aria-live="polite">
                                {filteredRewards.length} concours
                            </p>
                        </div>

                        {showDates && (
                            <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-gray-100 bg-gray-50/70 p-4">
                                <label className="space-y-1 text-xs font-medium text-gray-600">
                                    <span>Du</span>
                                    <input
                                        type="date"
                                        value={startDate}
                                        onChange={(e) => setStartDate(e.target.value)}
                                        className="block h-9 rounded-lg border border-gray-200 bg-white px-3 text-sm text-gray-900 focus:border-orange-400 focus:outline-none focus:ring-2 focus:ring-orange-100"
                                    />
                                </label>
                                <label className="space-y-1 text-xs font-medium text-gray-600">
                                    <span>Au</span>
                                    <input
                                        type="date"
                                        value={endDate}
                                        onChange={(e) => setEndDate(e.target.value)}
                                        className="block h-9 rounded-lg border border-gray-200 bg-white px-3 text-sm text-gray-900 focus:border-orange-400 focus:outline-none focus:ring-2 focus:ring-orange-100"
                                    />
                                </label>
                                {hasExtraFilters && (
                                    <button
                                        type="button"
                                        onClick={clearFilters}
                                        className="inline-flex h-9 items-center gap-1 rounded-lg px-3 text-sm font-medium text-gray-600 hover:bg-white hover:text-gray-900"
                                    >
                                        <X className="h-3.5 w-3.5" />
                                        Effacer
                                    </button>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Grille des concours */}
                    <div className={`transition-opacity duration-200 ${refreshing ? 'opacity-60' : 'opacity-100'}`} aria-busy={refreshing}>
                        {filteredRewards.length === 0 ? (
                            <div className="flex flex-col items-center rounded-3xl border border-dashed border-gray-200 bg-orange-50/30 px-6 py-14 text-center">
                                <Image src="/foxy/cherche.svg" alt="" width={120} height={120} className="mb-4 h-28 w-auto" />
                                <h3 className="text-lg font-semibold text-gray-900 mb-1">
                                    {searchTerm ? 'Aucun concours ne correspond' : EMPTY_COPY[statusFilter].title}
                                </h3>
                                <p className="max-w-sm text-sm text-gray-500 mb-5">
                                    {searchTerm ? 'Essaie un autre mot-clé ou efface ta recherche.' : EMPTY_COPY[statusFilter].text}
                                </p>
                                {hasExtraFilters ? (
                                    <button onClick={clearFilters} className="rounded-full border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:border-gray-300">
                                        Effacer les filtres
                                    </button>
                                ) : statusFilter === 'active' ? (
                                    <button onClick={() => setStatusFilter('upcoming')} className="rounded-full bg-orange-500 px-4 py-2 text-sm font-medium text-white hover:bg-orange-600">
                                        Voir les concours à venir
                                    </button>
                                ) : null}
                            </div>
                        ) : (
                            <ul className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                                {filteredRewards.map((reward) => (
                                    <li key={reward._id}>
                                        <RewardCard reward={reward} />
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                </section>

                {/* Plateau de l'Aventure : uniquement pour les utilisateurs connectés */}
                {sessionStatus !== 'loading' && session && (
                    <section id="calendar-section" className="scroll-mt-24 space-y-6" aria-labelledby="plateau-title">
                        <div>
                            <h2 id="plateau-title" className="text-xl font-bold text-gray-900 mb-1">Ton aventure du jour</h2>
                            <p className="text-sm text-gray-500">
                                Résous le quiz du jour pour lancer le dé et faire avancer ton pion. La récompense se réclame le jour même.
                            </p>
                        </div>

                        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                            <RuleItem icon={<Gift className="h-5 w-5 text-orange-500" />} title="Chaque jour compte">
                                Un jour manqué, c&apos;est une récompense perdue.
                            </RuleItem>
                            <RuleItem icon={<Image src="/badge/coin.svg" alt="" width={20} height={20} />} title="Points">
                                5 points par jour, jusqu&apos;à 20 pendant les fêtes.
                            </RuleItem>
                            <RuleItem icon={<Image src="/badge/braise.svg" alt="" width={20} height={20} />} title="Diamants">
                                Rares : 1 chance sur 18 pendant les fêtes.
                            </RuleItem>
                            <RuleItem icon={<Calendar className="h-5 w-5 text-orange-500" />} title="Jours spéciaux">
                                Les jours marqués d&apos;une étoile ⭐ rapportent plus.
                            </RuleItem>
                        </ul>

                        {/* Guerre des Clans : rappel discret, repliable */}
                        <NoSSR>
                            <ClanWarStrip />
                        </NoSSR>

                        {/* Arène de combat : le quiz du jour présenté comme un duel RPG */}
                        <NoSSR>
                            <BattleModal onSolved={() => setCalendarKey((k) => k + 1)} />
                        </NoSSR>

                        {/* Plateau — remonté après résolution du quiz pour rafraîchir le claim */}
                        <NoSSR>
                            <AdventureBoard key={calendarKey} />
                        </NoSSR>

                        {/* Missions de Guilde : les quêtes donnent aussi de l'XP au héros */}
                        <NoSSR>
                            <GuildQuests />
                        </NoSSR>
                    </section>
                )}
            </div>

            {sessionStatus !== 'loading' && session && <CalendarFloatingBubble />}
        </div>
    );
}

function RuleItem({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
    return (
        <li className="flex items-start gap-3 rounded-2xl border border-gray-100 bg-orange-50/40 p-4">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white shadow-sm">{icon}</span>
            <div>
                <p className="text-sm font-semibold text-gray-900">{title}</p>
                <p className="text-xs leading-relaxed text-gray-600">{children}</p>
            </div>
        </li>
    );
}

function RewardCard({ reward }: { reward: Reward }) {
    const status = getStatus(reward);
    const method = getMethod(reward.method);
    const MethodIcon = method.icon;
    const remaining = getRemaining(reward);

    return (
        <Link
            href={`/recompenses/${reward._id}`}
            className="group flex h-full flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white transition-[border-color,box-shadow] duration-200 hover:border-orange-300 hover:shadow-lg hover:shadow-orange-500/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 focus-visible:ring-offset-2"
        >
            <div className="relative aspect-[16/8] overflow-hidden bg-orange-50">
                {reward.imageUrl ? (
                    // <img> et non next/image : l'URL est saisie librement en admin,
                    // un hôte non whitelisté ferait planter la page
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={reward.imageUrl} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
                ) : (
                    <div className="flex h-full items-center justify-center bg-gradient-to-br from-orange-100 to-amber-50">
                        <Trophy className="h-14 w-14 text-orange-400" />
                    </div>
                )}
                <span className={`absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${status.className}`}>
                    <span className={`h-1.5 w-1.5 rounded-full ${status.dot}`} />
                    {status.label}
                </span>
            </div>

            <div className="flex flex-1 flex-col p-5">
                <div className="mb-2 flex items-center gap-2 text-xs font-medium text-gray-500">
                    <MethodIcon className="h-3.5 w-3.5" />
                    <span>{method.label}</span>
                    {reward.category && (
                        <>
                            <span aria-hidden>·</span>
                            <span>{reward.category}</span>
                        </>
                    )}
                </div>

                <h3 className="text-lg font-bold leading-snug text-gray-900">{reward.title}</h3>
                {reward.description && (
                    <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-gray-500">{reward.description}</p>
                )}

                <div className="mt-4 flex items-center gap-3 rounded-xl bg-orange-50 px-3.5 py-3">
                    <Trophy className="h-5 w-5 shrink-0 text-orange-500" />
                    <div className="min-w-0">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-orange-700/70">À gagner</p>
                        <p className="truncate text-sm font-semibold text-gray-900">{reward.prize}</p>
                    </div>
                </div>

                <div className="mt-auto flex items-center justify-between gap-3 pt-4 text-sm">
                    <span className="inline-flex items-center gap-1.5 text-gray-500">
                        <Calendar className="h-4 w-4" />
                        {formatShort(reward.startDate)} – {formatShort(reward.endDate)}
                    </span>
                    {remaining && (
                        <span className="inline-flex items-center gap-1.5 font-medium text-gray-700 tabular-nums">
                            <Clock className="h-4 w-4 text-gray-400" />
                            {remaining}
                        </span>
                    )}
                </div>

                <span className="mt-4 inline-flex items-center gap-1 border-t border-gray-100 pt-4 text-sm font-semibold text-orange-600">
                    Voir le classement
                    <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                </span>
            </div>
        </Link>
    );
}

// Pastille flottante qui renvoie vers le plateau tant qu'il est hors écran
function CalendarFloatingBubble() {
    const { data: session } = useSession();
    const [isVisible, setIsVisible] = useState(false);
    const [todayReward, setTodayReward] = useState<{ type: 'points' | 'gems'; amount: number } | null>(null);

    useEffect(() => {
        if (!session) return;

        const loadTodayReward = async () => {
            try {
                const today = new Date();
                const year = today.getFullYear();
                const month = String(today.getMonth() + 1).padStart(2, '0');
                const day = String(today.getDate()).padStart(2, '0');
                const todayStr = `${year}-${month}-${day}`;
                const lastDay = new Date(year, today.getMonth() + 1, 0).getDate();

                const response = await fetch(`/api/calendar/data?startDate=${year}-${month}-01&endDate=${year}-${month}-${String(lastDay).padStart(2, '0')}`);
                if (response.ok) {
                    const data = await response.json();
                    const todayData = data.days.find((d: any) => {
                        const dateObj = new Date(d.date);
                        const key = `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}-${String(dateObj.getDate()).padStart(2, '0')}`;
                        return key === todayStr;
                    });
                    setTodayReward(todayData ? todayData.reward : { type: 'points', amount: 5 });
                }
            } catch (error) {
                console.error('Erreur lors du chargement de la récompense du jour:', error);
            }
        };

        loadTodayReward();
    }, [session]);

    useEffect(() => {
        const check = () => {
            const section = document.getElementById('calendar-section');
            setIsVisible(Boolean(section && section.getBoundingClientRect().top > window.innerHeight));
        };
        check();
        window.addEventListener('scroll', check, { passive: true });
        window.addEventListener('resize', check);
        return () => {
            window.removeEventListener('scroll', check);
            window.removeEventListener('resize', check);
        };
    }, []);

    if (!isVisible) return null;

    return (
        <a
            href="#calendar-section"
            className="fixed bottom-24 right-6 z-50 inline-flex items-center gap-2 rounded-full bg-gray-900 py-2.5 pl-3.5 pr-4 text-sm font-semibold text-white shadow-xl transition-transform duration-150 active:scale-[0.97]"
            aria-label="Aller au plateau : récompense du jour"
        >
            <Gift className="h-4 w-4 text-orange-400" />
            Récompense du jour
            {todayReward && (
                <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-xs tabular-nums">
                    <Image
                        src={todayReward.type === 'gems' ? '/badge/braise.svg' : '/badge/coin.svg'}
                        alt={todayReward.type === 'gems' ? 'diamants' : 'points'}
                        width={12}
                        height={12}
                    />
                    {todayReward.amount}
                </span>
            )}
        </a>
    );
}
