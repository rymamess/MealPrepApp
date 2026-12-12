import { parseISODate } from './week';

export type ShareItem = { name: string; quantity: number; unit: string; checked: boolean };
export type ShareSection = { key: string; title: string; icon: string; items: ShareItem[] };

const MONTHS = [
  'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
  'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre',
];
const MONTHS_SHORT = [
  'janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin',
  'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.',
];

// Emoji par catégorie de base (le texte partagé ne peut pas afficher les icônes de l'app).
const CATEGORY_EMOJI: Record<string, string> = {
  Meat: '🥩',
  Seafood: '🐟',
  Dairy: '🥛',
  Vegetables: '🥬',
  Fruits: '🍎',
  Grains: '🍞',
  Spices: '🧂',
  Condiments: '🫙',
  Other: '🛍️',
};

export function emojiForSection(viewMode: 'category' | 'store', key: string, unassignedKey: string): string {
  if (viewMode === 'store') return key === unassignedKey ? '📦' : '🏪';
  return CATEGORY_EMOJI[key] ?? '🏷️'; // catégorie personnelle
}

export function formatPeriod(periodStart: string, periodEnd: string): string {
  const start = parseISODate(periodStart);
  const end = parseISODate(periodEnd);
  if (periodStart.slice(0, 10) === periodEnd.slice(0, 10)) {
    return `${start.getDate()} ${MONTHS[start.getMonth()]}`;
  }
  if (start.getFullYear() !== end.getFullYear()) {
    return `${start.getDate()} ${MONTHS_SHORT[start.getMonth()]} ${start.getFullYear()} – ${end.getDate()} ${MONTHS_SHORT[end.getMonth()]} ${end.getFullYear()}`;
  }
  if (start.getMonth() === end.getMonth()) {
    return `${start.getDate()} – ${end.getDate()} ${MONTHS[end.getMonth()]}`;
  }
  return `${start.getDate()} ${MONTHS_SHORT[start.getMonth()]} – ${end.getDate()} ${MONTHS_SHORT[end.getMonth()]}`;
}

function formatNumber(value: number): string {
  return String(+value.toFixed(2)).replace('.', ',');
}

function capitalize(text: string): string {
  const trimmed = text.trim();
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

export function formatItemLine({ name, quantity, unit }: Pick<ShareItem, 'name' | 'quantity' | 'unit'>): string {
  const label = capitalize(name);
  if (unit === 'au goût') return `• ${label} — au goût`;
  if (unit === 'unité') return quantity === 1 ? `• ${label}` : `• ${label} × ${formatNumber(quantity)}`;
  return `• ${label} — ${formatNumber(quantity)} ${unit}`;
}

// Construit le texte partagé : texte brut (pas de Markdown, que Messenger n'affiche pas),
// sections dans l'ordre de la vue active, articles cochés exclus. Retourne null s'il ne
// reste rien à acheter.
export function buildShoppingListMessage(
  sections: ShareSection[],
  periodStart: string,
  periodEnd: string
): string | null {
  const blocks: string[] = [];

  for (const section of sections) {
    const remaining = section.items.filter((item) => !item.checked);
    if (remaining.length === 0) continue;
    blocks.push([`${section.icon} ${section.title.toUpperCase()}`, ...remaining.map(formatItemLine)].join('\n'));
  }

  if (blocks.length === 0) return null;
  return [`🛒 Liste de courses\n${formatPeriod(periodStart, periodEnd)}`, ...blocks].join('\n\n');
}
