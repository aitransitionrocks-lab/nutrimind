import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { Navigation } from '@/components/navigation';

export default async function ReportsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/auth/login');

  const { data: reports } = await supabase
    .from('recommendations')
    .select('id, recommendation_text, supplement_name, created_at')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  // Group by date to show one report per coaching cycle
  const grouped = new Map<string, typeof reports>();
  for (const r of reports ?? []) {
    const date = r.created_at.split('T')[0];
    if (!grouped.has(date)) grouped.set(date, []);
    grouped.get(date)!.push(r);
  }

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      <div className="mx-auto max-w-lg px-4 py-6">
        <h1 className="mb-6 text-2xl font-bold text-gray-800">Coaching-Reports</h1>

        {grouped.size === 0 ? (
          <div className="rounded-xl bg-white p-8 text-center shadow">
            <p className="text-gray-400">Noch keine Reports vorhanden.</p>
            <p className="mt-2 text-sm text-gray-400">
              Nach 14 Tagen Tracking erhältst du deinen ersten personalisierten Report.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {Array.from(grouped.entries()).map(([date, items]) => (
              <Link key={date} href={`/reports/${items![0].id}`} className="block rounded-xl bg-white p-4 shadow transition hover:shadow-md">
                <p className="text-sm text-gray-400">
                  {new Date(date).toLocaleDateString('de-DE', { day: '2-digit', month: 'long', year: 'numeric' })}
                </p>
                <p className="mt-1 text-sm text-gray-700 line-clamp-2">
                  {items![0].recommendation_text.slice(0, 150)}...
                </p>
                {items!.some((i) => i.supplement_name) && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {items!.filter((i) => i.supplement_name).map((i) => (
                      <span key={i.id} className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs text-emerald-700">{i.supplement_name}</span>
                    ))}
                  </div>
                )}
              </Link>
            ))}
          </div>
        )}
      </div>
      <Navigation />
    </div>
  );
}
