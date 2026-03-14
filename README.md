# NutriMind MVP

KI-gestützte Ernährungstracking-App mit Foto-Erkennung, Nährwertanalyse und personalisiertem Coaching.

## Tech-Stack

- **Frontend**: Next.js 14+ (App Router), TypeScript (strict), Tailwind CSS
- **Backend**: Supabase (PostgreSQL, Auth, Storage, Edge Functions)
- **Vision AI**: Google Gemini 1.5 Flash (primär), OpenAI GPT-4o-mini (Fallback)
- **Nährwerte**: Edamam Food Database API v2
- **Coaching**: OpenAI GPT-4o-mini Chat Completions
- **Monetarisierung**: Amazon Associates Affiliate-Links

## Schnellstart

```bash
# Dependencies installieren
npm install

# Env-Variablen konfigurieren
cp .env.example .env.local
# .env.local mit eigenen Keys befüllen

# Dev-Server starten
npm run dev
```

Öffne [http://localhost:3000](http://localhost:3000).

## Projektstruktur

```
src/
├── app/                  # Next.js App Router (12 Routes)
├── components/           # UI-Komponenten (Onboarding, Navigation, Reminder)
├── lib/supabase/         # Supabase Client (Browser, Server, Middleware, Storage)
├── utils/                # Utility-Funktionen (Metabolism, Nutrients, AI-Helpers)
├── stores/               # Zustand Stores
├── types/                # TypeScript Type-Definitionen
└── hooks/                # Custom React Hooks

supabase/
├── functions/            # 5 Edge Functions (Deno)
└── migrations/           # 9 SQL-Migrationen
```

## Datenbank

5 Tabellen mit Row Level Security:
- `users` – Profil, BMR/TDEE, Consent
- `meals` – Mahlzeiten mit JSONB-Nährwerten
- `well_being` – Wohlbefinden-Scores
- `recommendations` – KI-Coaching-Reports
- `notifications` – In-App Reminder

## Scripts

```bash
npm run dev      # Dev-Server starten
npm run build    # Production-Build
npm run test     # Unit-Tests ausführen
npm run seed     # 14-Tage-Testdaten generieren
```

## Edge Functions deployen

```bash
supabase functions deploy analyze-meal-image
supabase functions deploy resolve-nutrients
supabase functions deploy generate-coaching-report
supabase functions deploy schedule-wellbeing-reminder
supabase functions deploy process-pending-notifications
```

## Dokumentation

Detaillierte Spezifikationen in:
- `docs/` – Produktübersicht, Architektur, Datenmodell, API-Integrationen
- `specs/` – Backend, Frontend, Datenbank, AI-Services
- `tasks/` – Entwicklungsphasen (6 Phasen)
