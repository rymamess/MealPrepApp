import { API_BASE_URL } from '@/constants/config';
import { authHeaders } from '@/services/apiClient';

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
  const res = await fetch(`${API_BASE_URL}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, name }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Erreur lors de l'inscription");
  return data;
};

export const loginRequest = async (email: string, password: string): Promise<AuthResponse> => {
  const res = await fetch(`${API_BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Erreur lors de la connexion');
  return data;
};

export const fetchMe = async (token: string): Promise<{ user: AuthUser }> => {
  const res = await fetch(`${API_BASE_URL}/auth/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Session invalide');
  return data;
};

export const changePasswordRequest = async (currentPassword: string, newPassword: string): Promise<void> => {
  const res = await fetch(`${API_BASE_URL}/auth/change-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(await authHeaders()) },
    body: JSON.stringify({ currentPassword, newPassword }),
  });
  const data = await res.json();
  if (!res.ok) {
    if (res.status === 401 && data.error === 'Current password is incorrect') {
      throw new Error('Le mot de passe actuel est incorrect');
    }
    throw new Error(data.error || 'Impossible de changer le mot de passe');
  }
};

export const forgotPasswordRequest = async (email: string): Promise<void> => {
  const res = await fetch(`${API_BASE_URL}/auth/forgot-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  const data = await res.json();
  if (!res.ok) {
    if (res.status === 400) throw new Error('Adresse e-mail invalide');
    throw new Error(data.error || "Impossible d'envoyer le code");
  }
};

export const resetPasswordRequest = async (email: string, code: string, newPassword: string): Promise<void> => {
  const res = await fetch(`${API_BASE_URL}/auth/reset-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, code, newPassword }),
  });
  const data = await res.json();
  if (!res.ok) {
    switch (data.error) {
      case 'Invalid reset code':
        throw new Error('Code incorrect');
      case 'Reset code expired':
        throw new Error('Ce code a expiré, demande-en un nouveau');
      case 'Too many attempts, request a new code':
        throw new Error('Trop de tentatives, demande un nouveau code');
    }
    throw new Error(data.error || 'Impossible de réinitialiser le mot de passe');
  }
};
