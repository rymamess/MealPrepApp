import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { ReminderSettingsCard } from '@/components/ReminderSettingsCard';
import { ThemedView } from '@/components/themed-view';
import { Colors } from '@/constants/theme';
import { useAuth } from '@/contexts/AuthContext';
import { usePlanningPeriod } from '@/contexts/PlanningPeriodContext';
import { useTemperatureUnit } from '@/contexts/TemperatureUnitContext';
import { MAX_PERIOD_LENGTH_DAYS, MIN_PERIOD_LENGTH_DAYS } from '@/services/planningPeriodStorage';
import { useColorScheme } from '@/hooks/use-color-scheme';

const formatLength = (days: number) =>
  days % 7 === 0 ? (days === 7 ? '1 semaine' : `${days / 7} semaines`) : `${days} jour${days > 1 ? 's' : ''}`;

export default function ProfileScreen() {
  const colorScheme = useColorScheme();
  const theme = Colors[colorScheme ?? 'light'];
  const { user, logout } = useAuth();
  const router = useRouter();
  const { defaultLengthDays, setDefaultLengthDays } = usePlanningPeriod();
  const { unit: temperatureUnit, setUnit: setTemperatureUnit } = useTemperatureUnit();
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    await logout();
    // Le RootNavigator réagit au changement de `token` et bascule vers l'écran de connexion.
  };

  return (
    <ThemedView safeTop style={styles.screen}>
      <ScrollView contentContainerStyle={styles.container}>
      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Text style={[styles.label, { color: `${theme.text}99` }]}>Connecté en tant que</Text>
        <Text style={[styles.email, { color: theme.text }]}>{user?.email}</Text>
        {user?.name ? <Text style={[styles.name, { color: theme.text }]}>{user.name}</Text> : null}
      </View>

      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Text style={[styles.label, { color: `${theme.text}99` }]}>Durée par défaut d&apos;une période</Text>
        <View style={styles.stepperRow}>
          <Pressable
            style={[styles.stepperButton, { borderColor: theme.border }]}
            onPress={() => setDefaultLengthDays(defaultLengthDays - 1)}
            disabled={defaultLengthDays <= MIN_PERIOD_LENGTH_DAYS}
            accessibilityLabel="Réduire la durée"
          >
            <Text style={[styles.stepperSymbol, { color: theme.tint }]}>−</Text>
          </Pressable>
          <Text style={[styles.email, { color: theme.text }]}>{formatLength(defaultLengthDays)}</Text>
          <Pressable
            style={[styles.stepperButton, { borderColor: theme.border }]}
            onPress={() => setDefaultLengthDays(defaultLengthDays + 1)}
            disabled={defaultLengthDays >= MAX_PERIOD_LENGTH_DAYS}
            accessibilityLabel="Augmenter la durée"
          >
            <Text style={[styles.stepperSymbol, { color: theme.tint }]}>+</Text>
          </Pressable>
        </View>
        <View style={styles.presetRow}>
          {[3, 7, 14, 30].map((days) => (
            <Pressable
              key={days}
              style={[
                styles.presetChip,
                { borderColor: days === defaultLengthDays ? theme.tint : theme.border },
                days === defaultLengthDays && { backgroundColor: `${theme.tint}22` },
              ]}
              onPress={() => setDefaultLengthDays(days)}
            >
              <Text style={{ color: days === defaultLengthDays ? theme.tint : theme.text, fontWeight: '600' }}>
                {formatLength(days)}
              </Text>
            </Pressable>
          ))}
        </View>
        <Text style={[styles.name, { color: theme.text }]}>
          Sert au planning et à la liste de courses. Tu peux toujours modifier les dates d&apos;une période.
        </Text>
      </View>

      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Text style={[styles.label, { color: `${theme.text}99` }]}>Unité de température</Text>
        <View style={styles.presetRow}>
          {(['C', 'F'] as const).map((value) => {
            const active = value === temperatureUnit;
            return (
              <Pressable
                key={value}
                style={[
                  styles.presetChip,
                  { borderColor: active ? theme.tint : theme.border },
                  active && { backgroundColor: `${theme.tint}22` },
                ]}
                onPress={() => setTemperatureUnit(value)}
              >
                <Text style={{ color: active ? theme.tint : theme.text, fontWeight: '600' }}>
                  {value === 'C' ? 'Celsius (°C)' : 'Fahrenheit (°F)'}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={[styles.name, { color: theme.text }]}>
          Affichage et saisie de la température de cuisson. Les recettes restent enregistrées en °C.
        </Text>
      </View>

      <ReminderSettingsCard />

      <Pressable
        style={[styles.preferencesButton, { borderColor: theme.border }]}
        onPress={() => router.push('/preferences')}
      >
        <Text style={[styles.preferencesLabel, { color: theme.text }]}>Mes ingrédients & magasins</Text>
      </Pressable>

      <Pressable
        style={[styles.preferencesButton, { borderColor: theme.border }]}
        onPress={() => router.push('/change-password')}
      >
        <Text style={[styles.preferencesLabel, { color: theme.text }]}>Changer le mot de passe</Text>
      </Pressable>

      <Pressable
        style={[styles.logoutButton, { borderColor: theme.border, opacity: loggingOut ? 0.6 : 1 }]}
        onPress={handleLogout}
        disabled={loggingOut}
      >
        <Text style={styles.logoutLabel}>{loggingOut ? 'Déconnexion…' : 'Se déconnecter'}</Text>
      </Pressable>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  stepperRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stepperButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperSymbol: { fontSize: 24, fontWeight: '600' },
  presetRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  presetChip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  screen: { flex: 1 },
  container: {
    padding: 24,
    gap: 20,
  },
  card: {
    padding: 22,
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 6,
  },
  label: {
    fontSize: 13,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    fontWeight: '600',
  },
  email: {
    fontSize: 20,
    fontWeight: '700',
  },
  name: {
    fontSize: 15,
    opacity: 0.8,
  },
  preferencesButton: {
    borderWidth: 1,
    borderRadius: 999,
    paddingVertical: 14,
    alignItems: 'center',
  },
  preferencesLabel: {
    fontSize: 15,
    fontWeight: '600',
  },
  logoutButton: {
    borderWidth: 1,
    borderRadius: 999,
    paddingVertical: 14,
    alignItems: 'center',
    backgroundColor: '#ff6b6b1a',
  },
  logoutLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: '#d64545',
  },
});
