import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

import { TemperatureUnit } from '@/utils/temperature';

const KEY = 'mealprep_temperature_unit';

// expo-secure-store n'a pas d'implémentation web : repli sur localStorage.
export async function getTemperatureUnit(): Promise<TemperatureUnit> {
  const raw = Platform.OS === 'web' ? window.localStorage.getItem(KEY) : await SecureStore.getItemAsync(KEY);
  return raw === 'F' ? 'F' : 'C';
}

export async function setTemperatureUnit(unit: TemperatureUnit): Promise<void> {
  if (Platform.OS === 'web') {
    window.localStorage.setItem(KEY, unit);
    return;
  }
  await SecureStore.setItemAsync(KEY, unit);
}
