# API-Integrationen – NutriMind MVP

## Übersicht

NutriMind nutzt drei externe APIs. Alle Aufrufe erfolgen ausschließlich über Supabase Edge Functions (serverseitig). API-Keys werden NIEMALS im Frontend exponiert.

---

## 1. Vision AI – Mahlzeiten-Erkennung

### Zweck
Erkennung von Mahlzeitenbestandteilen und Schätzung der Portionsgrößen aus Fotos.

### Provider-Strategie
- **Primär**: Google Gemini 1.5 Flash
- **Fallback**: OpenAI GPT-4o-mini (bei Gemini-Fehler, Timeout oder ungültigem JSON)

---

### 1a. Google Gemini 1.5 Flash (PRIMÄR)

#### Endpunkt
```
POST https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key={GEMINI_API_KEY}
```

#### Request Payload
```json
{
  "contents": [
    {
      "parts": [
        {
          "text": "You are an expert culinary vision AI. Analyze the provided image of a meal. Step 1: Identify all distinct edible components. Step 2: Estimate the realistic portion size in grams based on visual volume and typical density. Step 3: Return ONLY a structured JSON array of objects. Each object must exactly contain the keys food_name (in English, normalized for database lookup) and quantity_in_grams (integer). Do NOT include any text outside the JSON array. Do NOT estimate calories or nutritional values."
        },
        {
          "inlineData": {
            "mimeType": "image/jpeg",
            "data": "{BASE64_IMAGE}"
          }
        }
      ]
    }
  ],
  "generationConfig": {
    "temperature": 0.2,
    "maxOutputTokens": 1000
  }
}
```

#### Response-Extraktion
```typescript
// Gemini Response: candidates[0].content.parts[0].text
const responseText = response.candidates[0].content.parts[0].text;
const ingredients = JSON.parse(responseText); // Zod-Validierung danach
```

---

### 1b. OpenAI GPT-4o-mini (FALLBACK)

#### Endpunkt
```
POST https://api.openai.com/v1/chat/completions
```

#### Authentifizierung
```
Authorization: Bearer {OPENAI_API_KEY}
```

#### Request Payload
```json
{
  "model": "gpt-4o-mini",
  "messages": [
    {
      "role": "system",
      "content": "You are an expert culinary vision AI. Analyze the provided image of a meal. Step 1: Identify all distinct edible components. Step 2: Estimate the realistic portion size in grams based on visual volume and typical density. Step 3: Return ONLY a structured JSON array of objects. Each object must exactly contain the keys food_name (in English, normalized for database lookup) and quantity_in_grams (integer). Do NOT include any text outside the JSON array. Do NOT estimate calories or nutritional values."
    },
    {
      "role": "user",
      "content": [
        {
          "type": "image_url",
          "image_url": {
            "url": "data:image/jpeg;base64,{BASE64_IMAGE}",
            "detail": "low"
          }
        },
        {
          "type": "text",
          "text": "Analyze this meal and identify all food components with estimated weights."
        }
      ]
    }
  ],
  "max_tokens": 1000,
  "temperature": 0.2
}
```

---

### Erwartete Response (beide Provider)
```json
[
  {"food_name": "grilled salmon", "quantity_in_grams": 200},
  {"food_name": "steamed broccoli", "quantity_in_grams": 80},
  {"food_name": "white rice", "quantity_in_grams": 150},
  {"food_name": "olive oil", "quantity_in_grams": 10}
]
```

### Wichtige Hinweise
- `temperature: 0.2` für konsistente, deterministische Ausgaben
- Frontend komprimiert Bild auf max. 1024px Breite und JPEG-Qualität 80% vor Upload
- HEIC/HEIF-Bilder (iPhone) werden client-seitig zu JPEG konvertiert (`heic2any`)
- Die Vision AI darf KEINE Kalorien schätzen – nur Zutaten + Gewicht
- Response muss als JSON geparst und validiert werden (Zod-Schema)
- Derselbe System-Prompt wird für beide Provider verwendet

### Fehlerbehandlung & Fallback-Logik
```
1. Gemini aufrufen
2. Bei Erfolg → JSON parsen → Zod validieren → zurückgeben
3. Bei Fehler (HTTP Error, Timeout, ungültiges JSON):
   → OpenAI Fallback aufrufen
4. Bei OpenAI Erfolg → JSON parsen → Zod validieren → zurückgeben
5. Bei OpenAI Fehler → Nutzer auf manuelle Eingabe umleiten
```

---

## 2. Edamam Food Database API v2

### Zweck
Deterministische Auflösung von Zutatennamen zu exakten Nährwertdaten.

### Endpunkt: Food Parser
```
GET https://api.edamam.com/api/food-database/v2/parser
```

### Authentifizierung
Query-Parameter (kein Header):
```
?app_id={EDAMAM_APP_ID}&app_key={EDAMAM_APP_KEY}
```

### Request-Aufbau
Für jede validierte Zutat wird ein separater API-Call gemacht:

```
GET https://api.edamam.com/api/food-database/v2/parser
  ?app_id={EDAMAM_APP_ID}
  &app_key={EDAMAM_APP_KEY}
  &ingr={URL_ENCODED_INGREDIENT}
  &nutrition-type=cooking
```

### Beispiel
Für "200g salmon":
```
GET https://api.edamam.com/api/food-database/v2/parser
  ?app_id=abc123
  &app_key=def456
  &ingr=200g%20salmon
  &nutrition-type=cooking
```

### Response-Struktur (vereinfacht)
```json
{
  "text": "200g salmon",
  "parsed": [
    {
      "food": {
        "foodId": "food_bknby1la98smrsbmr8stawb4q8m",
        "label": "Salmon",
        "nutrients": {
          "ENERC_KCAL": 208,
          "PROCNT": 20.42,
          "FAT": 13.42,
          "CHOCDF": 0,
          "FIBTG": 0
        },
        "category": "Generic foods",
        "categoryLabel": "food"
      },
      "quantity": 200,
      "measure": {
        "uri": "http://www.edamam.com/ontologies/edamam.owl#Measure_gram",
        "label": "Gram"
      }
    }
  ],
  "hints": [...]
}
```

### Relevante Nährstoff-Keys (Edamam Ontology)

| Ontology ID | Nährstoff | Einheit |
|---|---|---|
| `ENERC_KCAL` | Energie | kcal |
| `PROCNT` | Protein | g |
| `FAT` | Gesamtfett | g |
| `FASAT` | Gesättigte Fettsäuren | g |
| `CHOCDF` | Kohlenhydrate | g |
| `SUGAR` | Zucker | g |
| `FIBTG` | Ballaststoffe | g |
| `NA` | Natrium | mg |
| `CA` | Calcium | mg |
| `FE` | Eisen | mg |
| `MG` | Magnesium | mg |
| `K` | Kalium | mg |
| `VITC` | Vitamin C | mg |
| `VITB12` | Vitamin B12 | µg |
| `VITD` | Vitamin D | IU |
| `VITA_RAE` | Vitamin A | µg |
| `ZN` | Zink | mg |

### Diätetische Filter (Health Parameters)

Werden als Query-Parameter an den Parser übergeben, basierend auf dem Nutzerprofil:

| diet_type / allergies | Edamam health Parameter |
|---|---|
| `vegan` | `&health=vegan` |
| `vegetarian` | `&health=vegetarian` |
| `gluten` (Allergie) | `&health=gluten-free` |
| `lactose` (Allergie) | `&health=dairy-free` |
| `nuts` (Allergie) | `&health=tree-nut-free&health=peanut-free` |

### Aggregations-Logik

Das Backend summiert die Nährwerte aller Zutaten einer Mahlzeit:

```typescript
// Pseudocode
const totalNutrients: Record<string, {quantity: number, unit: string}> = {};

for (const ingredient of validatedIngredients) {
  const edamamResponse = await fetchEdamamParser(ingredient);
  const nutrients = edamamResponse.parsed[0]?.food?.nutrients;

  for (const [key, value] of Object.entries(nutrients)) {
    if (!totalNutrients[key]) {
      totalNutrients[key] = { quantity: 0, unit: getNutrientUnit(key) };
    }
    totalNutrients[key].quantity += value;
  }
}
```

### Fehlerbehandlung
- `parsed` Array leer: Zutat nicht erkannt → `hints` Array als Fallback prüfen
- Rate Limit (je nach Plan): Request-Queue mit Throttling
- Ungültige Zutat: Nutzer informieren, manuellen Override anbieten

---

## 3. OpenAI Chat Completions (Coaching)

### Zweck
Generierung personalisierter Coaching-Reports basierend auf aggregierten Ernährungs- und Wohlbefindensdaten.

### Endpunkt
```
POST https://api.openai.com/v1/chat/completions
```

### Request Payload
```json
{
  "model": "gpt-4o-mini",
  "messages": [
    {
      "role": "system",
      "content": "Du bist ein empathischer Ernährungs-Coach. Analysiere die bereitgestellten Ernährungs- und Wohlbefindensdaten des Nutzers der letzten 14 Tage. Identifiziere Muster zwischen Nährstoffzufuhr und Wohlbefinden. Erstelle einen personalisierten Report mit konkreten Handlungsempfehlungen. WICHTIG: Stelle KEINE medizinischen Diagnosen. Erwähne die vom System vorgeschlagenen Supplements natürlich im Text. Füge am Ende folgenden Disclaimer hinzu: 'Diese Empfehlungen ersetzen keine ärztliche Beratung.'"
    },
    {
      "role": "user",
      "content": "{STRUCTURED_JSON_CONTEXT}"
    }
  ],
  "max_tokens": 2000,
  "temperature": 0.7
}
```

### Kontext-JSON-Struktur
```json
{
  "user_profile": {
    "age": 32,
    "gender": "female",
    "goals": ["energy", "wellbeing"],
    "diet_type": "vegetarian"
  },
  "period": "2026-03-01 to 2026-03-14",
  "daily_summaries": [
    {
      "date": "2026-03-01",
      "total_calories": 1850,
      "protein_g": 55,
      "carbs_g": 220,
      "fat_g": 70,
      "wellbeing_scores": [{"score": 4, "note": "Müde nach Mittag"}]
    }
  ],
  "suggested_supplements": [
    {"name": "Vitamin B12 Komplex", "reason": "vegetarian_diet_fatigue"}
  ],
  "current_supplements": ["Vitamin D3"]
}
```

### Wichtige Regeln
- Das LLM entscheidet NICHT welche Supplements empfohlen werden
- Die Supplement-Auswahl kommt aus der hardkodierten Matrix (siehe `recommendation_engine.md`)
- Das LLM formuliert nur den Text und baut die Empfehlung sprachlich ein
- Medizinische Disclaimer MÜSSEN im Output enthalten sein

---

## 4. Amazon Associates (Affiliate-Links)

### Zweck
Monetarisierung durch Supplement-Empfehlungen.

### Link-Konstruktion (KEINE API nötig für MVP)

```typescript
function generateAmazonAffiliateLink(asin: string): string {
  const tag = process.env.AMAZON_ASSOCIATE_TAG;
  return `https://www.amazon.com/dp/${asin}/ref=nosim?tag=${tag}`;
}
```

### Verhalten auf mobilen Geräten
- Link MUSS den System-Browser oder die native Amazon-App öffnen
- KEIN In-App-WebView ohne Adresszeile (Amazon Policy Violation)
- Implementierung: Standard `<a href="..." target="_blank" rel="noopener">` Link

### ASIN-Mapping (statisch, in DB oder Config)

| Supplement | ASIN (Beispiel) |
|---|---|
| Whey Protein Isolat | B0XXXXXXXXX |
| Vitamin B12 Komplex | B0YYYYYYYYY |
| Magnesium Glycinat | B0ZZZZZZZZZ |
| Omega-3 (EPA/DHA) | B0AAAAAAAAA |
| Vitamin D3 + K2 | B0BBBBBBBBB |

> ASINs müssen vor dem Launch mit echten Amazon-Produkten befüllt werden.
