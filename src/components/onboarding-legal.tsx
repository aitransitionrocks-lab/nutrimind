'use client';

import { useOnboardingStore } from '@/stores/onboarding-store';

interface Props {
  onNext: () => void;
  onBack: () => void;
  isFirst: boolean;
  isLast: boolean;
  onFinish: () => void;
}

export function OnboardingLegal({ onNext }: Props) {
  const { formData, updateFormData } = useOnboardingStore();
  const canProceed = formData.liability_accepted && formData.privacy_accepted;

  return (
    <div className="space-y-6">
      <p className="text-sm text-gray-600">
        Bevor du NutriMind nutzen kannst, bitten wir dich um deine Zustimmung.
      </p>
      <label className="flex items-start gap-3 cursor-pointer">
        <input
          type="checkbox"
          checked={formData.liability_accepted ?? false}
          onChange={(e) => updateFormData({ liability_accepted: e.target.checked })}
          className="mt-1 h-5 w-5 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
        />
        <span className="text-sm text-gray-700">
          Ich verstehe, dass NutriMind algorithmische Empfehlungen generiert und keine ärztliche Diagnose oder medizinische Beratung ersetzt.
        </span>
      </label>
      <label className="flex items-start gap-3 cursor-pointer">
        <input
          type="checkbox"
          checked={formData.privacy_accepted ?? false}
          onChange={(e) => updateFormData({ privacy_accepted: e.target.checked })}
          className="mt-1 h-5 w-5 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
        />
        <span className="text-sm text-gray-700">
          Ich stimme der Verarbeitung meiner Gesundheitsdaten gemäß der Datenschutzerklärung zu.
        </span>
      </label>
      <button
        onClick={onNext}
        disabled={!canProceed}
        className="w-full rounded-lg bg-emerald-600 py-2 font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-40"
      >
        Weiter
      </button>
    </div>
  );
}
