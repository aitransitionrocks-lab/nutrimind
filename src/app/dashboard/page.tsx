import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import { calculateMacroTargets } from '@/utils/metabolism';
import { Navigation } from '@/components/navigation';

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/auth/login');

  const { data: profile } = await supabase
    .from('users')
    .select('*')
    .eq('id', user.id)
    .single();

  if (!profile) redirect('/onboarding');

  const today = new Date().toISOString().split('T')[0];
  const { data: meals } = await supabase
    .from('meals')
    .select('*')
    .eq('user_id', user.id)
    .gte('created_at', `${today}T00:00:00`)
    .order('created_at', { ascending: false });

  const { data: wellbeing } = await supabase
    .from('well_being')
    .select('*')
    .eq('user_id', user.id)
    .gte('created_at', `${today}T00:00:00`)
    .order('created_at', { ascending: false });

  // Aggregate today's nutrition
  let totalCalories = 0;
  let totalProtein = 0;
  let totalFat = 0;
  let totalCarbs = 0;

  for (const meal of meals ?? []) {
    const n = meal.nutrients_total as Record<string, { quantity: number }>;
    totalCalories += n?.ENERC_KCAL?.quantity ?? 0;
    totalProtein += n?.PROCNT?.quantity ?? 0;
    totalFat += n?.FAT?.quantity ?? 0;
    totalCarbs += n?.CHOCDF?.quantity ?? 0;
  }

  const tdee = profile.tdee_kcal ?? 2000;
  const macroTargets = calculateMacroTargets(tdee);
  const caloriePercent = Math.min(Math.round((totalCalories / tdee) * 100), 100);
  const avgWellbeing = wellbeing && wellbeing.length > 0
    ? Math.round(wellbeing.reduce((s: number, w: { score: number }) => s + w.score, 0) / wellbeing.length * 10) / 10
    : null;

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      <div className="mx-auto max-w-lg px-4 py-6">
        <h1 className="mb-6 text-2xl font-bold text-gray-800">Tagesübersicht</h1>

        {/* Calorie Progress */}
        <div className="mb-4 rounded-xl bg-white p-5 shadow">
          <div className="mb-2 flex items-end justify-between">
            <span className="text-3xl font-bold text-emerald-600">{Math.round(totalCalories)}</span>
            <span className="text-sm text-gray-500">/ {Math.round(tdee)} kcal</span>
          </div>
          <div className="h-3 overflow-hidden rounded-full bg-gray-200">
            <div className={`h-full rounded-full transition-all ${caloriePercent > 110 ? 'bg-red-500' : caloriePercent > 90 ? 'bg-yellow-500' : 'bg-emerald-500'}`} style={{ width: `${Math.min(caloriePercent, 100)}%` }} />
          </div>
        </div>

        {/* Macros */}
        <div className="mb-4 grid grid-cols-3 gap-3">
          {[
            { label: 'Protein', current: totalProtein, target: macroTargets.protein_g, unit: 'g', color: 'bg-blue-500' },
            { label: 'Fett', current: totalFat, target: macroTargets.fat_g, unit: 'g', color: 'bg-orange-500' },
            { label: 'Kohlenh.', current: totalCarbs, target: macroTargets.carbs_g, unit: 'g', color: 'bg-purple-500' },
          ].map((m) => (
            <div key={m.label} className="rounded-xl bg-white p-3 shadow">
              <p className="text-xs text-gray-500">{m.label}</p>
              <p className="text-lg font-bold text-gray-800">{Math.round(m.current)}</p>
              <p className="text-xs text-gray-400">/ {m.target} {m.unit}</p>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-gray-200">
                <div className={`h-full rounded-full ${m.color}`} style={{ width: `${Math.min(Math.round((m.current / m.target) * 100), 100)}%` }} />
              </div>
            </div>
          ))}
        </div>

        {/* Wellbeing */}
        {avgWellbeing !== null && (
          <div className="mb-4 rounded-xl bg-white p-4 shadow">
            <p className="text-sm text-gray-500">Wohlbefinden heute</p>
            <p className="text-2xl font-bold text-gray-800">{avgWellbeing} / 10</p>
          </div>
        )}

        {/* Quick Actions */}
        <div className="mb-4 grid grid-cols-2 gap-3">
          <Link href="/meals/new" className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 font-semibold text-white shadow transition hover:bg-emerald-700">
            + Mahlzeit
          </Link>
          <Link href="/wellbeing/new" className="flex items-center justify-center gap-2 rounded-xl border border-emerald-600 px-4 py-3 font-semibold text-emerald-600 shadow transition hover:bg-emerald-50">
            Wohlbefinden
          </Link>
        </div>

        {/* Meal List */}
        <div className="rounded-xl bg-white p-4 shadow">
          <h2 className="mb-3 text-sm font-semibold text-gray-500">Heutige Mahlzeiten</h2>
          {(!meals || meals.length === 0) ? (
            <p className="text-sm text-gray-400">Noch keine Mahlzeiten erfasst.</p>
          ) : (
            <div className="space-y-3">
              {meals.map((meal: { id: string; created_at: string; nutrients_total: Record<string, { quantity: number }> ; ingredients_analyzed: Array<{ name: string }> }) => (
                <Link key={meal.id} href={`/meals/${meal.id}`} className="flex items-center justify-between rounded-lg border border-gray-100 p-3 transition hover:bg-gray-50">
                  <div>
                    <p className="text-sm font-medium text-gray-800">
                      {(meal.ingredients_analyzed as Array<{ name: string }>)?.map((i) => i.name).join(', ').slice(0, 50) || 'Mahlzeit'}
                    </p>
                    <p className="text-xs text-gray-400">{new Date(meal.created_at).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}</p>
                  </div>
                  <span className="text-sm font-semibold text-gray-600">
                    {Math.round((meal.nutrients_total as Record<string, { quantity: number }>)?.ENERC_KCAL?.quantity ?? 0)} kcal
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
      <Navigation />
    </div>
  );
}
