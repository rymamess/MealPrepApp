import { Difficulty, DIFFICULTY_LABELS } from '@/types/Meal';

// Les temps sont typés `string` côté mobile mais l'API renvoie des nombres : on accepte les deux.
function toMinutes(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
}

export function formatMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours} h` : `${hours} h ${String(rest).padStart(2, '0')}`;
}

// Temps total (préparation + cuisson), ou null si aucun temps n'est renseigné.
export function formatTotalTime(prepTime: unknown, cookTime: unknown): string | null {
  const total = toMinutes(prepTime) + toMinutes(cookTime);
  return total > 0 ? formatMinutes(total) : null;
}

export function formatPrepCook(prepTime: unknown, cookTime: unknown): string {
  return `Préparation ${formatMinutes(toMinutes(prepTime))} • Cuisson ${formatMinutes(toMinutes(cookTime))}`;
}

export function difficultyLabel(difficulty: string | undefined): string | null {
  if (!difficulty) return null;
  return DIFFICULTY_LABELS[difficulty as Difficulty] ?? difficulty;
}

// « 1 h 15 • Intermédiaire », en omettant ce qui n'est pas renseigné.
export function formatMealSummary(meal: { prepTime?: unknown; cookTime?: unknown; difficulty?: string }): string {
  return [formatTotalTime(meal.prepTime, meal.cookTime), difficultyLabel(meal.difficulty)]
    .filter((part): part is string => !!part)
    .join(' • ');
}
