import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';

import { Alert } from '@/utils/alert';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';

import { IngredientPickerModal } from '@/components/IngredientPickerModal';
import { useOnReconnect } from '@/contexts/ConnectivityContext';
import { PeriodPicker } from '@/components/PeriodPicker';
import { SelectField } from '@/components/SelectField';
import { ThemedView } from '@/components/themed-view';
import { resolveCategoryMeta, IngredientCategory, INGREDIENT_CATEGORIES } from '@/constants/ingredientCategories';
import { Colors } from '@/constants/theme';
import { usePlanningPeriod } from '@/contexts/PlanningPeriodContext';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { isNetworkError } from '@/services/apiClient';
import { fetchShoppingList } from '@/services/mealPlanService';
import { fetchStores, fetchUserCategories, setIngredientPreference } from '@/services/preferencesService';
import {
  createManualShoppingItem,
  deleteManualShoppingItem,
  setShoppingListItemChecked,
  setShoppingListItemNeeded,
  setShoppingListItemQuantity,
  setShoppingListItemStoreOverride,
  updateManualShoppingItemQuantity,
} from '@/services/shoppingListItemService';
import {
  applyPendingChecks,
  dequeueCheck,
  enqueueCheck,
  flushPendingChecks,
  getPendingChecks,
  loadSnapshot,
  patchSnapshotChecked,
  saveSnapshot,
} from '@/services/shoppingListOffline';
import { ShoppingListItem } from '@/types/MealPlan';
import { Unit, UNITS } from '@/types/Meal';
import { IngredientMode, Store, UserCategory } from '@/types/Preferences';
import { getContrastTextColor } from '@/utils/color';
import { applyCheckState, CheckState, toggleSources } from '@/utils/shoppingListChecks';
import { groupByMeal, MealRow, OTHER_SECTION } from '@/utils/shoppingListMeals';
import { groupLinesByName } from '@/utils/shoppingListMerge';
import { buildShoppingListMessage } from '@/utils/shoppingListShare';

const UNIT_OPTIONS = UNITS.map((unit) => ({ label: unit, value: unit }));
const UNASSIGNED_STORE = 'Non classé';

type PendingIngredient = { name: string; category: IngredientCategory };

// Unités entre lesquelles on peut basculer en modifiant une quantité sans changer de nature
// (g ↔ kg, ml ↔ l, mesures de cuisine) ; toute autre unité reste fixe.
function unitChoicesFor(unit: string): Unit[] {
  if (unit === 'g' || unit === 'kg') return ['g', 'kg'];
  if (unit === 'ml' || unit === 'l') return ['ml', 'l'];
  if (unit === 'pincée' || unit === 'c. à café' || unit === 'c. à soupe' || unit === 'tasse') {
    return ['pincée', 'c. à café', 'c. à soupe', 'tasse'];
  }
  return [unit as Unit];
}

const formatQuantityText = (quantity: number, unit: string) =>
  unit === 'au goût' ? 'au goût' : `${quantity} ${unit}`;
type ViewMode = 'category' | 'store' | 'meal';
const VIEW_MODE_LABELS: Record<ViewMode, string> = { category: 'Catégorie', store: 'Magasin', meal: 'Repas' };

export default function ShoppingListScreen() {
  const colorScheme = useColorScheme();
  const theme = Colors[colorScheme ?? 'light'];

  const { periodStart, periodEnd, setPeriodStart, setPeriodEnd } = usePlanningPeriod();
  const [items, setItems] = useState<ShoppingListItem[]>([]);
  const [userCategories, setUserCategories] = useState<UserCategory[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [viewMode, setViewMode] = useState<ViewMode>('category');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pickerVisible, setPickerVisible] = useState(false);
  const [pendingIngredient, setPendingIngredient] = useState<PendingIngredient | null>(null);
  const [pendingQuantity, setPendingQuantity] = useState('1');
  const [pendingUnit, setPendingUnit] = useState<Unit>('unité');
  const [submittingManual, setSubmittingManual] = useState(false);
  // Filtre « À acheter » : masque les articles déjà cochés.
  const [hideChecked, setHideChecked] = useState(false);
  const [pantryExpanded, setPantryExpanded] = useState(false);
  const [storeMenuItem, setStoreMenuItem] = useState<ShoppingListItem | null>(null);
  const [movingItem, setMovingItem] = useState(false);
  // Modification manuelle de la quantité d'une ligne.
  const [editingItem, setEditingItem] = useState<ShoppingListItem | null>(null);
  const [editQuantity, setEditQuantity] = useState('');
  const [editUnit, setEditUnit] = useState<Unit>('unité');
  const [savingQuantity, setSavingQuantity] = useState(false);
  // Ligne vide en fin de section pour ajouter un article en texte libre : un brouillon par section.
  const [quickAddDrafts, setQuickAddDrafts] = useState<Record<string, string>>({});

  const load = useCallback(async (silent = false) => {
    // Affiche tout de suite la dernière liste connue (si elle existe) pendant que le réseau répond :
    // pas d'écran de chargement au supermarché.
    let shownFromCache = false;
    if (!silent) {
      const snap = await loadSnapshot(periodStart, periodEnd);
      if (snap) {
        const pending = await getPendingChecks();
        setItems(applyPendingChecks(snap.items, pending, periodStart, periodEnd));
        setUserCategories(snap.userCategories);
        setStores(snap.stores);
        shownFromCache = true;
      } else {
        setLoading(true);
      }
    }
    setError(null);
    try {
      // D'abord envoyer les cases cochées hors-ligne ; s'il en reste, le réseau est toujours
      // indisponible : inutile d'attendre un second délai, on retombe sur le cache.
      if ((await flushPendingChecks()) > 0) throw new TypeError('Hors-ligne');
      const [result, categories, storeList] = await Promise.all([
        fetchShoppingList(periodStart, periodEnd),
        fetchUserCategories(),
        fetchStores(),
      ]);
      const pending = await getPendingChecks();
      const merged = applyPendingChecks(result, pending, periodStart, periodEnd);
      setItems(merged);
      setUserCategories(categories);
      setStores(storeList);
      saveSnapshot(periodStart, periodEnd, { items: merged, userCategories: categories, stores: storeList });
    } catch (err) {
      const snap = isNetworkError(err) ? await loadSnapshot(periodStart, periodEnd) : null;
      if (snap) {
        const pending = await getPendingChecks();
        setItems(applyPendingChecks(snap.items, pending, periodStart, periodEnd));
        setUserCategories(snap.userCategories);
        setStores(snap.stores);
      } else if (!shownFromCache) {
        setError(
          isNetworkError(err)
            ? "Hors-ligne : cette période n'a pas encore été chargée sur cet appareil."
            : err instanceof Error
              ? err.message
              : 'Une erreur est survenue'
        );
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, [periodStart, periodEnd]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  // Retour en ligne (bannière globale) : recharger la liste.
  useOnReconnect(() => load(true));

  const allCategories = useMemo(
    () => [...INGREDIENT_CATEGORIES, ...userCategories.map((c) => c.name)],
    [userCategories]
  );

  type Section = {
    key: string;
    title: string;
    color: string;
    icon: string;
    items: ShoppingListItem[];
    // Vue « Repas » : toutes les lignes du repas, y compris les cochées masquées.
    mealRows?: MealRow[];
  };

  // Les articles « en réserve » (huile, épices…) sortent des sections, dans les deux vues, et
  // vont dans une section repliée à part.
  const pantryItems = useMemo(
    () => items.filter((item) => item.pantry).sort((a, b) => a.name.localeCompare(b.name)),
    [items]
  );
  const mainItems = useMemo(
    () => items.filter((item) => !item.pantry && !(hideChecked && item.checked)),
    [items, hideChecked]
  );
  const allChecked = hideChecked && items.some((item) => !item.pantry) && mainItems.length === 0;

  const sections = useMemo<Section[]>(() => {
    if (viewMode === 'meal') {
      return groupByMeal(items.filter((item) => !item.pantry)).flatMap((group) => {
        const visible = hideChecked ? group.items.filter((item) => !item.checked) : group.items;
        const isOther = group.key === OTHER_SECTION;
        if (visible.length === 0 && !isOther) return [];
        return [
          {
            key: group.key,
            title: group.times > 1 ? `${group.title} (×${group.times})` : group.title,
            color: isOther ? `${theme.text}55` : theme.tint,
            icon: isOther ? 'dots-horizontal' : 'silverware-fork-knife',
            items: visible,
            mealRows: isOther ? undefined : group.items,
          },
        ];
      });
    }

    if (viewMode === 'store') {
      const groups = new Map<string, ShoppingListItem[]>();
      const storeNames = [...new Set(mainItems.map((item) => item.store).filter((s): s is string => !!s))].sort();
      for (const store of storeNames) groups.set(store, []);
      groups.set(UNASSIGNED_STORE, []);
      for (const item of mainItems) groups.get(item.store ?? UNASSIGNED_STORE)?.push(item);

      return [...groups.entries()]
        .filter(([, storeItems]) => storeItems.length > 0)
        .map(([store, storeItems]) => ({
          key: store,
          title: store,
          color: store === UNASSIGNED_STORE ? `${theme.text}55` : theme.tint,
          icon: 'store-outline',
          items: storeItems,
        }));
    }

    const groups = new Map<string, ShoppingListItem[]>();
    for (const category of allCategories) groups.set(category, []);
    for (const item of mainItems) {
      if (!groups.has(item.category)) groups.set(item.category, []);
      groups.get(item.category)?.push(item);
    }

    return [...groups.entries()]
      .filter(([, categoryItems]) => categoryItems.length > 0)
      .map(([category, categoryItems]) => {
        const meta = resolveCategoryMeta(category, userCategories);
        return { key: category, title: meta.label, color: meta.color, icon: meta.icon, items: categoryItems };
      });
  }, [items, hideChecked, mainItems, viewMode, allCategories, userCategories, theme.text, theme.tint]);

  const rowKey = (item: ShoppingListItem) =>
    item.id ? `item-${item.id}` : `recipe-${item.category}-${item.name}-${item.unit}`;

  const saveCheck = async (name: string, state: CheckState, previous: CheckState) => {
    setItems((prev) => applyCheckState(prev, name, state));
    const check = { name, periodStart, periodEnd, ...state };
    try {
      await setShoppingListItemChecked(name, periodStart, periodEnd, state.checked, state.checkedSources);
      await dequeueCheck(check);
      patchSnapshotChecked(periodStart, periodEnd, name, state);
    } catch (err) {
      if (isNetworkError(err)) {
        // Pas de réseau : on garde la case cochée et on l'enverra dès que possible.
        await enqueueCheck(check);
        patchSnapshotChecked(periodStart, periodEnd, name, state);
        return;
      }
      setItems((prev) => applyCheckState(prev, name, previous));
      Alert.alert('Erreur', err instanceof Error ? err.message : 'Impossible de mettre à jour cet item');
    }
  };

  // Coche ou décoche les lignes d'un repas : seule la part de ce repas change.
  const setRowsChecked = (rows: MealRow[], checked: boolean) => {
    const sourcesByName = new Map<string, string[]>();
    for (const row of rows) sourcesByName.set(row.name, [...(sourcesByName.get(row.name) ?? []), ...row.sources]);
    for (const [name, sources] of sourcesByName) {
      const item = items.find((it) => it.name === name);
      if (!item) continue;
      // Sans détail par repas (ancien cache), on coche l'ingrédient en entier.
      const next = sources.length > 0 ? toggleSources(item, sources, checked) : { checked };
      saveCheck(name, next, { checked: item.checked, checkedSources: item.checkedSources });
    }
  };

  const toggleChecked = (item: ShoppingListItem) => {
    if (viewMode === 'meal') {
      setRowsChecked([item as MealRow], !item.checked);
      return;
    }
    saveCheck(item.name, { checked: !item.checked }, { checked: item.checked, checkedSources: item.checkedSources });
  };

  // Vue catégorie / magasin : quand seuls certains repas sont cochés, rappelle ce qu'il reste.
  const remainingNote = (lines: ShoppingListItem[]) => {
    if (viewMode === 'meal' || lines.every((line) => line.checked)) return null;
    const parts = lines.flatMap((line) => line.parts ?? []);
    if (!parts.some((part) => part.checked)) return null;
    return parts
      .filter((part) => !part.checked)
      .map((part) => `${part.mealName ?? 'Autres'} (${formatQuantityText(part.quantity, part.unit)})`)
      .join(', ');
  };

  const handlePickIngredient = (name: string, category: IngredientCategory) => {
    setPendingQuantity('1');
    setPendingUnit('unité');
    setPendingIngredient({ name, category });
  };

  const handleConfirmAddIngredient = async () => {
    if (!pendingIngredient) return;
    const quantity = parseFloat(pendingQuantity.replace(',', '.'));
    if (!quantity || quantity <= 0) {
      Alert.alert('Erreur', 'La quantité doit être supérieure à 0');
      return;
    }
    try {
      setSubmittingManual(true);
      await createManualShoppingItem({
        name: pendingIngredient.name,
        category: pendingIngredient.category,
        quantity,
        unit: pendingUnit,
        periodStart,
        periodEnd,
      });
      setPendingIngredient(null);
      load();
    } catch (err) {
      Alert.alert('Erreur', err instanceof Error ? err.message : "Impossible d'ajouter cet ingrédient");
    } finally {
      setSubmittingManual(false);
    }
  };

  // Partage la liste en texte brut (articles cochés exclus) via la fenêtre de partage native :
  // WhatsApp, Messenger, Messages, Notes…
  const handleShare = async () => {
    const message = buildShoppingListMessage(
      sections.map((section) => ({
        key: section.key,
        title: section.title,
        items: section.items,
      })),
      periodStart,
      periodEnd
    );
    if (!message) {
      Alert.alert('Rien à partager', 'Tous les articles de cette période sont déjà cochés, ou la liste est vide.');
      return;
    }
    try {
      await Share.share({ message });
    } catch (err) {
      // Version web : fermer la fenêtre de partage sans rien envoyer n'est pas une erreur.
      if (err instanceof Error && err.name === 'AbortError') return;
      Alert.alert('Erreur', err instanceof Error ? err.message : 'Impossible de partager la liste');
    }
  };

  const openQuantityEditor = (item: ShoppingListItem) => {
    setEditQuantity(String(item.quantity).replace('.', ','));
    setEditUnit(item.unit as Unit);
    setEditingItem(item);
  };

  // Une ligne ajoutée à la main (source « manual ») voit sa quantité mise à jour directement ;
  // une ligne issue des recettes reçoit une quantité « modifiée à la main » qui remplace la
  // valeur calculée (et reste signalée comme telle).
  const handleSaveQuantity = async () => {
    if (!editingItem) return;
    const quantity = parseFloat(editQuantity.replace(',', '.'));
    if (!quantity || quantity <= 0) {
      Alert.alert('Erreur', 'La quantité doit être supérieure à 0');
      return;
    }
    if (quantity === editingItem.quantity && editUnit === editingItem.unit) {
      setEditingItem(null);
      return;
    }
    try {
      setSavingQuantity(true);
      if (editingItem.source === 'manual' && editingItem.id) {
        await updateManualShoppingItemQuantity(editingItem.id, quantity);
      } else {
        await setShoppingListItemQuantity(editingItem.name, periodStart, periodEnd, quantity, editUnit);
      }
      setEditingItem(null);
      await load(true);
    } catch (err) {
      Alert.alert('Erreur', err instanceof Error ? err.message : 'Impossible de modifier la quantité');
    } finally {
      setSavingQuantity(false);
    }
  };

  const handleResetQuantity = async () => {
    if (!editingItem) return;
    try {
      setSavingQuantity(true);
      await setShoppingListItemQuantity(editingItem.name, periodStart, periodEnd, null);
      setEditingItem(null);
      await load(true);
    } catch (err) {
      Alert.alert('Erreur', err instanceof Error ? err.message : 'Impossible de rétablir la valeur automatique');
    } finally {
      setSavingQuantity(false);
    }
  };

  const setQuickAddDraft = (sectionKey: string, value: string) =>
    setQuickAddDrafts((prev) => ({ ...prev, [sectionKey]: value }));

  // Ajoute l'article saisi en texte libre (quantité 1, unité « unité ») à la section :
  // - par catégorie : l'article prend la catégorie de la section ;
  // - par magasin : catégorie « Other », puis déplacement ponctuel vers le magasin de la section
  //   (sauf « Non classé », qui n'a pas de magasin).
  // Le brouillon est vidé tout de suite (évite un double ajout entre « Entrée » et la perte de
  // focus) et restauré si l'ajout échoue. La liste se recharge sans écran de chargement pour
  // que le clavier reste ouvert et qu'on puisse enchaîner les articles.
  const handleQuickAdd = async (sectionKey: string) => {
    const name = (quickAddDrafts[sectionKey] ?? '').trim();
    if (!name) return;
    setQuickAddDraft(sectionKey, '');
    try {
      await createManualShoppingItem({
        name,
        category: viewMode === 'category' ? sectionKey : 'Other',
        quantity: 1,
        unit: 'unité',
        periodStart,
        periodEnd,
      });
      if (viewMode === 'store' && sectionKey !== UNASSIGNED_STORE) {
        await setShoppingListItemStoreOverride(name, periodStart, periodEnd, sectionKey);
      }
      await load(true);
    } catch (err) {
      setQuickAddDrafts((prev) => ({ ...prev, [sectionKey]: prev[sectionKey] || name }));
      Alert.alert('Erreur', err instanceof Error ? err.message : "Impossible d'ajouter cet article");
    }
  };

  const showActionError = (err: unknown, fallback: string) =>
    Alert.alert(
      'Erreur',
      isNetworkError(err) ? 'Pas de connexion : réessaie une fois en ligne.' : err instanceof Error ? err.message : fallback
    );

  // Change le réglage de l'ingrédient (partout, pas seulement pour cette liste).
  const setItemMode = async (name: string, mode: IngredientMode) => {
    try {
      await setIngredientPreference(name, { mode });
      await load(true);
    } catch (err) {
      showActionError(err, 'Impossible de modifier cet ingrédient');
    }
  };

  const setItemNeeded = async (item: ShoppingListItem, needed: boolean) => {
    try {
      await setShoppingListItemNeeded(item.name, periodStart, periodEnd, needed);
      await load(true);
    } catch (err) {
      showActionError(err, 'Impossible de mettre à jour cet item');
    }
  };

  // Appui long sur un article : changer de magasin (vue Magasin), mettre en réserve ou exclure.
  const openItemMenu = (item: ShoppingListItem) => {
    const isPantry = item.mode === 'pantry';
    Alert.alert(item.name, undefined, [
      ...(viewMode === 'store' && !item.pantry
        ? [{ text: 'Changer de magasin', onPress: () => setStoreMenuItem(item) }]
        : []),
      ...(item.pantry
        ? [{ text: 'Ne plus mettre en réserve', onPress: () => setItemMode(item.name, 'normal') }]
        : isPantry
          ? [{ text: 'Remettre en réserve', onPress: () => setItemNeeded(item, false) }]
          : [{ text: 'Toujours en réserve', onPress: () => setItemMode(item.name, 'pantry') }]),
      {
        text: 'Ne plus jamais afficher',
        style: 'destructive' as const,
        onPress: () => setItemMode(item.name, 'never'),
      },
      { text: 'Annuler', style: 'cancel' as const },
    ]);
  };

  const handleRemoveManual = (item: ShoppingListItem) => {
    if (!item.id) return;
    Alert.alert('Retirer de la liste', `Retirer "${item.name}" de la liste de courses ?`, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Retirer',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteManualShoppingItem(item.id!);
            load();
          } catch (err) {
            Alert.alert('Erreur', err instanceof Error ? err.message : 'Impossible de retirer cet ingrédient');
          }
        },
      },
    ]);
  };

  const handleMoveToStore = async (store: string | null) => {
    if (!storeMenuItem) return;
    try {
      setMovingItem(true);
      await setShoppingListItemStoreOverride(storeMenuItem.name, periodStart, periodEnd, store);
      setStoreMenuItem(null);
      await load();
    } catch (err) {
      Alert.alert('Erreur', err instanceof Error ? err.message : "Impossible de déplacer cet item");
    } finally {
      setMovingItem(false);
    }
  };

  const contrastColor = getContrastTextColor(theme.tint);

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
          <Pressable onPress={() => load()}>
            <Text style={{ color: theme.tint, marginTop: 8 }}>Réessayer</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
        >
          <View style={styles.toolbar}>
            <View style={[styles.viewModeToggle, styles.toolbarToggle, { borderColor: theme.border }]}>
              {(['category', 'store', 'meal'] as ViewMode[]).map((mode) => {
                const isActive = viewMode === mode;
                return (
                  <Pressable
                    key={mode}
                    style={[styles.viewModeChip, isActive && { backgroundColor: theme.tint }]}
                    onPress={() => setViewMode(mode)}
                  >
                    <Text style={[styles.viewModeLabel, { color: isActive ? contrastColor : theme.text }]}>
                      {VIEW_MODE_LABELS[mode]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Pressable
              style={[
                styles.shareButton,
                { borderColor: hideChecked ? theme.tint : theme.border },
                hideChecked && { backgroundColor: `${theme.tint}22` },
              ]}
              onPress={() => setHideChecked((prev) => !prev)}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityState={{ selected: hideChecked }}
              accessibilityLabel={hideChecked ? 'Afficher aussi les articles cochés' : 'Afficher seulement les articles à acheter'}
            >
              <MaterialCommunityIcons name="checkbox-blank-outline" size={22} color={theme.tint} />
            </Pressable>
            <Pressable
              style={[styles.shareButton, { borderColor: theme.border }]}
              onPress={handleShare}
              hitSlop={6}
              accessibilityLabel="Partager la liste de courses"
            >
              <MaterialCommunityIcons name="share-variant-outline" size={22} color={theme.tint} />
            </Pressable>
          </View>

          {sections.map(({ key, title, color, icon, items: sectionItems, mealRows }) => {
            const mealDone = mealRows?.every((row) => row.checked) ?? false;
            return (
              <View key={key} style={styles.section}>
                <View style={styles.sectionHeader}>
                  <View style={[styles.iconBadge, { backgroundColor: color }]}>
                    <MaterialCommunityIcons name={icon as any} size={16} color={getContrastTextColor(color)} />
                  </View>
                  <Text style={[styles.sectionTitle, { color: theme.text, flex: 1 }]}>{title}</Text>
                  {mealRows ? (
                    <Pressable
                      style={styles.mealCheck}
                      onPress={() => setRowsChecked(mealRows, !mealDone)}
                      hitSlop={8}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: mealDone }}
                      accessibilityLabel={`J'ai tout pour ${title}`}
                    >
                      <Text style={[styles.removeLabel, { color: theme.tint }]}>J&apos;ai tout</Text>
                      <View
                        style={[
                          styles.checkbox,
                          { borderColor: theme.tint },
                          mealDone && { backgroundColor: theme.tint },
                        ]}
                      >
                        {mealDone ? <Text style={[styles.checkmark, { color: contrastColor }]}>✓</Text> : null}
                      </View>
                    </Pressable>
                  ) : null}
                </View>

                {groupLinesByName(sectionItems).map((group) => {
                  // Lignes du même article en unités incompatibles : une seule ligne, plusieurs quantités.
                  const item = group[0];
                  const key = rowKey(item);
                  const isChecked = group.every((line) => line.checked);
                  const remaining = remainingNote(group);
                  return (
                    <Pressable
                      key={key}
                      style={[styles.itemRow, { borderColor: theme.border }]}
                      onPress={() => toggleChecked(item)}
                      onLongPress={() => openItemMenu(item)}
                    >
                      <View
                        style={[
                          styles.checkbox,
                          { borderColor: theme.border },
                          isChecked && { backgroundColor: theme.tint, borderColor: theme.tint },
                        ]}
                      >
                        {isChecked ? <Text style={[styles.checkmark, { color: contrastColor }]}>✓</Text> : null}
                      </View>
                      <View style={styles.itemTextBlock}>
                        <Text
                          style={[styles.itemLabel, { color: theme.text }, isChecked && styles.itemLabelChecked]}
                        >
                          {item.name}
                        </Text>
                        {item.needed ? (
                          <Text style={[styles.itemEditedNote, { color: theme.tint }]}>Il m&apos;en manque</Text>
                        ) : null}
                        {remaining ? (
                          <Text style={[styles.itemEditedNote, { color: theme.tint }]}>Reste pour : {remaining}</Text>
                        ) : null}
                        {group.map((line) =>
                          line.quantityEdited && line.autoQuantity != null && line.autoUnit ? (
                            <Text key={rowKey(line)} style={[styles.itemEditedNote, { color: theme.tint }]}>
                              Modifié à la main · auto : {formatQuantityText(line.autoQuantity, line.autoUnit)}
                            </Text>
                          ) : null
                        )}
                      </View>
                      <View style={styles.quantityGroup}>
                      {group.map((line) =>
                      line.unit === 'au goût' ? (
                        <Text key={rowKey(line)} style={[styles.quantityChipLabel, { color: `${theme.text}99` }]}>au goût</Text>
                      ) : viewMode === 'meal' && line.source !== 'manual' ? (
                        // Part d'un repas : la quantité se modifie sur le total, dans les autres vues.
                        <Text
                          key={rowKey(line)}
                          style={[styles.quantityChipLabel, { color: theme.text }, isChecked && styles.itemLabelChecked]}
                        >
                          {formatQuantityText(line.quantity, line.unit)}
                        </Text>
                      ) : (
                        <Pressable
                          key={rowKey(line)}
                          style={[
                            styles.quantityChip,
                            { borderColor: line.quantityEdited ? theme.tint : theme.border },
                            line.quantityEdited && { backgroundColor: `${theme.tint}22` },
                          ]}
                          onPress={() => openQuantityEditor(line)}
                          hitSlop={6}
                          accessibilityLabel={`Modifier la quantité de ${line.name}`}
                        >
                          {line.quantityEdited ? (
                            <MaterialCommunityIcons name="pencil" size={12} color={theme.tint} />
                          ) : null}
                          <Text
                            style={[
                              styles.quantityChipLabel,
                              { color: line.quantityEdited ? theme.tint : theme.text },
                              isChecked && styles.itemLabelChecked,
                            ]}
                          >
                            {formatQuantityText(line.quantity, line.unit)}
                          </Text>
                        </Pressable>
                      )
                      )}
                      </View>
                      {item.id ? (
                        <Pressable onPress={() => handleRemoveManual(item)} hitSlop={8}>
                          <Text style={[styles.removeLabel, { color: '#d64545' }]}>Retirer</Text>
                        </Pressable>
                      ) : null}
                    </Pressable>
                  );
                })}

                {mealRows ? null : (
                <View style={[styles.itemRow, { borderColor: theme.border }]}>
                  <View style={[styles.checkbox, styles.checkboxPlaceholder, { borderColor: `${theme.text}33` }]} />
                  <TextInput
                    style={[styles.quickAddInput, { color: theme.text }]}
                    placeholder="Ajouter un article…"
                    placeholderTextColor={`${theme.text}44`}
                    value={quickAddDrafts[key] ?? ''}
                    onChangeText={(text) => setQuickAddDraft(key, text)}
                    onSubmitEditing={() => handleQuickAdd(key)}
                    onBlur={() => handleQuickAdd(key)}
                    submitBehavior="submit"
                    returnKeyType="done"
                    autoCapitalize="sentences"
                    accessibilityLabel={`Ajouter un article à ${title}`}
                  />
                </View>
                )}
              </View>
            );
          })}

          {pantryItems.length > 0 ? (
            <View style={styles.section}>
              <Pressable style={styles.sectionHeader} onPress={() => setPantryExpanded((prev) => !prev)}>
                <View style={[styles.iconBadge, { backgroundColor: `${theme.text}33` }]}>
                  <MaterialCommunityIcons name="home-outline" size={16} color={theme.text} />
                </View>
                <Text style={[styles.sectionTitle, { color: theme.text, flex: 1 }]}>En réserve ({pantryItems.length})</Text>
                <MaterialCommunityIcons
                  name={pantryExpanded ? 'chevron-up' : 'chevron-down'}
                  size={20}
                  color={`${theme.text}99`}
                />
              </Pressable>
              {pantryExpanded
                ? groupLinesByName(pantryItems).map((group) => {
                    const item = group[0];
                    return (
                    <Pressable
                      key={`pantry-${item.name}`}
                      style={[styles.itemRow, { borderColor: theme.border }]}
                      onLongPress={() => openItemMenu(item)}
                    >
                      <View style={styles.itemTextBlock}>
                        <Text style={[styles.itemLabel, { color: `${theme.text}99` }]}>{item.name}</Text>
                      </View>
                      <Text style={[styles.quantityChipLabel, { color: `${theme.text}77` }]}>
                        {group.map((line) => formatQuantityText(line.quantity, line.unit)).join(' + ')}
                      </Text>
                      <Pressable onPress={() => setItemNeeded(item, true)} hitSlop={8}>
                        <Text style={[styles.removeLabel, { color: theme.tint }]}>Il m&apos;en manque</Text>
                      </Pressable>
                    </Pressable>
                    );
                  })
                : null}
            </View>
          ) : null}

          {allChecked ? (
            <Text style={[styles.emptyText, { color: `${theme.text}88` }]}>Tout est coché, il ne reste rien à acheter.</Text>
          ) : null}

          {items.length === 0 ? (
            <Text style={[styles.emptyText, { color: `${theme.text}88` }]}>Rien pour cette période.</Text>
          ) : null}

          <Pressable style={[styles.addButton, { borderColor: theme.border }]} onPress={() => setPickerVisible(true)}>
            <Text style={[styles.addLabel, { color: theme.tint }]}>+ Ajouter un ingrédient</Text>
          </Pressable>
        </ScrollView>
      )}

      <IngredientPickerModal
        visible={pickerVisible}
        onClose={() => setPickerVisible(false)}
        onSelect={handlePickIngredient}
      />

      <Modal visible={pendingIngredient !== null} transparent animationType="fade" onRequestClose={() => setPendingIngredient(null)}>
        <Pressable style={styles.quantityBackdrop} onPress={() => setPendingIngredient(null)}>
          <Pressable style={[styles.quantityCard, { backgroundColor: theme.card, borderColor: theme.border }]} onPress={(e) => e.stopPropagation()}>
            <Text style={[styles.quantityTitle, { color: theme.text }]}>{pendingIngredient?.name}</Text>
            <View style={styles.quantityRow}>
              <TextInput
                style={[styles.quantityInput, { borderColor: theme.border, color: theme.text }]}
                keyboardType="decimal-pad"
                value={pendingQuantity}
                onChangeText={(text) => setPendingQuantity(text.replace(/[^0-9.,]/g, ''))}
                autoFocus
              />
              <View style={styles.quantityUnit}>
                <SelectField value={pendingUnit} options={UNIT_OPTIONS} onChange={setPendingUnit} />
              </View>
            </View>
            <Pressable
              style={[styles.quantitySubmit, { backgroundColor: theme.tint, opacity: submittingManual ? 0.6 : 1 }]}
              onPress={handleConfirmAddIngredient}
              disabled={submittingManual}
            >
              <Text style={[styles.quantitySubmitLabel, { color: getContrastTextColor(theme.tint) }]}>
                {submittingManual ? 'Ajout…' : 'Ajouter à la liste'}
              </Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal visible={editingItem !== null} transparent animationType="fade" onRequestClose={() => setEditingItem(null)}>
        <Pressable style={styles.quantityBackdrop} onPress={() => setEditingItem(null)}>
          <Pressable
            style={[styles.quantityCard, { backgroundColor: theme.card, borderColor: theme.border }]}
            onPress={(e) => e.stopPropagation()}
          >
            <Text style={[styles.quantityTitle, { color: theme.text }]}>{editingItem?.name}</Text>
            <View style={styles.quantityRow}>
              <TextInput
                style={[styles.quantityInput, { borderColor: theme.border, color: theme.text }]}
                keyboardType="decimal-pad"
                value={editQuantity}
                onChangeText={(text) => setEditQuantity(text.replace(/[^0-9.,]/g, ''))}
                selectTextOnFocus
                autoFocus
              />
              <View style={styles.quantityUnit}>
                {editingItem && editingItem.source !== 'manual' && unitChoicesFor(editingItem.unit).length > 1 ? (
                  <SelectField
                    value={editUnit}
                    options={unitChoicesFor(editingItem.unit).map((unit) => ({ label: unit, value: unit }))}
                    onChange={setEditUnit}
                  />
                ) : (
                  <Text style={[styles.fixedUnit, { color: theme.text }]}>{editingItem?.unit}</Text>
                )}
              </View>
            </View>

            {editingItem?.quantityEdited && editingItem.autoQuantity != null && editingItem.autoUnit ? (
              <Text style={[styles.editHint, { color: `${theme.text}99` }]}>
                Valeur calculée automatiquement : {formatQuantityText(editingItem.autoQuantity, editingItem.autoUnit)}
              </Text>
            ) : editingItem?.source !== 'manual' ? (
              <Text style={[styles.editHint, { color: `${theme.text}99` }]}>
                Cette quantité vient de tes recettes. Ta valeur la remplacera pour cette période.
              </Text>
            ) : null}

            <Pressable
              style={[styles.quantitySubmit, { backgroundColor: theme.tint, opacity: savingQuantity ? 0.6 : 1 }]}
              onPress={handleSaveQuantity}
              disabled={savingQuantity}
            >
              <Text style={[styles.quantitySubmitLabel, { color: getContrastTextColor(theme.tint) }]}>
                {savingQuantity ? 'Enregistrement…' : 'Enregistrer'}
              </Text>
            </Pressable>

            {editingItem?.quantityEdited ? (
              <Pressable onPress={handleResetQuantity} disabled={savingQuantity} hitSlop={8}>
                <Text style={[styles.resetLabel, { color: theme.tint }]}>Rétablir la valeur automatique</Text>
              </Pressable>
            ) : null}
          </Pressable>
        </Pressable>
      </Modal>

      <Modal visible={storeMenuItem !== null} transparent animationType="fade" onRequestClose={() => setStoreMenuItem(null)}>
        <Pressable style={styles.quantityBackdrop} onPress={() => setStoreMenuItem(null)}>
          <Pressable style={[styles.quantityCard, { backgroundColor: theme.card, borderColor: theme.border }]} onPress={(e) => e.stopPropagation()}>
            <Text style={[styles.quantityTitle, { color: theme.text }]}>{storeMenuItem?.name}</Text>
            <View style={styles.storeMenuList}>
              <Pressable
                style={[
                  styles.storeMenuOption,
                  { borderColor: theme.border },
                  !storeMenuItem?.store && { backgroundColor: theme.tint, borderColor: theme.tint },
                ]}
                onPress={() => handleMoveToStore(null)}
                disabled={movingItem}
              >
                <Text style={[styles.storeMenuLabel, { color: !storeMenuItem?.store ? contrastColor : theme.text }]}>
                  Magasin par défaut
                </Text>
              </Pressable>
              {stores.map((store) => {
                const isActive = storeMenuItem?.store === store.name;
                return (
                  <Pressable
                    key={store._id}
                    style={[
                      styles.storeMenuOption,
                      { borderColor: theme.border },
                      isActive && { backgroundColor: theme.tint, borderColor: theme.tint },
                    ]}
                    onPress={() => handleMoveToStore(store.name)}
                    disabled={movingItem}
                  >
                    <Text style={[styles.storeMenuLabel, { color: isActive ? contrastColor : theme.text }]}>
                      {store.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  feedback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    paddingHorizontal: 24,
    paddingBottom: 40,
    gap: 24,
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  toolbarToggle: {
    flex: 1,
  },
  shareButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewModeToggle: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: 999,
    padding: 4,
    gap: 4,
  },
  viewModeChip: {
    flex: 1,
    borderRadius: 999,
    paddingVertical: 8,
    alignItems: 'center',
  },
  viewModeLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  section: {
    gap: 6,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  iconBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mealCheck: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  emptyText: {
    fontSize: 14,
    textAlign: 'center',
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkmark: {
    fontSize: 14,
    fontWeight: '700',
  },
  itemTextBlock: {
    flex: 1,
    gap: 2,
  },
  itemEditedNote: {
    fontSize: 11,
    fontWeight: '600',
  },
  quantityChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  quantityGroup: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 6, maxWidth: '55%' },
  quantityChipLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  fixedUnit: {
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
    paddingVertical: 12,
  },
  editHint: {
    fontSize: 12,
    lineHeight: 17,
  },
  resetLabel: {
    textAlign: 'center',
    fontSize: 14,
    fontWeight: '600',
  },
  itemLabel: {
    fontSize: 15,
    flex: 1,
  },
  itemLabelChecked: {
    textDecorationLine: 'line-through',
    opacity: 0.5,
  },
  removeLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  checkboxPlaceholder: {
    borderStyle: 'dashed',
  },
  quickAddInput: {
    flex: 1,
    fontSize: 15,
    paddingVertical: 0,
  },
  addButton: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
  },
  addLabel: {
    fontSize: 15,
    fontWeight: '600',
  },
  quantityBackdrop: {
    flex: 1,
    backgroundColor: '#00000066',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  quantityCard: {
    width: '100%',
    maxWidth: 320,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 20,
    gap: 16,
  },
  quantityTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  quantityRow: {
    flexDirection: 'row',
    gap: 12,
  },
  quantityInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 15,
  },
  quantityUnit: {
    flex: 1.2,
  },
  quantitySubmit: {
    borderRadius: 999,
    paddingVertical: 14,
    alignItems: 'center',
  },
  quantitySubmitLabel: {
    fontWeight: '700',
    fontSize: 14,
  },
  storeMenuList: {
    gap: 8,
  },
  storeMenuOption: {
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  storeMenuLabel: {
    fontSize: 15,
    fontWeight: '600',
  },
});
