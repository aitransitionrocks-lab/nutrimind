import { createClient } from '@/lib/supabase/client';
import type { NutrientValue } from '@/types/database';

interface DailySummary {
  date: string;
  total_calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  wellbeing_scores: Array<{ score: number; note: string }>;
}

export interface CoachingData {
  user_profile: {
    age: number;
    gender: string;
    goals: string[];
    diet_type: string | null;
    weight_kg: number;
    tdee_kcal: number;
  };
  period: string;
  daily_summaries: DailySummary[];
  current_supplements: string[];
  avg_daily_calories: number;
  avg_daily_protein: number;
  all_notes: string;
}

export async function aggregateCoachingData(
  userId: string,
  days: number = 14
): Promise<CoachingData | null> {
  const supabase = createClient();

  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

  const [profileRes, mealsRes, wellbeingRes] = await Promise.all([
    supabase.from('users').select('*').eq('id', userId).single(),
    supabase
      .from('meals')
      .select('*')
      .eq('user_id', userId)
      .gte('created_at', since)
      .order('created_at', { ascending: true }),
    supabase
      .from('well_being')
      .select('*')
      .eq('user_id', userId)
      .gte('created_at', since),
  ]);

  const profile = profileRes.data;
  const meals = mealsRes.data;
  const wellbeing = wellbeingRes.data;

  if (!profile || !meals || meals.length < 3) return null;

  // Aggregate per day
  const dailyMap = new Map<string, DailySummary>();

  for (const meal of meals) {
    const date = meal.created_at.split('T')[0];
    if (!dailyMap.has(date)) {
      dailyMap.set(date, {
        date,
        total_calories: 0,
        protein_g: 0,
        carbs_g: 0,
        fat_g: 0,
        wellbeing_scores: [],
      });
    }
    const day = dailyMap.get(date)!;
    const n = meal.nutrients_total as Record<string, NutrientValue>;
    day.total_calories += n?.ENERC_KCAL?.quantity ?? 0;
    day.protein_g += n?.PROCNT?.quantity ?? 0;
    day.carbs_g += n?.CHOCDF?.quantity ?? 0;
    day.fat_g += n?.FAT?.quantity ?? 0;
  }

  for (const wb of wellbeing ?? []) {
    const date = wb.created_at.split('T')[0];
    if (dailyMap.has(date)) {
      dailyMap.get(date)!.wellbeing_scores.push({
        score: wb.score,
        note: wb.qualitative_note ?? '',
      });
    }
  }

  const summaries = Array.from(dailyMap.values()).map((d) => ({
    ...d,
    total_calories: Math.round(d.total_calories),
    protein_g: Math.round(d.protein_g),
    carbs_g: Math.round(d.carbs_g),
    fat_g: Math.round(d.fat_g),
  }));

  const numDays = Math.max(summaries.length, 1);
  const totalCal = summaries.reduce((s, d) => s + d.total_calories, 0);
  const totalProt = summaries.reduce((s, d) => s + d.protein_g, 0);

  return {
    user_profile: {
      age: profile.age,
      gender: profile.gender,
      goals: profile.primary_goals ?? [],
      diet_type: profile.diet_type,
      weight_kg: profile.weight_kg,
      tdee_kcal: profile.tdee_kcal ?? 2000,
    },
    period: `${summaries[0]?.date} to ${summaries[summaries.length - 1]?.date}`,
    daily_summaries: summaries,
    current_supplements: profile.current_supplements ?? [],
    avg_daily_calories: Math.round(totalCal / numDays),
    avg_daily_protein: Math.round(totalProt / numDays),
    all_notes: (wellbeing ?? [])
      .map((w) => w.qualitative_note ?? '')
      .join(' ')
      .toLowerCase(),
  };
}
