import mongoose from "mongoose";
import { UNITS } from "./Meal.js";

// Override ponctuel d'un item de liste de courses, pour une période donnée uniquement —
// ne modifie pas les défauts persistants (UserIngredientPreference, UserCategoryStore)
// gérés dans server/routes/preferences.js. Un même document peut porter le magasin
// ponctuel (`store`), l'état coché (`checked`) et/ou une quantité modifiée à la main
// (`quantity` + `unit`) ; aucun n'est requis puisqu'un doc peut exister pour un seul d'entre eux.
const ShoppingListItemOverrideSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  periodStart: { type: Date, required: true },
  periodEnd: { type: Date, required: true },
  itemKey: { type: String, required: true, trim: true }, // nom normalisé (trim+lowercase), même clé que l'agrégation dans utils/shoppingList.js
  store: { type: String, trim: true },
  checked: { type: Boolean, default: false },
  // Coché repas par repas (vue « Repas ») : ids des entrées du planning et des articles manuels
  // dont la part est couverte. Sans effet quand `checked` est vrai (tout est couvert).
  checkedSources: { type: [String], default: undefined },
  // « Il m'en manque » : sort un ingrédient « en réserve » de la section repliée pour cette période.
  needed: { type: Boolean, default: false },
  // Quantité saisie à la main : remplace la valeur calculée automatiquement pour cette période
  // (voir applyUserPreferences). Absente tant que l'utilisateur n'a rien modifié.
  quantity: { type: Number, min: 0 },
  unit: { type: String, enum: UNITS },
});

ShoppingListItemOverrideSchema.index({ userId: 1, periodStart: 1, periodEnd: 1, itemKey: 1 }, { unique: true });

export default mongoose.model(
  "ShoppingListItemOverride",
  ShoppingListItemOverrideSchema,
  "shoppingListItemOverrides"
);
