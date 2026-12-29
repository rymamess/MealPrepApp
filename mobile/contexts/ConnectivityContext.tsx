import React, { createContext, useCallback, useContext, useEffect, useRef, useState, useSyncExternalStore } from 'react';

import {
  ConnectivityState,
  checkNow,
  getConnectivityState,
  onReconnect,
  subscribeConnectivity,
} from '@/services/connectivity';
import { flushPendingChecks, getPendingChecks, onPendingChecksChanged } from '@/services/shoppingListOffline';

type ConnectivityContextValue = ConnectivityState & {
  // Modifications faites hors-ligne et pas encore envoyées (cases cochées de la liste de courses).
  pendingCount: number;
  retry: () => Promise<boolean>;
};

const ConnectivityContext = createContext<ConnectivityContextValue | undefined>(undefined);

export function ConnectivityProvider({ children }: { children: React.ReactNode }) {
  const state = useSyncExternalStore(subscribeConnectivity, getConnectivityState, getConnectivityState);
  const [pendingCount, setPendingCount] = useState(0);

  const refreshPending = useCallback(() => {
    getPendingChecks()
      .then((queue) => setPendingCount(queue.length))
      .catch(() => {});
  }, []);

  useEffect(() => {
    refreshPending();
    return onPendingChecksChanged(refreshPending);
  }, [refreshPending]);

  // Retour en ligne : envoyer d'abord les cases cochées en attente.
  useEffect(
    () =>
      onReconnect(() => {
        flushPendingChecks()
          .catch(() => {})
          .finally(refreshPending);
      }),
    [refreshPending]
  );

  const retry = useCallback(() => checkNow(), []);

  return <ConnectivityContext.Provider value={{ ...state, pendingCount, retry }}>{children}</ConnectivityContext.Provider>;
}

export function useConnectivity() {
  const ctx = useContext(ConnectivityContext);
  if (!ctx) throw new Error('useConnectivity must be used within ConnectivityProvider');
  return ctx;
}

// Exécute `callback` à chaque retour en ligne (rafraîchir un écran, par exemple).
export function useOnReconnect(callback: () => void) {
  const ref = useRef(callback);
  useEffect(() => {
    ref.current = callback;
  }, [callback]);
  useEffect(() => onReconnect(() => ref.current()), []);
}
