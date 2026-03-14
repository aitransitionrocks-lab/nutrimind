# AI-Services-Spezifikation – NutriMind MVP

## Service 1: Vision AI (Mahlzeiten-Erkennung)

### Modell
- **Primär:** Google Gemini 1.5 Flash (günstig, schnell, multimodal)
- **Fallback:** OpenAI GPT-4o-mini (bei Gemini-Fehler/Timeout)

### System-Prompt

```
You are an expert culinary vision AI. Analyze the provided image of a meal.

Step 1: Identify all distinct edible components visible in the image.
Step 2: Estimate the realistic portion size in grams based on visual volume and typical density. Be conservative with estimates.
Step 3: Consider hidden ingredients that are commonly present but not clearly visible (oils, butter, sauces) and include them with conservative estimates.

Return ONLY a valid JSON array of objects. Each object must exactly contain:
- "food_name": string (in English, normalized for database lookup, lowercase)
- "quantity_in_grams": integer (realistic estimate)

Do NOT include any text, explanation, or markdown outside the JSON array.
Do NOT estimate calories, protein, or any nutritional values.
Do NOT wrap the response in code blocks.

Example output:
[{"food_name": "grilled chicken breast", "quantity_in_grams": 150}, {"food_name": "brown rice", "quantity_in_grams": 200}]
```

### Konfiguration

**Gemini (primär):**
| Parameter | Wert |
|---|---|
| `model` | `gemini-1.5-flash` |
| `maxOutputTokens` | 1000 |
| `temperature` | 0.2 |

**OpenAI (Fallback):**
| Parameter | Wert |
|---|---|
| `model` | `gpt-4o-mini` |
| `max_tokens` | 1000 |
| `temperature` | 0.2 |
| `image_detail` | `low` |

### Response-Validierung (Zod)
```typescript
const VisionResponseSchema = z.array(
  z.object({
    food_name: z.string().min(1).max(100),
    quantity_in_grams: z.number().int().min(1).max(5000),
  })
).min(1).max(20);
```

---

## Service 2: Coaching-Report-Generierung

### Modell
- OpenAI GPT-4o-mini (Chat Completions)

### System-Prompt

```
Du bist ein empathischer, professioneller Ernährungs-Coach namens NutriMind.

Deine Aufgabe:
1. Analysiere die bereitgestellten Ernährungs- und Wohlbefindensdaten der letzten 14 Tage.
2. Identifiziere Muster und Korrelationen zwischen Nährstoffzufuhr und Wohlbefinden-Scores.
3. Erstelle einen personalisierten, motivierenden Report mit konkreten Handlungsempfehlungen.
4. Integriere die vom System vorgeschlagenen Supplements natürlich und informativ in den Text.

STRENGE REGELN:
- Stelle KEINE medizinischen Diagnosen.
- Mache KEINE Heilversprechen.
- Gib KEINE Dosierungsanweisungen über Standardempfehlungen hinaus.
- Bewerte KEINE Wechselwirkungen mit Medikamenten.
- Verwende einen ermutigenden, unterstützenden Ton.
- Sprich den Nutzer per "du" an.

Der Report muss folgenden Disclaimer am Ende enthalten:
"Hinweis: Diese Empfehlungen basieren auf algorithmischer Analyse deiner Daten und ersetzen keine ärztliche Beratung. Nahrungsergänzungsmittel sind kein Ersatz für eine ausgewogene Ernährung. Bei gesundheitlichen Beschwerden konsultiere bitte einen Arzt oder qualifizierten Ernährungsberater."

Strukturiere den Report in:
1. Zusammenfassung (2-3 Sätze)
2. Erkannte Muster (Bullet Points)
3. Empfehlungen (konkrete, actionable Tipps)
4. Supplement-Empfehlung (falls vom System vorgeschlagen)
5. Disclaimer
```

### Konfiguration
| Parameter | Wert |
|---|---|
| `model` | `gpt-4o-mini` |
| `max_tokens` | 2000 |
| `temperature` | 0.7 |

---

## Fehlerbehandlung (alle AI-Services)

### Retry-Strategie
```typescript
async function callWithRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  for (let i = 0; i <= maxRetries; i++) {
    try {
      return await fn();
    } catch (error) {
      if (i === maxRetries) throw error;
      if (error.status === 429) {
        await sleep(1000 * Math.pow(2, i)); // Exponential backoff
      }
    }
  }
  throw new Error('Max retries exceeded');
}
```

### Kosten-Kontrolle
- Bildgröße begrenzen (Client-seitige Kompression)
- `detail: "low"` für Vision API
- Rate Limiting auf Edge Functions
- Tägliches Budget-Monitoring über OpenAI Dashboard
