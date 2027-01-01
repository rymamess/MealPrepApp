import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';

import { Alert } from '@/utils/alert';
import { Stack, useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors } from '@/constants/theme';
import { useTemperatureUnit } from '@/contexts/TemperatureUnitContext';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { toggleFavoriteMeal } from '@/services/mealService';
import { getStoredPeriod } from '@/services/planningPeriodStorage';
import { Ingredient, Meal, MEAL_CATEGORY_LABELS } from '@/types/Meal';
import { getContrastTextColor } from '@/utils/color';
import { formatTemperature } from '@/utils/temperature';
import { capitalize, formatQuantity, parseSteps } from '@/utils/mealDetail';
import { buildRecipeHtml, recipeFileName } from '@/utils/recipeHtml';
import { shareHtmlFile } from '@/utils/shareRecipe';
import { difficultyLabel, formatMinutes, formatTotalTime } from '@/utils/mealFormat';
import { addDays, formatISODate } from '@/utils/week';

const KEEP_AWAKE_TAG = 'meal-detail-cooking-mode';
const MIN_SERVINGS = 1;
const MAX_SERVINGS = 99;

type Actions = {
  itemType: 'Meal' | 'UserMeal';
  // Actions réservées aux recettes de l'utilisateur.
  onEdit?: () => void;
  onDelete?: () => void;
};

type Props = Actions & {
  meal?: Meal | null;
  loading: boolean;
  error?: string | null;
};

function toMinutes(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
}

const MealDetailBody: React.FC<Actions & { meal: Meal }> = ({ meal, itemType, onEdit, onDelete }) => {
  const colorScheme = useColorScheme();
  const theme = Colors[colorScheme ?? 'light'];
  const contrastColor = getContrastTextColor(theme.tint);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { unit: temperatureUnit } = useTemperatureUnit();

  const baseServings = meal.servings && meal.servings > 0 ? meal.servings : 1;

  // L'état part des valeurs de la recette : ce composant est monté avec `key={meal._id}`,
  // donc il repart de zéro quand on change de recette.
  const [servings, setServings] = useState(baseServings);
  const [isFavorite, setIsFavorite] = useState(Boolean(meal.isFavorite));
  const [cookingMode, setCookingMode] = useState(false);
  const [checkedIngredients, setCheckedIngredients] = useState<Record<string, boolean>>({});
  const [doneSteps, setDoneSteps] = useState<Record<number, boolean>>({});

  // Mode cuisine : garde l'écran allumé tant qu'il est activé, et le relâche en quittant la page.
  useEffect(() => {
    if (!cookingMode) return;
    activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => {});
    return () => {
      deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => {});
    };
  }, [cookingMode]);

  const steps = useMemo(() => parseSteps(meal.description), [meal.description]);
  const factor = servings / baseServings;

  const handleToggleFavorite = async () => {
    const next = !isFavorite;
    setIsFavorite(next);
    try {
      await toggleFavoriteMeal(itemType, meal._id);
    } catch (err) {
      setIsFavorite(!next);
      Alert.alert('Erreur', err instanceof Error ? err.message : 'Impossible de modifier les favoris');
    }
  };

  const handlePlan = async () => {
    const stored = await getStoredPeriod().catch(() => null);
    const today = new Date();
    router.push({
      pathname: '/planning/configure-entry',
      params: {
        itemType,
        itemId: meal._id,
        mealType: meal.category?.[0] ?? 'Dinner',
        periodStart: stored?.periodStart ?? formatISODate(today),
        periodEnd: stored?.periodEnd ?? formatISODate(addDays(today, 6)),
      },
    });
  };

  // Le fichier reprend les portions et l'unité de température affichées à l'écran.
  const handleShare = async () => {
    try {
      const html = buildRecipeHtml(meal, servings, temperatureUnit);
      await shareHtmlFile(html, recipeFileName(meal.name), meal.name);
    } catch (err) {
      Alert.alert('Erreur', err instanceof Error ? err.message : 'Impossible de partager la recette');
    }
  };

  const openOwnerMenu = () => {
    Alert.alert(meal.name, undefined, [
      ...(onEdit ? [{ text: 'Modifier', onPress: onEdit }] : []),
      ...(onDelete ? [{ text: 'Supprimer', style: 'destructive' as const, onPress: onDelete }] : []),
      { text: 'Annuler', style: 'cancel' as const },
    ]);
  };

  const prep = toMinutes(meal.prepTime);
  const cook = toMinutes(meal.cookTime);
  const total = formatTotalTime(meal.prepTime, meal.cookTime);
  const timeDetail = [prep ? `Prép. ${formatMinutes(prep)}` : null, cook ? `Cuisson ${formatMinutes(cook)}` : null]
    .filter(Boolean)
    .join(' · ');
  const cookLabel =
    meal.cookMode === 'Aucune'
      ? 'Sans cuisson'
      : meal.cookMode
        ? `${meal.cookMode}${meal.cookTemp ? ` · ${formatTemperature(meal.cookTemp, temperatureUnit)}` : ''}`
        : null;

  const tiles: { icon: string; label: string; value: string; detail?: string }[] = [
    total ? { icon: 'clock-outline', label: 'Temps total', value: total, detail: timeDetail || undefined } : null,
    { icon: 'account-group-outline', label: 'Portions', value: String(baseServings) },
    difficultyLabel(meal.difficulty)
      ? { icon: 'chef-hat', label: 'Difficulté', value: difficultyLabel(meal.difficulty)! }
      : null,
    cookLabel ? { icon: 'stove', label: 'Cuisson', value: cookLabel } : null,
  ].filter((tile): tile is { icon: string; label: string; value: string; detail?: string } => tile !== null);

  const renderIngredientRow = (item: Ingredient, key: string) => {
    const checked = Boolean(checkedIngredients[key]);
    return (
      <Pressable
        key={key}
        style={[styles.ingredientRow, { borderColor: theme.border }]}
        onPress={() => setCheckedIngredients((prev) => ({ ...prev, [key]: !prev[key] }))}
      >
        <View
          style={[
            styles.checkbox,
            { borderColor: theme.border },
            checked && { backgroundColor: theme.tint, borderColor: theme.tint },
          ]}
        >
          {checked ? <MaterialCommunityIcons name="check" size={14} color={contrastColor} /> : null}
        </View>
        <Text
          style={[
            styles.ingredientName,
            cookingMode && styles.cookingText,
            { color: theme.text },
            checked && styles.doneText,
          ]}
        >
          {capitalize(item.name)}
        </Text>
        <Text
          style={[
            styles.ingredientQuantity,
            cookingMode && styles.cookingText,
            { color: `${theme.text}cc` },
            checked && styles.doneText,
          ]}
        >
          {formatQuantity(item.quantity, item.unit, factor)}
        </Text>
      </Pressable>
    );
  };

  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      <Stack.Screen
        options={{
          title: '',
          headerRight: () => (
            <View style={styles.headerActions}>
              {Platform.OS === 'web' ? (
                <Pressable onPress={handleShare} hitSlop={8} accessibilityLabel="Partager la recette">
                  <MaterialCommunityIcons name="share-variant-outline" size={24} color={theme.text} />
                </Pressable>
              ) : null}
              <Pressable
                onPress={handleToggleFavorite}
                hitSlop={8}
                accessibilityLabel={isFavorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
              >
                <MaterialCommunityIcons
                  name={isFavorite ? 'heart' : 'heart-outline'}
                  size={24}
                  color={isFavorite ? '#ef4444' : theme.text}
                />
              </Pressable>
              {onEdit || onDelete ? (
                <Pressable onPress={openOwnerMenu} hitSlop={8} accessibilityLabel="Plus d'actions">
                  <MaterialCommunityIcons name="dots-horizontal" size={26} color={theme.text} />
                </Pressable>
              ) : null}
            </View>
          ),
        }}
      />

      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[styles.content, { paddingBottom: 110 + insets.bottom }]}
        showsVerticalScrollIndicator={false}
      >
        {meal.photo ? (
          <Image source={{ uri: meal.photo }} style={styles.hero} />
        ) : (
          <View style={[styles.hero, styles.heroPlaceholder, { backgroundColor: `${theme.text}12` }]}>
            <MaterialCommunityIcons name="silverware-fork-knife" size={48} color={`${theme.text}44`} />
          </View>
        )}

        <View style={styles.titleBlock}>
          <Text style={[styles.title, { color: theme.text }]}>{meal.name}</Text>
          {meal.category?.length ? (
            <Text style={[styles.categories, { color: `${theme.text}99` }]}>
              {meal.category.map((c) => MEAL_CATEGORY_LABELS[c]).join(' • ')}
            </Text>
          ) : null}
        </View>

        {tiles.length > 0 ? (
          <View style={styles.tiles}>
            {tiles.map((tile) => (
              <View
                key={tile.label}
                style={[styles.tile, { backgroundColor: theme.card, borderColor: theme.border }]}
                accessibilityLabel={`${tile.label} : ${tile.value}`}
              >
                <MaterialCommunityIcons name={tile.icon as any} size={16} color={theme.tint} />
                <Text style={[styles.tileValue, { color: theme.text }]} numberOfLines={1}>
                  {tile.value}
                </Text>
              </View>
            ))}
          </View>
        ) : null}

        <View style={[styles.cookingModeRow, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <MaterialCommunityIcons name="chef-hat" size={22} color={cookingMode ? theme.tint : `${theme.text}88`} />
          <View style={styles.cookingModeText}>
            <Text style={[styles.cookingModeTitle, { color: theme.text }]}>Mode cuisine</Text>
            <Text style={[styles.cookingModeHint, { color: `${theme.text}99` }]}>
              {cookingMode ? "L'écran reste allumé, texte agrandi" : "Garde l'écran allumé et agrandit le texte"}
            </Text>
          </View>
          <Switch value={cookingMode} onValueChange={setCookingMode} trackColor={{ true: theme.tint }} />
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>Ingrédients</Text>
            <View style={[styles.stepper, { borderColor: theme.border }]}>
              <Pressable
                onPress={() => setServings((s) => Math.max(MIN_SERVINGS, s - 1))}
                disabled={servings <= MIN_SERVINGS}
                hitSlop={8}
                accessibilityLabel="Diminuer les portions"
              >
                <MaterialCommunityIcons
                  name="minus"
                  size={20}
                  color={servings <= MIN_SERVINGS ? `${theme.text}33` : theme.text}
                />
              </Pressable>
              <Text style={[styles.stepperValue, { color: theme.text }]}>
                {servings} {servings > 1 ? 'portions' : 'portion'}
              </Text>
              <Pressable
                onPress={() => setServings((s) => Math.min(MAX_SERVINGS, s + 1))}
                disabled={servings >= MAX_SERVINGS}
                hitSlop={8}
                accessibilityLabel="Augmenter les portions"
              >
                <MaterialCommunityIcons
                  name="plus"
                  size={20}
                  color={servings >= MAX_SERVINGS ? `${theme.text}33` : theme.text}
                />
              </Pressable>
            </View>
          </View>

          {servings !== baseServings ? (
            <Text style={[styles.scaleNote, { color: `${theme.text}88` }]}>
              Quantités ajustées (recette prévue pour {baseServings}).
            </Text>
          ) : null}

          <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
            {meal.ingredients?.length ? (
              meal.ingredients.map((ing, idx) => renderIngredientRow(ing, `ing-${idx}`))
            ) : (
              <Text style={[styles.emptyText, { color: `${theme.text}88` }]}>Aucun ingrédient renseigné.</Text>
            )}

            {meal.spices?.length ? (
              <>
                <Text style={[styles.subSectionTitle, { color: `${theme.text}99` }]}>Épices et assaisonnements</Text>
                {meal.spices.map((sp, idx) => renderIngredientRow(sp, `spice-${idx}`))}
              </>
            ) : null}
          </View>
        </View>

        {steps.length > 0 ? (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>Préparation</Text>
            <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
              {steps.length === 1 ? (
                <Text style={[styles.paragraph, cookingMode && styles.cookingParagraph, { color: theme.text }]}>
                  {steps[0]}
                </Text>
              ) : (
                steps.map((step, idx) => {
                  const done = Boolean(doneSteps[idx]);
                  return (
                    <Pressable
                      key={idx}
                      style={styles.stepRow}
                      onPress={() => setDoneSteps((prev) => ({ ...prev, [idx]: !prev[idx] }))}
                    >
                      <View style={[styles.stepNumber, { backgroundColor: done ? `${theme.text}22` : theme.tint }]}>
                        <Text style={[styles.stepNumberLabel, { color: done ? theme.text : contrastColor }]}>
                          {idx + 1}
                        </Text>
                      </View>
                      <Text
                        style={[
                          styles.stepText,
                          cookingMode && styles.cookingParagraph,
                          { color: theme.text },
                          done && styles.doneText,
                        ]}
                      >
                        {step}
                      </Text>
                    </Pressable>
                  );
                })
              )}
            </View>
          </View>
        ) : null}
      </ScrollView>

      <View
        style={[
          styles.bottomBar,
          { backgroundColor: theme.background, borderTopColor: theme.border, paddingBottom: Math.max(insets.bottom, 12) },
        ]}
      >
        <Pressable style={[styles.planButton, { backgroundColor: theme.tint }]} onPress={handlePlan}>
          <MaterialCommunityIcons name="calendar-plus" size={20} color={contrastColor} />
          <Text style={[styles.planLabel, { color: contrastColor }]}>Planifier cette recette</Text>
        </Pressable>
      </View>
    </View>
  );
};

export const MealDetailContent: React.FC<Props> = ({ meal, loading, error, ...actions }) => {
  const colorScheme = useColorScheme();
  const theme = Colors[colorScheme ?? 'light'];

  if (loading) {
    return <ActivityIndicator size="large" style={{ flex: 1 }} />;
  }

  if (error) {
    return <Text style={{ flex: 1, textAlign: 'center', marginTop: 20, color: theme.text }}>{error}</Text>;
  }

  if (!meal) {
    return <Text style={{ flex: 1, textAlign: 'center', marginTop: 20, color: theme.text }}>Recette introuvable</Text>;
  }

  return <MealDetailBody key={meal._id} meal={meal} {...actions} />;
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  content: {
    padding: 16,
    gap: 20,
  },
  hero: {
    width: '100%',
    aspectRatio: 16 / 10,
    borderRadius: 20,
  },
  heroPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleBlock: {
    gap: 6,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
  },
  categories: {
    fontSize: 14,
    fontWeight: '600',
  },
  tiles: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  tileValue: {
    fontSize: 14,
    fontWeight: '600',
  },
  cookingModeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  cookingModeText: {
    flex: 1,
    gap: 2,
  },
  cookingModeTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  cookingModeHint: {
    fontSize: 12,
  },
  section: {
    gap: 10,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '800',
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  stepperValue: {
    fontSize: 14,
    fontWeight: '600',
    minWidth: 76,
    textAlign: 'center',
  },
  scaleNote: {
    fontSize: 12,
  },
  card: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  subSectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginTop: 14,
    marginBottom: 2,
  },
  ingredientRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ingredientName: {
    flex: 1,
    fontSize: 15,
  },
  ingredientQuantity: {
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'right',
  },
  cookingText: {
    fontSize: 19,
  },
  doneText: {
    textDecorationLine: 'line-through',
    opacity: 0.45,
  },
  emptyText: {
    fontSize: 14,
    paddingVertical: 12,
  },
  stepRow: {
    flexDirection: 'row',
    gap: 12,
    paddingVertical: 10,
  },
  stepNumber: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  stepNumberLabel: {
    fontSize: 14,
    fontWeight: '700',
  },
  stepText: {
    flex: 1,
    fontSize: 15,
    lineHeight: 22,
  },
  paragraph: {
    fontSize: 15,
    lineHeight: 22,
    paddingVertical: 10,
  },
  cookingParagraph: {
    fontSize: 19,
    lineHeight: 28,
  },
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  planButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 999,
    paddingVertical: 15,
  },
  planLabel: {
    fontSize: 15,
    fontWeight: '700',
  },
});
