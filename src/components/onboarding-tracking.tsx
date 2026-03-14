'use client';

import { useState } from 'react';
import { useOnboardingStore } from '@/stores/onboarding-store';

const SUPPLEMENT_PRESETS = [
  'Vitamin D3', 'Magnesium', 'Omega-3', 'Vitamin B12', 'Vitamin C',
  'Zink', 'Eisen', 'Calcium', 'Probiotika', 'Kreatin',
  'Protein Pulver', 'BCAAs/EAAs', 'Vitamin K2', 'Folsäure', 'Selen',
  'Coenzym Q10', 'Kurkuma', 'Ashwagandha', 'L-Theanin', 'Melatonin',
];

interface Props { onNext: () => void; onBack: () => void; isFirst: boolean; isLast: boolean; onFinish: () => void; }

export function OnboardingTracking({ onBack, onFinish }: Props) {
  const { formData, updateFormData } = useOnboardingStore();
  const [loading, setLoading] = useState(false);

  const pref = formData.tracking_trigger_preference ?? { type: 'event_based' as const, minutes: 60 };
  const supplements = formData.current_supplements ?? [];

  function toggleSupplement(name: string) {
    const updated = supplements.includes(name)
      ? supplements.filter((s) => s !== name)
      : [...supplements, name];
    updateFormData({ current_supplements: updated });
  }

  async function handleFinish() {
    setLoading(true);
    await onFinish();
  }

  return (
    <div className="space-y-6">
      <div>
        <label className="mb-2 block text-sm font-medium text-gray-700">
          Wann sollen wir dich nach deinem Wohlbefinden fragen?
        </label>
        <div className="space-y-2">
          <button
            onClick={() => updateFormData({ tracking_trigger_preference: { type: 'event_based', minutes: pref.minutes ?? 60 } })}
            className={`w-full rounded-lg border px-4 py-3 text-left transition ${pref.type === 'event_based' ? 'border-emerald-500 bg-emerald-50' : 'border-gray-300 hover:border-gray-400'}`}
          >
            <p className="font-medium text-gray-800">Nach dem Essen</p>
            <p className="text-xs text-gray-500">Automatisch nach deiner Mahlzeit</p>
          </button>
          {pref.type === 'event_based' && (
            <div className="ml-4 flex items-center gap-3">
              <span className="text-sm text-gray-600">Nach</span>
              <input
                type="range"
                min={15}
                max={180}
                step={15}
                value={pref.minutes ?? 60}
                onChange={(e) => updateFormData({ tracking_trigger_preference: { ...pref, minutes: parseInt(e.target.value) } })}
                className="flex-1 accent-emerald-600"
              />
              <span className="w-16 text-sm font-medium text-gray-700">{pref.minutes ?? 60} Min.</span>
            </div>
          )}
          <button
            onClick={() => updateFormData({ tracking_trigger_preference: { type: 'fixed_time', time: pref.time ?? '21:00' } })}
            className={`w-full rounded-lg border px-4 py-3 text-left transition ${pref.type === 'fixed_time' ? 'border-emerald-500 bg-emerald-50' : 'border-gray-300 hover:border-gray-400'}`}
          >
            <p className="font-medium text-gray-800">Feste Tageszeit</p>
            <p className="text-xs text-gray-500">Täglich zur gleichen Uhrzeit</p>
          </button>
          {pref.type === 'fixed_time' && (
            <div className="ml-4">
              <input
                type="time"
                value={pref.time ?? '21:00'}
                onChange={(e) => updateFormData({ tracking_trigger_preference: { ...pref, time: e.target.value } })}
                className="rounded-lg border border-gray-300 px-4 py-2 focus:border-emerald-500 focus:outline-none"
              />
            </div>
          )}
        </div>
      </div>
      <div>
        <label className="mb-2 block text-sm font-medium text-gray-700">
          Nimmst du bereits Nahrungsergänzungsmittel? (optional)
        </label>
        <div className="flex flex-wrap gap-2">
          {SUPPLEMENT_PRESETS.map((s) => (
            <button key={s} onClick={() => toggleSupplement(s)} className={`rounded-full border px-3 py-1 text-xs transition ${supplements.includes(s) ? 'border-emerald-500 bg-emerald-50 text-emerald-700' : 'border-gray-300 text-gray-600 hover:border-gray-400'}`}>
              {s}
            </button>
          ))}
        </div>
      </div>
      <div className="flex gap-3">
        <button onClick={onBack} className="flex-1 rounded-lg border border-gray-300 py-2 font-semibold text-gray-600 transition hover:bg-gray-50">Zurück</button>
        <button onClick={handleFinish} disabled={loading} className="flex-1 rounded-lg bg-emerald-600 py-2 font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50">
          {loading ? 'Wird gespeichert...' : 'Abschließen'}
        </button>
      </div>
    </div>
  );
}
