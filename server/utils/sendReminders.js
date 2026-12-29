import webpush from "web-push";
import MealPlanEntry from "../models/MealPlanEntry.js";
import ManualShoppingItem from "../models/ManualShoppingItem.js";
import UserIngredientPreference from "../models/UserIngredientPreference.js";
import NotificationSettings from "../models/NotificationSettings.js";
import PushSubscription from "../models/PushSubscription.js";
import { loadShoppingList } from "./shoppingListData.js";
import { parseISODateUTC, shiftDays } from "./dateRange.js";
import { localNow, isDue, itemsToDefrost, defrostMessage, shoppingMessage } from "./reminders.js";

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

async function defrostReminder(userId, today) {
  const tomorrow = shiftDays(parseISODateUTC(today, "start"), 1);
  const [entries, prefs] = await Promise.all([
    MealPlanEntry.find({ userId, plannedDay: { $gte: tomorrow, $lt: shiftDays(tomorrow, 1) } }).populate("itemId"),
    UserIngredientPreference.find({ userId, neverFrozen: true }),
  ]);
  const found = itemsToDefrost(entries, new Set(prefs.map((p) => p.ingredientNameLower)));
  return found.ingredients.length ? defrostMessage(found) : null;
}

// Les périodes sont choisies sur le téléphone : on les retrouve à partir des repas et articles
// enregistrés. La prochaine période (dans la semaine) passe avant celle en cours.
async function shoppingReminder(userId, today) {
  const todayDate = parseISODateUTC(today, "start");
  const filter = { userId, periodEnd: { $gte: todayDate }, periodStart: { $lte: shiftDays(todayDate, 7) } };
  const docs = (
    await Promise.all([MealPlanEntry.find(filter), ManualShoppingItem.find(filter)])
  ).flat();
  const periods = new Map(docs.map((d) => [`${+d.periodStart}|${+d.periodEnd}`, d]));
  const upcomingFirst = [...periods.values()].sort((a, b) => {
    const upcoming = (p) => (p.periodStart > todayDate ? 0 : 1);
    return upcoming(a) - upcoming(b) || a.periodStart - b.periodStart;
  });

  for (const { periodStart, periodEnd } of upcomingFirst) {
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
          due: settings.defrostEnabled && isDue(local, settings.defrostTime, settings.lastDefrostDate),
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
    } catch (err) {
      console.error("Rappels impossibles pour un utilisateur :", err.message);
    }
  }
  return sent;
}
