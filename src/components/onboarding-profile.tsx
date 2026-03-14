'use client';

import { useOnboardingStore } from '@/stores/onboarding-store';
import type { Gender } from '@/types/database';

const ACTIVITY_LEVELS = [
  { label: 'Sitzend', desc: 'Bürojob, wenig Bewegung', pal: 1.2 },
  { label: 'Leicht aktiv', desc: 'Leichter Sport 1-2x/Woche', pal: 1.38 },
  { label: 'Aktiv', desc: 'Regelmäßiger Sport 3-4x/Woche', pal: 1.55 },
  { label: 'Sehr aktiv', desc: 'Körperliche Arbeit / Leistungssport', pal: 1.73 },
];

interface Props { onNext: () => void; onBack: () => void; isFirst: boolean; isLast: boolean; onFinish: () => void; }

export function OnboardingProfile({ onNext, onBack }: Props) {
  const { formData, updateFormData } = useOnboardingStore();

  const canProceed =
    formData.age && formData.gender && formData.height_cm && formData.weight_kg && formData.activity_level_pal;

  return (
    <div className="space-y-4">
      <div>
        <label className="mb-1 block text-sm font-medium text-gray-700">Alter</label>
        <input type="number" min={15} max={99} value={formData.age ?? ''} onChange={(e) => updateFormData({ age: parseInt(e.target.value) || undefined })} className="w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-emerald-500 focus:outline-none" />
      </div>
      <div>
        <label className="mb-1 block text-sm font-medium text-gray-700">Geschlecht</label>
        <div className="flex gap-2">
          {(['male', 'female', 'diverse'] as Gender[]).map((g) => (
            <button key={g} onClick={() => updateFormData({ gender: g })} className={`flex-1 rounded-lg border px-3 py-2 text-sm font-medium transition ${formData.gender === g ? 'border-emerald-500 bg-emerald-50 text-emerald-700' : 'border-gray-300 text-gray-600 hover:border-gray-400'}`}>
              {g === 'male' ? 'Männlich' : g === 'female' ? 'Weiblich' : 'Divers'}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">Größe (cm)</label>
          <input type="number" min={100} max={250} value={formData.height_cm ?? ''} onChange={(e) => updateFormData({ height_cm: parseInt(e.target.value) || undefined })} className="w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-emerald-500 focus:outline-none" />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">Gewicht (kg)</label>
          <input type="number" min={30} max={250} step={0.1} value={formData.weight_kg ?? ''} onChange={(e) => updateFormData({ weight_kg: parseFloat(e.target.value) || undefined })} className="w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-emerald-500 focus:outline-none" />
        </div>
      </div>
      <div>
        <label className="mb-2 block text-sm font-medium text-gray-700">Aktivitätslevel</label>
        <div className="space-y-2">
          {ACTIVITY_LEVELS.map((al) => (
            <button key={al.pal} onClick={() => updateFormData({ activity_level_pal: al.pal })} className={`w-full rounded-lg border px-4 py-3 text-left transition ${formData.activity_level_pal === al.pal ? 'border-emerald-500 bg-emerald-50' : 'border-gray-300 hover:border-gray-400'}`}>
              <p className="font-medium text-gray-800">{al.label}</p>
              <p className="text-xs text-gray-500">{al.desc}</p>
            </button>
          ))}
        </div>
      </div>
      <div className="flex gap-3">
        <button onClick={onBack} className="flex-1 rounded-lg border border-gray-300 py-2 font-semibold text-gray-600 transition hover:bg-gray-50">Zurück</button>
        <button onClick={onNext} disabled={!canProceed} className="flex-1 rounded-lg bg-emerald-600 py-2 font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-40">Weiter</button>
      </div>
    </div>
  );
}
