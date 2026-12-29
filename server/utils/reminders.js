// Logique pure des rappels : quand les envoyer et quoi écrire.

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

export function isDue(now, time, lastSentDate) {
  const [h, m] = time.split(":").map(Number);
  const late = now.minutes - (h * 60 + m);
  return late >= 0 && late <= LATE_LIMIT_MINUTES && lastSentDate !== now.date;
}

// Viandes et poissons à sortir pour ces repas. Congelés par défaut, sauf les ingrédients
// marqués « jamais congelé » (noms en minuscules) et les repas marqués « frais cette fois ».
export function itemsToDefrost(entries, neverFrozen = new Set()) {
  const names = new Map();
  const meals = new Set();
  for (const entry of entries) {
    const recipe = entry.itemId; // doc populé ; null si la recette a été supprimée
    if (!recipe || entry.fresh) continue;
    for (const ing of [...(recipe.ingredients ?? []), ...(recipe.spices ?? [])]) {
      const key = ing.name.trim().toLowerCase();
      if (!FROZEN_CATEGORIES.includes(ing.category) || neverFrozen.has(key)) continue;
      names.set(key, ing.name.trim());
      meals.add(recipe.name);
    }
  }
  return { ingredients: [...names.values()], meals: [...meals] };
}

export function defrostMessage({ ingredients, meals }) {
  return {
    title: "🧊 À décongeler pour demain",
    body: `${ingredients.join(", ")} — pour : ${meals.join(", ")}`,
    url: "/planning",
    tag: "defrost",
  };
}

export function shoppingMessage(count) {
  return {
    title: "🛒 Pense aux courses",
    body: count === 1 ? "Il reste 1 article sur ta liste." : `Il reste ${count} articles sur ta liste.`,
    url: "/shopping-list",
    tag: "shopping",
  };
}
