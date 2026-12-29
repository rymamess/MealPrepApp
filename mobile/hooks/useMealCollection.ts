import { Dispatch, SetStateAction, useCallback, useEffect, useState } from 'react';

import { useOnReconnect } from '@/contexts/ConnectivityContext';
import { isNetworkError } from '@/services/apiClient';
import { COLLECTION_CACHE_PREFIX, readJson, writeJson } from '@/services/offlineStorage';

export type MealCollectionState<T> = {
  data: T[];
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  retry: () => Promise<void>;
  setData: Dispatch<SetStateAction<T[]>>;
  // Date de la dernière synchro des données affichées quand elles viennent du cache local
  // (hors-ligne) ; null quand elles sont à jour.
  offlineSavedAt: string | null;
};

type Options = {
  // Active le mode hors-ligne : la dernière liste reçue est conservée sous cette clé (une clé
  // par jeu de paramètres, ex. par période) et réaffichée sans réseau. Les listes lourdes
  // (recettes avec photos) ne doivent pas l'utiliser.
  cacheKey?: string;
  // Champs retirés avant d'écrire dans le cache (ex. 'photo' : base64 très lourd). Hors-ligne, ils sont absents.
  stripFields?: string[];
};

type CachedCollection<T> = { data: T[]; savedAt: string };

export function useMealCollection<T>(fetcher: () => Promise<T[]>, options: Options = {}): MealCollectionState<T> {
  const { cacheKey, stripFields } = options;
  const [data, setData] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [offlineSavedAt, setOfflineSavedAt] = useState<string | null>(null);

  const load = useCallback(
    async (isRefresh = false) => {
      const storageKey = cacheKey ? `${COLLECTION_CACHE_PREFIX}${cacheKey}` : null;
      let shownFromCache = false;
      if (isRefresh) {
        setRefreshing(true);
      } else {
        // Affiche tout de suite la dernière version connue (sans écran de chargement).
        const cached = storageKey ? await readJson<CachedCollection<T>>(storageKey) : null;
        if (cached) {
          setData(cached.data);
          shownFromCache = true;
        } else {
          setLoading(true);
        }
      }

      try {
        const result = await fetcher();
        setData(result);
        setError(null);
        setOfflineSavedAt(null);
        if (storageKey) {
          const toStore = stripFields?.length
            ? result.map((item) => {
                const copy = { ...(item as Record<string, unknown>) };
                for (const field of stripFields) delete copy[field];
                return copy as T;
              })
            : result;
          writeJson(storageKey, { data: toStore, savedAt: new Date().toISOString() });
        }
      } catch (err) {
        const cached = storageKey && isNetworkError(err) ? await readJson<CachedCollection<T>>(storageKey) : null;
        if (cached) {
          setData(cached.data);
          setError(null);
          setOfflineSavedAt(cached.savedAt);
        } else if (!shownFromCache) {
          setError(
            storageKey && isNetworkError(err)
              ? "Hors-ligne : cette période n'a pas encore été chargée sur cet appareil."
              : err instanceof Error
                ? err.message
                : 'Une erreur est survenue'
          );
        }
      } finally {
        if (isRefresh) {
          setRefreshing(false);
        } else {
          setLoading(false);
        }
      }
    },
    [fetcher, cacheKey, stripFields]
  );

  useEffect(() => {
    load(false);
  }, [load]);

  const refresh = useCallback(async () => {
    await load(true);
  }, [load]);

  const retry = useCallback(async () => {
    await load(false);
  }, [load]);

  // Retour en ligne : rafraîchir sans écran de chargement.
  useOnReconnect(refresh);

  return { data, loading, refreshing, error, refresh, retry, setData, offlineSavedAt };
}
