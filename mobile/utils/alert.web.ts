// `Alert.alert` de React Native ne fait rien sur le web, et `window.confirm` ne gère pas les menus à
// plusieurs choix : les demandes sont mises en file ici et affichées par <AlertHost /> (components/).
import type { AlertButton } from 'react-native';

export type AlertRequest = { title: string; message?: string; buttons: AlertButton[] };

let queue: AlertRequest[] = [];
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

export const subscribeAlerts = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
export const currentAlert = (): AlertRequest | null => queue[0] ?? null;
export const closeAlert = () => {
  queue = queue.slice(1);
  notify();
};

export const Alert = {
  alert(title: string, message?: string, buttons?: AlertButton[]): void {
    queue = [...queue, { title, message, buttons: buttons?.length ? buttons : [{ text: 'OK' }] }];
    notify();
  },
};
