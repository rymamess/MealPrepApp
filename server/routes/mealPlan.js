import express from "express";
import MealPlanEntry from "../models/MealPlanEntry.js";
import Meal from "../models/Meal.js";
import UserMeal from "../models/UserMeal.js";
import ManualShoppingItem from "../models/ManualShoppingItem.js";
import UserIngredientPreference from "../models/UserIngredientPreference.js";
import UserCategoryStore from "../models/UserCategoryStore.js";
import ShoppingListItemOverride from "../models/ShoppingListItemOverride.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { computeShoppingList, applyUserPreferences } from "../utils/shoppingList.js";
import { parseISODateUTC, parseQueryRange, overlapFilter, daysBetween, shiftDays } from "../utils/dateRange.js";

const router = express.Router();

const MEAL_TYPES = ["Breakfast", "Snack", "Lunch", "Dinner", "Dessert"];
const ITEM_TYPES = ["Meal", "UserMeal"];

router.use(requireAuth);

// 🔹 GET meal plan entries overlapping a date range
router.get("/", async (req, res) => {
  try {
    const range = parseQueryRange(req, res);
    if (!range) return;

    const entries = await MealPlanEntry.find(overlapFilter(req.userId, range.startDate, range.endDate))
      .populate("itemId")
      .sort({ periodStart: 1, createdAt: 1 });

    res.json(entries);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 🔹 GET aggregated shopping list (recettes planifiées + items ajoutés manuellement) pour une plage
router.get("/shopping-list", async (req, res) => {
  try {
    const range = parseQueryRange(req, res);
    if (!range) return;

    const filter = overlapFilter(req.userId, range.startDate, range.endDate);
    const [entries, manualItems, ingredientPrefDocs, categoryStoreDocs, itemOverrideDocs] = await Promise.all([
      MealPlanEntry.find(filter).populate("itemId"),
      ManualShoppingItem.find(filter),
      UserIngredientPreference.find({ userId: req.userId }),
      UserCategoryStore.find({ userId: req.userId }),
      ShoppingListItemOverride.find({ userId: req.userId, periodStart: range.startDate, periodEnd: range.endDate }),
    ]);

    const ingredientPrefs = new Map(ingredientPrefDocs.map((p) => [p.ingredientNameLower, p]));
    const categoryStores = new Map(categoryStoreDocs.map((c) => [c.category, c.store]));
    const itemOverrides = new Map(itemOverrideDocs.map((o) => [o.itemKey, o]));

    const items = computeShoppingList(entries, manualItems);
    res.json(applyUserPreferences(items, { ingredientPrefs, categoryStores, itemOverrides }));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 🔹 POST create a meal plan entry
router.post("/", async (req, res) => {
  try {
    const { periodStart, periodEnd, plannedDay, mealType, itemType, itemId, servings } = req.body;

    const startDate = parseISODateUTC(periodStart, "start");
    const endDate = parseISODateUTC(periodEnd, "end");
    if (!startDate || !endDate) {
      return res.status(400).json({ error: "Invalid periodStart or periodEnd" });
    }
    if (startDate > endDate) {
      return res.status(400).json({ error: "periodStart must be before periodEnd" });
    }
    if (!MEAL_TYPES.includes(mealType)) {
      return res.status(400).json({ error: "Invalid mealType" });
    }
    if (!ITEM_TYPES.includes(itemType) || !itemId) {
      return res.status(400).json({ error: "Invalid itemType or itemId" });
    }
    if (!servings || servings < 1) {
      return res.status(400).json({ error: "servings must be at least 1" });
    }

    if (itemType === "UserMeal") {
      const userMeal = await UserMeal.findOne({ _id: itemId, userId: req.userId });
      if (!userMeal) return res.status(404).json({ error: "UserMeal not found" });
    } else {
      const meal = await Meal.findById(itemId);
      if (!meal) return res.status(404).json({ error: "Meal not found" });
    }

    const plannedDayDate = plannedDay ? parseISODateUTC(plannedDay, "start") : null;

    const entry = await MealPlanEntry.create({
      userId: req.userId,
      periodStart: startDate,
      periodEnd: endDate,
      plannedDay: plannedDayDate,
      mealType,
      itemType,
      itemId,
      servings,
    });

    const populated = await entry.populate("itemId");
    res.status(201).json(populated);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// 🔹 POST duplicate : copie les entrées de la période source vers une nouvelle période qui
// commence à `targetStart`. Toutes les dates de chaque entrée (période, jour prévu) sont
// décalées du même nombre de jours. Les repas dont la recette n'existe plus sont ignorés.
// Les articles ajoutés à la main dans la liste de courses ne sont pas copiés.
router.post("/duplicate", async (req, res) => {
  try {
    const { sourceStart, sourceEnd, targetStart } = req.body;
    const srcStart = parseISODateUTC(sourceStart, "start");
    const srcEnd = parseISODateUTC(sourceEnd, "end");
    const dstStart = parseISODateUTC(targetStart, "start");
    if (!srcStart || !srcEnd || !dstStart) {
      return res.status(400).json({ error: "Invalid sourceStart, sourceEnd or targetStart" });
    }
    if (srcStart > srcEnd) {
      return res.status(400).json({ error: "sourceStart must be before sourceEnd" });
    }
    const offset = daysBetween(srcStart, dstStart);
    if (offset === 0) {
      return res.status(400).json({ error: "La nouvelle période doit être différente de la période d'origine" });
    }

    const entries = await MealPlanEntry.find(overlapFilter(req.userId, srcStart, srcEnd)).populate("itemId");
    const copyable = entries.filter((e) => e.itemId);

    const created = await MealPlanEntry.insertMany(
      copyable.map((e) => ({
        userId: req.userId,
        periodStart: shiftDays(e.periodStart, offset),
        periodEnd: shiftDays(e.periodEnd, offset),
        plannedDay: e.plannedDay ? shiftDays(e.plannedDay, offset) : null,
        mealType: e.mealType,
        itemType: e.itemType,
        itemId: e.itemId._id,
        servings: e.servings,
      }))
    );

    res.status(201).json({ created: created.length, skipped: entries.length - copyable.length });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// 🔹 PUT update a meal plan entry (quantité, créneau, période, jour indicatif)
router.put("/:id", async (req, res) => {
  try {
    const updates = {};

    if (req.body.mealType !== undefined) {
      if (!MEAL_TYPES.includes(req.body.mealType)) {
        return res.status(400).json({ error: "Invalid mealType" });
      }
      updates.mealType = req.body.mealType;
    }

    if (req.body.servings !== undefined) {
      if (!req.body.servings || req.body.servings < 1) {
        return res.status(400).json({ error: "servings must be at least 1" });
      }
      updates.servings = req.body.servings;
    }

    if (req.body.periodStart !== undefined) {
      const startDate = parseISODateUTC(req.body.periodStart, "start");
      if (!startDate) return res.status(400).json({ error: "Invalid periodStart" });
      updates.periodStart = startDate;
    }

    if (req.body.periodEnd !== undefined) {
      const endDate = parseISODateUTC(req.body.periodEnd, "end");
      if (!endDate) return res.status(400).json({ error: "Invalid periodEnd" });
      updates.periodEnd = endDate;
    }

    if (req.body.plannedDay !== undefined) {
      updates.plannedDay = req.body.plannedDay ? parseISODateUTC(req.body.plannedDay, "start") : null;
    }

    if (updates.periodStart && updates.periodEnd && updates.periodStart > updates.periodEnd) {
      return res.status(400).json({ error: "periodStart must be before periodEnd" });
    }

    const updated = await MealPlanEntry.findOneAndUpdate(
      { _id: req.params.id, userId: req.userId },
      { $set: updates },
      { new: true, runValidators: true }
    ).populate("itemId");

    if (!updated) return res.status(404).json({ error: "MealPlanEntry not found" });
    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// 🔹 DELETE a meal plan entry
// 🔹 DELETE reset : supprime toutes les entrées affichées pour une plage (celles dont la période
// chevauche [start, end], comme GET /). Doit rester déclarée avant "/:id". Les articles ajoutés
// à la main dans la liste de courses ne sont pas touchés.
router.delete("/period", async (req, res) => {
  try {
    const range = parseQueryRange(req, res);
    if (!range) return;
    const result = await MealPlanEntry.deleteMany(overlapFilter(req.userId, range.startDate, range.endDate));
    res.json({ deleted: result.deletedCount });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const deleted = await MealPlanEntry.findOneAndDelete({ _id: req.params.id, userId: req.userId });
    if (!deleted) return res.status(404).json({ error: "MealPlanEntry not found" });
    res.json({ message: "MealPlanEntry deleted" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
