const DIET_TO_EDAMAM: Record<string, string[]> = {
  vegan: ['vegan'],
  vegetarian: ['vegetarian'],
  pescatarian: ['pescatarian'],
  keto: ['keto-friendly'],
  paleo: ['paleo'],
};

const ALLERGY_TO_EDAMAM: Record<string, string[]> = {
  gluten: ['gluten-free'],
  lactose: ['dairy-free'],
  nuts: ['tree-nut-free', 'peanut-free'],
  soy: ['soy-free'],
  shellfish: ['shellfish-free'],
  eggs: ['egg-free'],
};

export function mapDietToHealthLabels(
  dietType: string | null,
  allergies: string[]
): string[] {
  const labels: string[] = [];

  if (dietType && dietType in DIET_TO_EDAMAM) {
    labels.push(...DIET_TO_EDAMAM[dietType]);
  }

  for (const allergy of allergies) {
    if (allergy in ALLERGY_TO_EDAMAM) {
      labels.push(...ALLERGY_TO_EDAMAM[allergy]);
    }
  }

  return labels;
}
