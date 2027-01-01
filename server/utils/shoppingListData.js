import MealPlanEntry from "../models/MealPlanEntry.js";
import "../models/Meal.js";
import "../models/UserMeal.js";
import ManualShoppingItem from "../models/ManualShoppingItem.js";
import UserIngredientPreference from "../models/UserIngredientPreference.js";
import UserCategoryStore from "../models/UserCategoryStore.js";
import ShoppingListItemOverride from "../models/ShoppingListItemOverride.js";
import { computeShoppingList, applyUserPreferences } from "./shoppingList.js";
import { overlapFilter } from "./dateRange.js";

// Liste de courses d'une période : recettes planifiées, ajouts manuels et réglages de l'utilisateur.
export async function loadShoppingList(userId, startDate, endDate) {
  const filter = overlapFilter(userId, startDate, endDate);
  const [entries, manualItems, ingredientPrefDocs, categoryStoreDocs, itemOverrideDocs] = await Promise.all([
    MealPlanEntry.find(filter).populate("itemId"),
    ManualShoppingItem.find(filter),
    UserIngredientPreference.find({ userId }),
    UserCategoryStore.find({ userId }),
    ShoppingListItemOverride.find({ userId, periodStart: startDate, periodEnd: endDate }),
  ]);

  return applyUserPreferences(computeShoppingList(entries, manualItems), {
    ingredientPrefs: new Map(ingredientPrefDocs.map((p) => [p.ingredientNameLower, p])),
    categoryStores: new Map(categoryStoreDocs.map((c) => [c.category, c.store])),
    itemOverrides: new Map(itemOverrideDocs.map((o) => [o.itemKey, o])),
  });
}
