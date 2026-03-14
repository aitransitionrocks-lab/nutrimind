import type { Gender } from '@/types/database';

interface BMRInput {
  weight_kg: number;
  height_cm: number;
  age: number;
  gender: Gender;
}

interface TDEEInput {
  bmr: number;
  activity_level_pal: number;
}

const GENDER_CONSTANTS: Record<Gender, number> = {
  male: 5,
  female: -161,
  diverse: -78,
};

export function calculateBMR(input: BMRInput): number {
  const { weight_kg, height_cm, age, gender } = input;
  const bmr =
    10 * weight_kg + 6.25 * height_cm - 5 * age + GENDER_CONSTANTS[gender];
  return Math.round(bmr * 10) / 10;
}

export function calculateTDEE(input: TDEEInput): number {
  return Math.round(input.bmr * input.activity_level_pal);
}

/** Default macro split based on TDEE */
export function calculateMacroTargets(tdee: number) {
  return {
    protein_g: Math.round((tdee * 0.2) / 4),
    fat_g: Math.round((tdee * 0.3) / 9),
    carbs_g: Math.round((tdee * 0.5) / 4),
  };
}
