import React, { useCallback, useState } from 'react';
import { Platform, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';

import { SelectField } from '@/components/SelectField';
import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import {
  disablePush,
  enablePush,
  fetchReminderConfig,
  isPushSupported,
  isSubscribed,
  ReminderSettings,
  saveReminderSettings,
  sendTestNotification,
} from '@/services/pushService';
import { Alert } from '@/utils/alert';
import { getContrastTextColor } from '@/utils/color';

const DAYS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
const DAY_OPTIONS = [1, 2, 3, 4, 5, 6, 0].map((d) => ({ label: DAYS[d], value: String(d) }));
const TIME_OPTIONS = Array.from({ length: 33 }, (_, i) => {
  const minutes = 6 * 60 + i * 30; // de 6 h à 22 h
  const value = `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${minutes % 60 ? '30' : '00'}`;
  return { label: value, value };
});

const message = (err: unknown) => (err instanceof Error ? err.message : 'Une erreur est survenue');

/** Carte « Rappels » du profil. Web uniquement (notifications push). */
export function ReminderSettingsCard() {
  const theme = Colors[useColorScheme() ?? 'light'];
  const [config, setConfig] = useState<{ publicKey: string; settings: ReminderSettings } | null>(null);
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const supported = isPushSupported();

  useFocusEffect(
    useCallback(() => {
      if (!supported) return;
      // La clé est chargée d'avance : l'activation doit suivre immédiatement l'appui.
      Promise.all([fetchReminderConfig(), isSubscribed()])
        .then(([loaded, active]) => {
          setConfig(loaded);
          setSubscribed(active);
          setError(null);
        })
        .catch((err) => setError(message(err)));
    }, [supported])
  );

  if (Platform.OS !== 'web') return null;

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    try {
      await action();
    } catch (err) {
      Alert.alert('Rappels', message(err));
    } finally {
      setBusy(false);
    }
  };

  const update = (patch: Partial<ReminderSettings>) =>
    run(async () => {
      const settings = await saveReminderSettings(patch);
      setConfig((c) => c && { ...c, settings });
    });

  const button = (label: string, onPress: () => void, primary: boolean) => (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={busy}
      style={[
        styles.button,
        { borderColor: primary ? theme.tint : theme.border, opacity: busy ? 0.6 : 1 },
        primary && { backgroundColor: theme.tint },
      ]}
    >
      <Text style={[styles.buttonLabel, { color: primary ? getContrastTextColor(theme.tint) : theme.text }]}>{label}</Text>
    </Pressable>
  );

  const note = (text: string) => <Text style={[styles.note, { color: theme.text }]}>{text}</Text>;
  const settings = config?.settings;

  return (
    <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <Text style={[styles.label, { color: `${theme.text}99` }]}>Rappels</Text>
      {!supported ? (
        note("Pour recevoir des notifications, ajoute l'app à l'écran d'accueil puis ouvre-la depuis son icône.")
      ) : error || !config || !settings ? (
        note(error ?? 'Chargement…')
      ) : !subscribed ? (
        <>
          {note('Décongélation et courses : reçois un rappel sur ce téléphone.')}
          {button(
            'Activer les notifications',
            () =>
              run(async () => {
                await enablePush(config.publicKey);
                setSubscribed(true);
              }),
            true
          )}
        </>
      ) : (
        <>
          <View style={styles.row}>
            <Text style={[styles.rowLabel, { color: theme.text }]}>Décongélation</Text>
            <Switch value={settings.defrostEnabled} onValueChange={(v) => update({ defrostEnabled: v })} disabled={busy} />
          </View>
          {settings.defrostEnabled ? (
            <View style={styles.selects}>
              <View style={styles.select}>
                <SelectField
                  value={String(settings.defrostDay)}
                  options={DAY_OPTIONS}
                  onChange={(v) => update({ defrostDay: Number(v) })}
                />
              </View>
              <View style={styles.select}>
                <SelectField value={settings.defrostTime} options={TIME_OPTIONS} onChange={(v) => update({ defrostTime: v })} />
              </View>
            </View>
          ) : null}
          <View style={styles.row}>
            <Text style={[styles.rowLabel, { color: theme.text }]}>Courses</Text>
            <Switch value={settings.shoppingEnabled} onValueChange={(v) => update({ shoppingEnabled: v })} disabled={busy} />
          </View>
          {settings.shoppingEnabled ? (
            <View style={styles.selects}>
              <View style={styles.select}>
                <SelectField
                  value={String(settings.shoppingDay)}
                  options={DAY_OPTIONS}
                  onChange={(v) => update({ shoppingDay: Number(v) })}
                />
              </View>
              <View style={styles.select}>
                <SelectField value={settings.shoppingTime} options={TIME_OPTIONS} onChange={(v) => update({ shoppingTime: v })} />
              </View>
            </View>
          ) : null}
          {button(
            'Envoyer une notification test',
            () =>
              run(async () => {
                const { sent } = await sendTestNotification();
                if (!sent) throw new Error("L'envoi a échoué : désactive puis réactive les notifications.");
              }),
            false
          )}
          {button(
            'Désactiver sur ce téléphone',
            () =>
              run(async () => {
                await disablePush();
                setSubscribed(false);
              }),
            false
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 22, borderRadius: 24, borderWidth: StyleSheet.hairlineWidth, gap: 10 },
  label: { fontSize: 13, textTransform: 'uppercase', letterSpacing: 0.6, fontWeight: '600' },
  note: { fontSize: 15, opacity: 0.8 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  rowLabel: { flex: 1, fontSize: 15, fontWeight: '600' },
  selects: { flexDirection: 'row', gap: 10 },
  select: { flex: 1 },
  button: { borderWidth: 1, borderRadius: 999, paddingVertical: 12, alignItems: 'center' },
  buttonLabel: { fontSize: 14, fontWeight: '600' },
});
