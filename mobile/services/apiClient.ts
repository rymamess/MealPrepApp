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

// Vrai quand la requête n'a pas pu aboutir (pas de réseau, serveur injoignable, délai dépassé),
// par opposition à une réponse HTTP d'erreur du serveur. Selon l'implémentation de fetch
// (RN classique, expo/fetch, web), l'erreur n'a pas la même forme : TypeError « Network request
// failed », « fetch failed: The Internet connection appears to be offline », « Failed to fetch »,
// AbortError pour notre timeout… On reconnaît donc le type, le nom et le message.
const NETWORK_ERROR_PATTERN =
  /network request failed|fetch failed|failed to fetch|internet connection|offline|network connection was lost|timed out|could not connect|unable to resolve host|econn|enotfound|load failed|aborted|hors-ligne/i;

export function isNetworkError(err: unknown): boolean {
  if (err instanceof TypeError) return true;
  if (typeof err !== 'object' || err === null) return false;
  const { name, message } = err as { name?: string; message?: string };
  return name === 'AbortError' || NETWORK_ERROR_PATTERN.test(message ?? '');
}
