import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Modal, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';

import { IngredientPickerModal } from '@/components/IngredientPickerModal';
import { PeriodPicker } from '@/components/PeriodPicker';
import { SelectField } from '@/components/SelectField';
import { ThemedView } from '@/components/themed-view';
import { resolveCategoryMeta, IngredientCategory, INGREDIENT_CATEGORIES } from '@/constants/ingredientCategories';
import { Colors } from '@/constants/theme';
import { usePlanningPeriod } from '@/contexts/PlanningPeriodContext';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { fetchShoppingList } from '@/services/mealPlanService';
import { fetchStores, fetchUserCategories } from '@/services/preferencesService';
import {
  createManualShoppingItem,
  deleteManualShoppingItem,
  setShoppingListItemChecked,
  setShoppingListItemStoreOverride,
} from '@/services/shoppingListItemService';
import { ShoppingListItem } from '@/types/MealPlan';
import { Unit, UNITS } from '@/types/Meal';
import { Store, UserCategory } from '@/types/Preferences';
import { getContrastTextColor } from '@/utils/color';
import { buildShoppingListMessage, emojiForSection } from '@/utils/shoppingListShare';

const UNIT_OPTIONS = UNITS.map((unit) => ({ label: unit, value: unit }));
const UNASSIGNED_STORE = 'Non classé';

type PendingIngredient = { name: string; category: IngredientCategory };
type ViewMode = 'category' | 'store';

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
  const [storeMenuItem, setStoreMenuItem] = useState<ShoppingListItem | null>(null);
  const [movingItem, setMovingItem] = useState(false);
  // Ajout rapide d'un article en texte libre au bas d'une section.
  const [quickAddSection, setQuickAddSection] = useState<string | null>(null);
  const [quickAddName, setQuickAddName] = useState('');
  const [quickAddSubmitting, setQuickAddSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [result, categories, storeList] = await Promise.all([
        fetchShoppingList(periodStart, periodEnd),
        fetchUserCategories(),
        fetchStores(),
      ]);
      setItems(result);
      setUserCategories(categories);
      setStores(storeList);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Une erreur est survenue');
    } finally {
      setLoading(false);
    }
  }, [periodStart, periodEnd]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const allCategories = useMemo(
    () => [...INGREDIENT_CATEGORIES, ...userCategories.map((c) => c.name)],
    [userCategories]
  );

  type Section = { key: string; title: string; color: string; icon: string; items: ShoppingListItem[] };

  const sections = useMemo<Section[]>(() => {
    if (viewMode === 'store') {
      const groups = new Map<string, ShoppingListItem[]>();
      const storeNames = [...new Set(items.map((item) => item.store).filter((s): s is string => !!s))].sort();
      for (const store of storeNames) groups.set(store, []);
      groups.set(UNASSIGNED_STORE, []);
      for (const item of items) groups.get(item.store ?? UNASSIGNED_STORE)?.push(item);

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
    for (const item of items) {
      if (!groups.has(item.category)) groups.set(item.category, []);
      groups.get(item.category)?.push(item);
    }

    return [...groups.entries()]
      .filter(([, categoryItems]) => categoryItems.length > 0)
      .map(([category, categoryItems]) => {
        const meta = resolveCategoryMeta(category, userCategories);
        return { key: category, title: meta.label, color: meta.color, icon: meta.icon, items: categoryItems };
      });
  }, [items, viewMode, allCategories, userCategories, theme.text, theme.tint]);

  const rowKey = (item: ShoppingListItem) =>
    item.id ? `item-${item.id}` : `recipe-${item.category}-${item.name}-${item.unit}`;

  const toggleChecked = async (item: ShoppingListItem) => {
    const key = rowKey(item);
    const nextChecked = !item.checked;
    setItems((prev) => prev.map((it) => (rowKey(it) === key ? { ...it, checked: nextChecked } : it)));
    try {
      await setShoppingListItemChecked(item.name, periodStart, periodEnd, nextChecked);
    } catch (err) {
      setItems((prev) => prev.map((it) => (rowKey(it) === key ? { ...it, checked: !nextChecked } : it)));
      Alert.alert('Erreur', err instanceof Error ? err.message : 'Impossible de mettre à jour cet item');
    }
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
        icon: emojiForSection(viewMode, section.key, UNASSIGNED_STORE),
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
      Alert.alert('Erreur', err instanceof Error ? err.message : 'Impossible de partager la liste');
    }
  };

  const closeQuickAdd = () => {
    setQuickAddSection(null);
    setQuickAddName('');
  };

  // Ajoute un article saisi en texte libre (quantité 1, unité « unité ») à la section touchée :
  // - par catégorie : l'article prend la catégorie de la section ;
  // - par magasin : catégorie « Other », puis déplacement ponctuel vers le magasin de la section
  //   (sauf « Non classé », qui n'a pas de magasin).
  const handleQuickAdd = async (section: { key: string }) => {
    const name = quickAddName.trim();
    if (!name || quickAddSubmitting) return;
    try {
      setQuickAddSubmitting(true);
      await createManualShoppingItem({
        name,
        category: viewMode === 'category' ? section.key : 'Other',
        quantity: 1,
        unit: 'unité',
        periodStart,
        periodEnd,
      });
      if (viewMode === 'store' && section.key !== UNASSIGNED_STORE) {
        await setShoppingListItemStoreOverride(name, periodStart, periodEnd, section.key);
      }
      closeQuickAdd();
      await load();
    } catch (err) {
      Alert.alert('Erreur', err instanceof Error ? err.message : "Impossible d'ajouter cet article");
    } finally {
      setQuickAddSubmitting(false);
    }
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
          <Pressable onPress={load}>
            <Text style={{ color: theme.tint, marginTop: 8 }}>Réessayer</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.toolbar}>
            <View style={[styles.viewModeToggle, styles.toolbarToggle, { borderColor: theme.border }]}>
              {(['category', 'store'] as ViewMode[]).map((mode) => {
                const isActive = viewMode === mode;
                return (
                  <Pressable
                    key={mode}
                    style={[styles.viewModeChip, isActive && { backgroundColor: theme.tint }]}
                    onPress={() => setViewMode(mode)}
                  >
                    <Text style={[styles.viewModeLabel, { color: isActive ? contrastColor : theme.text }]}>
                      {mode === 'category' ? 'Par catégorie' : 'Par magasin'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Pressable
              style={[styles.shareButton, { borderColor: theme.border }]}
              onPress={handleShare}
              hitSlop={6}
              accessibilityLabel="Partager la liste de courses"
            >
              <MaterialCommunityIcons name="share-variant-outline" size={22} color={theme.tint} />
            </Pressable>
          </View>

          {sections.map(({ key, title, color, icon, items: sectionItems }) => {
            return (
              <View key={key} style={styles.section}>
                <View style={styles.sectionHeader}>
                  <View style={[styles.iconBadge, { backgroundColor: color }]}>
                    <MaterialCommunityIcons name={icon as any} size={16} color={getContrastTextColor(color)} />
                  </View>
                  <Text style={[styles.sectionTitle, { color: theme.text }]}>{title}</Text>
                </View>

                {sectionItems.map((item) => {
                  const key = rowKey(item);
                  const isChecked = item.checked;
                  return (
                    <Pressable
                      key={key}
                      style={[styles.itemRow, { borderColor: theme.border }]}
                      onPress={() => toggleChecked(item)}
                      onLongPress={viewMode === 'store' ? () => setStoreMenuItem(item) : undefined}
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
                      <Text
                        style={[styles.itemLabel, { color: theme.text }, isChecked && styles.itemLabelChecked]}
                      >
                        {item.name} — {item.quantity} {item.unit}
                      </Text>
                      {item.id ? (
                        <Pressable onPress={() => handleRemoveManual(item)} hitSlop={8}>
                          <Text style={[styles.removeLabel, { color: '#d64545' }]}>Retirer</Text>
                        </Pressable>
                      ) : null}
                    </Pressable>
                  );
                })}

                {quickAddSection === key ? (
                  <View style={[styles.quickAddRow, { borderColor: theme.border }]}>
                    <TextInput
                      style={[styles.quickAddInput, { color: theme.text }]}
                      placeholder="Nouvel article (ex. papier de toilette)"
                      placeholderTextColor={`${theme.text}55`}
                      value={quickAddName}
                      onChangeText={setQuickAddName}
                      onSubmitEditing={() => handleQuickAdd({ key })}
                      returnKeyType="done"
                      autoFocus
                      autoCapitalize="sentences"
                      editable={!quickAddSubmitting}
                    />
                    <Pressable
                      onPress={() => handleQuickAdd({ key })}
                      disabled={quickAddSubmitting || !quickAddName.trim()}
                      hitSlop={8}
                      accessibilityLabel="Valider l'ajout"
                    >
                      <MaterialCommunityIcons
                        name="check-circle"
                        size={26}
                        color={quickAddName.trim() ? theme.tint : `${theme.text}33`}
                      />
                    </Pressable>
                    <Pressable onPress={closeQuickAdd} hitSlop={8} accessibilityLabel="Annuler l'ajout">
                      <MaterialCommunityIcons name="close-circle-outline" size={26} color={`${theme.text}88`} />
                    </Pressable>
                  </View>
                ) : (
                  <Pressable
                    style={styles.quickAddButton}
                    onPress={() => {
                      setQuickAddSection(key);
                      setQuickAddName('');
                    }}
                    hitSlop={6}
                    accessibilityLabel={`Ajouter un article à ${title}`}
                  >
                    <MaterialCommunityIcons name="plus-circle-outline" size={26} color={theme.tint} />
                  </Pressable>
                )}
              </View>
            );
          })}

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
  quickAddButton: {
    alignSelf: 'flex-start',
    paddingVertical: 6,
    paddingLeft: 2,
  },
  quickAddRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  quickAddInput: {
    flex: 1,
    fontSize: 15,
    paddingVertical: 6,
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
