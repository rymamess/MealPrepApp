import express from "express";
import { createHash, timingSafeEqual } from "node:crypto";
import NotificationSettings from "../models/NotificationSettings.js";
import PushSubscription from "../models/PushSubscription.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { isValidTime, isValidTimezone } from "../utils/reminders.js";
import { pushConfigured, sendDueReminders, sendToUser } from "../utils/sendReminders.js";

const router = express.Router();

const digest = (value) => createHash("sha256").update(value).digest();

router.use((req, res, next) => {
  if (!pushConfigured()) return res.status(503).json({ error: "Les notifications ne sont pas encore configurées sur le serveur." });
  next();
});

// 🔹 Planificateur externe : à appeler toutes les 15 minutes avec « Authorization: Bearer <CRON_SECRET> ».
router.all("/run", async (req, res) => {
  const secret = process.env.CRON_SECRET;
  const given = req.get("authorization") ?? "";
  if (!secret || !timingSafeEqual(digest(given), digest(`Bearer ${secret}`))) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  try {
    res.json({ sent: await sendDueReminders() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.use(requireAuth);

const publicSettings = (s) => ({
  defrostEnabled: s.defrostEnabled,
  defrostDay: s.defrostDay,
  defrostTime: s.defrostTime,
  shoppingEnabled: s.shoppingEnabled,
  shoppingDay: s.shoppingDay,
  shoppingTime: s.shoppingTime,
});

router.get("/config", async (req, res) => {
  try {
    const settings =
      (await NotificationSettings.findOne({ userId: req.userId })) ?? new NotificationSettings({ userId: req.userId });
    res.json({ publicKey: process.env.VAPID_PUBLIC_KEY, settings: publicSettings(settings) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put("/settings", async (req, res) => {
  try {
    const updates = {};
    const { defrostEnabled, defrostDay, defrostTime, shoppingEnabled, shoppingDay, shoppingTime, timezone } = req.body;

    if (typeof defrostEnabled === "boolean") updates.defrostEnabled = defrostEnabled;
    if (typeof shoppingEnabled === "boolean") updates.shoppingEnabled = shoppingEnabled;
    for (const [field, value] of Object.entries({ defrostTime, shoppingTime })) {
      if (value === undefined) continue;
      if (!isValidTime(value)) return res.status(400).json({ error: `Invalid ${field}` });
      updates[field] = value;
    }
    for (const [field, value] of Object.entries({ defrostDay, shoppingDay })) {
      if (value === undefined) continue;
      if (!Number.isInteger(value) || value < 0 || value > 6) return res.status(400).json({ error: `Invalid ${field}` });
      updates[field] = value;
    }
    if (timezone !== undefined) {
      if (!isValidTimezone(timezone)) return res.status(400).json({ error: "Invalid timezone" });
      updates.timezone = timezone;
    }

    const saved = await NotificationSettings.findOneAndUpdate(
      { userId: req.userId },
      { $set: updates },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );
    res.json(publicSettings(saved));
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.post("/subscription", async (req, res) => {
  try {
    const { endpoint, keys } = req.body;
    if (typeof endpoint !== "string" || !endpoint.startsWith("https://") || !keys?.p256dh || !keys?.auth) {
      return res.status(400).json({ error: "Invalid subscription" });
    }
    await PushSubscription.findOneAndUpdate(
      { endpoint },
      { $set: { userId: req.userId, keys: { p256dh: keys.p256dh, auth: keys.auth } } },
      { upsert: true, runValidators: true }
    );
    res.status(201).json({ ok: true });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.delete("/subscription", async (req, res) => {
  try {
    await PushSubscription.deleteOne({ userId: req.userId, endpoint: String(req.body?.endpoint ?? "") });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/test", async (req, res) => {
  try {
    const sent = await sendToUser(req.userId, {
      title: "MealPrep",
      body: "Les notifications fonctionnent 👍",
      url: "/profile",
      tag: "test",
    });
    res.json({ sent });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
