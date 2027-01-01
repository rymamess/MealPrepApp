// Construit la page HTML autonome d'une recette, destinée à être partagée : styles intégrés,
// aucun script, lisible hors de l'app.
import { Ingredient, Meal, MEAL_CATEGORY_LABELS } from '@/types/Meal';
import { capitalize, formatQuantity, parseSteps } from './mealDetail';
import { difficultyLabel, formatMinutes, formatTotalTime } from './mealFormat';
import { formatTemperature, TemperatureUnit } from './temperature';

// Les textes viennent de l'utilisateur : tout est échappé avant d'entrer dans la page.
function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function recipeFileName(name: string): string {
  const slug = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return `${slug || 'recette'}.html`;
}

function ingredientList(items: Ingredient[], factor: number): string {
  const rows = items
    .map(
      (item) =>
        `<li><span>${escapeHtml(capitalize(item.name))}</span><strong>${escapeHtml(
          formatQuantity(item.quantity, item.unit, factor),
        )}</strong></li>`,
    )
    .join('\n');
  return `<ul>\n${rows}\n</ul>`;
}

export function buildRecipeHtml(meal: Meal, servings: number, temperatureUnit: TemperatureUnit): string {
  const factor = servings / (meal.servings > 0 ? meal.servings : 1);
  const title = escapeHtml(meal.name);
  const categories = (meal.category ?? []).map((c) => MEAL_CATEGORY_LABELS[c]).join(' • ');
  const prep = Number(meal.prepTime) || 0;
  const cook = Number(meal.cookTime) || 0;
  const temperature = formatTemperature(meal.cookTemp, temperatureUnit);

  const facts = [
    formatTotalTime(prep, cook) && `Temps total : ${formatTotalTime(prep, cook)}`,
    prep > 0 && `Préparation : ${formatMinutes(Math.round(prep))}`,
    cook > 0 && `Cuisson : ${formatMinutes(Math.round(cook))}`,
    `Portions : ${servings}`,
    difficultyLabel(meal.difficulty) && `Difficulté : ${difficultyLabel(meal.difficulty)}`,
    meal.cookMode &&
      meal.cookMode !== 'Aucune' &&
      `${meal.cookMode}${temperature ? ` · ${temperature}` : ''}`,
  ]
    .filter((fact): fact is string => !!fact)
    .map((fact) => `<span>${escapeHtml(fact)}</span>`)
    .join('\n');

  const steps = parseSteps(meal.description).map(escapeHtml);
  const preparation =
    steps.length === 1
      ? `<p>${steps[0]}</p>`
      : `<ol>\n${steps.map((step) => `<li>${step}</li>`).join('\n')}\n</ol>`;

  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>
  body { max-width: 640px; margin: 0 auto; padding: 20px; font: 16px/1.55 system-ui, sans-serif; color: #1c1c1e; background: #fff; }
  img { width: 100%; aspect-ratio: 16 / 10; object-fit: cover; border-radius: 20px; }
  h1 { margin: 16px 0 4px; font-size: 28px; line-height: 1.2; }
  h2 { margin: 28px 0 8px; font-size: 20px; }
  h3 { margin: 18px 0 4px; font-size: 13px; text-transform: uppercase; letter-spacing: .6px; opacity: .6; }
  .categories { margin: 0; font-weight: 600; opacity: .6; }
  .facts { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 14px; }
  .facts span { border: 1px solid #8884; border-radius: 999px; padding: 5px 12px; font-size: 14px; font-weight: 600; }
  ul { list-style: none; margin: 0; padding: 0; }
  ul li { display: flex; justify-content: space-between; gap: 16px; padding: 9px 0; border-bottom: 1px solid #8883; }
  ul strong { text-align: right; }
  ol { padding-left: 22px; }
  ol li { margin-bottom: 10px; }
  @media (prefers-color-scheme: dark) { body { color: #f2f2f7; background: #121214; } }
</style>
</head>
<body>
${meal.photo ? `<img src="${escapeHtml(meal.photo)}" alt="">` : ''}
<h1>${title}</h1>
${categories ? `<p class="categories">${escapeHtml(categories)}</p>` : ''}
<div class="facts">
${facts}
</div>
${meal.ingredients?.length ? `<h2>Ingrédients</h2>\n${ingredientList(meal.ingredients, factor)}` : ''}
${meal.spices?.length ? `<h3>Épices et assaisonnements</h3>\n${ingredientList(meal.spices, factor)}` : ''}
${steps.length ? `<h2>Préparation</h2>\n${preparation}` : ''}
</body>
</html>
`;
}
