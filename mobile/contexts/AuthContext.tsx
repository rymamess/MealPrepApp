import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

import { isNetworkError } from '@/services/apiClient';
import { disablePush } from '@/services/pushService';
import { clearShoppingListOffline } from '@/services/shoppingListOffline';
import { readJson, removeKey, writeJson } from '@/services/offlineStorage';
import { AuthUser, fetchMe, loginRequest, registerRequest } from '@/services/authService';
import { clearToken, getToken, setToken as persistToken } from '@/services/tokenStorage';

type AuthContextValue = {
  user: AuthUser | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, name?: string) => Promise<void>;
  logout: () => Promise<void>;
};

const USER_CACHE_KEY = 'mealprep_cached_user';

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setTokenState] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const stored = await getToken();
      if (!stored) {
        setLoading(false);
        return;
      }

      // Démarrage instantané : on entre dans l'app avec la session enregistrée, sans attendre le
      // serveur (qui peut être en veille ou en panne). Elle est validée en arrière-plan.
      setTokenState(stored);
      setUser(await readJson<AuthUser>(USER_CACHE_KEY));
      setLoading(false);

      try {
        const { user: me } = await fetchMe(stored);
        setUser(me);
        writeJson(USER_CACHE_KEY, me);
      } catch (err) {
        // Hors-ligne ou serveur en veille : on reste connecté (la bannière globale prend le relais).
        if (isNetworkError(err)) return;
        // Jeton expiré ou invalide : déconnexion.
        await clearToken();
        await removeKey(USER_CACHE_KEY);
        await clearShoppingListOffline();
        setTokenState(null);
        setUser(null);
      }
    })();
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const { token: newToken, user: newUser } = await loginRequest(email, password);
    await persistToken(newToken);
    setTokenState(newToken);
    setUser(newUser);
  }, []);

  const register = useCallback(async (email: string, password: string, name?: string) => {
    const { token: newToken, user: newUser } = await registerRequest(email, password, name);
    await persistToken(newToken);
    setTokenState(newToken);
    setUser(newUser);
  }, []);

  const logout = useCallback(async () => {
    // Avant d'effacer le jeton : ce téléphone ne doit plus recevoir les rappels de ce compte.
    await disablePush().catch(() => {});
    await clearToken();
    await removeKey(USER_CACHE_KEY);
    await clearShoppingListOffline();
    setTokenState(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, token, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
