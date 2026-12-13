import mongoose from "mongoose";

const FavoriteIngredientSchema = new mongoose.Schema(
  {
    itemType: { type: String, enum: ["Ingredient", "UserIngredient"], required: true },
    itemId: { type: mongoose.Schema.Types.ObjectId, required: true, refPath: "favoriteIngredients.itemType" },
  },
  { _id: false }
);

const FavoriteMealSchema = new mongoose.Schema(
  {
    itemType: { type: String, enum: ["Meal", "UserMeal"], required: true },
    itemId: { type: mongoose.Schema.Types.ObjectId, required: true, refPath: "favoriteMeals.itemType" },
  },
  { _id: false }
);

const UserSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  name: { type: String },
  passwordReset: {
    type: new mongoose.Schema(
      {
        codeHash: { type: String, required: true },
        expiresAt: { type: Date, required: true },
        attempts: { type: Number, default: 0 },
        requestedAt: { type: Date, required: true },
      },
      { _id: false }
    ),
    default: undefined,
  },
  favoriteIngredients: { type: [FavoriteIngredientSchema], default: [] },
  favoriteMeals: { type: [FavoriteMealSchema], default: [] },
  createdAt: { type: Date, default: Date.now },
});

export default mongoose.model("User", UserSchema, "users");
