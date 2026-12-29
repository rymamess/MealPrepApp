import mongoose from "mongoose";

// Override par ingrédient précis (identifié par son nom, comme dans l'agrégation de la
// liste de courses — server/utils/shoppingList.js — qui ne référence jamais l'_id du
// catalogue). `ingredientNameLower` sert uniquement au matching/index insensible à la
// casse ; `ingredientName` garde la casse d'origine pour l'affichage.
const UserIngredientPreferenceSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  ingredientName: { type: String, required: true, trim: true },
  ingredientNameLower: { type: String, required: true },
  store: { type: String, trim: true, default: null },
  category: { type: String, trim: true, default: null },
  // Place de l'ingrédient dans la liste de courses (voir applyUserPreferences) :
  // - 'pantry' : toujours à la maison (huile, épices…), rangé dans la section repliée « En réserve » ;
  // - 'never'  : jamais dans la liste (eau…) ;
  // - 'normal' : explicitement normal (utile pour annuler un défaut comme « eau ») ;
  // - null     : pas de réglage -> défaut (voir DEFAULT_NEVER_NAMES).
  mode: { type: String, enum: ["normal", "pantry", "never"], default: null },
  // Viande ou poisson qui ne passe pas par le congélateur : pas de rappel de décongélation.
  neverFrozen: { type: Boolean, default: false },
});

UserIngredientPreferenceSchema.pre("validate", function setLowerName(next) {
  if (this.ingredientName) this.ingredientNameLower = this.ingredientName.trim().toLowerCase();
  next();
});

UserIngredientPreferenceSchema.index({ userId: 1, ingredientNameLower: 1 }, { unique: true });

export default mongoose.model(
  "UserIngredientPreference",
  UserIngredientPreferenceSchema,
  "userIngredientPreferences"
);
