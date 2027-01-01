import { API_BASE_URL } from '@/constants/config';
import { LONG_TIMEOUT_MS, apiFetch, authHeaders } from '@/services/apiClient';

export type AuthUser = {
  id: string;
  email: string;
  name?: string;
};

export type AuthResponse = {
  token: string;
  user: AuthUser;
};

export const registerRequest = async (email: string, password: string, name?: string): Promise<AuthResponse> => {
  const res = await apiFetch(`${API_BASE_URL}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, name }),
  }, LONG_TIMEOUT_MS);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Erreur lors de l'inscription");
  return data;
};

export const loginRequest = async (email: string, password: string): Promise<AuthResponse> => {
  const res = await apiFetch(`${API_BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  }, LONG_TIMEOUT_MS);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Erreur lors de la connexion');
  return data;
};

export const fetchMe = async (token: string): Promise<{ user: AuthUser }> => {
  const res = await apiFetch(`${API_BASE_URL}/auth/me`, {
    headers: { Authorization: `Bearer ${token}` },
  }, 20000);
  // Serveur indisponible ou en cours de réveil : ce n'est pas une session invalide. Le
  // TypeError est traité comme une erreur réseau par l'appelant (voir isNetworkError).
  if (res.status >= 500) throw new TypeError('Serveur indisponible');
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Session invalide');
  return data;
};

export const changePasswordRequest = async (currentPassword: string, newPassword: string): Promise<void> => {
  const res = await apiFetch(`${API_BASE_URL}/auth/change-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(await authHeaders()) },
    body: JSON.stringify({ currentPassword, newPassword }),
  }, LONG_TIMEOUT_MS);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && data.error === 'Current password is incorrect') {
      throw new Error('Le mot de passe actuel est incorrect');
    }
    throw new Error(data.error || 'Impossible de changer le mot de passe');
  }
};
