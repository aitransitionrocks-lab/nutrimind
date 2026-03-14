# Phase 1: Projekt-Setup

## Ziel
Funktionierendes Next.js-Projekt mit Supabase-Anbindung, TypeScript-Konfiguration und grundlegender Projektstruktur.

## Vorbedingungen
- Node.js 18+
- Supabase Account + Projekt erstellt
- OpenAI API Key
- Edamam API Credentials (Developer Account)

## Aufgaben

### 1.1 Next.js Projekt initialisieren
```bash
npx create-next-app@latest nutrimind-mvp --typescript --tailwind --eslint --app --src-dir
```

- App Router aktiviert
- TypeScript strict mode in `tsconfig.json`: `"strict": true`
- Tailwind CSS konfiguriert

### 1.2 Dependencies installieren
```bash
npm install @supabase/supabase-js @supabase/ssr zustand react-hook-form @hookform/resolvers zod
```

### 1.3 Projektstruktur anlegen
```
src/
├── app/                  # Next.js App Router
├── components/           # Wiederverwendbare UI-Komponenten
├── lib/                  # Supabase Client, Konfiguration
├── utils/                # Utility-Funktionen (BMR, Affiliate, etc.)
├── stores/               # Zustand Stores
├── types/                # TypeScript Type-Definitionen
└── hooks/                # Custom React Hooks
```

### 1.4 Umgebungsvariablen konfigurieren

`.env.local` erstellen:
```env
NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbG...
SUPABASE_SERVICE_ROLE_KEY=eyJhbG...
OPENAI_API_KEY=sk-...
EDAMAM_APP_ID=...
EDAMAM_APP_KEY=...
AMAZON_ASSOCIATE_TAG=nutrimind-20
```

`.env.local` in `.gitignore` verifizieren.

### 1.5 Supabase Client Setup

`src/lib/supabase/client.ts` – Browser Client
`src/lib/supabase/server.ts` – Server Component Client
`src/lib/supabase/middleware.ts` – Auth Middleware

Referenz: Supabase SSR Docs für Next.js App Router

### 1.6 TypeScript Types definieren

`src/types/database.ts` – Alle DB-Entity-Types (siehe `specs/frontend.md`)

### 1.7 Supabase CLI Setup
```bash
npx supabase init
npx supabase login
npx supabase link --project-ref <project-id>
```

## Akzeptanzkriterien
- [ ] `npm run dev` startet ohne Fehler
- [ ] Supabase Client verbindet erfolgreich
- [ ] TypeScript kompiliert ohne Fehler im strict mode
- [ ] `.env.local` nicht im Git-Repository
- [ ] Projektstruktur entspricht der Spezifikation

## Relevante Dokumente
- `CLAUDE.md` – Technologiestack und Regeln
- `docs/system_architecture.md` – Architektur-Übersicht
- `specs/frontend.md` – Frontend-Spezifikation
