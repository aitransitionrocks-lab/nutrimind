'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Navigation } from '@/components/navigation';

const EMOJI_SCALE = ['😫', '😣', '😞', '😐', '🙂', '😊', '😄', '😁', '🤩', '🌟'];

export default function NewWellbeingPage() {
  const router = useRouter();
  const [score, setScore] = useState(5);
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit() {
    setLoading(true);
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    // Auto-assign meal_id if last meal was < 3 hours ago
    let mealId: string | null = null;
    const threeHoursAgo = new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString();
    const { data: recentMeal } = await supabase
      .from('meals')
      .select('id')
      .eq('user_id', user.id)
      .gte('created_at', threeHoursAgo)
      .order('created_at', { ascending: false })
      .limit(1)
      .single();

    if (recentMeal) mealId = recentMeal.id;

    await supabase.from('well_being').insert({
      user_id: user.id,
      score,
      qualitative_note: note || null,
      meal_id: mealId,
    });

    router.push('/dashboard');
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      <div className="mx-auto max-w-lg px-4 py-6">
        <h1 className="mb-6 text-2xl font-bold text-gray-800">Wie fühlst du dich?</h1>

        <div className="mb-6 rounded-xl bg-white p-6 shadow">
          <div className="mb-4 text-center">
            <span className="text-6xl">{EMOJI_SCALE[score - 1]}</span>
            <p className="mt-2 text-2xl font-bold text-gray-800">{score} / 10</p>
          </div>
          <input
            type="range"
            min={1}
            max={10}
            value={score}
            onChange={(e) => setScore(parseInt(e.target.value))}
            className="w-full accent-emerald-600"
          />
          <div className="flex justify-between text-xs text-gray-400">
            <span>Schlecht</span>
            <span>Mittel</span>
            <span>Super</span>
          </div>
        </div>

        <div className="mb-6 rounded-xl bg-white p-6 shadow">
          <label className="mb-2 block text-sm font-medium text-gray-700">
            Notizen (optional)
          </label>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value.slice(0, 500))}
            placeholder="z.B. Müde nach dem Essen, viel Energie, Blähungen..."
            className="w-full rounded-lg border border-gray-300 px-4 py-3 focus:border-emerald-500 focus:outline-none"
            rows={3}
            maxLength={500}
          />
          <p className="mt-1 text-right text-xs text-gray-400">{note.length}/500</p>
        </div>

        <button
          onClick={handleSubmit}
          disabled={loading}
          className="w-full rounded-lg bg-emerald-600 py-3 font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
        >
          {loading ? 'Wird gespeichert...' : 'Speichern'}
        </button>
      </div>
      <Navigation />
    </div>
  );
}
