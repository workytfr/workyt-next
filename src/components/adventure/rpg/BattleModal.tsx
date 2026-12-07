"use client";

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useSession } from 'next-auth/react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Loader2, Lock, Swords, Sword, Zap, Heart } from 'lucide-react';
import { ChronometreIcon, MedailleIcon, ValideIcon } from '@/components/ui/WkIcons';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import MonsterSprite from './MonsterSprite';
import HeroLevelUpModal from './HeroLevelUpModal';
import { BATTLE_NARRATION } from '@/lib/monsters';
import { fetchHero, invalidateHero } from '@/lib/heroClient';

interface QuizState {
  available: boolean;
  /** Le chrono anti-triche tourne-t-il déjà ? */
  started?: boolean;
  question?: string;
  answers?: string[];
  solved?: boolean;
  correctAnswer?: number;
  explanation?: string | null;
}

interface MonsterInfo {
  name: string;
  emoji: string;
  hp: number;
  attack: number;
  isBoss: boolean;
  power?: 'poison' | 'brutal' | null;
  powerLabel?: string | null;
  taunts: string[];
  mockQuotes: string[];
  defeatQuotes: string[];
  critQuotes: string[];
}

const TURN_SECONDS = 30;
// Un héros niveau 1 tombe en ~10 coups : au-delà, la riposte auto ne sert
// plus qu'à consommer du serveur pour un onglet laissé ouvert.
const MAX_STRIKES = 12;

interface BattleModalProps {
  onSolved?: () => void;
}

/**
 * Arène de combat RPG : le quiz du jour présenté comme un duel contre
 * le monstre du jour, avec dialogues, dégâts et coups critiques.
 */
export default function BattleModal({ onSolved }: BattleModalProps) {
  const { data: session } = useSession();
  const [quiz, setQuiz] = useState<QuizState | null>(null);
  const [monster, setMonster] = useState<MonsterInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const [wrongAnswers, setWrongAnswers] = useState<number[]>([]);
  const [dialogue, setDialogue] = useState<{ text: string; from: 'monster' | 'narrator' } | null>(null);
  const [monsterHit, setMonsterHit] = useState(false);
  const [heroHit, setHeroHit] = useState<{ damage: number; critical?: boolean } | null>(null);
  const [heroDefense, setHeroDefense] = useState(1);
  const [victory, setVictory] = useState<{ xp: number; critical: boolean } | null>(null);
  const [levelUp, setLevelUp] = useState<{ level: number; rewards?: { points: number; gems: number; mushrooms: number; equipment: boolean } } | null>(null);
  const [timeLeft, setTimeLeft] = useState(TURN_SECONDS);
  const [striking, setStriking] = useState(false);
  const [starting, setStarting] = useState(false);
  // Engagement de CETTE visite. Volontairement local : `quiz.started` dit que le
  // chrono serveur tourne depuis un précédent passage, et s'y fier faisait
  // repartir le décompte tout seul à l'ouverture de la page, sans que l'élève
  // ait cliqué. Il doit toujours entrer dans le combat de son plein gré.
  const [engaged, setEngaged] = useState(false);
  const [heroFainted, setHeroFainted] = useState(false);
  // Nombre de ripostes automatiques déjà déclenchées sur ce combat
  const strikeCountRef = useRef(0);

  // Le combat n'est « actif » (donc le minuteur ne tourne) que si une riposte
  // a encore un sens : quiz jouable, héros debout, monstre éveillé.
  const battleActive = !!quiz?.available
    && !quiz?.solved
    && engaged
    && !!session
    && !heroFainted
    && !!monster
    && !(monster as any).sleeping;

  const fetchAll = useCallback(async () => {
    try {
      // fetchHero mutualise /api/hero avec AdventureBoard (même page)
      const [quizRes, heroData] = await Promise.all([
        fetch('/api/daily-quiz/play'),
        fetchHero()
      ]);
      if (quizRes.ok) setQuiz(await quizRes.json());
      else setQuiz({ available: false });
      if (heroData) {
        if (heroData.hero?.defense) setHeroDefense(heroData.hero.defense);
        if (heroData.hero?.fainted) setHeroFainted(true);
        if (heroData.monster) {
          setMonster(heroData.monster);
          if (!heroData.monster.sleeping && heroData.monster.taunts?.length) {
            const taunts = heroData.monster.taunts;
            setDialogue({ text: taunts[Math.floor(Math.random() * taunts.length)], from: 'monster' });
          }
        }
      }
    } catch {
      setQuiz({ available: false });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (session) fetchAll();
    else setLoading(false);
  }, [session, fetchAll]);

  // ⏱️ Minuteur anti-triche : à 0, le monstre attaque et le tour recommence.
  // Le minuteur s'arrête si l'onglet est en arrière-plan (sinon un onglet
  // oublié envoyait un POST monster-strike toutes les 30 s, indéfiniment).
  useEffect(() => {
    if (!battleActive) return;
    if (strikeCountRef.current >= MAX_STRIKES) return;

    let interval: ReturnType<typeof setInterval> | null = null;

    const start = () => {
      if (interval) return;
      interval = setInterval(() => {
        setTimeLeft((t) => {
          if (t <= 1) {
            monsterStrike();
            return TURN_SECONDS;
          }
          return t - 1;
        });
      }, 1000);
    };
    const stop = () => {
      if (!interval) return;
      clearInterval(interval);
      interval = null;
    };

    const onVisibility = () => (document.hidden ? stop() : start());
    if (!document.hidden) start();
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      stop();
      document.removeEventListener('visibilitychange', onVisibility);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [battleActive]);

  const monsterStrike = async () => {
    if (striking || heroFainted) return;
    // Garde-fou : au-delà, le combat s'arrête au lieu de taper le serveur
    if (strikeCountRef.current >= MAX_STRIKES) return;
    strikeCountRef.current += 1;
    setStriking(true);
    try {
      const res = await fetch('/api/hero/monster-strike', { method: 'POST' });
      if (!res.ok) return;
      const data = await res.json();
      if (data.fainted) setHeroFainted(true);
      // Le minuteur ne fait plus de dégâts : il fait monter la pression.
      // Chaque tour écoulé grignote le multiplicateur d'XP côté serveur.
      setDialogue({
        text: `⏰ ${monster?.name || 'Le monstre'} ricane… Plus tu hésites, moins la victoire rapportera !`,
        from: 'narrator'
      });
    } catch {
      // silencieux
    } finally {
      setStriking(false);
    }
  };

  /**
   * Démarre le chrono anti-triche. Tant que l'élève n'a pas cliqué, la
   * question reste masquée et rien n'est décompté — parcourir la page ne
   * doit jamais coûter de récompense.
   *
   * Si le chrono avait déjà été lancé aujourd'hui, le serveur ignore l'appel
   * et garde l'heure d'origine : rouvrir la page ne remet rien à zéro.
   */
  const startBattle = async () => {
    if (starting) return;
    setStarting(true);
    try {
      const res = await fetch('/api/daily-quiz/start', { method: 'POST' });
      if (!res.ok) return;
      setEngaged(true);
      setQuiz((prev) => (prev ? { ...prev, started: true } : prev));
      setTimeLeft(TURN_SECONDS);
      strikeCountRef.current = 0;
    } catch {
      /* silencieux : réessayer suffit */
    } finally {
      setStarting(false);
    }
  };

  const submit = async (index: number) => {
    setSubmitting(true);
    setSelected(index);
    setHeroHit(null);
    try {
      const res = await fetch('/api/daily-quiz/play', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answerIndex: index })
      });
      const data = await res.json();
      if (!res.ok) return;
      invalidateHero(); // XP/HP modifiés par le combat

      if (data.isCorrect) {
        // Victoire : le monstre prend le coup
        setMonsterHit(true);
        const critical = data.battle?.critical === true;
        if (critical && monster?.critQuotes?.length) {
          setDialogue({
            text: monster.critQuotes[Math.floor(Math.random() * monster.critQuotes.length)],
            from: 'monster'
          });
        }
        setTimeout(() => {
          setVictory({ xp: data.battle?.xpGained || 0, critical });
          if (monster?.defeatQuotes?.length) {
            setDialogue({
              text: monster.defeatQuotes[Math.floor(Math.random() * monster.defeatQuotes.length)],
              from: 'monster'
            });
          }
          setQuiz(prev => prev ? {
            ...prev,
            solved: true,
            correctAnswer: data.correctAnswer,
            explanation: data.explanation
          } : prev);
          // Le narrateur commente la victoire après la phrase du monstre
          setTimeout(() => {
            setDialogue({
              text: BATTLE_NARRATION.heroVictory[Math.floor(Math.random() * BATTLE_NARRATION.heroVictory.length)],
              from: 'narrator'
            });
          }, 2500);
          if (data.battle?.leveledUp) setLevelUp({ level: data.battle.newLevel, rewards: data.battle.levelRewards });
          onSolved?.();
        }, critical ? 1200 : 800);
      } else {
        // Défaite partielle : le monstre riposte ET se moque
        const newWrong = [...wrongAnswers, index];
        setWrongAnswers(newWrong);
        setSelected(null);
        setTimeLeft(TURN_SECONDS); // nouveau tour, nouveau minuteur
        const damage = data.battle?.damage || 1;
        setHeroHit({ damage, critical: data.battle?.critical === true });
        if (data.battle?.fainted) {
          setHeroFainted(true);
          setDialogue({ text: BATTLE_NARRATION.fainted[0], from: 'narrator' });
        } else if (monster?.mockQuotes?.length) {
          // Alternance : moquerie du monstre, puis encouragement du narrateur
          const mocks = monster.mockQuotes;
          const useMock = newWrong.length % 2 === 1;
          setDialogue(useMock
            ? { text: mocks[(newWrong.length - 1) % mocks.length], from: 'monster' }
            : { text: BATTLE_NARRATION.heroDefeat[Math.floor(Math.random() * BATTLE_NARRATION.heroDefeat.length)], from: 'narrator' }
          );
        }
        setTimeout(() => setHeroHit(null), 1500);
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (!session) {
    return (
      <div className="rounded-2xl border border-gray-200 bg-white p-4 flex items-center gap-3">
        <Lock className="h-5 w-5 text-gray-400 shrink-0" />
        <p className="text-sm text-gray-600">
          Connecte-toi pour combattre le monstre du jour et débloquer ta récompense.
        </p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="rounded-2xl border border-gray-200 bg-white p-6 flex justify-center">
        <Loader2 className="h-5 w-5 animate-spin text-gray-400" />
      </div>
    );
  }

  // Pas de quiz aujourd'hui : monstre endormi, récompense libre — rien à afficher
  if (!quiz?.available) return null;

  return (
    <div className={cn(
      'relative overflow-hidden rounded-2xl border bg-white p-4 sm:p-5 space-y-4 text-gray-900',
      quiz.solved ? 'border-emerald-200' : monster?.isBoss ? 'border-red-300' : 'border-gray-200'
    )}>
      {/* En-tête arène */}
      <div className="flex items-center gap-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-50 text-red-500">
          <Swords className="h-4 w-4" />
        </span>
        <h3 className="font-bold text-gray-900">
          Combat du jour {monster?.isBoss && <span className="ml-1 rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-bold tracking-wide text-red-600">Boss du donjon</span>}
        </h3>
        {quiz.solved && (
          <span className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 px-2 py-1 rounded-full">
            <ValideIcon className="h-3 w-3" /> Victoire
          </span>
        )}
      </div>

      {/* Zone du monstre + dialogue */}
      {monster && (
        <div className="flex items-center gap-4">
          <motion.div
            animate={monsterHit ? { x: [0, -12, 8, -4, 0], opacity: quiz.solved ? [1, 0.4] : 1, rotate: quiz.solved ? [0, -20] : 0 } : {}}
            transition={{ duration: 0.5 }}
            className="relative shrink-0"
          >
            <MonsterSprite emoji={monster.emoji} isBoss={monster.isBoss} defeated={quiz.solved} size="lg" />
            {monsterHit && !quiz.solved && (
              <motion.span
                initial={{ opacity: 1, y: 0 }}
                animate={{ opacity: 0, y: -30 }}
                className="absolute -top-2 left-1/2 -translate-x-1/2 text-amber-500 font-extrabold text-lg"
              >
                💥
              </motion.span>
            )}
          </motion.div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-sm font-bold text-gray-900">{monster.name}</p>
              {/* Stats visibles du monstre (comme dans un vrai RPG) */}
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-orange-700 bg-orange-50 ring-1 ring-inset ring-orange-200 px-1.5 py-0.5 rounded-md tabular-nums">
                <Sword className="h-3 w-3" /> ATK {monster.attack}
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-700 bg-red-50 ring-1 ring-inset ring-red-200 px-1.5 py-0.5 rounded-md tabular-nums">
                <Zap className="h-3 w-3" /> -{Math.max(1, monster.attack - heroDefense)} PV/erreur
              </span>
              {monster.powerLabel && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-lime-800 bg-lime-50 ring-1 ring-inset ring-lime-200 px-1.5 py-0.5 rounded-md">
                  {monster.powerLabel}
                </span>
              )}
            </div>
            {/* Bulle de dialogue */}
            <AnimatePresence mode="wait">
              {dialogue && (
                <motion.div
                  key={dialogue.text}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className={cn(
                    'relative mt-1.5 rounded-xl rounded-tl-sm px-3 py-2 text-sm italic',
                    dialogue.from === 'monster'
                      ? 'bg-red-50 text-red-900'
                      : 'bg-gray-100 text-gray-700'
                  )}
                >
                  {dialogue.text}
                </motion.div>
              )}
            </AnimatePresence>
            {/* Dégâts sur le héros */}
            <AnimatePresence>
              {heroHit && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.6 }}
                  animate={{ opacity: 1, scale: 1.2 }}
                  exit={{ opacity: 0 }}
                  className="mt-1"
                >
                  <p className="inline-flex items-center gap-1 text-red-600 font-extrabold text-lg tabular-nums">
                    -{heroHit.damage} <Heart className="h-4 w-4 fill-current" />
                  </p>
                  {heroHit.critical && (
                    <p className="inline-flex items-center gap-1 text-orange-600 font-extrabold text-xs"><Zap className="h-3.5 w-3.5" /> COUP CRITIQUE DU MONSTRE !</p>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
            {/* XP de victoire */}
            {victory && (
              <motion.p
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-1 inline-flex items-center gap-1 font-extrabold text-amber-600"
              >
                {victory.critical && <><Zap className="h-4 w-4" /> COUP CRITIQUE !</>} +{victory.xp} XP
              </motion.p>
            )}
          </div>
        </div>
      )}

      {/* La question = l'attaque */}
      {!quiz.solved ? (
        <>
          {/* Minuteur — n'apparaît qu'une fois le combat lancé : afficher un
              compte à rebours figé avant le départ serait trompeur. */}
          {engaged && (
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="inline-flex items-center gap-1.5 text-gray-600"><ChronometreIcon className="h-3.5 w-3.5" /> Temps pour répondre</span>
              <span className={cn('tabular-nums', timeLeft <= 10 ? 'text-red-600' : 'text-gray-600')}>
                {timeLeft}s
              </span>
            </div>
            <div className="h-2 rounded-full bg-gray-100 overflow-hidden">
              {/* Décompte = mouvement constant : linéaire, et seulement la largeur */}
              <div
                className={cn(
                  'h-full rounded-full transition-[width,background-color] duration-1000 ease-linear',
                  timeLeft <= 10 ? 'bg-red-500' : 'bg-orange-400'
                )}
                style={{ width: `${(timeLeft / TURN_SECONDS) * 100}%` }}
              />
            </div>
            {timeLeft <= 10 && (
              <p className="text-[11px] text-red-600 font-semibold">Le monstre s&apos;apprête à attaquer…</p>
            )}
          </div>
          )}

          {!engaged ? (
            <div className="rounded-xl bg-orange-50/60 p-4 text-center">
              <p className="text-sm font-semibold text-gray-900">
                {quiz.started
                  ? `${monster?.name || 'Le monstre'} t'attend toujours…`
                  : `Prêt à affronter ${monster?.name || 'le monstre'} ?`}
              </p>
              <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-gray-600">
                {quiz.started ? (
                  <>
                    Tu as déjà découvert la question aujourd&apos;hui : le chrono a
                    démarré à ce moment-là et ne repart pas de zéro. Réponds dès que
                    tu es prêt.
                  </>
                ) : (
                  <>
                    Le chrono ne démarre qu&apos;au clic — tu peux lire le reste de la
                    page sans rien perdre. Plus tu réponds vite, plus tu gagnes
                    d&apos;XP ; prendre le temps de réfléchir ne coûte jamais de points
                    de vie.
                  </>
                )}
              </p>
              <Button
                onClick={startBattle}
                disabled={starting}
                className="mt-3 gap-2 rounded-full bg-orange-500 font-semibold text-white transition-[background-color,transform] duration-150 hover:bg-orange-600 active:scale-[0.97]"
              >
                {starting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : quiz.started ? (
                  <><Swords className="h-4 w-4" /> Reprendre le combat</>
                ) : (
                  <><Swords className="h-4 w-4" /> Commencer le combat</>
                )}
              </Button>
            </div>
          ) : (
          <>
          <p className="text-sm font-semibold text-gray-900">{quiz.question}</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {quiz.answers?.map((answer, i) => {
              const isWrong = wrongAnswers.includes(i);
              return (
                <Button
                  key={i}
                  variant="outline"
                  disabled={submitting || isWrong}
                  onClick={() => submit(i)}
                  className={cn(
                    'justify-start h-auto py-2.5 text-left whitespace-normal bg-white border-gray-200 text-gray-900 transition-[background-color,border-color,transform] duration-150 hover:bg-orange-50 hover:border-orange-300 hover:text-gray-900 active:scale-[0.98]',
                    isWrong && 'border-red-200 bg-red-50 text-red-700 opacity-70'
                  )}
                >
                  {submitting && selected === i ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin shrink-0" />
                  ) : isWrong ? (
                    <X className="h-4 w-4 mr-2 shrink-0" />
                  ) : (
                    <Sword className="h-4 w-4 mr-2 shrink-0 text-orange-500" />
                  )}
                  {answer}
                </Button>
              );
            })}
          </div>
          <p className="text-xs text-gray-500">
            {wrongAnswers.length > 0
              ? 'Le monstre a riposté ! Attaque à nouveau avec une autre réponse.'
              : 'Bonne réponse = attaque réussie · Bonne réponse du 1er coup = CRITIQUE (XP ×1.5)'}
          </p>
          </>
          )}
        </>
      ) : (
        <div className="text-sm space-y-1">
          <p className="flex items-center gap-1.5 text-emerald-700 font-bold">
            <MedailleIcon className="h-4 w-4 shrink-0" /> Victoire ! Ta récompense du jour est débloquée sur le plateau.
          </p>
          {quiz.explanation && <p className="text-gray-600 text-xs">{quiz.explanation}</p>}
        </div>
      )}

      {/* Level-up */}
      <HeroLevelUpModal level={levelUp?.level ?? null} rewards={levelUp?.rewards} onClose={() => setLevelUp(null)} />
    </div>
  );
}
