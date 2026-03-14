export interface SupplementRecommendation {
  name: string;
  asin: string;
  reason: string;
}

interface SupplementRuleContext {
  goals: string[];
  diet_type: string;
  weight_kg: number;
  tdee_kcal: number;
  avg_daily_nutrients: Record<string, number>;
  avg_daily_calories: number;
  wellbeing_notes: string[];
  current_supplements: string[];
}

export function evaluateSupplementRules(
  context: SupplementRuleContext
): SupplementRecommendation[] {
  const recommendations: SupplementRecommendation[] = [];
  const allNotes = context.wellbeing_notes.join(' ').toLowerCase();

  // Regel 1: Protein-Defizit bei Muskelaufbau
  if (
    context.goals.includes('muscle_building') &&
    (context.avg_daily_nutrients['PROCNT'] || 0) < 1.5 * context.weight_kg
  ) {
    recommendations.push({
      name: 'Whey Protein Isolat',
      asin: 'B0XXXXXXXXX',
      reason: 'protein_deficit_muscle_goal',
    });
  }

  // Regel 2: B12 bei veganer/vegetarischer Ernaehrung + Muedigkeit
  if (
    ['vegan', 'vegetarian'].includes(context.diet_type) &&
    /müd|erschöpf|tired|fatigue/.test(allNotes)
  ) {
    recommendations.push({
      name: 'Vitamin B12 Komplex',
      asin: 'B0YYYYYYYYY',
      reason: 'vegetarian_diet_fatigue',
    });
  }

  // Regel 3: Magnesium bei Anti-Muedigkeit + Kalorienrestriktion
  if (
    context.goals.some((g) => ['anti_fatigue', 'wellbeing'].includes(g)) &&
    context.avg_daily_calories < context.tdee_kcal * 0.8
  ) {
    recommendations.push({
      name: 'Magnesium Glycinat',
      asin: 'B0ZZZZZZZZZ',
      reason: 'caloric_restriction_fatigue',
    });
  }

  // Regel 4: Omega-3 bei Fokus-Ziel
  if (context.goals.some((g) => ['focus', 'concentration'].includes(g))) {
    recommendations.push({
      name: 'Omega-3 (EPA/DHA)',
      asin: 'B0AAAAAAAAA',
      reason: 'focus_goal',
    });
  }

  // Regel 5: Vitamin D3 bei Energielosigkeit/Winter/Stimmung
  if (/energielos|winter|stimmung|mood|seasonal/.test(allNotes)) {
    recommendations.push({
      name: 'Vitamin D3 + K2',
      asin: 'B0BBBBBBBBB',
      reason: 'low_energy_seasonal',
    });
  }

  // FILTER: Bereits genutzte Supplements entfernen
  const currentLower = context.current_supplements.map((s) => s.toLowerCase());
  return recommendations.filter(
    (r) =>
      !currentLower.some(
        (cs) =>
          r.name.toLowerCase().includes(cs) ||
          cs.includes(r.name.toLowerCase())
      )
  );
}
