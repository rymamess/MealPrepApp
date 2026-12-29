import { COLLECTION_CACHE_PREFIX, readJson, writeJson } from '@/services/offlineStorage';

// Caches de listes de recettes partagés entre l'écran Recettes, « Choisir une recette » et les fiches.
// Les photos (base64, très lourdes) ne sont pas conservées : hors-ligne, un cadre gris les remplace.
export const PUBLIC_MEALS_CACHE = { cacheKey: 'meals', stripFields: ['photo'] };
export const USER_MEALS_CACHE = { cacheKey: 'userMeals', stripFields: ['photo'] };

// Retrouve une recette dans une liste en cache (fiche ouverte hors-ligne).
export async function findCachedItem<T extends { _id: string }>(cacheKey: string, id: string): Promise<T | null> {
  const cached = await readJson<{ data: T[] }>(`${COLLECTION_CACHE_PREFIX}${cacheKey}`);
  return cached?.data.find((item) => item._id === id) ?? null;
}

export const readCache = <T>(cacheKey: string) => readJson<T>(`${COLLECTION_CACHE_PREFIX}${cacheKey}`);
export const writeCache = (cacheKey: string, value: unknown) => writeJson(`${COLLECTION_CACHE_PREFIX}${cacheKey}`, value);
