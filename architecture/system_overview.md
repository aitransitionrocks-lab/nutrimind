# Architektur-Übersicht – NutriMind MVP

## High-Level Systemarchitektur

```
                         ┌──────────────────────────────────┐
                         │         NUTRIMIND MVP             │
                         └──────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────────┐
│                          FRONTEND LAYER                                  │
│                                                                         │
│  Next.js 14+ (App Router) │ TypeScript Strict │ Tailwind CSS            │
│                                                                         │
│  ┌──────────┐ ┌───────────┐ ┌───────────┐ ┌──────────┐ ┌────────────┐ │
│  │ Auth     │ │ Onboarding│ │ Dashboard │ │ Tracking │ │ Reports    │ │
│  │ Pages    │ │ Wizard    │ │           │ │ (Meals + │ │ (Coaching) │ │
│  │          │ │ (5 Steps) │ │ Kalorien  │ │ Wellbeing│ │            │ │
│  │ Login    │ │           │ │ Makros    │ │ Governor │ │ Supplements│ │
│  │ Register │ │ Zod + RHF │ │ Progress  │ │ Pattern) │ │ Affiliate  │ │
│  └──────────┘ └───────────┘ └───────────┘ └──────────┘ └────────────┘ │
│                                                                         │
│  State: Zustand │ Forms: React Hook Form + Zod │ Client: Supabase SDK  │
└────────┬────────────────────┬──────────────────────┬────────────────────┘
         │                    │                      │
         │ Auth (JWT)         │ Data (RLS)           │ Storage (RLS)
         ▼                    ▼                      ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                         SUPABASE PLATFORM                                │
│                                                                         │
│  ┌──────────────┐  ┌────────────────────┐  ┌──────────────────────────┐│
│  │ Supabase Auth│  │ PostgreSQL + RLS   │  │ Storage (Private)       ││
│  │              │  │                    │  │                          ││
│  │ Email/Pass   │  │ users              │  │ Bucket: meal-images      ││
│  │ JWT Tokens   │  │ meals (JSONB)      │  │ Pfad: {uid}/{meal}.jpg  ││
│  │ auth.uid()   │  │ well_being         │  │ RLS: Nur eigene Bilder  ││
│  │              │  │ recommendations    │  │                          ││
│  │              │  │ notifications      │  │ Cleanup via Trigger      ││
│  └──────────────┘  │                    │  └──────────────────────────┘│
│                    │ ON DELETE CASCADE   │                              │
│                    │ JSONB + pg_jsonschema│                             │
│                    └────────────────────┘                               │
│                                                                         │
│  ┌──────────────────────────────────────────────────────────────────┐  │
│  │                    EDGE FUNCTIONS (Deno)                          │  │
│  │                                                                  │  │
│  │  analyze-meal-image     → OpenAI Vision API (GPT-4o-mini)       │  │
│  │  resolve-nutrients      → Edamam Food Database API v2           │  │
│  │  generate-coaching      → OpenAI Chat Completions               │  │
│  │  schedule-reminder      → Notification-Logik                    │  │
│  │  check-fixed-reminders  → Cron: Feste-Zeit-Trigger             │  │
│  └──────────────────────────────────────────────────────────────────┘  │
│                                                                         │
│  ┌──────────────────────┐  ┌────────────────────────────┐             │
│  │ Database Webhooks    │  │ pg_cron                     │             │
│  │                      │  │                             │             │
│  │ meals INSERT →       │  │ 14-Tage Coaching Reports   │             │
│  │   schedule-reminder  │  │ Feste-Zeit-Reminders       │             │
│  └──────────────────────┘  └────────────────────────────┘             │
└────────┬─────────────────────────────────────┬──────────────────────────┘
         │                                     │
         ▼                                     ▼
┌─────────────────────┐           ┌──────────────────────────┐
│ EXTERNE APIs         │           │ MONETARISIERUNG           │
│                      │           │                           │
│ OpenAI               │           │ Amazon Associates         │
│ ├── Vision (Bilder)  │           │ ├── Statische Links       │
│ └── Chat (Coaching)  │           │ ├── ASIN-Mapping          │
│                      │           │ └── target="_blank"        │
│ Edamam               │           │     (kein In-App-WebView) │
│ ├── Food Parser v2   │           │                           │
│ └── NLP → Nährwerte  │           └──────────────────────────┘
└─────────────────────┘
```

## Datenfluss-Diagramme

### Flow 1: Mahlzeit tracken (Kernfunktion)

```
Nutzer                Frontend              Edge Functions         Externe APIs
  │                      │                      │                      │
  │ 1. Foto machen       │                      │                      │
  ├─────────────────────▶│                      │                      │
  │                      │ 2. Komprimieren       │                      │
  │                      │ 3. Upload Storage     │                      │
  │                      │ 4. Call Vision EF     │                      │
  │                      ├─────────────────────▶│                      │
  │                      │                      │ 5. OpenAI Vision     │
  │                      │                      ├─────────────────────▶│
  │                      │                      │◀─────────────────────┤
  │                      │                      │ 6. JSON Zutaten      │
  │                      │◀─────────────────────┤                      │
  │ 7. Zutaten anzeigen  │                      │                      │
  │◀─────────────────────┤                      │                      │
  │                      │                      │                      │
  │ 8. Validieren/Ändern │                      │                      │
  ├─────────────────────▶│                      │                      │
  │                      │ 9. Call Nutrients EF  │                      │
  │                      ├─────────────────────▶│                      │
  │                      │                      │ 10. Edamam API       │
  │                      │                      ├─────────────────────▶│
  │                      │                      │◀─────────────────────┤
  │                      │                      │ 11. Aggregieren      │
  │                      │                      │ 12. DB INSERT (meal) │
  │                      │                      │ 13. Trigger Webhook  │
  │                      │◀─────────────────────┤                      │
  │ 14. Ergebnis zeigen  │                      │                      │
  │◀─────────────────────┤                      │                      │
```

### Flow 2: 14-Tage Coaching-Report

```
pg_cron                Edge Function          OpenAI              Datenbank
  │                      │                      │                    │
  │ 1. Trigger           │                      │                    │
  ├─────────────────────▶│                      │                    │
  │                      │ 2. Daten aggregieren │                    │
  │                      ├──────────────────────────────────────────▶│
  │                      │◀──────────────────────────────────────────┤
  │                      │                      │                    │
  │                      │ 3. Supplement-Matrix  │                    │
  │                      │    (hartkodiert)      │                    │
  │                      │                      │                    │
  │                      │ 4. LLM-Prompt        │                    │
  │                      ├─────────────────────▶│                    │
  │                      │◀─────────────────────┤                    │
  │                      │ 5. Report-Text       │                    │
  │                      │                      │                    │
  │                      │ 6. INSERT recommendations                │
  │                      ├──────────────────────────────────────────▶│
```

## Sicherheitsschichten (Defense in Depth)

```
Layer 1: Frontend     │ Zod-Validierung, Auth-Guard, kein API-Key-Exposure
Layer 2: Auth         │ Supabase JWT, Session-Management
Layer 3: Edge Funcs   │ JWT-Validierung, Input-Validierung, Rate Limiting
Layer 4: RLS          │ PostgreSQL Row Level Security auf JEDER Tabelle
Layer 5: DB Constraints│ CHECK, NOT NULL, Foreign Keys, JSONB-Schema
Layer 6: Storage      │ Private Buckets, Storage RLS
```

## Technische Schulden und Risiken

| Risiko | Mitigation |
|---|---|
| Vision AI Ungenauigkeit | Human-in-the-Loop (Governor Pattern) |
| Edamam erkennt Zutat nicht | Fallback auf hints[], "unresolved" melden |
| LLM generiert medizinische Claims | Guardrails im Prompt + Post-Processing |
| API-Kosten explodieren | Rate Limiting, Bildkompression, low detail |
| User löscht Account, Bilder bleiben | DB Trigger für Storage Cleanup |
| DSGVO-Verstoß durch Datenleck | RLS + CASCADE + expliziter Consent |
