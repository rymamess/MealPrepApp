import { Platform } from 'react-native';

import { API_BASE_URL } from '@/constants/config';
import { apiFetch, authHeaders, LONG_TIMEOUT_MS } from '@/services/apiClient';

export type CustomReminder = {
  _id: string;
  text: string;
  repeat: 'daily' | 'weekly' | 'once';
  day?: number;
  date?: string; // 'YYYY-MM-DD'
  time: string;
  enabled: boolean;
};

export type NewReminder = Omit<CustomReminder, '_id' | 'enabled'>;

export type ReminderSettings = {
  defrostEnabled: boolean;
  defrostDay: number; // 0 = dimanche
  defrostTime: string; // 'HH:MM', heure locale
  shoppingEnabled: boolean;
  shoppingDay: number;
  shoppingTime: string;
  reminders: CustomReminder[];
};

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await apiFetch(
    `${API_BASE_URL}/notifications${path}`,
    { ...init, headers: { 'Content-Type': 'application/json', ...(await authHeaders()) } },
    LONG_TIMEOUT_MS
  );
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.error ?? 'Une erreur est survenue');
  return body;
}

export const fetchReminderConfig = (): Promise<{ publicKey: string; settings: ReminderSettings }> => request('/config');

export const saveReminderSettings = (patch: Partial<ReminderSettings>): Promise<ReminderSettings> =>
  request('/settings', {
    method: 'PUT',
    body: JSON.stringify({ ...patch, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone }),
  });

// Le fuseau est enregistré d'abord : « déjà passé » se juge à l'heure du téléphone.
export const addReminder = async (reminder: NewReminder): Promise<ReminderSettings> => {
  await saveReminderSettings({});
  return request('/reminders', { method: 'POST', body: JSON.stringify(reminder) });
};

export const setReminderEnabled = (id: string, enabled: boolean): Promise<ReminderSettings> =>
  request(`/reminders/${id}`, { method: 'PUT', body: JSON.stringify({ enabled }) });

export const deleteReminder = (id: string): Promise<ReminderSettings> => request(`/reminders/${id}`, { method: 'DELETE' });

export const sendTestNotification = (): Promise<{ sent: number }> => request('/test', { method: 'POST' });

// Web push uniquement. Sur iPhone, ces API n'existent que dans l'app ajoutée à l'écran d'accueil.
export const isPushSupported = () =>
  Platform.OS === 'web' &&
  typeof window !== 'undefined' &&
  'serviceWorker' in navigator &&
  'PushManager' in window &&
  'Notification' in window;

async function currentSubscription(): Promise<PushSubscription | null> {
  if (!isPushSupported()) return null;
  // getRegistration (et non `ready`) : ne reste pas en attente sans service worker (développement).
  const registration = await navigator.serviceWorker.getRegistration();
  return (await registration?.pushManager.getSubscription()) ?? null;
}

export const isSubscribed = async () => Notification.permission === 'granted' && Boolean(await currentSubscription());

function decodeKey(base64Url: string) {
  const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '='));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

// À appeler directement depuis un appui : iOS refuse la demande d'autorisation sinon.
export async function enablePush(publicKey: string): Promise<void> {
  if ((await Notification.requestPermission()) !== 'granted') {
    throw new Error('Notifications refusées. Autorise-les dans les réglages du téléphone.');
  }
  const registration = await navigator.serviceWorker.getRegistration();
  if (!registration) throw new Error("L'app n'est pas prête : ferme-la puis rouvre-la.");
  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: decodeKey(publicKey),
  });
  await request('/subscription', { method: 'POST', body: JSON.stringify(subscription) });
  await saveReminderSettings({});
}

export async function disablePush(): Promise<void> {
  const subscription = await currentSubscription();
  if (!subscription) return;
  await request('/subscription', { method: 'DELETE', body: JSON.stringify({ endpoint: subscription.endpoint }) }).catch(
    () => {}
  );
  await subscription.unsubscribe();
}
