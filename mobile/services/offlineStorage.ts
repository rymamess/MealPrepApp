import AsyncStorage from '@react-native-async-storage/async-storage';

// Préfixe des listes mises en cache par useMealCollection (vidées à la déconnexion).
export const COLLECTION_CACHE_PREFIX = 'mealprep_cache:';

// Petit stockage JSON local persistant (AsyncStorage sur mobile, localStorage sur web).
// Contrairement à expo-secure-store, il n'a pas de limite de taille de quelques Ko : il sert
// aux données mises en cache pour le mode hors-ligne.
export async function readJson<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export async function writeJson(key: string, value: unknown): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Le cache est un confort : un échec d'écriture ne doit jamais casser l'écran.
  }
}

export async function removeKey(key: string): Promise<void> {
  try {
    await AsyncStorage.removeItem(key);
  } catch {
    // idem
  }
}

export async function removeByPrefix(prefix: string): Promise<void> {
  try {
    const keys = await AsyncStorage.getAllKeys();
    await AsyncStorage.multiRemove(keys.filter((k) => k.startsWith(prefix)));
  } catch {
    // idem
  }
}
