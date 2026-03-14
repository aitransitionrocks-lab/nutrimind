import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { Navigation } from '@/components/navigation';

function generateAffiliateLink(asin: string): string {
  const tag = process.env.AMAZON_ASSOCIATE_TAG ?? 'nutrimind-20';
  return `https://www.amazon.de/dp/${asin}/ref=nosim?tag=${tag}`;
}

export default async function ReportDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/auth/login');

  const { data: report } = await supabase
    .from('recommendations')
    .select('*')
    .eq('id', id)
    .eq('user_id', user.id)
    .single();

  if (!report) redirect('/reports');

  // Load all supplements from the same date
  const date = report.created_at.split('T')[0];
  const { data: supplements } = await supabase
    .from('recommendations')
    .select('id, supplement_name, supplement_asin, trigger_condition')
    .eq('user_id', user.id)
    .gte('created_at', `${date}T00:00:00`)
    .lte('created_at', `${date}T23:59:59`)
    .not('supplement_asin', 'is', null);

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      <div className="mx-auto max-w-lg px-4 py-6">
        <Link href="/reports" className="mb-4 inline-block text-sm text-emerald-600 hover:underline">&larr; Alle Reports</Link>

        <div className="mb-4 rounded-xl bg-white p-5 shadow">
          <p className="mb-3 text-sm text-gray-400">
            {new Date(report.created_at).toLocaleDateString('de-DE', { day: '2-digit', month: 'long', year: 'numeric' })}
          </p>
          <div className="prose prose-sm max-w-none text-gray-700 whitespace-pre-wrap">
            {report.recommendation_text}
          </div>
        </div>

        {supplements && supplements.length > 0 && (
          <div className="mb-4 space-y-3">
            <h2 className="text-sm font-semibold text-gray-500">Empfohlene Supplements</h2>
            {supplements.map((s) => (
              <div key={s.id} className="rounded-xl bg-white p-4 shadow">
                <p className="font-medium text-gray-800">{s.supplement_name}</p>
                <p className="mt-1 text-xs text-gray-400">Grund: {s.trigger_condition}</p>
                {s.supplement_asin && (
                  <a
                    href={generateAffiliateLink(s.supplement_asin)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-block rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-amber-600"
                  >
                    Bei Amazon ansehen
                  </a>
                )}
              </div>
            ))}
          </div>
        )}

        <div className="rounded-lg bg-gray-100 p-4 text-xs text-gray-500">
          Hinweis: Diese Empfehlungen basieren auf algorithmischer Analyse deiner Daten
          und ersetzen keine ärztliche Beratung. Nahrungsergänzungsmittel sind kein Ersatz
          für eine ausgewogene Ernährung. Bei gesundheitlichen Beschwerden konsultiere
          bitte einen Arzt oder qualifizierten Ernährungsberater.
        </div>
      </div>
      <Navigation />
    </div>
  );
}
