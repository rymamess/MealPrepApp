import mongoose from "mongoose";

// Override ponctuel d'un item de liste de courses, pour une période donnée uniquement —
// ne modifie pas les défauts persistants (UserIngredientPreference, UserCategoryStore)
// gérés dans server/routes/preferences.js. Un même document peut porter le magasin
// ponctuel (`store`) et/ou l'état coché (`checked`) ; ni l'un ni l'autre n'est requis
// puisqu'un doc peut exister pour un seul des deux.
const ShoppingListItemOverrideSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  periodStart: { type: Date, required: true },
  periodEnd: { type: Date, required: true },
  itemKey: { type: String, required: true, trim: true }, // nom normalisé (trim+lowercase), même clé que l'agrégation dans utils/shoppingList.js
  store: { type: String, trim: true },
  checked: { type: Boolean, default: false },
});

ShoppingListItemOverrideSchema.index({ userId: 1, periodStart: 1, periodEnd: 1, itemKey: 1 }, { unique: true });

export default mongoose.model(
  "ShoppingListItemOverride",
  ShoppingListItemOverrideSchema,
  "shoppingListItemOverrides"
);
