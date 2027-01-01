export type TemperatureUnit = 'C' | 'F';

// Les recettes sont toujours enregistrées en °C ; l'unité choisie ne change que l'affichage et la saisie.
// En °F, on arrondit aux 5 °F les plus proches (350 °F plutôt que 356 °F), comme dans les recettes.
export function celsiusToDisplay(celsius: number, unit: TemperatureUnit): number {
  if (unit === 'C') return Math.round(celsius);
  return Math.round(((celsius * 9) / 5 + 32) / 5) * 5;
}

export function displayToCelsius(value: number, unit: TemperatureUnit): number {
  if (unit === 'C') return Math.round(value);
  return Math.max(0, Math.round(((value - 32) * 5) / 9));
}

// '180' → '180 °C' / '355 °F' ; chaîne vide ou invalide → ''.
export function formatTemperature(celsius: string | number | undefined, unit: TemperatureUnit): string {
  const n = Number(celsius);
  if (!celsius || !Number.isFinite(n) || n <= 0) return '';
  return `${celsiusToDisplay(n, unit)} °${unit}`;
}
