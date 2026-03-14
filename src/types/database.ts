// TypeScript Types für NutriMind DB-Entities
// Zentral definiert – keine Inline-Types für DB-Entities

export type Gender = 'male' | 'female' | 'diverse';

export type DietType =
  | 'omnivore'
  | 'vegetarian'
  | 'vegan'
  | 'pescatarian'
  | 'keto'
  | 'paleo';

export type PrimaryGoal =
  | 'muscle_building'
  | 'weight_loss'
  | 'energy'
  | 'focus'
  | 'wellbeing'
  | 'anti_fatigue';

export type Challenge =
  | 'bloating'
  | 'food_coma'
  | 'poor_sleep'
  | 'digestive_issues'
  | 'poor_focus'
  | 'none';

export interface TrackingPreference {
  type: 'event_based' | 'fixed_time';
  minutes?: number;
  time?: string;
}

export interface User {
  id: string;
  age: number;
  gender: Gender;
  height_cm: number;
  weight_kg: number;
  activity_level_pal: number;
  diet_type: DietType | null;
  allergies_exclusions: string[];
  primary_goals: PrimaryGoal[];
  current_challenges: Challenge[];
  tracking_trigger_preference: TrackingPreference;
  current_supplements: string[];
  liability_accepted: boolean;
  privacy_accepted: boolean;
  bmr_kcal: number | null;
  tdee_kcal: number | null;
  created_at: string;
  updated_at: string;
}

export interface Ingredient {
  name: string;
  weight_g: number;
}

export interface NutrientValue {
  quantity: number;
  unit: string;
}

export interface Meal {
  id: string;
  user_id: string;
  image_url: string | null;
  raw_text_input: string | null;
  ingredients_analyzed: Ingredient[];
  nutrients_total: Record<string, NutrientValue>;
  created_at: string;
}

export interface WellBeing {
  id: string;
  user_id: string;
  meal_id: string | null;
  score: number;
  qualitative_note: string | null;
  created_at: string;
}

export interface Recommendation {
  id: string;
  user_id: string;
  recommendation_text: string;
  supplement_asin: string | null;
  supplement_name: string | null;
  trigger_condition: string | null;
  created_at: string;
}

export interface Notification {
  id: string;
  user_id: string;
  type: string;
  meal_id: string | null;
  read: boolean;
  scheduled_for: string;
  delivered: boolean;
  created_at: string;
}
