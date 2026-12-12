import mongoose from "mongoose";
import { UNITS } from "./Meal.js";

const ManualShoppingItemSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  name: { type: String, required: true, trim: true },
  // Catégorie de base OU nom d'une UserCategory de l'utilisateur : validée par la route
  // (voir routes/shoppingListItems.js), pas par un enum, car les catégories perso sont dynamiques.
  category: { type: String, required: true, trim: true },
  quantity: { type: Number, required: true, min: 0 },
  unit: { type: String, enum: UNITS, required: true },
  periodStart: { type: Date, required: true },
  periodEnd: { type: Date, required: true },
  createdAt: { type: Date, default: Date.now },
});

ManualShoppingItemSchema.index({ userId: 1, periodStart: 1 });

export default mongoose.model("ManualShoppingItem", ManualShoppingItemSchema, "manualShoppingItems");
