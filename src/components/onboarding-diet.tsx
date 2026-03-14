'use client';

import { useOnboardingStore } from '@/stores/onboarding-store';
import type { DietType } from '@/types/database';

const DIET_OPTIONS: { value: DietType; label: string }[] = [
  { value: 'omnivore', label: 'Omnivor (Alles)' },
  { value: 'vegetarian', label: 'Vegetarisch' },
  { value: 'vegan', label: 'Vegan' },
  { value: 'pescatarian', label: 'Pescetarisch' },
  { value: 'keto', label: 'Keto' },
  { value: 'paleo', label: 'Paleo' },
];

const ALLERGY_OPTIONS = [
  { value: 'gluten', label: 'Glutenfrei' },
  { value: 'lactose', label: 'Laktosefrei' },
  { value: 'nuts', label: 'Nussfrei' },
  { value: 'soy', label: 'Sojafrei' },
  { value: 'shellfish', label: 'Schalentierfrei' },
  { value: 'eggs', label: 'Eifrei' },
];

interface Props { onNext: () => void; onBack: () => void; isFirst: boolean; isLast: boolean; onFinish: () => void; }

export function OnboardingDiet({ onNext, onBack }: Props) {
  const { formData, updateFormData } = useOnboardingStore();
  const allergies = formData.allergies_exclusions ?? [];

  function toggleAllergy(value: string) {
    const updated = allergies.includes(value)
      ? allergies.filter((a) => a !== value)
      : [...allergies, value];
    updateFormData({ allergies_exclusions: updated });
  }

  return (
    <div className="space-y-6">
      <div>
        <label className="mb-2 block text-sm font-medium text-gray-700">Ernährungstyp</label>
        <div className="grid grid-cols-2 gap-2">
          {DIET_OPTIONS.map((d) => (
            <button key={d.value} onClick={() => updateFormData({ diet_type: d.value })} className={`rounded-lg border px-3 py-2 text-sm font-medium transition ${formData.diet_type === d.value ? 'border-emerald-500 bg-emerald-50 text-emerald-700' : 'border-gray-300 text-gray-600 hover:border-gray-400'}`}>
              {d.label}
            </button>
          ))}
        </div>
      </div>
      <div>
        <label className="mb-2 block text-sm font-medium text-gray-700">Allergien & Ausschlüsse</label>
        <div className="flex flex-wrap gap-2">
          {ALLERGY_OPTIONS.map((a) => (
            <button key={a.value} onClick={() => toggleAllergy(a.value)} className={`rounded-full border px-4 py-1.5 text-sm transition ${allergies.includes(a.value) ? 'border-emerald-500 bg-emerald-50 text-emerald-700' : 'border-gray-300 text-gray-600 hover:border-gray-400'}`}>
              {a.label}
            </button>
          ))}
        </div>
      </div>
      <div className="flex gap-3">
        <button onClick={onBack} className="flex-1 rounded-lg border border-gray-300 py-2 font-semibold text-gray-600 transition hover:bg-gray-50">Zurück</button>
        <button onClick={onNext} className="flex-1 rounded-lg bg-emerald-600 py-2 font-semibold text-white transition hover:bg-emerald-700">Weiter</button>
      </div>
    </div>
  );
}
