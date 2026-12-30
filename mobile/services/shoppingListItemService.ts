import { API_BASE_URL } from "@/constants/config";
import { apiFetch, authHeaders } from "@/services/apiClient";

export type ManualShoppingItemInput = {
  name: string;
  // Catégorie de base ou nom d'une catégorie personnelle.
  category: string;
  quantity: number;
  unit: string;
  periodStart: string;
  periodEnd: string;
};

export const createManualShoppingItem = async (input: ManualShoppingItemInput): Promise<{ _id: string }> => {
  const res = await apiFetch(`${API_BASE_URL}/shoppingListItems`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(await authHeaders()) },
    body: JSON.stringify(input),
  });
  if (!res.ok) throw new Error("Impossible d'ajouter cet ingrédient à la liste de courses");
  return res.json();
};

export const deleteManualShoppingItem = async (id: string): Promise<{ message: string }> => {
  const res = await apiFetch(`${API_BASE_URL}/shoppingListItems/${id}`, {
    method: "DELETE",
    headers: await authHeaders(),
  });
  if (!res.ok) throw new Error("Impossible de retirer cet ingrédient");
  return res.json();
};

// 🔹 Déplace ponctuellement un item vers un autre magasin pour cette période
// uniquement (store = null pour revenir au magasin par défaut).
export const setShoppingListItemStoreOverride = async (
  name: string,
  periodStart: string,
  periodEnd: string,
  store: string | null
): Promise<{ store: string | null }> => {
  const res = await apiFetch(`${API_BASE_URL}/shoppingListItems/store-override`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", ...(await authHeaders()) },
    body: JSON.stringify({ name, periodStart, periodEnd, store }),
  });
  if (!res.ok) throw new Error("Impossible de déplacer cet item");
  return res.json();
};

// 🔹 Coche/décoche un item pour cette période uniquement — reste coché tant que
// l'utilisateur ne le décoche pas manuellement (survit au changement d'onglet et au
// redémarrage de l'app).
export const setShoppingListItemChecked = async (
  name: string,
  periodStart: string,
  periodEnd: string,
  checked: boolean,
  checkedSources?: string[]
): Promise<{ checked: boolean }> => {
  const res = await apiFetch(`${API_BASE_URL}/shoppingListItems/checked`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", ...(await authHeaders()) },
    body: JSON.stringify({ name, periodStart, periodEnd, checked, checkedSources }),
  });
  if (!res.ok) throw new Error("Impossible de mettre à jour cet item");
  return res.json();
};

// 🔹 Modifie à la main la quantité d'une ligne issue des recettes, pour cette période uniquement.
// `quantity = null` rétablit la valeur calculée automatiquement.
export const setShoppingListItemQuantity = async (
  name: string,
  periodStart: string,
  periodEnd: string,
  quantity: number | null,
  unit?: string
): Promise<void> => {
  const res = await apiFetch(`${API_BASE_URL}/shoppingListItems/quantity`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", ...(await authHeaders()) },
    body: JSON.stringify({ name, periodStart, periodEnd, quantity, unit }),
  });
  if (!res.ok) throw new Error("Impossible de modifier la quantité");
};

// 🔹 Modifie la quantité d'un article ajouté manuellement.
export const updateManualShoppingItemQuantity = async (id: string, quantity: number): Promise<void> => {
  const res = await apiFetch(`${API_BASE_URL}/shoppingListItems/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", ...(await authHeaders()) },
    body: JSON.stringify({ quantity }),
  });
  if (!res.ok) throw new Error("Impossible de modifier la quantité");
};

// 🔹 « Il m'en manque » : sort un ingrédient « en réserve » de la section repliée pour cette période
// uniquement (le réglage de l'ingrédient reste « en réserve »).
export const setShoppingListItemNeeded = async (
  name: string,
  periodStart: string,
  periodEnd: string,
  needed: boolean
): Promise<{ needed: boolean }> => {
  const res = await apiFetch(`${API_BASE_URL}/shoppingListItems/needed`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", ...(await authHeaders()) },
    body: JSON.stringify({ name, periodStart, periodEnd, needed }),
  });
  if (!res.ok) throw new Error("Impossible de mettre à jour cet item");
  return res.json();
};
