import Link from 'next/link';

export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-emerald-50 to-white px-4">
      <div className="max-w-2xl text-center">
        <h1 className="mb-4 text-5xl font-bold text-emerald-700">
          NutriMind
        </h1>
        <p className="mb-2 text-xl text-gray-600">
          Dein KI-gestützter Ernährungs-Coach
        </p>
        <p className="mb-8 text-gray-500">
          Fotografiere deine Mahlzeiten, erhalte sofort Nährwertanalysen und
          personalisierte Empfehlungen für dein Wohlbefinden.
        </p>
        <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Link
            href="/auth/register"
            className="rounded-xl bg-emerald-600 px-8 py-3 text-lg font-semibold text-white shadow-lg transition hover:bg-emerald-700"
          >
            Jetzt starten
          </Link>
          <Link
            href="/auth/login"
            className="rounded-xl border border-emerald-600 px-8 py-3 text-lg font-semibold text-emerald-600 transition hover:bg-emerald-50"
          >
            Anmelden
          </Link>
        </div>
      </div>
    </div>
  );
}
