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
// par opposition à une réponse HTTP d'erreur du serveur. fetch rejette avec un TypeError dans
// le premier cas ; l'abandon par timeout donne une AbortError.
export function isNetworkError(err: unknown): boolean {
  if (err instanceof TypeError) return true;
  return typeof err === 'object' && err !== null && (err as { name?: string }).name === 'AbortError';
}
