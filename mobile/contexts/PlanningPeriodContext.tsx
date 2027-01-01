import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

import {
  DEFAULT_PERIOD_LENGTH_DAYS,
  MAX_PERIOD_LENGTH_DAYS,
  MIN_PERIOD_LENGTH_DAYS,
  getDefaultPeriodLength,
  getStoredPeriod,
  setDefaultPeriodLength,
  setStoredPeriod,
} from '@/services/planningPeriodStorage';
import { addDays, formatISODate, parseISODate } from '@/utils/week';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

// Durée en jours d'une période 'YYYY-MM-DD' → 'YYYY-MM-DD', bornes comprises.
export const periodLengthDays = (start: string, end: string): number =>
  Math.round((parseISODate(end).getTime() - parseISODate(start).getTime()) / MS_PER_DAY) + 1;

type PlanningPeriodContextValue = {
  periodStart: string;
  periodEnd: string;
  setPeriodStart: (value: string) => void;
  setPeriodEnd: (value: string) => void;
  // Durée par défaut (profil) ; la période affichée peut avoir une autre durée (override).
  defaultLengthDays: number;
  setDefaultLengthDays: (days: number) => void;
  // Passe à la période précédente (-1) ou suivante (1), de la même durée que la période affichée.
  shiftPeriod: (direction: 1 | -1) => void;
  // Redonne à la période affichée la durée par défaut (même début).
  resetToDefaultLength: () => void;
};

const PlanningPeriodContext = createContext<PlanningPeriodContextValue | undefined>(undefined);

export function PlanningPeriodProvider({ children }: { children: React.ReactNode }) {
  const [periodStart, setPeriodStartState] = useState(() => formatISODate(new Date()));
  const [periodEnd, setPeriodEndState] = useState(() =>
    formatISODate(addDays(new Date(), DEFAULT_PERIOD_LENGTH_DAYS - 1))
  );
  const [defaultLengthDays, setDefaultLengthState] = useState(DEFAULT_PERIOD_LENGTH_DAYS);

  useEffect(() => {
    (async () => {
      const [stored, length] = await Promise.all([getStoredPeriod(), getDefaultPeriodLength()]);
      setDefaultLengthState(length);
      if (stored) {
        setPeriodStartState(stored.periodStart);
        setPeriodEndState(stored.periodEnd);
      } else {
        // Première ouverture : aujourd'hui + la durée par défaut.
        setPeriodEndState(formatISODate(addDays(new Date(), length - 1)));
      }
    })();
  }, []);

  const applyPeriod = useCallback((start: string, end: string) => {
    setPeriodStartState(start);
    setPeriodEndState(end);
    setStoredPeriod(start, end).catch(() => {});
  }, []);

  // 'YYYY-MM-DD' se compare lexicographiquement comme des dates : pas besoin de parser.
  const setPeriodStart = useCallback((value: string) => {
    setPeriodEndState((currentEnd) => {
      const nextEnd = value > currentEnd ? value : currentEnd;
      setStoredPeriod(value, nextEnd).catch(() => {});
      return nextEnd;
    });
    setPeriodStartState(value);
  }, []);

  const setPeriodEnd = useCallback((value: string) => {
    setPeriodStartState((currentStart) => {
      const nextStart = value < currentStart ? value : currentStart;
      setStoredPeriod(nextStart, value).catch(() => {});
      return nextStart;
    });
    setPeriodEndState(value);
  }, []);

  const shiftPeriod = useCallback(
    (direction: 1 | -1) => {
      const length = periodLengthDays(periodStart, periodEnd);
      applyPeriod(
        formatISODate(addDays(parseISODate(periodStart), direction * length)),
        formatISODate(addDays(parseISODate(periodEnd), direction * length))
      );
    },
    [periodStart, periodEnd, applyPeriod]
  );

  const resetToDefaultLength = useCallback(() => {
    applyPeriod(periodStart, formatISODate(addDays(parseISODate(periodStart), defaultLengthDays - 1)));
  }, [periodStart, defaultLengthDays, applyPeriod]);

  // Changer la durée par défaut s'applique aussi à la période affichée (même début).
  const setDefaultLengthDays = useCallback(
    (days: number) => {
      const clamped = Math.min(MAX_PERIOD_LENGTH_DAYS, Math.max(MIN_PERIOD_LENGTH_DAYS, Math.round(days)));
      setDefaultLengthState(clamped);
      setDefaultPeriodLength(clamped).catch(() => {});
      applyPeriod(periodStart, formatISODate(addDays(parseISODate(periodStart), clamped - 1)));
    },
    [periodStart, applyPeriod]
  );

  return (
    <PlanningPeriodContext.Provider
      value={{
        periodStart,
        periodEnd,
        setPeriodStart,
        setPeriodEnd,
        defaultLengthDays,
        setDefaultLengthDays,
        shiftPeriod,
        resetToDefaultLength,
      }}
    >
      {children}
    </PlanningPeriodContext.Provider>
  );
}

export function usePlanningPeriod() {
  const ctx = useContext(PlanningPeriodContext);
  if (!ctx) throw new Error('usePlanningPeriod must be used within PlanningPeriodProvider');
  return ctx;
}
