import React, { useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { DateField } from '@/components/DateField';
import { SelectField } from '@/components/SelectField';
import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { addReminder, CustomReminder, deleteReminder, ReminderSettings, setReminderEnabled } from '@/services/pushService';
import { Alert } from '@/utils/alert';
import { getContrastTextColor } from '@/utils/color';
import { formatISODate, parseISODate } from '@/utils/week';

const DAYS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
export const DAY_OPTIONS = [1, 2, 3, 4, 5, 6, 0].map((d) => ({ label: DAYS[d], value: String(d) }));
export const TIME_OPTIONS = Array.from({ length: 33 }, (_, i) => {
  const minutes = 6 * 60 + i * 30; // de 6 h à 22 h
  const value = `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${minutes % 60 ? '30' : '00'}`;
  return { label: value, value };
});
const REPEAT_OPTIONS: { label: string; value: CustomReminder['repeat'] }[] = [
  { label: 'Chaque semaine', value: 'weekly' },
  { label: 'Chaque jour', value: 'daily' },
  { label: 'Une seule fois', value: 'once' },
];

const describe = ({ repeat, day, date, time }: CustomReminder) => {
  if (repeat === 'daily') return `Chaque jour à ${time}`;
  if (repeat === 'weekly') return `Chaque ${DAYS[day ?? 0].toLowerCase()} à ${time}`;
  return `Le ${date ? parseISODate(date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }) : ''} à ${time}`;
};

/** Rappels écrits par l'utilisateur, dans la carte « Rappels » du profil. */
export function CustomReminders({
  reminders,
  onChange,
}: {
  reminders: CustomReminder[];
  onChange: (settings: ReminderSettings) => void;
}) {
  const theme = Colors[useColorScheme() ?? 'light'];
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState('');
  const [repeat, setRepeat] = useState<CustomReminder['repeat']>('weekly');
  const [day, setDay] = useState(1);
  const [date, setDate] = useState<string | null>(null);
  const [time, setTime] = useState('12:00');

  const run = async (action: () => Promise<ReminderSettings>, done?: () => void) => {
    setBusy(true);
    try {
      onChange(await action());
      done?.();
    } catch (err) {
      Alert.alert('Rappels', err instanceof Error ? err.message : 'Une erreur est survenue');
    } finally {
      setBusy(false);
    }
  };

  const handleAdd = () =>
    run(
      () =>
        addReminder({
          text,
          repeat,
          time,
          day: repeat === 'weekly' ? day : undefined,
          date: repeat === 'once' ? (date ?? formatISODate(new Date())) : undefined,
        }),
      () => {
        setText('');
        setAdding(false);
      }
    );

  const handleDelete = (reminder: CustomReminder) =>
    Alert.alert('Supprimer ce rappel', reminder.text, [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: () => run(() => deleteReminder(reminder._id)) },
    ]);

  return (
    <View style={styles.section}>
      <Text style={[styles.title, { color: theme.text }]}>Mes rappels</Text>

      {reminders.map((reminder) => (
        <View key={reminder._id} style={[styles.item, { borderColor: theme.border }]}>
          <View style={styles.info}>
            <Text style={[styles.text, { color: theme.text }]}>{reminder.text}</Text>
            <Text style={[styles.meta, { color: `${theme.text}99` }]}>{describe(reminder)}</Text>
            <Pressable onPress={() => handleDelete(reminder)} hitSlop={8} disabled={busy}>
              <Text style={styles.remove}>Supprimer</Text>
            </Pressable>
          </View>
          <Switch
            value={reminder.enabled}
            onValueChange={(v) => run(() => setReminderEnabled(reminder._id, v))}
            disabled={busy}
          />
        </View>
      ))}

      {adding ? (
        <View style={[styles.form, { borderColor: theme.tint }]}>
          <TextInput
            style={[styles.input, { borderColor: theme.border, color: theme.text }]}
            placeholder="Ex. : faire tremper les pois chiches"
            placeholderTextColor={`${theme.text}55`}
            value={text}
            onChangeText={setText}
            maxLength={150}
          />
          <SelectField value={repeat} options={REPEAT_OPTIONS} onChange={setRepeat} />
          {repeat === 'weekly' ? (
            <SelectField value={String(day)} options={DAY_OPTIONS} onChange={(v) => setDay(Number(v))} />
          ) : null}
          {repeat === 'once' ? (
            <DateField label="Date" value={date ?? formatISODate(new Date())} onChange={setDate} />
          ) : null}
          <SelectField value={time} options={TIME_OPTIONS} onChange={setTime} />
          <Pressable
            accessibilityRole="button"
            onPress={handleAdd}
            disabled={busy || !text.trim()}
            style={[styles.button, { backgroundColor: theme.tint, borderColor: theme.tint, opacity: busy || !text.trim() ? 0.5 : 1 }]}
          >
            <Text style={[styles.buttonLabel, { color: getContrastTextColor(theme.tint) }]}>Enregistrer</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => setAdding(false)} style={[styles.button, { borderColor: theme.border }]}>
            <Text style={[styles.buttonLabel, { color: theme.text }]}>Annuler</Text>
          </Pressable>
        </View>
      ) : (
        <Pressable accessibilityRole="button" onPress={() => setAdding(true)} style={[styles.button, { borderColor: theme.border }]}>
          <Text style={[styles.buttonLabel, { color: theme.tint }]}>+ Ajouter un rappel</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 10, marginTop: 6 },
  title: { fontSize: 15, fontWeight: '600' },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 10 },
  info: { flex: 1, gap: 2 },
  text: { fontSize: 15 },
  meta: { fontSize: 12 },
  remove: { fontSize: 13, fontWeight: '600', color: '#d64545' },
  form: { borderWidth: 1, borderRadius: 16, padding: 12, gap: 10 },
  input: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10, fontSize: 16 },
  button: { borderWidth: 1, borderRadius: 999, paddingVertical: 12, alignItems: 'center' },
  buttonLabel: { fontSize: 14, fontWeight: '600' },
});
