import { IngredientCategory } from '@/constants/ingredientCategories';
import { Meal } from '@/types/Meal';
import { UserMeal } from '@/types/UserMeal';

export type MealType = 'Breakfast' | 'Snack' | 'Lunch' | 'Dinner' | 'Dessert';
export type PlannableItemType = 'Meal' | 'UserMeal';

export type MealPlanEntry = {
  _id: string;
  userId: string;
  periodStart: string; // 'YYYY-MM-DD'
  periodEnd: string; // 'YYYY-MM-DD'
  plannedDay: string | null; // 'YYYY-MM-DD', purement indicatif
  mealType: MealType;
  itemType: PlannableItemType;
  itemId: Meal | UserMeal; // populated by the server
  servings: number;
  fresh?: boolean; // « frais cette fois » : pas de rappel de décongélation
  done?: boolean; // coché comme fait ; sans effet sur la liste de courses
  createdAt: string;
};

// Part d'une ligne de courses pour un repas (ou pour l'ajout manuel quand `mealId` est nul).
export type ShoppingListPart = {
  mealId: string | null;
  mealName: string | null;
  quantity: number;
  unit: string;
  sources: string[];
  checked: boolean;
};

export type ShoppingListItem = {
  // Présent quand une contribution manuelle existe dans la ligne ('manual' ou 'mixed') —
  // permet de la retirer (voir source ci-dessous).
  id?: string;
  name: string;
  // Catégorie fixe (IngredientCategory) OU nom d'une UserCategory personnelle si un
  // override par ingrédient s'applique (voir server/utils/shoppingList.js#applyUserPreferences).
  category: IngredientCategory | string;
  quantity: number;
  unit: string;
  // 'recipe': vient uniquement des recettes planifiées.
  // 'manual': vient uniquement d'ajouts manuels.
  // 'mixed': recette + manuel fusionnés (retirer ne supprime que la part manuelle).
  source: 'recipe' | 'manual' | 'mixed';
  // Magasin résolu (override ingrédient > défaut catégorie > null). Ignoré par le tri
  // "par catégorie", utilisé par le tri "par magasin".
  store: string | null;
  // Coché, persisté côté serveur pour cette période (voir shoppingListItemService).
  checked: boolean;
  // Cochage par repas (vue « Repas »). Absents d'une liste mise en cache par une ancienne version.
  checkedSources?: string[];
  parts?: ShoppingListPart[];
  // true quand la quantité a été saisie à la main (et non calculée depuis les recettes) ;
  // `autoQuantity` / `autoUnit` donnent alors la valeur calculée automatiquement.
  // Réglage de l'ingrédient (voir « Mes ingrédients ») : 'pantry' = toujours à la maison.
  // `pantry` : la ligne est rangée dans la section repliée « En réserve » ; `needed` : l'utilisateur
  // a marqué « il m'en manque » pour cette liste (la ligne est alors affichée normalement).
  mode?: 'normal' | 'pantry' | 'never';
  pantry?: boolean;
  needed?: boolean;
  quantityEdited?: boolean;
  autoQuantity?: number;
  autoUnit?: string;
};
