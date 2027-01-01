import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

export type MealDisplayMode = 'list' | 'grid' | 'compact';
// Un choix d'affichage distinct par onglet.
export type MealDisplayScope = 'discover' | 'personal';

export const DEFAULT_MEAL_DISPLAY_MODE: MealDisplayMode = 'list';

const keyFor = (scope: MealDisplayScope) => `mealprep_display_mode_${scope}`;

// expo-secure-store n'a pas d'implémentation web : repli sur localStorage.
const getItem = (key: string) =>
  Platform.OS === 'web' ? Promise.resolve(window.localStorage.getItem(key)) : SecureStore.getItemAsync(key);

const setItem = (key: string, value: string) => {
  if (Platform.OS === 'web') {
    window.localStorage.setItem(key, value);
    return Promise.resolve();
  }
  return SecureStore.setItemAsync(key, value);
};

const isMode = (value: string | null): value is MealDisplayMode =>
  value === 'list' || value === 'grid' || value === 'compact';

export async function getStoredDisplayMode(scope: MealDisplayScope): Promise<MealDisplayMode | null> {
  const value = await getItem(keyFor(scope));
  return isMode(value) ? value : null;
}

export async function setStoredDisplayMode(scope: MealDisplayScope, mode: MealDisplayMode): Promise<void> {
  await setItem(keyFor(scope), mode);
}
