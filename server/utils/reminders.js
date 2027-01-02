// Logique pure des rappels : quand les envoyer et quoi écrire.
import { computeShoppingList } from "./shoppingList.js";

// Un rappel manqué (serveur indisponible) reste envoyable pendant ce délai, pas au-delà.
export const LATE_LIMIT_MINUTES = 180;
const FROZEN_CATEGORIES = ["Meat", "Seafood"];

export function isValidTimezone(timezone) {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: timezone });
    return typeof timezone === "string" && timezone.length > 0;
  } catch {
    return false;
  }
}

export const isValidTime = (time) => typeof time === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(time);

// Date, heure et jour de semaine tels que les voit l'utilisateur.
export function localNow(timezone, now = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(now)
      .map((p) => [p.type, p.value])
  );
  const date = `${parts.year}-${parts.month}-${parts.day}`;
  return {
    date,
    minutes: Number(parts.hour) * 60 + Number(parts.minute),
    weekday: new Date(`${date}T00:00:00Z`).getUTCDay(),
  };
}

const minutesOf = (time) => {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
};

export function isCustomDue(now, reminder) {
  if (!reminder.enabled) return false;
  if (reminder.repeat === "weekly" && reminder.day !== now.weekday) return false;
  if (reminder.repeat === "once" && reminder.date !== now.date) return false;
  return isDue(now, reminder.time, reminder.lastSentDate);
}

// Au moment où un rappel est créé ou réactivé : si son heure est déjà passée aujourd'hui, on le
// considère comme envoyé, pour qu'il ne parte pas immédiatement.
export const skipToday = (now, time) => (minutesOf(time) <= now.minutes ? now.date : null);

export const customMessage = (reminder) => ({
  title: "⏰ Rappel",
  body: reminder.text,
  url: "/profile",
  tag: `custom-${reminder._id}`,
});

export function isDue(now, time, lastSentDate) {
  const late = now.minutes - minutesOf(time);
  return late >= 0 && late <= LATE_LIMIT_MINUTES && lastSentDate !== now.date;
}

// Viandes et poissons à sortir pour ces repas (batch cooking : quantités totales). Congelés par
// défaut, sauf les ingrédients « jamais congelé » (noms en minuscules), les repas « frais » et les repas
// déjà faits.
export function itemsToDefrost(entries, neverFrozen = new Set()) {
  return computeShoppingList(entries.filter((e) => !e.fresh && !e.done)).filter(
    (i) => FROZEN_CATEGORIES.includes(i.category) && !neverFrozen.has(i.name)
  );
}

export function defrostMessage(items) {
  const lines = items.map(({ name, quantity, unit }) => {
    const label = name.charAt(0).toUpperCase() + name.slice(1);
    if (unit === "au goût") return label;
    const amount = quantity.toLocaleString("fr-FR", { maximumFractionDigits: 2 });
    return unit === "unité" ? `${label} × ${amount}` : `${label} ${amount} ${unit}`;
  });
  return { title: "🧊 À décongeler", body: lines.join(", "), url: "/planning", tag: "defrost" };
}

export function shoppingMessage(count) {
  return {
    title: "🛒 Pense aux courses",
    body: count === 1 ? "Il reste 1 article sur ta liste." : `Il reste ${count} articles sur ta liste.`,
    url: "/shopping-list",
    tag: "shopping",
  };
}
