import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

import { getTemperatureUnit, setTemperatureUnit } from '@/services/temperatureUnitStorage';
import { TemperatureUnit } from '@/utils/temperature';

type TemperatureUnitContextValue = {
  unit: TemperatureUnit;
  setUnit: (unit: TemperatureUnit) => void;
};

const TemperatureUnitContext = createContext<TemperatureUnitContextValue | undefined>(undefined);

export function TemperatureUnitProvider({ children }: { children: React.ReactNode }) {
  const [unit, setUnitState] = useState<TemperatureUnit>('C');

  useEffect(() => {
    getTemperatureUnit().then(setUnitState).catch(() => {});
  }, []);

  const setUnit = useCallback((next: TemperatureUnit) => {
    setUnitState(next);
    setTemperatureUnit(next).catch(() => {});
  }, []);

  return <TemperatureUnitContext.Provider value={{ unit, setUnit }}>{children}</TemperatureUnitContext.Provider>;
}

export function useTemperatureUnit() {
  const ctx = useContext(TemperatureUnitContext);
  if (!ctx) throw new Error('useTemperatureUnit must be used within TemperatureUnitProvider');
  return ctx;
}
