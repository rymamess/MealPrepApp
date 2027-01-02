import { API_BASE_URL } from "@/constants/config";
import { apiFetch, authHeaders } from "@/services/apiClient";
import { MealPlanEntry, MealType, PlannableItemType, ShoppingListItem } from "@/types/MealPlan";

export const fetchMealPlan = async (start: string, end: string): Promise<MealPlanEntry[]> => {
  const res = await apiFetch(`${API_BASE_URL}/mealPlan?start=${start}&end=${end}`, {
    headers: await authHeaders(),
  });
  if (!res.ok) throw new Error("Erreur lors de la récupération du planning");
  return res.json();
};

export const fetchShoppingList = async (start: string, end: string): Promise<ShoppingListItem[]> => {
  const res = await apiFetch(`${API_BASE_URL}/mealPlan/shopping-list?start=${start}&end=${end}`, {
    headers: await authHeaders(),
  });
  if (!res.ok) throw new Error("Erreur lors de la récupération de la liste de courses");
  return res.json();
};

export type MealPlanEntryInput = {
  itemType: PlannableItemType;
  itemId: string;
  mealType: MealType;
  servings: number;
  periodStart: string;
  periodEnd: string;
  plannedDay?: string | null;
};

export const createMealPlanEntry = async (entry: MealPlanEntryInput): Promise<MealPlanEntry> => {
  const res = await apiFetch(`${API_BASE_URL}/mealPlan`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(await authHeaders()) },
    body: JSON.stringify(entry),
  });
  if (!res.ok) throw new Error("Impossible d'ajouter cette recette au planning");
  return res.json();
};

export const updateMealPlanEntry = async (
  id: string,
  patch: Partial<Omit<MealPlanEntryInput, "itemType" | "itemId"> & { fresh: boolean; done: boolean }>
): Promise<MealPlanEntry> => {
  const res = await apiFetch(`${API_BASE_URL}/mealPlan/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", ...(await authHeaders()) },
    body: JSON.stringify(patch),
  });
  if (!res.ok) throw new Error("Impossible de modifier cette entrée de planning");
  return res.json();
};

export const deleteMealPlanEntry = async (id: string): Promise<{ message: string }> => {
  const res = await apiFetch(`${API_BASE_URL}/mealPlan/${id}`, {
    method: "DELETE",
    headers: await authHeaders(),
  });
  if (!res.ok) throw new Error("Impossible de retirer cette recette du planning");
  return res.json();
};

// Copie tous les repas de la période source vers une nouvelle période qui commence à targetStart.
export const duplicateMealPlan = async (
  sourceStart: string,
  sourceEnd: string,
  targetStart: string
): Promise<{ created: number; skipped: number }> => {
  const res = await apiFetch(`${API_BASE_URL}/mealPlan/duplicate`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(await authHeaders()) },
    body: JSON.stringify({ sourceStart, sourceEnd, targetStart }),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.error ?? "Impossible de dupliquer le planning");
  }
  return res.json();
};

// Vide une période : supprime tous les repas affichés pour cette plage.
export const resetMealPlanPeriod = async (start: string, end: string): Promise<{ deleted: number }> => {
  const res = await apiFetch(`${API_BASE_URL}/mealPlan/period?start=${start}&end=${end}`, {
    method: "DELETE",
    headers: await authHeaders(),
  });
  if (!res.ok) throw new Error("Impossible de réinitialiser cette période");
  return res.json();
};
