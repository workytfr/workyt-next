"use client";

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useSession } from 'next-auth/react';
import { Loader2 } from 'lucide-react';
import { FlammeIcon, GamingIcon } from "@/components/ui/WkIcons";
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { getBoardTheme } from './boardThemes';
import CardCollection from './CardCollection';
import RewardCeremony from './RewardCeremony';
import SeasonalScene from './SeasonalScene';
import RpgPath from './RpgPath';
import { warIcon } from './warIcons';
import GameRules from './GameRules';
import HeroPanel, { type HeroState } from './rpg/HeroPanel';
import { fetchHero, invalidateHero } from '@/lib/heroClient';
import type { CalendarDay, ClaimResult, CollectionInfo, WarWeek } from './types';
import { formatDateLocal, monthNames } from './types';
import { generatedAvatarUri } from '@/lib/blobatar';
import { sanitizeLook } from '@/lib/avatarLook';

/**
 * Plateau de l'Aventure : le calendrier mensuel transformé en jeu de plateau.
 * - Chemin serpentin (boustrophédon) de 28-31 cases
 * - Mascotte qui avance case par case
 * - Brouillard de guerre sur les jours futurs
 * - Traînée de flamme du streak sur les jours réclamés consécutifs
 * - Cartes hebdomadaires Ã  collectionner
 * - Reskin selon le thème saisonnier du mois
 */
export default function AdventureBoard() {
  const { data: session } = useSession();
  const [days, setDays] = useState<CalendarDay[]>([]);
  const [wars, setWars] = useState<WarWeek[]>([]);
  const [collection, setCollection] = useState<CollectionInfo>({ cards: [], totalWeeks: 5, setCompleted: false });
  const [streak, setStreak] = useState<{ current: number; milestoneName: string | null }>({ current: 0, milestoneName: null });
  const [loading, setLoading] = useState(true);
  const [claiming, setClaiming] = useState<string | null>(null);
  const [quizLocked, setQuizLocked] = useState(false);
  const [ceremony, setCeremony] = useState<ClaimResult | null>(null);
  const [hero, setHero] = useState<HeroState | null>(null);
  const [mushrooms, setMushrooms] = useState(0);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  const currentMonth = useMemo(() => {
    const now = new Date();
    return {
      year: now.getFullYear(),
      month: now.getMonth(),
      firstDay: new Date(now.getFullYear(), now.getMonth(), 1),
      lastDay: new Date(now.getFullYear(), now.getMonth() + 1, 0)
    };
  }, []);

  const todayStr = formatDateLocal(new Date());

  const loadBoard = useCallback(async () => {
    try {
      setLoading(true);
      const startStr = formatDateLocal(currentMonth.firstDay);
      const endStr = formatDateLocal(currentMonth.lastDay);
      const [calRes, streakRes] = await Promise.all([
        fetch(`/api/calendar/data?startDate=${startStr}&endDate=${endStr}`),
        fetch('/api/streak')
      ]);
      if (!calRes.ok) throw new Error('Erreur lors du chargement');
      const calData = await calRes.json();
      setDays(calData.days.map((day: any) => ({
        ...day,
        date: formatDateLocal(new Date(day.date))
      })));
      if (calData.collection) setCollection(calData.collection);
      setWars(Array.isArray(calData.wars) ? calData.wars : []);

      // Héros RPG (Ã  part : ne doit pas bloquer le plateau)
      // fetchHero mutualise la requête avec BattleModal monté sur la même page
      fetchHero().then((heroData) => {
        if (!heroData) return;
        if (heroData.hero) setHero(heroData.hero);
        if (typeof heroData.mushrooms === 'number') setMushrooms(heroData.mushrooms);
      }).catch(() => {});

      if (streakRes.ok) {
        const streakData = await streakRes.json();
        const info = streakData?.data;
        const reached = info?.milestones?.filter((m: any) => m.reached) || [];
        setStreak({
          current: info?.currentStreak || 0,
          milestoneName: reached.length > 0 ? reached[reached.length - 1].name : null
        });
      }
    } catch (error) {
      console.error('Erreur:', error);
    } finally {
      setLoading(false);
    }
  }, [currentMonth]);

  useEffect(() => {
    if (session) loadBoard();
  }, [session, loadBoard]);

  // Photo de profil du joueur pour la mascotte (cosmétique actif)
  useEffect(() => {
    const userId = (session?.user as any)?.id;
    if (!userId) return;
    fetch(`/api/users/${userId}/customization`)
      .then(async (res) => {
        if (!res.ok) return;
        const data = await res.json();
        const custom = data?.data?.customization;
        if (custom?.profileImage?.isActive && custom?.profileImage?.filename) {
          setAvatarUrl(`/profile/${custom.profileImage.filename}`);
        } else {
          // Avatar Blobatar avec les accessoires équipés
          setAvatarUrl(generatedAvatarUri(userId, sanitizeLook(custom?.avatarLook)));
        }
      })
      .catch(() => {});
  }, [session]);

  // Image de la mascotte : cosmétique actif → sinon avatar Blobatar du site (le même que partout ailleurs)
  const sessionUserId = (session?.user as any)?.id as string | undefined;
  const mascotImage = avatarUrl || (sessionUserId ? generatedAvatarUri(sessionUserId) : null);

  // Thème dominant du mois (jours spéciaux), sinon default
  const theme = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const d of days) {
      if (d.isSpecial && d.theme && d.theme !== 'default') {
        counts[d.theme] = (counts[d.theme] || 0) + 1;
      }
    }
    const dominant = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] || 'default';
    return getBoardTheme(dominant);
  }, [days]);

  // Traînée de flamme : jours réclamés consécutifs en remontant depuis
  // aujourd'hui (ou le dernier jour réclamé passé)
  const flameTrail = useMemo(() => {
    const claimed = new Set(days.filter(d => d.claimed).map(d => d.date));
    const trail: string[] = [];
    const cursor = new Date();
    // Si aujourd'hui n'est pas réclamé, on part d'hier
    if (!claimed.has(formatDateLocal(cursor))) {
      cursor.setDate(cursor.getDate() - 1);
    }
    while (claimed.has(formatDateLocal(cursor))) {
      trail.unshift(formatDateLocal(cursor));
      cursor.setDate(cursor.getDate() - 1);
    }
    return trail;
  }, [days]);

  const flameTrailSet = useMemo(() => new Set(flameTrail), [flameTrail]);
  const flameMilestones = useMemo(() => {
    const set = new Set<string>();
    flameTrail.forEach((date, i) => {
      if ((i + 1) % 7 === 0) set.add(date);
    });
    return set;
  }, [flameTrail]);

  const claimReward = async (date: string) => {
    if (!session || claiming) return;
    try {
      setClaiming(date);
      const response = await fetch('/api/calendar/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date })
      });

      if (!response.ok) {
        const error = await response.json();
        const msg: string = error.error || 'Erreur lors de la réclamation';
        if (msg.toLowerCase().includes('quiz')) {
          setQuizLocked(true);
          toast.error('🔒 Résous le quiz du jour pour débloquer cette case !');
        } else {
          toast.error(msg);
        }
        return;
      }

      const result: ClaimResult = await response.json();
      setQuizLocked(false);
      if (typeof result.currentStreak === 'number') {
        setStreak(s => ({ ...s, current: result.currentStreak! }));
      }
      // Cérémonie de récompense (remplace le simple toast)
      setCeremony(result);
      invalidateHero(); // le claim peut donner du loot de boss / des HP
      await loadBoard();
    } catch (error) {
      console.error('Erreur:', error);
      toast.error('Une erreur est survenue');
    } finally {
      setClaiming(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-orange-500" />
      </div>
    );
  }

  return (
    // Cadre Workyt (papier blanc) ; l'ambiance de saison vit dans la scène,
    // le badge d'édition et les cartes — jamais dans le cadre.
    <div className="relative rounded-2xl border border-gray-200 bg-white p-3 sm:p-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-orange-50 flex items-center justify-center text-orange-500">
            <GamingIcon className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-lg sm:text-xl font-bold text-gray-900">
              Plateau de l&apos;Aventure
            </h3>
            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-gray-500">
              <span>{monthNames[currentMonth.month]} {currentMonth.year}</span>
              <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold', theme.accentBg, theme.accent)}>
                {theme.emoji} {theme.name}
              </span>
            </div>
          </div>
        </div>

        {/* Indicateur de streak */}
        <div className={cn('flex items-center gap-2 px-3 py-1.5 rounded-full', streak.current > 0 ? 'bg-orange-500 text-white' : 'bg-gray-100 text-gray-500')}>
          <FlammeIcon className={cn('w-4 h-4', streak.current > 0 && 'adventure-flame')} />
          <span className="text-sm font-bold tabular-nums">{streak.current} jour{streak.current > 1 ? 's' : ''}</span>
          {streak.milestoneName && streak.current > 0 && (
            <span className="hidden sm:inline text-[11px] font-medium opacity-90">· {streak.milestoneName}</span>
          )}
        </div>
      </div>

      {/* Panneau du héros RPG */}
      {hero && (
        <div className="space-y-4 mb-5">
          <GameRules />
          <HeroPanel
            hero={hero}
            mushrooms={mushrooms}
            avatarUrl={mascotImage}
            onHealed={(hp, mushroomsLeft) => {
              setHero(h => h ? { ...h, hp, fainted: false } : h);
              setMushrooms(mushroomsLeft);
            }}
          />
        </div>
      )}

      {/* Scène de saison : fond, météo, végétation SVG et animaux restent propres au thème */}
      <div className={cn('relative overflow-hidden rounded-2xl bg-gradient-to-br p-2 sm:p-4', theme.boardBg)}>
      <SeasonalScene theme={theme} />

      {/* Plateau desktop : chemin RPG horizontal */}
      <div className="relative hidden sm:block">
        <RpgPath
          days={days}
          wars={wars}
          todayStr={todayStr}
          theme={theme}
          heroLevel={hero?.level || 1}
          avatarUrl={mascotImage}
          flameTrailSet={flameTrailSet}
          flameMilestones={flameMilestones}
          claiming={claiming}
          quizLocked={quizLocked}
          canClaim={!!session}
          fainted={hero?.fainted || false}
          onClaim={claimReward}
        />
      </div>

      {/* Plateau mobile : chemin RPG vertical */}
      <div className="relative sm:hidden">
        <RpgPath
          days={days}
          wars={wars}
          todayStr={todayStr}
          theme={theme}
          heroLevel={hero?.level || 1}
          avatarUrl={mascotImage}
          flameTrailSet={flameTrailSet}
          flameMilestones={flameMilestones}
          claiming={claiming}
          quizLocked={quizLocked}
          canClaim={!!session}
          fainted={hero?.fainted || false}
          onClaim={claimReward}
          vertical
        />
      </div>
      </div>

      {/* Légende */}
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs text-gray-500">
        <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-amber-400" /> Aujourd&apos;hui</span>
        <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-emerald-400" /> Réclamé</span>
        <span className="flex items-center gap-1"><FlammeIcon className="w-3 h-3 text-orange-500" /> Traînée de flamme</span>
        <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-slate-600" /> Brouillard</span>
        {/* Une entrée par icône réellement présente sur le chemin */}
        {wars
          .map((w) => warIcon(w))
          .filter((w, i, all) => all.findIndex((o) => o.icon === w.icon) === i)
          .map(({ icon, label }) => (
            <span key={icon} className="flex items-center gap-1">{icon} {label}</span>
          ))}
      </div>

      {/* Collection du mois */}
      <CardCollection collection={collection} theme={theme} />

      {/* Cérémonie de récompense */}
      <RewardCeremony result={ceremony} theme={theme} onClose={() => setCeremony(null)} />
    </div>
  );
}
