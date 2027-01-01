import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import dotenv from "dotenv";

import authRouter from "./routes/auth.js";
import ingredientsRouter from "./routes/ingredients.js";
import mealsRouter from "./routes/meals.js";
import mealPlanRouter from "./routes/mealPlan.js";
import shoppingListItemsRouter from "./routes/shoppingListItems.js";
import userMealsRouter from "./routes/userMeals.js";
import preferencesRouter from "./routes/preferences.js";
import notificationsRouter from "./routes/notifications.js";

dotenv.config();

const app = express();
// Render est derrière un proxy : nécessaire pour que la limite de tentatives voie la vraie adresse IP.
app.set("trust proxy", 1);
app.use(cors());
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ limit: "10mb", extended: true }));

// Ping de "réveil" (voir .github/workflows/keep-alive.yml) : léger, sans auth, et il
// interroge Mongo pour garder aussi le cluster Atlas actif. Placé avant le log pour ne
// pas polluer les logs Render toutes les 10 minutes.
app.get("/health", async (req, res) => {
  try {
    await mongoose.connection.db.admin().ping();
    res.json({ ok: true });
  } catch (err) {
    res.status(503).json({ ok: false });
  }
});

app.use((req, res, next) => {
  console.log("Incoming request:", req.method, req.url);
  next();
});

// Version déployée (Render fournit RENDER_GIT_COMMIT) : permet de vérifier qu'un push est en ligne.
app.get("/version", (req, res) => {
  res.json({ commit: (process.env.RENDER_GIT_COMMIT || "unknown").slice(0, 7) });
});

app.get("/", (req, res) => {
  res.send("🍲 MealPrep API is running!");
});

app.use("/auth", authRouter);
app.use("/ingredients", ingredientsRouter);
app.use("/meals", mealsRouter);
app.use("/mealPlan", mealPlanRouter);
app.use("/shoppingListItems", shoppingListItemsRouter);
app.use("/userMeals", userMealsRouter);
app.use("/preferences", preferencesRouter);
app.use("/notifications", notificationsRouter);

const PORT = process.env.PORT || 5000;

mongoose.connect(process.env.MONGO_URI)
  .then(() => {
    app.listen(PORT, () => console.log(`🍲 MealPrep API running on port ${PORT}`));
  })
  .catch(err => console.log(err));
