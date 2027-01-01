import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const PERIOD_START_KEY = 'mealprep_planning_period_start';
const PERIOD_END_KEY = 'mealprep_planning_period_end';
const DEFAULT_LENGTH_KEY = 'mealprep_planning_default_length_days';

export const DEFAULT_PERIOD_LENGTH_DAYS = 7;
export const MIN_PERIOD_LENGTH_DAYS = 1;
export const MAX_PERIOD_LENGTH_DAYS = 60;

// expo-secure-store has no functional web implementation, so fall back to localStorage on web.
const getItem = (key: string) =>
  Platform.OS === 'web' ? Promise.resolve(window.localStorage.getItem(key)) : SecureStore.getItemAsync(key);

const setItem = (key: string, value: string) => {
  if (Platform.OS === 'web') {
    window.localStorage.setItem(key, value);
    return Promise.resolve();
  }
  return SecureStore.setItemAsync(key, value);
};

export async function getStoredPeriod(): Promise<{ periodStart: string; periodEnd: string } | null> {
  const [periodStart, periodEnd] = await Promise.all([getItem(PERIOD_START_KEY), getItem(PERIOD_END_KEY)]);
  if (!periodStart || !periodEnd) return null;
  return { periodStart, periodEnd };
}

export async function setStoredPeriod(periodStart: string, periodEnd: string): Promise<void> {
  await Promise.all([setItem(PERIOD_START_KEY, periodStart), setItem(PERIOD_END_KEY, periodEnd)]);
}

// Durée par défaut d'une période (en jours), réglée dans le profil. Stockée sur l'appareil.
export async function getDefaultPeriodLength(): Promise<number> {
  const raw = await getItem(DEFAULT_LENGTH_KEY);
  const value = Number(raw);
  return Number.isInteger(value) && value >= MIN_PERIOD_LENGTH_DAYS && value <= MAX_PERIOD_LENGTH_DAYS
    ? value
    : DEFAULT_PERIOD_LENGTH_DAYS;
}

export async function setDefaultPeriodLength(days: number): Promise<void> {
  await setItem(DEFAULT_LENGTH_KEY, String(days));
}
