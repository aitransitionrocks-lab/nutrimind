'use client';

import { useOnboardingStore } from '@/stores/onboarding-store';
import type { PrimaryGoal, Challenge } from '@/types/database';

const GOAL_OPTIONS: { value: PrimaryGoal; label: string }[] = [
  { value: 'muscle_building', label: 'Muskelaufbau' },
  { value: 'weight_loss', label: 'Gewichtsmanagement' },
  { value: 'energy', label: 'Mehr Energie' },
  { value: 'focus', label: 'Besserer Fokus' },
  { value: 'wellbeing', label: 'Allgemeines Wohlbefinden' },
  { value: 'anti_fatigue', label: 'Anti-Müdigkeit' },
];

const CHALLENGE_OPTIONS: { value: Challenge; label: string }[] = [
  { value: 'bloating', label: 'Völlegefühl nach dem Essen' },
  { value: 'food_coma', label: 'Energielosigkeit ("Suppenkoma")' },
  { value: 'poor_sleep', label: 'Schlechter Schlaf' },
  { value: 'digestive_issues', label: 'Verdauungsprobleme' },
  { value: 'poor_focus', label: 'Konzentrationsschwäche' },
  { value: 'none', label: 'Keine besonderen Beschwerden' },
];

interface Props { onNext: () => void; onBack: () => void; isFirst: boolean; isLast: boolean; onFinish: () => void; }

export function OnboardingGoals({ onNext, onBack }: Props) {
  const { formData, updateFormData } = useOnboardingStore();
  const goals = formData.primary_goals ?? [];
  const challenges = formData.current_challenges ?? [];

  function toggleGoal(value: PrimaryGoal) {
    if (goals.includes(value)) {
      updateFormData({ primary_goals: goals.filter((g) => g !== value) });
    } else if (goals.length < 2) {
      updateFormData({ primary_goals: [...goals, value] });
    }
  }

  function toggleChallenge(value: Challenge) {
    if (value === 'none') {
      updateFormData({ current_challenges: ['none'] });
      return;
    }
    const filtered = challenges.filter((c) => c !== 'none');
    const updated = filtered.includes(value)
      ? filtered.filter((c) => c !== value)
      : [...filtered, value];
    updateFormData({ current_challenges: updated });
  }

  return (
    <div className="space-y-6">
      <div>
        <label className="mb-1 block text-sm font-medium text-gray-700">Primäre Ziele (max. 2)</label>
        <p className="mb-2 text-xs text-gray-500">{goals.length}/2 ausgewählt</p>
        <div className="grid grid-cols-2 gap-2">
          {GOAL_OPTIONS.map((g) => {
            const selected = goals.includes(g.value);
            const disabled = !selected && goals.length >= 2;
            return (
              <button key={g.value} onClick={() => toggleGoal(g.value)} disabled={disabled} className={`rounded-lg border px-3 py-2 text-sm font-medium transition ${selected ? 'border-emerald-500 bg-emerald-50 text-emerald-700' : disabled ? 'cursor-not-allowed border-gray-200 text-gray-300' : 'border-gray-300 text-gray-600 hover:border-gray-400'}`}>
                {g.label}
              </button>
            );
          })}
        </div>
      </div>
      <div>
        <label className="mb-2 block text-sm font-medium text-gray-700">Aktuelle Beschwerden (optional)</label>
        <div className="flex flex-wrap gap-2">
          {CHALLENGE_OPTIONS.map((c) => (
            <button key={c.value} onClick={() => toggleChallenge(c.value)} className={`rounded-full border px-4 py-1.5 text-sm transition ${challenges.includes(c.value) ? 'border-emerald-500 bg-emerald-50 text-emerald-700' : 'border-gray-300 text-gray-600 hover:border-gray-400'}`}>
              {c.label}
            </button>
          ))}
        </div>
      </div>
      <div className="flex gap-3">
        <button onClick={onBack} className="flex-1 rounded-lg border border-gray-300 py-2 font-semibold text-gray-600 transition hover:bg-gray-50">Zurück</button>
        <button onClick={onNext} disabled={goals.length === 0} className="flex-1 rounded-lg bg-emerald-600 py-2 font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-40">Weiter</button>
      </div>
    </div>
  );
}
