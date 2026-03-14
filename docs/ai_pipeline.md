# AI-Pipeline – NutriMind MVP

## Übersicht

Die AI-Pipeline transformiert ein Foto einer Mahlzeit in strukturierte Nährwertdaten. Sie besteht aus drei Phasen mit einem zwingenden Human-in-the-Loop Zwischenschritt.

```
┌──────────┐     ┌───────────┐     ┌──────────────┐     ┌─────────┐
│  Foto    │ ──▶ │ Vision AI │ ──▶ │ Human-in-the │ ──▶ │ Edamam  │
│  Upload  │     │ Erkennung │     │ Loop (UI)    │     │ API     │
└──────────┘     └───────────┘     └──────────────┘     └─────────┘
                  Phase 1           Phase 2              Phase 3
              (semantisch)       (Verifikation)      (deterministisch)
```

---

## Phase 1: Semantische Extraktion via Vision AI

### Ablauf

1. Nutzer macht Foto oder wählt aus Galerie
2. Frontend komprimiert das Bild:
   - Max. Breite: 1024px
   - Format: JPEG (HEIC/HEIF wird client-seitig via `heic2any` konvertiert)
   - Qualität: 80%
3. Bild wird an Supabase Storage (privater Bucket) hochgeladen
4. Frontend ruft Edge Function `analyze-meal-image` auf
5. Edge Function sendet Bild an Gemini 1.5 Flash Vision API (bei Fehler: automatischer Fallback auf OpenAI GPT-4o-mini)
6. API gibt JSON-Array mit erkannten Zutaten zurück

### Edge Function: `analyze-meal-image`

**Provider-Strategie:**
- **Primär**: Google Gemini 1.5 Flash (`gemini-1.5-flash`)
- **Fallback**: OpenAI GPT-4o-mini (bei Gemini-Fehler, Timeout oder ungültigem JSON)

**Input:**
```typescript
interface AnalyzeMealRequest {
  imageBase64: string; // Base64-kodiertes JPEG
  userId: string;      // Aus JWT extrahiert
}
```

**Output:**
```typescript
interface AnalyzeMealResponse {
  ingredients: Array<{
    food_name: string;      // Englisch, normalisiert
    quantity_in_grams: number; // Ganzzahl
  }>;
  confidence: 'high' | 'medium' | 'low'; // Optional für UI-Hinweis
  provider: 'gemini' | 'openai'; // Welcher Provider wurde genutzt
}
```

### Prompt-Design (Chain-of-Thought)

Der System-Prompt ist für beide Provider identisch und weist das Modell an, schrittweise vorzugehen:

1. **Identifikation**: Alle sichtbaren essbaren Komponenten benennen
2. **Quantifizierung**: Portionsgrößen basierend auf visuellem Volumen schätzen
3. **Strukturierung**: NUR ein JSON-Array zurückgeben

**Kritische Einschränkungen im Prompt:**
- KEINE Kalorienangaben schätzen (notorisch ungenau bei LLMs)
- KEINE Nährwerte berechnen
- Englische, normalisierte Lebensmittelnamen verwenden (für Edamam-Kompatibilität)
- Versteckte Zutaten (Öl, Butter, Saucen) erwähnen wenn visuell erkennbar

### Fehlerszenarien

| Szenario | Handling |
|---|---|
| Kein Essen erkannt | Nutzer informieren, manuelle Eingabe anbieten |
| Ungültiges JSON | Retry (1x), dann Fallback auf manuelle Eingabe |
| API Timeout | Loading-State zeigen, nach 15s Timeout melden |
| Unklares Gericht | Confidence: "low" setzen, Nutzer zur Prüfung auffordern |

---

## Phase 2: Human-in-the-Loop Verifikation (Governor-Pattern)

### Zweck
Keine KI ist unfehlbar. Dieser Schritt ist PFLICHT und darf nicht übersprungen werden.

### UI-Anforderungen

Die erkannten Zutaten werden in einer editierbaren Liste dargestellt:

```
┌──────────────────────────────────────────────┐
│ Erkannte Zutaten                       ✏️ ➕ │
│                                              │
│ 🐟 Gegrillter Lachs         [===|===] 200g  │
│ 🥬 Spinat                   [==|=====]  50g  │
│ 🍚 Weißer Reis             [====|===] 150g  │
│ 🫒 Olivenöl                [=|======]  10g  │
│                                              │
│ [+ Zutat hinzufügen]                        │
│                                              │
│ [Sieht korrekt aus ✓]    [Abbrechen ✕]     │
└──────────────────────────────────────────────┘
```

### Interaktionsmöglichkeiten

1. **Menge anpassen**: Slider oder numerisches Eingabefeld (Schrittweite: 5g)
2. **Zutat löschen**: Swipe oder X-Button für falsch erkannte Bestandteile
3. **Zutat hinzufügen**: Freitextfeld für versteckte Zutaten (z.B. "2 EL Olivenöl")
4. **Bestätigen**: Löst Phase 3 aus
5. **Abbrechen**: Verwirft die Analyse

### Validierung vor Bestätigung

- Mindestens eine Zutat muss vorhanden sein
- Alle Gewichte müssen > 0 sein
- Gesamtgewicht sollte plausibel sein (Warnung bei > 2000g oder < 20g)

---

## Phase 3: Deterministische Nährwertauflösung via Edamam

### Ablauf

1. Frontend sendet validierte Zutaten an Edge Function `resolve-nutrients`
2. Für jede Zutat: API-Call an Edamam `/api/food-database/v2/parser`
3. Nährwerte aus der `parsed`-Response extrahieren
4. Alle Nährwerte summieren
5. Aggregiertes Ergebnis als JSONB in `meals.nutrients_total` speichern

### Edge Function: `resolve-nutrients`

**Input:**
```typescript
interface ResolveNutrientsRequest {
  ingredients: Array<{
    food_name: string;
    quantity_in_grams: number;
  }>;
  userId: string;
  mealId: string;
  userHealthLabels?: string[]; // Aus Nutzerprofil: ["vegan", "gluten-free"]
}
```

**Verarbeitungslogik:**
```typescript
// Pseudocode
for (const ingredient of ingredients) {
  const queryString = `${ingredient.quantity_in_grams}g ${ingredient.food_name}`;
  const encoded = encodeURIComponent(queryString);

  const url = `https://api.edamam.com/api/food-database/v2/parser`
    + `?app_id=${EDAMAM_APP_ID}`
    + `&app_key=${EDAMAM_APP_KEY}`
    + `&ingr=${encoded}`
    + `&nutrition-type=cooking`;

  // Optional: Health Labels hinzufügen
  for (const label of userHealthLabels) {
    url += `&health=${label}`;
  }

  const response = await fetch(url);
  const data = await response.json();

  // parsed[0] ist das Top-Ergebnis
  if (data.parsed && data.parsed.length > 0) {
    aggregateNutrients(data.parsed[0].food.nutrients);
  } else {
    // Fallback: hints[0] versuchen
    handleUnparsedIngredient(ingredient, data.hints);
  }
}
```

**Output:**
```typescript
interface ResolveNutrientsResponse {
  nutrients_total: Record<string, { quantity: number; unit: string }>;
  unresolved_ingredients: string[]; // Zutaten die nicht gefunden wurden
}
```

### Fehlerbehandlung Edamam

| Szenario | Handling |
|---|---|
| `parsed` leer, `hints` vorhanden | Ersten Hint verwenden, Nutzer informieren |
| `parsed` und `hints` leer | Zutat als "unresolved" markieren, ohne Nährwerte speichern |
| Rate Limit (429) | Request-Queue mit 100ms Delay zwischen Calls |
| Server Error (5xx) | Retry (2x), dann als unresolved markieren |

### Post-Processing

Nach erfolgreicher Nährwertauflösung:
1. `meals`-Record mit `ingredients_analyzed` und `nutrients_total` in DB schreiben
2. Event-Trigger für Wohlbefinden-Reminder starten (basierend auf `tracking_trigger_preference`)
3. Dashboard-Daten im Frontend aktualisieren (Kalorien, Makros für den Tag)
