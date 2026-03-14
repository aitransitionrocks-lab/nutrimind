# CLAUDE.md – NutriMind MVP

> Diese Datei wird von Claude Code bei jeder Session automatisch geladen.
> Sie definiert die architektonischen Leitplanken, Regeln und den Entwicklungsworkflow.

---

## Projektziel

NutriMind ist eine KI-gestützte Ernährungstracking-App (MVP).
Nutzer fotografieren Mahlzeiten → Vision AI erkennt Zutaten → Edamam liefert Nährwerte → Wohlbefindens-Korrelation → KI-Coaching-Empfehlungen + Supplement-Affiliate-Links.

---

## Technologiestack (VERBINDLICH)

| Schicht | Technologie | Version/Modus |
|---|---|---|
| Framework | Next.js | 14+ mit App Router |
| Sprache | TypeScript | `strict: true` in tsconfig |
| Styling | Tailwind CSS | v3+ |
| Backend/DB | Supabase | PostgreSQL, Auth, Storage, Edge Functions |
| Vision AI | Gemini 1.5 Flash (primär), OpenAI GPT-4o-mini (Fallback) | Multimodal |
| Nährwert-API | Edamam Food Database API v2 | REST |
| KI-Coaching | OpenAI GPT-4o-mini | Chat Completions |
| State Mgmt | Zustand | Client-side |
| Formulare | React Hook Form + Zod | Typ-Validierung |
| Affiliate | Amazon Associates | Statische Links mit Tag |

---

## Coding-Regeln (UNVERHANDELBAR)

### Sicherheit
- **NIEMALS** API-Keys, Secrets oder Credentials im Code committen.
- Alle Secrets gehören in `.env.local` (lokal) bzw. Supabase Edge Function Secrets.
- `.env.local` ist in `.gitignore` eingetragen.

### Datenbank
- **JEDE Tabelle** muss Row Level Security (RLS) aktiviert haben.
- Kein anonymer Zugriff über den `anon` Key ohne RLS-Policy.
- Nutze `JSONB` für variable/unstrukturierte Daten (Nährwertprofile, Zutaten-Metadaten).
- Alle Foreign Keys mit `ON DELETE CASCADE` für DSGVO-Compliance (Recht auf Löschung).
- Essensbilder in **privaten** Supabase Storage Buckets mit RLS-Policies.

### API-Aufrufe
- **ALLE** Aufrufe an externe AI-APIs (Gemini, OpenAI) und Edamam erfolgen ausschließlich über Supabase Edge Functions – **NIEMALS** vom Client/Frontend.
- API-Keys werden serverseitig in Edge Function Secrets gespeichert.
- Vision AI: Gemini 1.5 Flash ist die primäre API. Bei Fehler/Timeout wird automatisch auf OpenAI GPT-4o-mini gewechselt.

### Code-Qualität
- Modulare Architektur: Jede Funktion hat eine Datei, jede Datei eine Verantwortung.
- Utility-Funktionen (z.B. BMR-Berechnung) als isolierte, testbare TypeScript-Module in `utils/`.
- Keine `any`-Types. TypeScript strict mode ist Pflicht.
- Komponenten-Architektur: Server Components als Default, Client Components nur wenn nötig (`"use client"`).

### Datenschutz (DSGVO)
- Gesundheitsdaten fallen unter DSGVO Artikel 9 (besondere Kategorien).
- Expliziter, aktiver Opt-In (KEINE vorab aktivierten Checkboxen).
- Recht auf Löschung: `ON DELETE CASCADE` auf allen Foreign Keys.
- Bilder physisch löschen via Trigger/Edge Function bei Account-Löschung.

---

## Dokumentenstruktur

Lies vor der Implementierung IMMER die relevanten Spezifikationsdokumente:

```
docs/
├── product_overview.md      → Was wird gebaut? Für wen?
├── system_architecture.md   → Wie hängen die Komponenten zusammen?
├── data_schema.md           → Exaktes Datenbankmodell mit SQL
├── api_integrations.md      → Edamam + OpenAI Endpunkte, Payloads, Auth
├── ai_pipeline.md           → Vision AI → Human-in-the-Loop → Edamam
├── user_journeys.md         → State Machines der User Flows
├── onboarding_flow.md       → Multi-Step Onboarding mit Gating-Logik
├── metabolism_engine.md     → Mifflin-St. Jeor Formeln, TDEE, PAL
├── recommendation_engine.md → Supplement-Matrix, Guardrails, Affiliate
└── security_and_gdpr.md     → RLS-Policies, DSGVO, Consent-Management
```

---

## Entwicklungs-Workflow (STRIKT)

### Bei JEDER Aufgabe folge diesem Zyklus:

```
1. LESEN    → Lies die relevanten docs/*.md und specs/*.md
2. PLANEN   → Erstelle einen Implementierungsplan (plan.md oder im Chat)
3. FRAGEN   → Stelle Rückfragen bei Unklarheiten BEVOR du codest
4. CODEN    → Implementiere gemäß Plan und Spezifikation
5. TESTEN   → Verifiziere die Implementierung
```

### Claude Code DARF NIEMALS:
- Die Architektur ohne explizite Rückfrage und Genehmigung ändern
- Sicherheitsregeln (RLS, Secrets, DSGVO) verletzen oder umgehen
- API-Keys oder Secrets in Quellcode-Dateien speichern
- Tabellen ohne RLS-Policies erstellen
- AI-API-Aufrufe direkt vom Frontend/Client ausführen
- Medizinische Diagnosen oder unbelegte Gesundheitsaussagen generieren
- Die Supplement-Empfehlungslogik in das LLM verlagern (muss hartkodiert bleiben)

### Claude Code SOLL:
- Vor dem Schreiben von Code einen Plan erstellen
- Spezifikationsdokumente als Single Source of Truth behandeln
- Bei Widersprüchen zwischen Dokumenten nachfragen
- Defensiv programmieren (Input-Validierung, Error Handling)
- Bestehende Patterns und Konventionen im Codebase übernehmen

---

## Entwicklungsphasen

| Phase | Fokus | Task-Datei |
|---|---|---|
| 1 | Projekt-Setup, Supabase-Init, Env | `tasks/phase_1_setup.md` |
| 2 | Datenbank: Schema, RLS, Storage | `tasks/phase_2_database.md` |
| 3 | AI-Pipeline: Vision + Edamam | `tasks/phase_3_ai_pipeline.md` |
| 4 | Frontend: Onboarding, Dashboard, Tracking | `tasks/phase_4_frontend.md` |
| 5 | Recommendation Engine + Affiliate | `tasks/phase_5_recommendations.md` |
| 6 | Notification System (Trigger) | `tasks/phase_6_notifications.md` |

---

## Umgebungsvariablen (Template)

```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

# Google Gemini (Vision AI – primär, nur serverseitig / Edge Functions)
GEMINI_API_KEY=

# OpenAI (Vision Fallback + Coaching, nur serverseitig / Edge Functions)
OPENAI_API_KEY=

# Edamam (nur serverseitig / Edge Functions)
EDAMAM_APP_ID=
EDAMAM_APP_KEY=

# Amazon Associates
AMAZON_ASSOCIATE_TAG=
```

---

## Projektkonventionen

- **Dateinamen:** kebab-case (`meal-tracker.tsx`, `calculate-bmr.ts`)
- **Komponenten:** PascalCase (`MealTracker`, `OnboardingWizard`)
- **Utilities:** camelCase Funktionen in `utils/` (`calculateBMR`, `generateAffiliateLink`)
- **DB-Migrationen:** In `supabase/migrations/` mit Timestamp-Prefix
- **Typen:** Zentral in `types/` definiert, keine Inline-Types für DB-Entities
