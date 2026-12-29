import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Alert } from '@/utils/alert';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { DateField } from '@/components/DateField';
import { ThemedView } from '@/components/themed-view';
import { Colors } from '@/constants/theme';
import { usePlanningPeriod } from '@/contexts/PlanningPeriodContext';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { isNetworkError } from '@/services/apiClient';
import { duplicateMealPlan, fetchMealPlan } from '@/services/mealPlanService';
import { getContrastTextColor } from '@/utils/color';
import { addDays, formatISODate, parseISODate } from '@/utils/week';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

const formatDate = (iso: string) =>
  parseISODate(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });

export default function DuplicatePeriodScreen() {
  const colorScheme = useColorScheme();
  const theme = Colors[colorScheme ?? 'light'];
  const contrastColor = getContrastTextColor(theme.tint);
  const router = useRouter();
  const { setPeriodStart, setPeriodEnd } = usePlanningPeriod();
  const { periodStart, periodEnd, count } = useLocalSearchParams<{
    periodStart: string;
    periodEnd: string;
    count?: string;
  }>();

  // Durée en jours de la période d'origine ; la copie garde la même durée.
  const lengthDays = useMemo(
    () => Math.round((parseISODate(periodEnd).getTime() - parseISODate(periodStart).getTime()) / MS_PER_DAY),
    [periodStart, periodEnd]
  );

  // Par défaut : la période qui suit immédiatement.
  const [targetStart, setTargetStart] = useState(() => formatISODate(addDays(parseISODate(periodEnd), 1)));
  const targetEnd = formatISODate(addDays(parseISODate(targetStart), lengthDays));

  const [existingCount, setExistingCount] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Prévient si la période visée contient déjà des repas (la copie s'y ajoute).
  useEffect(() => {
    let cancelled = false;
    fetchMealPlan(targetStart, targetEnd)
      .then((entries) => {
        if (!cancelled) setExistingCount(entries.length);
      })
      .catch(() => {
        if (!cancelled) setExistingCount(null);
      });
    return () => {
      cancelled = true;
    };
  }, [targetStart, targetEnd]);

  const sameAsSource = targetStart === periodStart;

  const handleSubmit = async () => {
    try {
      setSubmitting(true);
      const { created, skipped } = await duplicateMealPlan(periodStart, periodEnd, targetStart);
      // Bascule le planning sur la nouvelle période pour voir le résultat.
      setPeriodStart(targetStart);
      setPeriodEnd(targetEnd);
      router.back();
      if (skipped > 0) {
        Alert.alert('Planning dupliqué', `${created} repas copiés. ${skipped} ignoré(s) : recette supprimée.`);
      }
    } catch (err) {
      Alert.alert(
        'Erreur',
        isNetworkError(err)
          ? 'Pas de connexion : impossible de dupliquer pour le moment.'
          : err instanceof Error
            ? err.message
            : 'Impossible de dupliquer le planning'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ThemedView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={[styles.heading, { color: theme.text }]}>Copier cette période</Text>
        <Text style={{ color: `${theme.text}99` }}>
          {count ? `${count} repas` : 'Les repas'} du {formatDate(periodStart)} au {formatDate(periodEnd)} seront copiés
          vers la nouvelle période, avec les mêmes portions et les mêmes jours (décalés).
        </Text>

        <DateField label="Début de la nouvelle période" value={targetStart} onChange={(v) => v && setTargetStart(v)} />

        <View style={[styles.summary, { borderColor: theme.border, backgroundColor: theme.card }]}>
          <Text style={{ color: theme.text, fontWeight: '600' }}>
            Du {formatDate(targetStart)} au {formatDate(targetEnd)}
          </Text>
          {existingCount ? (
            <Text style={{ color: '#d64545', marginTop: 4 }}>
              Cette période contient déjà {existingCount} repas : la copie s&apos;ajoutera à eux.
            </Text>
          ) : null}
          {sameAsSource ? (
            <Text style={{ color: '#d64545', marginTop: 4 }}>Choisis une période différente de celle d&apos;origine.</Text>
          ) : null}
        </View>

        <Text style={{ color: `${theme.text}77`, fontSize: 12 }}>
          Les articles ajoutés à la main dans la liste de courses ne sont pas copiés.
        </Text>

        <Pressable
          style={[styles.submitButton, { backgroundColor: theme.tint, opacity: submitting || sameAsSource ? 0.6 : 1 }]}
          onPress={handleSubmit}
          disabled={submitting || sameAsSource}
        >
          {submitting ? (
            <ActivityIndicator color={contrastColor} />
          ) : (
            <Text style={[styles.submitLabel, { color: contrastColor }]}>Dupliquer</Text>
          )}
        </Pressable>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 24, gap: 20 },
  heading: { fontSize: 22, fontWeight: '700' },
  summary: { borderWidth: 1, borderRadius: 16, padding: 14 },
  submitButton: { borderRadius: 999, paddingVertical: 16, alignItems: 'center', marginTop: 8 },
  submitLabel: { fontWeight: '700', fontSize: 15, letterSpacing: 0.4, textTransform: 'uppercase' },
});
