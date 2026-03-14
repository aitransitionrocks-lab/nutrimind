'use client';

import { useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { compressImage } from '@/utils/image-compression';
import { uploadMealImage } from '@/lib/supabase/storage';
import { Navigation } from '@/components/navigation';

interface Ingredient {
  food_name: string;
  quantity_in_grams: number;
}

type Step = 'input' | 'analyzing' | 'verify' | 'result';

export default function NewMealPage() {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<Step>('input');
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [nutrients, setNutrients] = useState<Record<string, { quantity: number; unit: string }> | null>(null);
  const [unresolved, setUnresolved] = useState<string[]>([]);
  const [textInput, setTextInput] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setStep('analyzing');
    setError(null);
    try {
      const base64 = await compressImage(file);
      setImageBase64(base64);

      const supabase = createClient();
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('Nicht angemeldet');

      const response = await supabase.functions.invoke('analyze-meal-image', {
        body: { imageBase64: base64 },
      });

      if (response.error) throw new Error(response.error.message);
      setIngredients(response.data.ingredients);
      setStep('verify');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Analyse fehlgeschlagen');
      setStep('input');
    }
  }

  function updateIngredient(index: number, field: keyof Ingredient, value: string | number) {
    setIngredients((prev) =>
      prev.map((ing, i) => (i === index ? { ...ing, [field]: value } : ing))
    );
  }

  function removeIngredient(index: number) {
    setIngredients((prev) => prev.filter((_, i) => i !== index));
  }

  function addIngredient() {
    setIngredients((prev) => [...prev, { food_name: '', quantity_in_grams: 100 }]);
  }

  async function handleConfirm() {
    if (ingredients.length === 0) return;
    setLoading(true);
    setError(null);

    try {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Nicht angemeldet');

      let imageUrl: string | undefined;
      if (imageBase64) {
        const mealId = crypto.randomUUID();
        imageUrl = await uploadMealImage(user.id, mealId, imageBase64);
      }

      const response = await supabase.functions.invoke('resolve-nutrients', {
        body: {
          ingredients: ingredients.filter((i) => i.food_name && i.quantity_in_grams > 0),
          image_url: imageUrl,
          raw_text_input: textInput || undefined,
        },
      });

      if (response.error) throw new Error(response.error.message);
      setNutrients(response.data.nutrients_total);
      setUnresolved(response.data.unresolved ?? []);
      setStep('result');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Fehler bei Nährwertberechnung');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      <div className="mx-auto max-w-lg px-4 py-6">
        <h1 className="mb-6 text-2xl font-bold text-gray-800">Mahlzeit tracken</h1>

        {error && (
          <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-600">{error}</div>
        )}

        {step === 'input' && (
          <div className="space-y-4">
            <button
              onClick={() => fileRef.current?.click()}
              className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-gray-300 bg-white py-12 text-gray-500 transition hover:border-emerald-400 hover:text-emerald-600"
            >
              <span className="text-4xl">📸</span>
              <span className="font-medium">Foto aufnehmen oder auswählen</span>
            </button>
            <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handleFileSelect} />

            <div className="relative">
              <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-gray-300" /></div>
              <div className="relative flex justify-center text-sm"><span className="bg-gray-50 px-2 text-gray-500">oder</span></div>
            </div>

            <textarea
              placeholder="Mahlzeit manuell beschreiben (z.B. '200g Hähnchen, 150g Reis, 50g Brokkoli')"
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              className="w-full rounded-xl border border-gray-300 px-4 py-3 focus:border-emerald-500 focus:outline-none"
              rows={3}
            />
            {textInput && (
              <button onClick={() => { setIngredients([]); setStep('verify'); }} className="w-full rounded-lg bg-emerald-600 py-2 font-semibold text-white hover:bg-emerald-700">
                Manuell eingeben
              </button>
            )}
          </div>
        )}

        {step === 'analyzing' && (
          <div className="flex flex-col items-center gap-4 py-16">
            <div className="h-12 w-12 animate-spin rounded-full border-4 border-emerald-200 border-t-emerald-600" />
            <p className="text-gray-500">Analysiere deine Mahlzeit...</p>
          </div>
        )}

        {step === 'verify' && (
          <div className="space-y-4">
            <p className="text-sm text-gray-500">Erkannte Zutaten prüfen und anpassen:</p>
            {ingredients.map((ing, i) => (
              <div key={i} className="flex items-center gap-2 rounded-lg bg-white p-3 shadow">
                <input
                  value={ing.food_name}
                  onChange={(e) => updateIngredient(i, 'food_name', e.target.value)}
                  className="flex-1 rounded border border-gray-200 px-2 py-1 text-sm focus:border-emerald-500 focus:outline-none"
                  placeholder="Zutat"
                />
                <input
                  type="number"
                  value={ing.quantity_in_grams}
                  onChange={(e) => updateIngredient(i, 'quantity_in_grams', parseInt(e.target.value) || 0)}
                  className="w-20 rounded border border-gray-200 px-2 py-1 text-sm text-right focus:border-emerald-500 focus:outline-none"
                  step={5}
                  min={0}
                />
                <span className="text-xs text-gray-400">g</span>
                <button onClick={() => removeIngredient(i)} className="text-red-400 hover:text-red-600">✕</button>
              </div>
            ))}
            <button onClick={addIngredient} className="w-full rounded-lg border border-dashed border-gray-300 py-2 text-sm text-gray-500 hover:border-emerald-400 hover:text-emerald-600">
              + Zutat hinzufügen
            </button>
            <div className="flex gap-3">
              <button onClick={() => { setStep('input'); setIngredients([]); }} className="flex-1 rounded-lg border border-gray-300 py-2 font-semibold text-gray-600 hover:bg-gray-50">Abbrechen</button>
              <button onClick={handleConfirm} disabled={loading || ingredients.length === 0} className="flex-1 rounded-lg bg-emerald-600 py-2 font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">
                {loading ? 'Berechne...' : 'Bestätigen'}
              </button>
            </div>
          </div>
        )}

        {step === 'result' && nutrients && (
          <div className="space-y-4">
            <div className="rounded-xl bg-white p-5 shadow">
              <h2 className="mb-3 text-lg font-semibold text-gray-800">Nährwerte</h2>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { key: 'ENERC_KCAL', label: 'Kalorien' },
                  { key: 'PROCNT', label: 'Protein' },
                  { key: 'FAT', label: 'Fett' },
                  { key: 'CHOCDF', label: 'Kohlenhydrate' },
                  { key: 'FIBTG', label: 'Ballaststoffe' },
                  { key: 'SUGAR', label: 'Zucker' },
                ].map((n) => (
                  <div key={n.key} className="rounded-lg bg-gray-50 p-3">
                    <p className="text-xs text-gray-500">{n.label}</p>
                    <p className="text-lg font-bold text-gray-800">
                      {Math.round(nutrients[n.key]?.quantity ?? 0)} {nutrients[n.key]?.unit ?? ''}
                    </p>
                  </div>
                ))}
              </div>
            </div>
            {unresolved.length > 0 && (
              <div className="rounded-lg bg-yellow-50 p-3 text-sm text-yellow-700">
                Nicht aufgelöst: {unresolved.join(', ')}
              </div>
            )}
            <button onClick={() => router.push('/dashboard')} className="w-full rounded-lg bg-emerald-600 py-2 font-semibold text-white hover:bg-emerald-700">
              Zum Dashboard
            </button>
          </div>
        )}
      </div>
      <Navigation />
    </div>
  );
}
