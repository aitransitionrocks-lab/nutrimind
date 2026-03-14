import { describe, it, expect } from 'vitest';
import { calculateBMR, calculateTDEE, calculateMacroTargets } from '@/utils/metabolism';

describe('calculateBMR', () => {
  it('returns 1780 for male, 80kg, 180cm, 30y', () => {
    const result = calculateBMR({
      weight_kg: 80,
      height_cm: 180,
      age: 30,
      gender: 'male',
    });
    expect(result).toBe(1780);
  });

  it('returns ~1353.3 for female, 60kg, 165cm, 25y', () => {
    // 10*60 + 6.25*165 - 5*25 + (-161) = 600 + 1031.25 - 125 - 161 = 1345.25
    const result = calculateBMR({
      weight_kg: 60,
      height_cm: 165,
      age: 25,
      gender: 'female',
    });
    expect(result).toBeCloseTo(1345.3, 0);
  });

  it('uses neutral constant -78 for diverse gender', () => {
    // 10*70 + 6.25*175 - 5*28 + (-78) = 700 + 1093.75 - 140 - 78 = 1575.75
    const result = calculateBMR({
      weight_kg: 70,
      height_cm: 175,
      age: 28,
      gender: 'diverse',
    });
    expect(result).toBe(1575.8);
  });
});

describe('calculateTDEE', () => {
  it('returns BMR * PAL (1780 * 1.55 = 2759)', () => {
    const result = calculateTDEE({
      bmr: 1780,
      activity_level_pal: 1.55,
    });
    expect(result).toBe(2759);
  });
});

describe('calculateMacroTargets', () => {
  it('returns correct macro split for a given TDEE', () => {
    const tdee = 2759;
    const result = calculateMacroTargets(tdee);

    // protein: 20% of TDEE / 4 kcal per g
    expect(result.protein_g).toBe(Math.round((tdee * 0.2) / 4));
    // fat: 30% of TDEE / 9 kcal per g
    expect(result.fat_g).toBe(Math.round((tdee * 0.3) / 9));
    // carbs: 50% of TDEE / 4 kcal per g
    expect(result.carbs_g).toBe(Math.round((tdee * 0.5) / 4));
  });
});
