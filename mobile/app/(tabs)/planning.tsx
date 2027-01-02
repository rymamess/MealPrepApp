import React, { useCallback, useMemo } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Alert } from '@/utils/alert';
import { useFocusEffect, useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { PeriodPicker } from '@/components/PeriodPicker';
import { ThemedView } from '@/components/themed-view';
import { Colors } from '@/constants/theme';
import { useConnectivity } from '@/contexts/ConnectivityContext';
import { usePlanningPeriod } from '@/contexts/PlanningPeriodContext';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useMealCollection } from '@/hooks/useMealCollection';
import { isNetworkError } from '@/services/apiClient';
import { deleteMealPlanEntry, fetchMealPlan, resetMealPlanPeriod, updateMealPlanEntry } from '@/services/mealPlanService';
import { MealPlanEntry, MealType } from '@/types/MealPlan';
import { addDays, formatDayLabel, formatISODate, parseISODate } from '@/utils/week';

const MEAL_TYPES: { value: MealType; label: string }[] = [
  { value: 'Breakfast', label: 'Déjeuner' },
  { value: 'Snack', label: 'Collation' },
  { value: 'Lunch', label: 'Dîner' },
  { value: 'Dinner', label: 'Souper' },
  { value: 'Dessert', label: 'Dessert' },
];

const hasFrozenItems = (entry: MealPlanEntry) => {
  const recipe = entry.itemId;
  if (!recipe || typeof recipe !== 'object') return false;
  return [...(recipe.ingredients ?? []), ...(recipe.spices ?? [])].some(
    (i) => i.category === 'Meat' || i.category === 'Seafood'
  );
};

export default function PlanningScreen() {
  const colorScheme = useColorScheme();
  const theme = Colors[colorScheme ?? 'light'];
  const router = useRouter();
  const { isOffline } = useConnectivity();
  const { periodStart, periodEnd, setPeriodStart, setPeriodEnd } = usePlanningPeriod();

  const fetcher = useCallback(() => fetchMealPlan(periodStart, periodEnd), [periodStart, periodEnd]);
  const { data, loading, error, refresh, retry, setData } = useMealCollection<MealPlanEntry>(fetcher, {
    cacheKey: `planning:${periodStart}|${periodEnd}`,
  });

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh])
  );

  const groupedByMealType = useMemo(() => {
    const groups = new Map<MealType, MealPlanEntry[]>();
    for (const { value } of MEAL_TYPES) groups.set(value, []);
    for (const entry of data) {
      groups.get(entry.mealType)?.push(entry);
    }
    return groups;
  }, [data]);

  const handleAdd = (mealType: MealType) => {
    router.push({
      pathname: '/planning/pick-recipe',
      params: { mealType, periodStart, periodEnd },
    });
  };

  const handleRemove = (entry: MealPlanEntry) => {
    Alert.alert('Retirer du planning', 'Retirer cette recette du planning ?', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Retirer',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteMealPlanEntry(entry._id);
            refresh();
          } catch (err) {
            Alert.alert(
              'Erreur',
              isNetworkError(err)
                ? 'Pas de connexion : impossible de retirer cette recette pour le moment.'
                : err instanceof Error
                  ? err.message
                  : 'Impossible de retirer cette recette'
            );
          }
        },
      },
    ]);
  };

  const handleReset = () => {
    const n = data.length;
    Alert.alert(
      'Réinitialiser la période',
      `Retirer les ${n} repas de cette période (du ${parseISODate(periodStart).toLocaleDateString('fr-FR')} au ${parseISODate(periodEnd).toLocaleDateString('fr-FR')}) ? Cette action est irréversible.`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Tout retirer',
          style: 'destructive',
          onPress: async () => {
            try {
              await resetMealPlanPeriod(periodStart, periodEnd);
              refresh();
            } catch (err) {
              Alert.alert(
                'Erreur',
                isNetworkError(err)
                  ? 'Pas de connexion : impossible de réinitialiser pour le moment.'
                  : err instanceof Error
                    ? err.message
                    : 'Impossible de réinitialiser cette période'
              );
            }
          },
        },
      ]
    );
  };

  const handleDuplicate = () => {
    router.push({
      pathname: '/planning/duplicate',
      params: { periodStart, periodEnd, count: String(data.length) },
    });
  };

  const handleOpen = (entry: MealPlanEntry) => {
    const recipe = entry.itemId;
    if (!recipe || typeof recipe !== 'object') return;
    if (entry.itemType === 'UserMeal') {
      router.push({ pathname: '/userMeals/[id]', params: { id: recipe._id } });
    } else {
      router.push({ pathname: '/meals/[id]', params: { id: recipe._id } });
    }
  };

  // Prochaine période : elle commence le lendemain de la fin de la période courante et garde sa durée.
  const nextPeriod = useMemo(() => {
    const start = parseISODate(periodStart);
    const end = parseISODate(periodEnd);
    const lengthDays = Math.round((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000)) + 1;
    const nextStart = addDays(end, 1);
    return { start: formatISODate(nextStart), end: formatISODate(addDays(nextStart, lengthDays - 1)), lengthDays };
  }, [periodStart, periodEnd]);

  // Déplace le repas dans la prochaine période (portions et type inchangés). Un jour prévu est
  // décalé du même nombre de jours que la période.
  const handleMoveToNext = async (entry: MealPlanEntry) => {
    try {
      await updateMealPlanEntry(entry._id, {
        periodStart: nextPeriod.start,
        periodEnd: nextPeriod.end,
        plannedDay: entry.plannedDay
          ? formatISODate(addDays(parseISODate(entry.plannedDay), nextPeriod.lengthDays))
          : null,
      });
      refresh();
    } catch (err) {
      Alert.alert(
        'Erreur',
        isNetworkError(err)
          ? 'Pas de connexion : impossible de déplacer ce repas pour le moment.'
          : err instanceof Error
            ? err.message
            : 'Impossible de déplacer ce repas'
      );
    }
  };

  const toggleFresh = async (entry: MealPlanEntry) => {
    try {
      await updateMealPlanEntry(entry._id, { fresh: !entry.fresh });
      refresh();
    } catch (err) {
      Alert.alert(
        'Erreur',
        isNetworkError(err)
          ? 'Pas de connexion : impossible de modifier ce repas pour le moment.'
          : err instanceof Error
            ? err.message
            : 'Impossible de modifier ce repas'
      );
    }
  };

  // La coche change tout de suite à l'écran ; elle est annulée si l'enregistrement échoue.
  const toggleDone = async (entry: MealPlanEntry) => {
    const setDone = (done: boolean) =>
      setData((prev) => prev.map((e) => (e._id === entry._id ? { ...e, done } : e)));
    setDone(!entry.done);
    try {
      await updateMealPlanEntry(entry._id, { done: !entry.done });
      refresh();
    } catch (err) {
      setDone(Boolean(entry.done));
      Alert.alert(
        'Erreur',
        isNetworkError(err)
          ? 'Pas de connexion : impossible de cocher ce repas pour le moment.'
          : err instanceof Error
            ? err.message
            : 'Impossible de cocher ce repas'
      );
    }
  };

  const openEntryMenu = (entry: MealPlanEntry) => {
    const recipe = entry.itemId;
    const name = recipe && typeof recipe === 'object' ? recipe.name : 'Recette supprimée';
    const fmt = (iso: string) => parseISODate(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
    Alert.alert(name, undefined, [
      {
        text: `Déplacer à la période suivante (${fmt(nextPeriod.start)} – ${fmt(nextPeriod.end)})`,
        onPress: () => handleMoveToNext(entry),
      },
      { text: 'Modifier', onPress: () => handleEdit(entry) },
      ...(hasFrozenItems(entry)
        ? [
            {
              text: entry.fresh ? 'Finalement congelé : me rappeler' : 'Frais cette fois : pas de rappel',
              onPress: () => toggleFresh(entry),
            },
          ]
        : []),
      { text: 'Retirer', style: 'destructive', onPress: () => handleRemove(entry) },
      { text: 'Annuler', style: 'cancel' },
    ]);
  };

  const handleEdit = (entry: MealPlanEntry) => {
    router.push({
      pathname: '/planning/configure-entry',
      params: {
        editId: entry._id,
        itemType: entry.itemType,
        itemId: typeof entry.itemId === 'string' ? entry.itemId : entry.itemId._id,
        mealType: entry.mealType,
        servings: String(entry.servings),
        // Le serveur renvoie des ISO complets ("...T00:00:00.000Z") ; on ne garde
        // que la partie date pour rester au format 'YYYY-MM-DD' attendu par DateField
        // et par le payload de createMealPlanEntry/updateMealPlanEntry.
        periodStart: entry.periodStart.slice(0, 10),
        periodEnd: entry.periodEnd.slice(0, 10),
        plannedDay: entry.plannedDay ? entry.plannedDay.slice(0, 10) : '',
      },
    });
  };

  return (
    <ThemedView safeTop style={styles.container}>
      <PeriodPicker
        periodStart={periodStart}
        periodEnd={periodEnd}
        onChangeStart={setPeriodStart}
        onChangeEnd={setPeriodEnd}
      />

      {loading ? (
        <ActivityIndicator size="large" color={theme.tint} style={styles.feedback} />
      ) : error ? (
        <View style={styles.feedback}>
          <Text style={{ color: theme.text }}>{error}</Text>
          <Pressable onPress={retry}>
            <Text style={{ color: theme.tint, marginTop: 8 }}>Réessayer</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.groups}>
          {data.length > 0 && !isOffline ? (
            <View style={styles.periodActions}>
              <Pressable onPress={handleReset} hitSlop={8} style={styles.periodAction}>
                <MaterialCommunityIcons name="delete-sweep-outline" size={18} color="#d64545" />
                <Text style={[styles.actionLabel, { color: '#d64545' }]}>Réinitialiser</Text>
              </Pressable>
              <Pressable onPress={handleDuplicate} hitSlop={8} style={styles.periodAction}>
                <MaterialCommunityIcons name="content-copy" size={16} color={theme.tint} />
                <Text style={[styles.actionLabel, { color: theme.tint }]}>Dupliquer</Text>
              </Pressable>
            </View>
          ) : null}
          {MEAL_TYPES.map(({ value, label }) => {
            const entries = groupedByMealType.get(value) ?? [];
            return (
              <View key={value} style={[styles.groupCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
                <View style={styles.groupHeader}>
                  <Text style={[styles.groupLabel, { color: theme.text }]}>{label}</Text>
                  <Pressable onPress={() => handleAdd(value)} hitSlop={8}>
                    <Text style={[styles.addLabel, { color: theme.tint }]}>+ Ajouter</Text>
                  </Pressable>
                </View>

                {entries.length === 0 ? (
                  <Text style={[styles.emptyText, { color: `${theme.text}80` }]}>Rien de prévu.</Text>
                ) : (
                  entries.map((entry) => {
                    const recipe = entry.itemId;
                    const recipeName = recipe && typeof recipe === 'object' ? recipe.name : null;
                    return (
                      <Pressable
                        key={entry._id}
                        style={[styles.entryRow, { borderColor: theme.border }]}
                        onLongPress={() => openEntryMenu(entry)}
                        delayLongPress={350}
                      >
                        <Pressable
                          onPress={() => toggleDone(entry)}
                          hitSlop={10}
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked: Boolean(entry.done) }}
                          accessibilityLabel={`Marquer ${recipeName ?? 'ce repas'} comme fait`}
                        >
                          <MaterialCommunityIcons
                            name={entry.done ? 'checkbox-marked-circle' : 'checkbox-blank-circle-outline'}
                            size={24}
                            color={entry.done ? theme.tint : `${theme.text}66`}
                          />
                        </Pressable>
                        <Pressable
                          style={[styles.entryInfo, entry.done && styles.entryDone]}
                          onPress={() => handleOpen(entry)}
                          onLongPress={() => openEntryMenu(entry)}
                          delayLongPress={350}
                          disabled={!recipeName}
                          accessibilityRole="button"
                          accessibilityLabel={`Ouvrir la recette ${recipeName ?? ''}`}
                        >
                          <Text
                            style={[styles.entryName, { color: theme.text }, entry.done && styles.entryNameDone]}
                            numberOfLines={1}
                          >
                            {recipeName ?? 'Recette supprimée'}
                          </Text>
                          <Text style={[styles.entryMeta, { color: `${theme.text}88` }]}>
                            {entry.servings} portion{entry.servings > 1 ? 's' : ''}
                            {entry.plannedDay ? ` · ${formatDayLabel(parseISODate(entry.plannedDay))} ${parseISODate(entry.plannedDay).getDate()}` : ''}
                            {entry.fresh ? ' · frais' : ''}
                          </Text>
                        </Pressable>
                        <View style={styles.entryActions}>
                          <Pressable onPress={() => handleEdit(entry)} hitSlop={8}>
                            <Text style={[styles.actionLabel, { color: theme.tint }]}>Modifier</Text>
                          </Pressable>
                          <Pressable onPress={() => handleRemove(entry)} hitSlop={8}>
                            <Text style={[styles.actionLabel, { color: '#d64545' }]}>Retirer</Text>
                          </Pressable>
                        </View>
                      </Pressable>
                    );
                  })
                )}
              </View>
            );
          })}
        </ScrollView>
      )}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  periodActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 20 },
  periodAction: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  container: {
    flex: 1,
  },
  feedback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  groups: {
    paddingHorizontal: 24,
    paddingBottom: 40,
    gap: 16,
  },
  groupCard: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 18,
    padding: 16,
    gap: 10,
  },
  groupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  groupLabel: {
    fontSize: 15,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  addLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  emptyText: {
    fontSize: 14,
  },
  entryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  entryInfo: {
    flex: 1,
    gap: 2,
  },
  entryDone: {
    opacity: 0.45,
  },
  entryNameDone: {
    textDecorationLine: 'line-through',
  },
  entryName: {
    fontSize: 15,
    fontWeight: '600',
  },
  entryMeta: {
    fontSize: 12,
  },
  entryActions: {
    flexDirection: 'row',
    gap: 12,
  },
  actionLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
});
