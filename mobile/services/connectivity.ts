import { AppState } from 'react-native';

import { API_BASE_URL } from '@/constants/config';
import { readJson, writeJson } from '@/services/offlineStorage';

// État de connexion à NOTRE serveur (pas seulement au réseau) : un Wi‑Fi qui marche avec un serveur
// Render en veille ou en panne compte comme « hors-ligne ». Store de module, utilisable depuis les
// services comme depuis React (voir contexts/ConnectivityContext.tsx).

const LAST_ONLINE_KEY = 'mealprep_last_online_at';
const PROBE_INTERVAL_MS = 10000;
const PROBE_TIMEOUT_MS = 5000;
const LAST_ONLINE_WRITE_THROTTLE_MS = 60000;

export type ConnectivityState = { isOffline: boolean; lastOnlineAt: string | null };

let state: ConnectivityState = { isOffline: false, lastOnlineAt: null };
let probeTimer: ReturnType<typeof setInterval> | null = null;
let probing = false;
let lastWrite = 0;

const listeners = new Set<() => void>();
const reconnectListeners = new Set<() => void>();

const notify = () => listeners.forEach((l) => l());

export const getConnectivityState = (): ConnectivityState => state;
export const isOffline = (): boolean => state.isOffline;

export function subscribeConnectivity(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// Appelé quand on repasse en ligne après une période hors-ligne (resynchroniser, rafraîchir les écrans).
export function onReconnect(listener: () => void): () => void {
  reconnectListeners.add(listener);
  return () => reconnectListeners.delete(listener);
}

readJson<string>(LAST_ONLINE_KEY).then((value) => {
  if (value && !state.lastOnlineAt) {
    state = { ...state, lastOnlineAt: value };
    notify();
  }
});

export function markOnline(): void {
  const now = Date.now();
  const wasOffline = state.isOffline;
  state = { isOffline: false, lastOnlineAt: new Date(now).toISOString() };
  if (now - lastWrite > LAST_ONLINE_WRITE_THROTTLE_MS) {
    lastWrite = now;
    writeJson(LAST_ONLINE_KEY, state.lastOnlineAt);
  }
  if (wasOffline) {
    stopProbing();
    notify();
    reconnectListeners.forEach((l) => l());
  }
}

export function markOffline(): void {
  if (state.isOffline) return;
  state = { ...state, isOffline: true };
  notify();
  startProbing();
}

// Vérifie maintenant si le serveur répond (bouton « Réessayer », retour au premier plan).
export async function checkNow(): Promise<boolean> {
  if (probing) return !state.isOffline;
  probing = true;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS);
  try {
    const res = await fetch(`${API_BASE_URL}/health`, { signal: controller.signal });
    if (res.ok) {
      markOnline();
      return true;
    }
    markOffline();
    return false;
  } catch {
    markOffline();
    return false;
  } finally {
    clearTimeout(timer);
    probing = false;
  }
}

function startProbing() {
  if (probeTimer) return;
  probeTimer = setInterval(() => {
    checkNow();
  }, PROBE_INTERVAL_MS);
}

function stopProbing() {
  if (probeTimer) clearInterval(probeTimer);
  probeTimer = null;
}

// Au retour dans l'app, on revérifie tout de suite plutôt que d'attendre la prochaine sonde.
AppState.addEventListener('change', (next) => {
  if (next === 'active' && state.isOffline) checkNow();
});
