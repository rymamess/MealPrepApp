import mongoose from "mongoose";
import { INGREDIENT_CATEGORIES } from "./Ingredient.js";

export const UNITS = ['g', 'kg', 'ml', 'l', 'unité', 'c. à soupe', 'c. à café', 'pincée', 'tasse', 'au goût'];
export const COOK_MODES = ['Plaque', 'Four', 'Airfryer', 'Micro-ondes', 'Grill', 'Aucune'];

export const IngredientSchema = new mongoose.Schema({
  name: { type: String, required: true },
  quantity: { type: Number, required: true, min: 0 },
  unit: { type: String, enum: UNITS, required: true },
  category: { type: String, enum: INGREDIENT_CATEGORIES },
});

export const MealBaseSchema = new mongoose.Schema({
  name: { type: String, required: true },
  photo: { type: String },
  category: {
    type: [String],
    enum: ['Breakfast','Snack','Lunch','Dinner','Dessert','Side'],
    required: true,
    validate: { validator: (arr) => Array.isArray(arr) && arr.length > 0, message: 'Au moins une catégorie est requise' },
  },
  prepTime: { type: Number },
  cookTime: { type: Number },
  cookMode: { type: String, enum: COOK_MODES, default: 'Plaque' },
  cookTemp: { type: Number }, // en °C, optionnel
  difficulty: { type: String, enum: ['Easy','Medium','Hard'] },
  servings: { type: Number },
  ingredients: [IngredientSchema],
  spices: [IngredientSchema],
  description: { type: String },
});

export default mongoose.model("Meal", MealBaseSchema);
