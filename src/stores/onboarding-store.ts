import { create } from 'zustand';
import type { Gender, DietType, PrimaryGoal, Challenge, TrackingPreference } from '@/types/database';

export interface OnboardingFormData {
  liability_accepted: boolean;
  privacy_accepted: boolean;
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
}

interface OnboardingStore {
  currentStep: number;
  formData: Partial<OnboardingFormData>;
  setStep: (step: number) => void;
  updateFormData: (data: Partial<OnboardingFormData>) => void;
  reset: () => void;
}

export const useOnboardingStore = create<OnboardingStore>((set) => ({
  currentStep: 1,
  formData: {},
  setStep: (step) => set({ currentStep: step }),
  updateFormData: (data) =>
    set((state) => ({ formData: { ...state.formData, ...data } })),
  reset: () => set({ currentStep: 1, formData: {} }),
}));
