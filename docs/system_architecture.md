# Systemarchitektur – NutriMind MVP

## Architektur-Übersicht

NutriMind folgt einer serverlosen Architektur basierend auf Next.js (App Router) und Supabase als Backend-as-a-Service.

```
┌──────────────────────────────────────────────────────────────┐
│                        CLIENT (Browser)                       │
│  Next.js App Router │ React │ Tailwind │ Zustand │ Zod       │
└──────────┬───────────────────────────────────┬───────────────┘
           │ Supabase Client SDK               │ Image Upload
           ▼                                   ▼
┌──────────────────────┐          ┌──────────────────────────┐
│   Supabase Auth      │          │  Supabase Storage        │
│   (JWT-basiert)      │          │  (Private Buckets + RLS) │
└──────────┬───────────┘          └──────────┬───────────────┘
           │                                  │
           ▼                                  ▼
┌──────────────────────────────────────────────────────────────┐
│                    Supabase Edge Functions                     │
│                                                               │
│  ┌─────────────────┐  ┌─────────────────┐  ┌──────────────┐ │
│  │ Vision AI Route │  │ Edamam Route    │  │ Coaching     │ │
│  │ (Gemini/OpenAI) │  │ (Nährwert-API) │  │ Route (LLM)  │ │
│  └─────────────────┘  └─────────────────┘  └──────────────┘ │
└──────────┬───────────────────────────────────┬───────────────┘
           │                                   │
           ▼                                   ▼
┌──────────────────────────────────────────────────────────────┐
│              Supabase PostgreSQL (mit RLS)                     │
│                                                               │
│  users │ meals │ well_being │ recommendations                 │
│                                                               │
│  JSONB-Felder für flexible Nährwertdaten                     │
└──────────────────────────────────────────────────────────────┘
```

## Komponentenbeschreibung

### 1. Frontend (Next.js App Router)

- **Server Components** als Default für SEO und Performance
- **Client Components** (`"use client"`) nur für interaktive UI (Formulare, Slider, Upload)
- **Zustand** für Client-seitigen State (Onboarding-Wizard-Progress, Upload-State)
- **React Hook Form + Zod** für typsichere Formulare und Validierung
- **Tailwind CSS** für responsives Styling

### 2. Authentifizierung (Supabase Auth)

- Email/Password-basierte Registrierung
- JWT-Token im Client für authentifizierte API-Aufrufe
- `auth.uid()` als Basis für alle RLS-Policies
- Session-Management durch Supabase Client SDK

### 3. Datenspeicherung (Supabase PostgreSQL)

- Relationales Modell mit 4 Haupttabellen (siehe `data_schema.md`)
- **JSONB** für variable Nährwertdaten und Zutaten-Metadaten
- **RLS auf jeder Tabelle** → Defense in Depth
- **ON DELETE CASCADE** auf allen Foreign Keys → DSGVO-Compliance
- Optional: `pg_jsonschema` für JSONB-Schema-Validierung auf DB-Ebene

### 4. Dateispeicherung (Supabase Storage)

- **Privater Bucket** `meal-images` für Mahlzeitenfotos
- RLS-Policies auf dem Bucket (nur eigene Bilder lesen/schreiben)
- Frontend komprimiert Bilder vor Upload (Latenz + Kosten)
- Physische Löschung bei Account-Löschung via Trigger/Edge Function

### 5. Serverlose Funktionen (Supabase Edge Functions)

Alle externen API-Aufrufe laufen über Edge Functions:

| Function | Aufgabe | Externe API |
|---|---|---|
| `analyze-meal-image` | Bild → Zutaten-JSON | Gemini 1.5 Flash (primär) / OpenAI GPT-4o-mini (Fallback) |
| `resolve-nutrients` | Zutat-String → Nährwerte | Edamam Food DB API v2 |
| `generate-coaching` | Aggregierte Daten → Report | OpenAI Chat Completions |

### 6. Hintergrund-Jobs

| Job | Trigger | Implementierung |
|---|---|---|
| Wohlbefinden-Reminder | X Min. nach Meal-INSERT | Supabase `pg_cron` oder Inngest |
| 14-Tage-Coaching-Report | Scheduled (alle 14 Tage) | Supabase `pg_cron` + Edge Function |
| Account-Löschung Cleanup | User Delete Event | Database Trigger + Edge Function |

## Datenfluss: Mahlzeit tracken

```
1. Nutzer macht Foto
2. Frontend komprimiert Bild
3. Upload → Supabase Storage (privater Bucket)
4. Frontend ruft Edge Function `analyze-meal-image` auf
5. Edge Function sendet Bild an Gemini 1.5 Flash Vision API (bei Fehler: Fallback auf OpenAI GPT-4o-mini)
6. Vision AI gibt JSON zurück: [{food_name, quantity_in_grams}, ...]
7. Frontend zeigt Zutaten-Liste → Nutzer validiert/korrigiert
8. Frontend sendet validierte Zutaten an Edge Function `resolve-nutrients`
9. Edge Function ruft Edamam API für jede Zutat auf
10. Nährwerte werden summiert
11. Meal-Record wird in DB gespeichert (JSONB für Nährwerte)
12. Event-Trigger: plant Wohlbefinden-Abfrage in X Minuten
```

## Datenfluss: KI-Coaching

```
1. Scheduled Job triggert nach 14 Tagen
2. Edge Function liest: meals + nutrients + well_being Scores
3. Daten werden als JSON-Kontext in LLM-Prompt injiziert
4. LLM erkennt Muster (z.B. hohe Carbs → niedriger Score)
5. Supplement-Matrix (hartkodiert) bestimmt Empfehlungen
6. LLM formuliert Coaching-Text (inkl. Supplement-Erwähnung)
7. Report + Affiliate-Links werden in recommendations-Tabelle gespeichert
```

## Sicherheitsarchitektur

- **RLS**: Jeder Nutzer sieht nur seine eigenen Daten (auf DB-Ebene)
- **Edge Functions**: API-Keys niemals im Frontend
- **DSGVO**: Expliziter Consent, ON DELETE CASCADE, physische Bildlöschung
- **Input-Validierung**: Zod-Schemas auf Frontend UND Backend
- **Rate Limiting**: Auf Edge Functions für API-Kosten-Kontrolle
