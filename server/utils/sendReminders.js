import webpush from "web-push";
import MealPlanEntry from "../models/MealPlanEntry.js";
import ManualShoppingItem from "../models/ManualShoppingItem.js";
import UserIngredientPreference from "../models/UserIngredientPreference.js";
import NotificationSettings from "../models/NotificationSettings.js";
import PushSubscription from "../models/PushSubscription.js";
import { loadShoppingList } from "./shoppingListData.js";
import { parseISODateUTC, shiftDays } from "./dateRange.js";
import {
  localNow,
  isDue,
  isCustomDue,
  itemsToDefrost,
  defrostMessage,
  shoppingMessage,
  customMessage,
} from "./reminders.js";

export const pushConfigured = () => Boolean(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);

// Envoie à tous les appareils de l'utilisateur ; les abonnements expirés sont supprimés.
export async function sendToUser(userId, message) {
  const vapidDetails = {
    subject: process.env.VAPID_SUBJECT || "https://mealprepapp-hbww.onrender.com",
    publicKey: process.env.VAPID_PUBLIC_KEY,
    privateKey: process.env.VAPID_PRIVATE_KEY,
  };
  const subscriptions = await PushSubscription.find({ userId });
  let sent = 0;
  for (const { _id, endpoint, keys } of subscriptions) {
    try {
      await webpush.sendNotification(
        { endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } },
        JSON.stringify(message),
        { vapidDetails, TTL: 12 * 60 * 60, urgency: "high", timeout: 10000 }
      );
      sent += 1;
    } catch (err) {
      if (err.statusCode === 404 || err.statusCode === 410) await PushSubscription.deleteOne({ _id });
      else console.error("Envoi de notification impossible :", err.statusCode ?? err.message);
    }
  }
  return sent;
}

// Les périodes sont choisies sur le téléphone : on les retrouve à partir de ce qui est enregistré.
// La prochaine période (qui commence dans la semaine) passe avant celle en cours.
async function activePeriods(models, userId, todayDate) {
  const filter = { userId, periodEnd: { $gte: todayDate }, periodStart: { $lte: shiftDays(todayDate, 6) } };
  const docs = (await Promise.all(models.map((model) => model.find(filter)))).flat();
  const periods = new Map(docs.map((d) => [`${+d.periodStart}|${+d.periodEnd}`, d]));
  const upcoming = (p) => (p.periodStart >= todayDate ? 0 : 1);
  return [...periods.values()].sort((a, b) => upcoming(a) - upcoming(b) || a.periodStart - b.periodStart);
}

async function defrostReminder(userId, today) {
  const [period] = await activePeriods([MealPlanEntry], userId, parseISODateUTC(today, "start"));
  if (!period) return null;
  const [entries, prefs] = await Promise.all([
    MealPlanEntry.find({ userId, periodStart: period.periodStart, periodEnd: period.periodEnd }).populate("itemId"),
    UserIngredientPreference.find({ userId, neverFrozen: true }),
  ]);
  const items = itemsToDefrost(entries, new Set(prefs.map((p) => p.ingredientNameLower)));
  return items.length ? defrostMessage(items) : null;
}

async function shoppingReminder(userId, today) {
  const periods = await activePeriods([MealPlanEntry, ManualShoppingItem], userId, parseISODateUTC(today, "start"));
  for (const { periodStart, periodEnd } of periods) {
    const items = await loadShoppingList(userId, periodStart, periodEnd);
    const count = items.filter((i) => !i.checked && !i.pantry).length;
    if (count > 0) return shoppingMessage(count);
  }
  return null;
}

// Appelé régulièrement par le planificateur externe (voir routes/notifications.js).
export async function sendDueReminders(now = new Date()) {
  let sent = 0;
  const userIds = await PushSubscription.distinct("userId");
  for (const userId of userIds) {
    try {
      const settings = await NotificationSettings.findOne({ userId });
      if (!settings) continue;
      const local = localNow(settings.timezone, now);
      const reminders = [
        {
          due:
            settings.defrostEnabled &&
            local.weekday === settings.defrostDay &&
            isDue(local, settings.defrostTime, settings.lastDefrostDate),
          field: "lastDefrostDate",
          build: defrostReminder,
        },
        {
          due:
            settings.shoppingEnabled &&
            local.weekday === settings.shoppingDay &&
            isDue(local, settings.shoppingTime, settings.lastShoppingDate),
          field: "lastShoppingDate",
          build: shoppingReminder,
        },
      ];
      for (const { due, field, build } of reminders) {
        if (!due) continue;
        const message = await build(userId, local.date);
        if (!message) continue;
        // Réservé avant l'envoi : deux appels simultanés n'envoient pas deux notifications.
        const claimed = await NotificationSettings.updateOne(
          { _id: settings._id, [field]: { $ne: local.date } },
          { $set: { [field]: local.date } }
        );
        if (claimed.modifiedCount) sent += await sendToUser(userId, message);
      }
      for (const reminder of settings.reminders) {
        if (!isCustomDue(local, reminder)) continue;
        const claimed = await NotificationSettings.updateOne(
          { _id: settings._id, reminders: { $elemMatch: { _id: reminder._id, lastSentDate: { $ne: local.date } } } },
          { $set: { "reminders.$.lastSentDate": local.date } }
        );
        if (claimed.modifiedCount) sent += await sendToUser(userId, customMessage(reminder));
      }
    } catch (err) {
      console.error("Rappels impossibles pour un utilisateur :", err.message);
    }
  }
  return sent;
}
