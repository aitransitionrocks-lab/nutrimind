import type { NutrientValue } from '@/types/database';

export const NUTRIENT_UNITS: Record<string, string> = {
  ENERC_KCAL: 'kcal',
  PROCNT: 'g',
  FAT: 'g',
  FASAT: 'g',
  CHOCDF: 'g',
  FIBTG: 'g',
  SUGAR: 'g',
  NA: 'mg',
  CA: 'mg',
  FE: 'mg',
  MG: 'mg',
  K: 'mg',
  VITC: 'mg',
  VITB12: 'µg',
  VITD: 'IU',
  VITA_RAE: 'µg',
  ZN: 'mg',
};

export function aggregateNutrients(
  ingredientNutrients: Array<Record<string, number>>
): Record<string, NutrientValue> {
  const total: Record<string, NutrientValue> = {};

  for (const nutrients of ingredientNutrients) {
    for (const [key, value] of Object.entries(nutrients)) {
      if (!total[key]) {
        total[key] = { quantity: 0, unit: NUTRIENT_UNITS[key] ?? 'g' };
      }
      total[key].quantity += value;
    }
  }

  // Round all quantities to 1 decimal
  for (const key of Object.keys(total)) {
    total[key].quantity = Math.round(total[key].quantity * 10) / 10;
  }

  return total;
}
