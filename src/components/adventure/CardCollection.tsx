"use client";

import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { MedailleIcon } from '@/components/ui/WkIcons';
import { cn } from '@/lib/utils';
import { getBoardTheme, type BoardTheme } from './boardThemes';
import type { CollectionInfo } from './types';
import { themeEmojis } from './types';

interface CardCollectionProps {
  collection: CollectionInfo;
  theme: BoardTheme;
}

/**
 * Bandeau « Collection du mois » : une carte par semaine du mois.
 * Carte gagnée = face colorée du thème de la semaine (flip d'entrée).
 * Carte manquante = emplacement en pointillés, sur papier.
 */
export default function CardCollection({ collection, theme }: CardCollectionProps) {
  const reduceMotion = useReducedMotion();
  const earnedWeeks = new Map(collection.cards.map(c => [c.week, c]));
  const total = collection.totalWeeks;

  return (
    <div className="mt-6 border-t border-gray-100 pt-5">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <MedailleIcon className="w-4 h-4 text-orange-500" />
          <h4 className="text-sm font-bold text-gray-900">Collection du mois</h4>
        </div>
        <span className={cn('text-xs font-semibold px-2 py-0.5 rounded-full tabular-nums', theme.accentBg, theme.accent)}>
          {collection.cards.length}/{total}
        </span>
      </div>

      <div className="flex gap-2 sm:gap-3 overflow-x-auto pb-1">
        {Array.from({ length: total }, (_, week) => {
          const card = earnedWeeks.get(week);
          const cardTheme = card ? getBoardTheme(card.theme) : null;
          return (
            <motion.div
              key={week}
              // Flip rare (une fois par semaine gagnée) : il peut prendre son temps
              initial={card && !reduceMotion ? { rotateY: 90, opacity: 0 } : false}
              animate={{ rotateY: 0, opacity: 1 }}
              transition={{ duration: 0.5, ease: [0.23, 1, 0.32, 1] }}
              className={cn(
                'relative shrink-0 w-16 sm:w-20 rounded-xl flex flex-col items-center justify-center gap-1 p-2',
                card
                  ? cn('bg-gradient-to-br shadow-sm ring-2 ring-white ring-offset-1 ring-offset-orange-200', cardTheme!.cardFace)
                  : 'border-2 border-dashed border-gray-200 bg-gray-50'
              )}
              style={{ height: '5.5rem' }}
            >
              {card ? (
                <>
                  <span className="text-2xl leading-none">{themeEmojis[card.theme] || '🃏'}</span>
                  <span className="text-[10px] font-bold text-white drop-shadow text-center leading-tight">
                    Semaine {week + 1}
                  </span>
                </>
              ) : (
                <>
                  <span className="text-lg font-bold leading-none text-gray-300">?</span>
                  <span className="text-[10px] font-semibold text-gray-400 text-center leading-tight">
                    Semaine {week + 1}
                  </span>
                </>
              )}
            </motion.div>
          );
        })}
      </div>

      {collection.setCompleted ? (
        <p className="mt-2 flex items-center gap-1.5 text-xs font-bold text-orange-600">
          <MedailleIcon className="h-3.5 w-3.5" /> Set complet : coffre épique remporté !
        </p>
      ) : (
        <p className="mt-2 text-xs text-gray-500">
          Réclame toutes les cases d&apos;une semaine pour gagner sa carte. Set complet = coffre épique + équipement épique !
        </p>
      )}
    </div>
  );
}
