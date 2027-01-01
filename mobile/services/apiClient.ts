import { markOffline, markOnline, isOffline } from '@/services/connectivity';
import { getToken } from '@/services/tokenStorage';

export async function authHeaders(): Promise<Record<string, string>> {
  const token = await getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

const DEFAULT_TIMEOUT_MS = 10000;

// fetch avec délai maximum : sur un réseau très faible (supermarché), mieux vaut basculer
// rapidement sur les données locales que d'attendre indéfiniment.
export async function fetchWithTimeout(
  input: string,
  init?: RequestInit,
  timeoutMs: number = DEFAULT_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

// Erreur levée par apiFetch quand le serveur est injoignable : le message est déjà prêt à afficher
// (les écrans font `err.message`), et isNetworkError la reconnaît.
export class OfflineError extends Error {
  constructor(message = 'Pas de connexion : réessaie une fois en ligne.') {
    super(message);
    this.name = 'OfflineError';
  }
}

// Vrai quand la requête n'a pas pu aboutir (pas de réseau, serveur injoignable, délai dépassé),
// par opposition à une réponse HTTP d'erreur du serveur. Selon l'implémentation de fetch
// (RN classique, expo/fetch, web), l'erreur n'a pas la même forme : TypeError « Network request
// failed », « fetch failed: The Internet connection appears to be offline », « Failed to fetch »,
// AbortError pour notre timeout… On reconnaît donc le type, le nom et le message.
const NETWORK_ERROR_PATTERN =
  /network request failed|fetch failed|failed to fetch|internet connection|offline|network connection was lost|timed out|could not connect|unable to resolve host|econn|enotfound|load failed|aborted|hors-ligne|pas de connexion/i;

export function isNetworkError(err: unknown): boolean {
  if (err instanceof TypeError || err instanceof OfflineError) return true;
  if (typeof err !== 'object' || err === null) return false;
  const { name, message } = err as { name?: string; message?: string };
  return name === 'AbortError' || NETWORK_ERROR_PATTERN.test(message ?? '');
}

const FAST_TIMEOUT_MS = 3000;
// Les écritures lourdes (photos en base64) et les appels qui réveillent un serveur en veille
// (connexion) demandent plus de temps.
export const LONG_TIMEOUT_MS = 60000;

// Point d'entrée réseau unique de l'app : applique un délai maximum (court quand on sait déjà
// que le serveur ne répond pas, pour échouer vite) et tient à jour l'état hors-ligne global.
export async function apiFetch(input: string, init?: RequestInit, timeoutMs?: number): Promise<Response> {
  // Hors-ligne connu : on échoue vite quelle que soit la requête ; la sonde de connectivité
  // (services/connectivity.ts) nous remet en ligne dès que le serveur répond.
  const timeout = isOffline() ? FAST_TIMEOUT_MS : (timeoutMs ?? DEFAULT_TIMEOUT_MS);
  try {
    const res = await fetchWithTimeout(input, init, timeout);
    // Pendant son réveil ou une panne, Render/Cloudflare répondent par une page HTML (ou 502/503/504/52x),
    // jamais par du JSON : notre API ne renvoie que du JSON, donc c'est « serveur indisponible ».
    const contentType = res.headers.get('content-type') ?? '';
    const gatewayError = res.status === 502 || res.status === 503 || res.status === 504 || (res.status >= 520 && res.status <= 526);
    if (gatewayError || contentType.includes('text/html')) {
      markOffline();
      throw new OfflineError();
    }
    markOnline();
    return res;
  } catch (err) {
    if (err instanceof OfflineError) throw err;
    if (isNetworkError(err)) {
      markOffline();
      throw new OfflineError();
    }
    throw err;
  }
}
