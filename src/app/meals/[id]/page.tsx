import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { Navigation } from '@/components/navigation';

export default async function MealDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/auth/login');

  const { data: meal } = await supabase
    .from('meals')
    .select('*')
    .eq('id', id)
    .eq('user_id', user.id)
    .single();

  if (!meal) redirect('/dashboard');

  const ingredients = meal.ingredients_analyzed as Array<{ name: string; weight_g: number }>;
  const nutrients = meal.nutrients_total as Record<string, { quantity: number; unit: string }>;

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      <div className="mx-auto max-w-lg px-4 py-6">
        <Link href="/dashboard" className="mb-4 inline-block text-sm text-emerald-600 hover:underline">&larr; Zurück</Link>
        <h1 className="mb-4 text-2xl font-bold text-gray-800">Mahlzeit-Details</h1>
        <p className="mb-4 text-sm text-gray-400">
          {new Date(meal.created_at).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
        </p>

        <div className="mb-4 rounded-xl bg-white p-4 shadow">
          <h2 className="mb-2 text-sm font-semibold text-gray-500">Zutaten</h2>
          {ingredients.map((ing, i) => (
            <div key={i} className="flex justify-between border-b border-gray-100 py-2 last:border-0">
              <span className="text-gray-700">{ing.name}</span>
              <span className="text-gray-500">{ing.weight_g}g</span>
            </div>
          ))}
        </div>

        <div className="rounded-xl bg-white p-4 shadow">
          <h2 className="mb-2 text-sm font-semibold text-gray-500">Nährwerte</h2>
          <div className="grid grid-cols-2 gap-3">
            {Object.entries(nutrients).map(([key, val]) => (
              <div key={key} className="rounded-lg bg-gray-50 p-2">
                <p className="text-xs text-gray-400">{key}</p>
                <p className="font-semibold text-gray-700">{Math.round(val.quantity)} {val.unit}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
      <Navigation />
    </div>
  );
}
