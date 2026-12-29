import { isNetworkError } from '@/services/apiClient';
import { COLLECTION_CACHE_PREFIX, readJson, removeByPrefix, removeKey, writeJson } from '@/services/offlineStorage';
import { setShoppingListItemChecked } from '@/services/shoppingListItemService';
import { ShoppingListItem } from '@/types/MealPlan';
import { Store, UserCategory } from '@/types/Preferences';

// Cache local de la liste de courses + file d'attente des cases cochées faites hors-ligne.

const SNAPSHOT_PREFIX = 'mealprep_shopping_snapshot:';
const QUEUE_KEY = 'mealprep_shopping_pending_checks';

export type ShoppingSnapshot = {
  items: ShoppingListItem[];
  userCategories: UserCategory[];
  stores: Store[];
  savedAt: string; // ISO
};

export type PendingCheck = {
  name: string;
  periodStart: string;
  periodEnd: string;
  checked: boolean;
};

const snapshotKey = (periodStart: string, periodEnd: string) => `${SNAPSHOT_PREFIX}${periodStart}|${periodEnd}`;
const checkKey = (c: Pick<PendingCheck, 'name' | 'periodStart' | 'periodEnd'>) =>
  `${c.periodStart}|${c.periodEnd}|${c.name.trim().toLowerCase()}`;

// Prévient quand la file des cases cochées change (bannière hors-ligne : « N modifications à envoyer »).
const pendingListeners = new Set<() => void>();
export function onPendingChecksChanged(listener: () => void): () => void {
  pendingListeners.add(listener);
  return () => pendingListeners.delete(listener);
}
const emitPendingChanged = () => pendingListeners.forEach((l) => l());

export const loadSnapshot = (periodStart: string, periodEnd: string) =>
  readJson<ShoppingSnapshot>(snapshotKey(periodStart, periodEnd));

export const saveSnapshot = (
  periodStart: string,
  periodEnd: string,
  data: Omit<ShoppingSnapshot, 'savedAt'>
) => writeJson(snapshotKey(periodStart, periodEnd), { ...data, savedAt: new Date().toISOString() });

async function readQueue(): Promise<PendingCheck[]> {
  return (await readJson<PendingCheck[]>(QUEUE_KEY)) ?? [];
}

export async function getPendingChecks(): Promise<PendingCheck[]> {
  return readQueue();
}

// Une seule entrée par article et par période : le dernier état coché l'emporte, donc
// cocher puis décocher hors-ligne ne laisse rien à synchroniser de plus que l'état final.
export async function enqueueCheck(check: PendingCheck): Promise<void> {
  const queue = await readQueue();
  const key = checkKey(check);
  const next = [...queue.filter((c) => checkKey(c) !== key), check];
  await writeJson(QUEUE_KEY, next);
  emitPendingChanged();
}

// Retire une entrée en attente (la case vient d'être synchronisée directement).
export async function dequeueCheck(check: Pick<PendingCheck, 'name' | 'periodStart' | 'periodEnd'>): Promise<void> {
  const queue = await readQueue();
  const key = checkKey(check);
  if (!queue.some((c) => checkKey(c) === key)) return;
  await writeJson(QUEUE_KEY, queue.filter((c) => checkKey(c) !== key));
  emitPendingChanged();
}

// Applique par-dessus une liste les cases cochées pas encore synchronisées.
export function applyPendingChecks(
  items: ShoppingListItem[],
  pending: PendingCheck[],
  periodStart: string,
  periodEnd: string
): ShoppingListItem[] {
  const relevant = new Map(
    pending
      .filter((c) => c.periodStart === periodStart && c.periodEnd === periodEnd)
      .map((c) => [c.name.trim().toLowerCase(), c.checked])
  );
  if (relevant.size === 0) return items;
  return items.map((item) => {
    const checked = relevant.get(item.name.trim().toLowerCase());
    return checked === undefined ? item : { ...item, checked };
  });
}

// Met à jour le snapshot local d'une période quand on coche une case, pour que l'état soit
// correct à la prochaine ouverture hors-ligne.
export async function patchSnapshotChecked(
  periodStart: string,
  periodEnd: string,
  name: string,
  checked: boolean
): Promise<void> {
  const snap = await loadSnapshot(periodStart, periodEnd);
  if (!snap) return;
  const lower = name.trim().toLowerCase();
  await writeJson(snapshotKey(periodStart, periodEnd), {
    ...snap,
    items: snap.items.map((it) => (it.name.trim().toLowerCase() === lower ? { ...it, checked } : it)),
  });
}

let flushing: Promise<number> | null = null;

// Envoie au serveur les cases cochées en attente, dans l'ordre. S'arrête au premier échec
// réseau (on réessaiera plus tard) ; une réponse d'erreur du serveur écarte l'entrée, sinon
// elle bloquerait la file indéfiniment. Retourne le nombre d'entrées restantes.
export function flushPendingChecks(): Promise<number> {
  if (flushing) return flushing;
  flushing = (async () => {
    let queue = await readQueue();
    while (queue.length > 0) {
      const head = queue[0];
      try {
        await setShoppingListItemChecked(head.name, head.periodStart, head.periodEnd, head.checked);
      } catch (err) {
        if (isNetworkError(err)) break;
      }
      // Relit la file : une case a pu être cochée pendant l'envoi (on ne la perd pas), et
      // on ne retire l'entrée envoyée que si elle n'a pas été modifiée entre-temps.
      const current = await readQueue();
      const stillSame = current.find((c) => checkKey(c) === checkKey(head));
      queue = current.filter((c) => !(checkKey(c) === checkKey(head) && stillSame?.checked === head.checked));
      await writeJson(QUEUE_KEY, queue);
      emitPendingChanged();
    }
    if (queue.length === 0) await removeKey(QUEUE_KEY);
    emitPendingChanged();
    return queue.length;
  })().finally(() => {
    flushing = null;
  });
  return flushing;
}

// À appeler à la déconnexion (liste de courses, planning) : le cache appartient à l'utilisateur précédent.
export async function clearShoppingListOffline(): Promise<void> {
  await Promise.all([removeByPrefix(SNAPSHOT_PREFIX), removeByPrefix(COLLECTION_CACHE_PREFIX), removeKey(QUEUE_KEY)]);
  emitPendingChanged();
}
