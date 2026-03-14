# Phase 3: AI-Pipeline (Vision AI + Edamam)

## Ziel
Funktionierende End-to-End-Pipeline: Foto Upload → Vision AI Erkennung → Human-in-the-Loop Verifikation → Edamam Nährwertauflösung → Datenbank-Speicherung.

## Vorbedingungen
- Phase 2 abgeschlossen (DB-Schema + RLS aktiv)
- OpenAI API Key konfiguriert (Edge Function Secret)
- Edamam API Credentials konfiguriert (Edge Function Secret)

## Aufgaben

### 3.1 Edge Function: `analyze-meal-image`

**Datei:** `supabase/functions/analyze-meal-image/index.ts`

**Ablauf:**
1. JWT aus Authorization Header validieren
2. `imageBase64` aus Request Body extrahieren
3. Input-Validierung (Zod): Base64-String vorhanden, nicht leer
4. OpenAI Vision API aufrufen mit System-Prompt (siehe `specs/ai_services.md`)
5. Response parsen: JSON-Array aus Content extrahieren
6. Response validieren (Zod-Schema `VisionResponseSchema`)
7. Validierte Zutaten-Liste als JSON zurückgeben

**Fehlerbehandlung:**
- Ungültiges Bild → 400 + Fehlermeldung
- OpenAI API Fehler → Retry (1x), dann 502
- Ungültiges JSON in Response → 502 + "AI konnte Mahlzeit nicht analysieren"
- Rate Limit (429) → 429 an Client weiterleiten

**Test-Szenario:**
- Testbild mit bekannter Mahlzeit senden
- Prüfen ob erkannte Zutaten plausibel sind
- Prüfen ob Response dem Zod-Schema entspricht

### 3.2 Edge Function: `resolve-nutrients`

**Datei:** `supabase/functions/resolve-nutrients/index.ts`

**Ablauf:**
1. JWT validieren, `user_id` extrahieren
2. Validierte Zutaten-Liste aus Request Body (Zod-Validierung)
3. User-Profil laden: `diet_type`, `allergies_exclusions`
4. Health Labels ableiten (Mapping: `mapDietToHealthLabels()`)
5. Für jede Zutat:
   a. Query-String bauen: `"{quantity}g {food_name}"`
   b. Edamam `/api/food-database/v2/parser` aufrufen
   c. `parsed[0].food.nutrients` extrahieren
   d. Falls `parsed` leer: `hints[0]` als Fallback
   e. Falls beides leer: als `unresolved` markieren
6. Alle Nährwerte summieren (`aggregateNutrients()`)
7. Meal-Record in DB erstellen:
   - `user_id`, `image_url`, `raw_text_input`
   - `ingredients_analyzed` (JSONB)
   - `nutrients_total` (JSONB)
8. `meal_id` + aggregierte Nährwerte + unresolved Liste zurückgeben

**Throttling:** 100ms Delay zwischen Edamam-Calls (Rate Limit schonen)

**Test-Szenario:**
- 3 bekannte Zutaten senden ("200g chicken breast", "100g rice", "50g broccoli")
- Prüfen ob Nährwerte plausibel sind (z.B. ~400-500 kcal)
- Prüfen ob JSONB korrekt in DB gespeichert wird

### 3.3 Utility: `aggregateNutrients()`

**Datei:** `src/utils/nutrients.ts`

```typescript
export function aggregateNutrients(
  ingredientNutrients: Array<Record<string, number>>
): Record<string, { quantity: number; unit: string }> {
  // Summiert alle Nährstoff-Werte über alle Zutaten
  // Nutzt NUTRIENT_UNITS Mapping für Einheiten
}
```

**Nährstoff-Einheiten-Mapping:**
```typescript
const NUTRIENT_UNITS: Record<string, string> = {
  ENERC_KCAL: 'kcal',
  PROCNT: 'g',
  FAT: 'g',
  CHOCDF: 'g',
  FIBTG: 'g',
  SUGAR: 'g',
  NA: 'mg',
  CA: 'mg',
  FE: 'mg',
  MG: 'mg',
  K: 'mg',
  VITC: 'mg',
  VITB12: 'µg',
  VITD: 'IU',
  ZN: 'mg',
};
```

### 3.4 Utility: `mapDietToHealthLabels()`

**Datei:** `src/utils/edamam-helpers.ts`

Übersetzt User-Profil in Edamam Health Parameter:
- `diet_type` → Edamam diet label
- `allergies_exclusions[]` → Edamam health labels

Mapping-Tabelle: siehe `docs/api_integrations.md`

### 3.5 Client-seitige Bildkompression

**Datei:** `src/utils/image-compression.ts`

```typescript
export async function compressImage(file: File): Promise<string> {
  // 1. Bild in Canvas laden
  // 2. Auf max 1024px Breite skalieren (Seitenverhältnis beibehalten)
  // 3. Als JPEG mit Qualität 0.8 exportieren
  // 4. Als Base64-String zurückgeben
}
```

**Constraints:**
- Max Eingabe: 10MB (Original)
- Max Ausgabe: ~500KB (komprimiert)
- Format: JPEG
- Max Breite: 1024px

### 3.6 Supabase Storage Upload-Funktion

**Datei:** `src/lib/supabase/storage.ts`

```typescript
export async function uploadMealImage(
  userId: string,
  mealId: string,
  imageBase64: string
): Promise<string> {
  // 1. Base64 zu Blob konvertieren
  // 2. Pfad: meal-images/{userId}/{mealId}.jpg
  // 3. Upload an Supabase Storage (privater Bucket)
  // 4. Pfad zurückgeben
}
```

### 3.7 Integration Test (End-to-End)

Manueller Test-Flow:
1. Testbild einer bekannten Mahlzeit vorbereiten
2. Bild komprimieren → Upload → Vision AI → Zutaten-JSON erhalten
3. Zutaten (ggf. angepasst) → Edamam → Nährwerte erhalten
4. Meal-Record in DB prüfen: `ingredients_analyzed` + `nutrients_total` korrekt

## Akzeptanzkriterien
- [ ] Vision AI erkennt Zutaten aus Foto mit plausiblen Gewichtsangaben
- [ ] Vision AI gibt korrektes JSON-Format zurück (Zod-validiert)
- [ ] Edamam löst Zutaten in Nährwerte auf
- [ ] Unerkannte Zutaten werden als "unresolved" gemeldet
- [ ] Nährwerte werden korrekt summiert
- [ ] Meal-Record wird korrekt in DB gespeichert (JSONB)
- [ ] Bild wird in privatem Storage Bucket gespeichert
- [ ] API-Keys sind NICHT im Frontend exponiert
- [ ] Diät-Filter (vegan, glutenfrei etc.) werden korrekt an Edamam übergeben

## Relevante Dokumente
- `docs/ai_pipeline.md` – Vollständiger Pipeline-Ablauf
- `docs/api_integrations.md` – API-Endpunkte, Payloads, Auth
- `specs/ai_services.md` – Prompts, Modell-Konfiguration, Zod-Schemas
- `specs/backend.md` – Edge Function Spezifikationen
