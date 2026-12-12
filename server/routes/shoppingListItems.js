import express from "express";
import ManualShoppingItem from "../models/ManualShoppingItem.js";
import ShoppingListItemOverride from "../models/ShoppingListItemOverride.js";
import UserCategory from "../models/UserCategory.js";
import { INGREDIENT_CATEGORIES } from "../models/Ingredient.js";
import { UNITS } from "../models/Meal.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { parseISODateUTC } from "../utils/dateRange.js";

const router = express.Router();

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

router.use(requireAuth);

// 🔹 POST créer (ou fusionner avec un item existant du même nom+unité+période) un item
// de liste de courses ajouté manuellement
router.post("/", async (req, res) => {
  try {
    const { name, category, quantity, unit, periodStart, periodEnd } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ error: "Name is required" });
    }
    if (typeof category !== "string" || !category.trim()) {
      return res.status(400).json({ error: "Invalid category" });
    }
    if (!INGREDIENT_CATEGORIES.includes(category)) {
      const custom = await UserCategory.exists({ userId: req.userId, name: category });
      if (!custom) return res.status(400).json({ error: "Invalid category" });
    }
    if (!UNITS.includes(unit)) {
      return res.status(400).json({ error: "Invalid unit" });
    }
    if (!quantity || quantity <= 0) {
      return res.status(400).json({ error: "quantity must be greater than 0" });
    }

    const startDate = parseISODateUTC(periodStart, "start");
    const endDate = parseISODateUTC(periodEnd, "end");
    if (!startDate || !endDate) {
      return res.status(400).json({ error: "Invalid periodStart or periodEnd" });
    }
    if (startDate > endDate) {
      return res.status(400).json({ error: "periodStart must be before periodEnd" });
    }

    const trimmedName = name.trim();

    const existing = await ManualShoppingItem.findOne({
      userId: req.userId,
      name: new RegExp(`^${escapeRegex(trimmedName)}$`, "i"),
      unit,
      periodStart: startDate,
      periodEnd: endDate,
    });

    if (existing) {
      existing.quantity += quantity;
      await existing.save();
      return res.json(existing);
    }

    const created = await ManualShoppingItem.create({
      userId: req.userId,
      name: trimmedName,
      category,
      quantity,
      unit,
      periodStart: startDate,
      periodEnd: endDate,
    });

    res.status(201).json(created);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// 🔹 PUT déplacer ponctuellement un item de liste de courses vers un autre magasin,
// pour la période donnée uniquement (ne modifie pas les défauts persistants). `store`
// vide/absent revient au magasin par défaut (supprime l'override).
router.put("/store-override", async (req, res) => {
  try {
    const { name, periodStart, periodEnd, store } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ error: "Name is required" });
    }

    const startDate = parseISODateUTC(periodStart, "start");
    const endDate = parseISODateUTC(periodEnd, "end");
    if (!startDate || !endDate) {
      return res.status(400).json({ error: "Invalid periodStart or periodEnd" });
    }

    const itemKey = name.trim().toLowerCase();
    const filter = { userId: req.userId, periodStart: startDate, periodEnd: endDate, itemKey };

    if (!store || !store.trim()) {
      // Ne supprime le document que s'il ne porte pas non plus un état coché à conserver.
      const existing = await ShoppingListItemOverride.findOne(filter);
      if (existing?.checked) {
        existing.store = undefined;
        await existing.save();
      } else {
        await ShoppingListItemOverride.deleteOne(filter);
      }
      return res.json({ store: null });
    }

    await ShoppingListItemOverride.findOneAndUpdate(
      filter,
      { $set: { store: store.trim() } },
      { upsert: true, setDefaultsOnInsert: true }
    );
    res.json({ store: store.trim() });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// 🔹 PUT cocher/décocher ponctuellement un item de liste de courses, pour la période
// donnée uniquement. Persiste jusqu'à ce que l'utilisateur le décoche manuellement
// (ne se réinitialise pas au changement d'onglet ni au redémarrage de l'app).
router.put("/checked", async (req, res) => {
  try {
    const { name, periodStart, periodEnd, checked } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ error: "Name is required" });
    }

    const startDate = parseISODateUTC(periodStart, "start");
    const endDate = parseISODateUTC(periodEnd, "end");
    if (!startDate || !endDate) {
      return res.status(400).json({ error: "Invalid periodStart or periodEnd" });
    }

    const itemKey = name.trim().toLowerCase();
    const filter = { userId: req.userId, periodStart: startDate, periodEnd: endDate, itemKey };
    const isChecked = Boolean(checked);

    const updated = await ShoppingListItemOverride.findOneAndUpdate(
      filter,
      { $set: { checked: isChecked } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    // Pas de magasin ponctuel et plus coché : plus rien à retenir pour cet item, on nettoie.
    if (!isChecked && !updated.store) {
      await ShoppingListItemOverride.deleteOne(filter);
    }

    res.json({ checked: isChecked });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// 🔹 DELETE retirer un item ajouté manuellement
router.delete("/:id", async (req, res) => {
  try {
    const deleted = await ManualShoppingItem.findOneAndDelete({ _id: req.params.id, userId: req.userId });
    if (!deleted) return res.status(404).json({ error: "ManualShoppingItem not found" });
    res.json({ message: "ManualShoppingItem deleted" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
