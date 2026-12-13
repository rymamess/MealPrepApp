import { useCallback, useEffect, useState } from 'react';

import {
  DEFAULT_MEAL_DISPLAY_MODE,
  getStoredDisplayMode,
  MealDisplayMode,
  MealDisplayScope,
  setStoredDisplayMode,
} from '@/services/mealDisplayModeStorage';

// Mode d'affichage des recettes (liste / grille / compact) mémorisé par onglet.
export function useMealDisplayMode(scope: MealDisplayScope) {
  const [mode, setModeState] = useState<MealDisplayMode>(DEFAULT_MEAL_DISPLAY_MODE);

  useEffect(() => {
    let cancelled = false;
    getStoredDisplayMode(scope)
      .then((stored) => {
        if (!cancelled && stored) setModeState(stored);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [scope]);

  const setMode = useCallback(
    (next: MealDisplayMode) => {
      setModeState(next);
      setStoredDisplayMode(scope, next).catch(() => {});
    },
    [scope]
  );

  return { mode, setMode };
}
