# Backend-Spezifikation – NutriMind MVP

## Technologie
- Supabase (PostgreSQL, Auth, Storage, Edge Functions)
- Edge Functions: Deno Runtime (TypeScript)

---

## Edge Functions

### 1. `analyze-meal-image`

**Trigger:** POST-Request vom Frontend nach Bild-Upload
**Auth:** JWT-Bearer-Token (authentifizierter User)

**Ablauf:**
1. JWT validieren, `user_id` extrahieren
2. Bild-Base64 aus Request Body lesen
3. Zod-Validierung: Base64-String vorhanden, Größe < 5MB
4. OpenAI Vision API aufrufen (siehe `api_integrations.md`)
5. Response JSON parsen und validieren
6. Validierte Zutaten-Liste zurückgeben

**Input:**
```typescript
{ imageBase64: string }
```

**Output:**
```typescript
{
  ingredients: Array<{ food_name: string; quantity_in_grams: number }>,
  raw_ai_response?: string // Für Debugging, nur in Dev
}
```

**Fehler:** 400 (ungültiges Bild), 502 (OpenAI Error), 429 (Rate Limit)

---

### 2. `resolve-nutrients`

**Trigger:** POST-Request nach Human-in-the-Loop Verifikation
**Auth:** JWT-Bearer-Token

**Ablauf:**
1. JWT validieren
2. Validierte Zutaten-Liste aus Request Body
3. Nutzer-Profil laden (diet_type, allergies für Edamam Health Labels)
4. Für jede Zutat: Edamam API aufrufen
5. Nährwerte aggregieren (summieren)
6. Meal-Record in DB erstellen (ingredients_analyzed + nutrients_total als JSONB)
7. Bild-URL zuordnen (falls vorhanden)
8. Event-Trigger für Wohlbefinden-Reminder planen

**Input:**
```typescript
{
  ingredients: Array<{ food_name: string; quantity_in_grams: number }>,
  image_url?: string,
  raw_text_input?: string
}
```

**Output:**
```typescript
{
  meal_id: string,
  nutrients_total: Record<string, { quantity: number; unit: string }>,
  unresolved: string[]
}
```

---

### 3. `generate-coaching-report`

**Trigger:** Cron-Job (alle 14 Tage pro User) ODER manuell
**Auth:** Service Role Key (Cron) oder JWT (manuell)

**Ablauf:**
1. Meals + Nährwerte der letzten 14 Tage aggregieren
2. Wohlbefinden-Scores laden
3. Supplement-Matrix evaluieren (hartkodierte Logik)
4. Kontext-JSON für LLM aufbauen
5. OpenAI Chat Completions aufrufen
6. Report + Supplement-Infos in `recommendations`-Tabelle speichern
7. Affiliate-Links generieren

**Output:** Kein direkter Response (schreibt in DB)

---

### 4. `schedule-wellbeing-reminder`

**Trigger:** Database Webhook bei INSERT in `meals`-Tabelle
**Auth:** Service Role Key (interner Trigger)

**Ablauf:**
1. User-Profil laden (`tracking_trigger_preference`)
2. Wenn `event_based`: Timer setzen (Minuten aus Preference)
3. Nach Ablauf: Notification an User senden (Push oder In-App)

**Implementierungsoptionen:**
- Supabase `pg_cron` für einfache Timer
- Inngest für komplexere Event-basierte Workflows
- Supabase Database Webhooks für INSERT-Trigger

---

## Auth-Middleware

Alle geschützten API-Routen (Next.js Route Handlers und Edge Functions) müssen:
1. JWT aus Authorization Header extrahieren
2. Token über Supabase Client verifizieren
3. `user_id` aus Token extrahieren
4. Bei ungültigem Token: 401 Unauthorized zurückgeben

---

## Utility-Funktionen (serverseitig)

| Funktion | Datei | Beschreibung |
|---|---|---|
| `calculateBMR()` | `utils/metabolism.ts` | Mifflin-St. Jeor Berechnung |
| `calculateTDEE()` | `utils/metabolism.ts` | BMR × PAL |
| `evaluateSupplementRules()` | `utils/supplement-matrix.ts` | Hartkodierte Entscheidungsmatrix |
| `generateAffiliateLink()` | `utils/affiliate.ts` | Amazon Link mit Tag |
| `aggregateNutrients()` | `utils/nutrients.ts` | Summiert Edamam-Responses |
| `mapDietToHealthLabels()` | `utils/edamam-helpers.ts` | Übersetzt Profil → Edamam Parameter |
