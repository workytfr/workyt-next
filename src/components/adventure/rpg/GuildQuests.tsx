"use client";

import React, { useState, useEffect, useCallback } from 'react';
import { useSession } from 'next-auth/react';
import { Loader2, Gift } from 'lucide-react';
import { CalendrierIcon, HorlogeIcon, MedailleIcon, ObjectifIcon, ProgressionIcon, ValideIcon } from '@/components/ui/WkIcons';
import { cn } from '@/lib/utils';
import EventMissionCard, { type EventMission } from '@/components/quests/EventMissionCard';
import { useQuestClaim } from '@/components/quests/useQuestClaim';

interface Quest {
  id: string;
  slug: string;
  name: string;
  description: string;
  type: 'daily' | 'weekly' | 'monthly';
  progress: number;
  target: number;
  status: 'in_progress' | 'completed' | 'claimed';
  rewards: Array<{ type: string; amount?: number; chestType?: string }>;
}

const TYPE_CONFIG = {
  daily: { label: 'Jour', xp: 15, Icon: HorlogeIcon },
  weekly: { label: 'Semaine', xp: 40, Icon: CalendrierIcon },
  monthly: { label: 'Mois', xp: 80, Icon: MedailleIcon }
} as const;

/**
 * « Missions de Guilde » : les quêtes affichées en ligne sur la page
 * /recompenses, avec rappel du bonus d'XP héros (lien RPG ↔ quêtes).
 */
export default function GuildQuests() {
  const { data: session } = useSession();
  const [quests, setQuests] = useState<Quest[]>([]);
  const [events, setEvents] = useState<EventMission[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchQuests = useCallback(async () => {
    if (!session) return;
    try {
      const res = await fetch('/api/quests');
      if (res.ok) {
        const data = await res.json();
        setQuests(data.quests || []);
        setEvents(data.events || []);
      }
    } catch {
      // silencieux : la section est un bonus d'affichage
    } finally {
      setLoading(false);
    }
  }, [session]);

  useEffect(() => {
    if (session) fetchQuests();
    else setLoading(false);
  }, [session, fetchQuests]);

  // Même réclamation que le panneau des quêtes : un coffre s'ouvre pour de vrai
  const { claim, claiming, overlay } = useQuestClaim(fetchQuests);

  if (!session || loading || (quests.length === 0 && events.length === 0)) return null;

  const active = quests.filter(q => q.status !== 'claimed');

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-4 sm:p-5">
      {overlay}
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-50 text-orange-500">
          <ObjectifIcon className="w-4 h-4" />
        </span>
        <h3 className="font-bold text-gray-900">Missions de Guilde</h3>
        <span className="ml-auto inline-flex items-center gap-1 text-[11px] font-semibold text-orange-700 bg-orange-50 px-2 py-0.5 rounded-full">
          <ProgressionIcon className="w-3 h-3" /> XP héros en bonus
        </span>
      </div>

      {events.length > 0 && (
        <div className="mb-3 space-y-3">
          {events.map((e) => (
            <EventMissionCard key={e.id} mission={e} onChanged={fetchQuests} onClaim={claim} claiming={claiming === e.id} />
          ))}
        </div>
      )}

      <ul className="space-y-2">
        {active.map((quest) => {
          const cfg = TYPE_CONFIG[quest.type] || TYPE_CONFIG.daily;
          const pct = Math.min((quest.progress / quest.target) * 100, 100);
          const done = quest.status === 'completed';

          return (
            <li
              key={quest.id}
              className={cn(
                'rounded-xl border p-3 transition-colors duration-200',
                done ? 'border-emerald-200 bg-emerald-50/50' : 'border-gray-100 bg-orange-50/30'
              )}
            >
              <div className="flex items-center gap-3">
                <cfg.Icon className="h-4 w-4 shrink-0 text-orange-500" aria-hidden />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold text-gray-900 truncate">{quest.name}</p>
                    <span className="shrink-0 text-[10px] font-semibold text-gray-600 bg-white ring-1 ring-inset ring-gray-200 px-1.5 py-0.5 rounded">
                      {cfg.label} · +{cfg.xp} XP
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 truncate">{quest.description}</p>
                </div>
                {done ? (
                  <button
                    onClick={() => claim(quest.id)}
                    disabled={claiming === quest.id}
                    className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-orange-500 text-white text-xs font-semibold transition-[background-color,transform] duration-150 hover:bg-orange-600 active:scale-[0.97] disabled:opacity-60"
                  >
                    {claiming === quest.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Gift className="w-3.5 h-3.5" /> Réclamer</>}
                  </button>
                ) : (
                  <span className="shrink-0 text-xs font-semibold text-gray-500 tabular-nums">
                    {quest.progress}/{quest.target}
                  </span>
                )}
              </div>
              {/* Barre de progression */}
              <div className="mt-2.5 h-1.5 rounded-full bg-gray-200/70 overflow-hidden" role="progressbar" aria-valuenow={quest.progress} aria-valuemin={0} aria-valuemax={quest.target} aria-label={quest.name}>
                <div
                  className={cn('h-full rounded-full transition-[width] duration-500 ease-out', done ? 'bg-emerald-500' : 'bg-orange-400')}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </li>
          );
        })}
      </ul>

      {active.length === 0 && quests.length > 0 && (
        <p className="text-sm text-gray-600 text-center py-3 flex items-center justify-center gap-2">
          <ValideIcon className="w-4 h-4 text-emerald-600" /> Toutes les missions sont accomplies. La guilde est fière de toi !
        </p>
      )}
    </div>
  );
}
