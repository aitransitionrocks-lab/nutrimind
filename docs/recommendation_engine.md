# Recommendation Engine – NutriMind MVP

## Übersicht

Die Recommendation Engine kombiniert eine hartkodierte, regelbasierte Supplement-Matrix mit KI-generiertem Coaching-Text. Die KI entscheidet NICHT über Supplements – sie formuliert nur.

```
┌────────────────┐     ┌──────────────────────┐     ┌───────────────┐
│ Regelbasierte  │ ──▶ │ LLM-Coaching-Text    │ ──▶ │ Affiliate-    │
│ Matrix         │     │ (formuliert Empfehl.) │     │ Links         │
│ (hartkodiert)  │     │                      │     │ (Amazon)      │
└────────────────┘     └──────────────────────┘     └───────────────┘
  DETERMINISTISCH        GENERATIV (formatiert)       STATISCH
```

---

## Supplement-Entscheidungsmatrix

Die Entscheidung, WELCHES Supplement empfohlen wird, trifft eine hartkodierte Logik. Diese Matrix darf NICHT in das LLM verlagert werden.

### Matrix-Definition

```typescript
interface SupplementRule {
  id: string;
  name: string;
  asin: string; // Amazon ASIN
  conditions: {
    goals?: string[];         // primary_goals (OR-Verknüpfung)
    diet_types?: string[];    // diet_type (OR-Verknüpfung)
    nutrient_deficit?: {      // Durchschnitt über 14 Tage
      key: string;            // Edamam Ontology ID
      threshold_per_kg_bw?: number; // Schwellwert pro kg Körpergewicht
      threshold_absolute?: number;  // Absoluter Schwellwert
    };
    wellbeing_keywords?: string[]; // Suche in qualitative_note (LIKE)
  };
  rationale: string; // Medizinische/wissenschaftliche Begründung
}
```

### Regeln

| # | Trigger-Bedingungen | Supplement | Rationale |
|---|---|---|---|
| 1 | `goal = "muscle_building"` UND avg. Protein < 1.5g/kg BW | Whey Protein Isolat / EAAs | Protein ist essenzieller Baustein für Skelettmuskulatur |
| 2 | `diet_type IN ["vegan", "vegetarian"]` UND wellbeing_note enthält "Müdigkeit" ODER "müde" ODER "erschöpft" | Vitamin B12 Komplex | B12-Mangel häufig bei pflanzlicher Ernährung, Ursache für Erschöpfung |
| 3 | `goal IN ["anti_fatigue", "wellbeing"]` UND Kalorien in Restriktion (< 80% TDEE) | Magnesium (Glycinat) | Beteiligt an 300+ enzymatischen Reaktionen, unterstützt Muskel-/Nervenfunktion |
| 4 | `goal IN ["focus", "concentration"]` | Omega-3 Fettsäuren (EPA/DHA) | Kritische Bausteine für Gehirnfunktion und Zellmembranen |
| 5 | wellbeing_note enthält "energielos" ODER "Winter" ODER "Stimmung" | Vitamin D3 + K2 | Essenziell für Immunregulation und Stimmung bei geringer Sonnenexposition |

### Implementierung

```typescript
// utils/supplement-matrix.ts

export function evaluateSupplementRules(context: {
  goals: string[];
  diet_type: string;
  weight_kg: number;
  tdee_kcal: number;
  avg_daily_nutrients: Record<string, number>; // 14-Tage-Durchschnitt
  avg_daily_calories: number;
  wellbeing_notes: string[]; // Alle qualitative_notes der letzten 14 Tage
  current_supplements: string[]; // Bereits genutzte Supplements
}): SupplementRecommendation[] {

  const recommendations: SupplementRecommendation[] = [];
  const allNotes = context.wellbeing_notes.join(' ').toLowerCase();

  // Regel 1: Protein-Defizit bei Muskelaufbau
  if (
    context.goals.includes('muscle_building') &&
    (context.avg_daily_nutrients['PROCNT'] || 0) < (1.5 * context.weight_kg)
  ) {
    recommendations.push({
      name: 'Whey Protein Isolat',
      asin: 'B0XXXXXXXXX',
      reason: 'protein_deficit_muscle_goal',
    });
  }

  // Regel 2: B12 bei veganer/vegetarischer Ernährung + Müdigkeit
  if (
    ['vegan', 'vegetarian'].includes(context.diet_type) &&
    /müd|erschöpf|tired|fatigue/.test(allNotes)
  ) {
    recommendations.push({
      name: 'Vitamin B12 Komplex',
      asin: 'B0YYYYYYYYY',
      reason: 'vegetarian_diet_fatigue',
    });
  }

  // Regel 3: Magnesium bei Anti-Müdigkeit + Kalorienrestriktion
  if (
    context.goals.some(g => ['anti_fatigue', 'wellbeing'].includes(g)) &&
    context.avg_daily_calories < (context.tdee_kcal * 0.8)
  ) {
    recommendations.push({
      name: 'Magnesium Glycinat',
      asin: 'B0ZZZZZZZZZ',
      reason: 'caloric_restriction_fatigue',
    });
  }

  // Regel 4: Omega-3 bei Fokus-Ziel
  if (context.goals.some(g => ['focus', 'concentration'].includes(g))) {
    recommendations.push({
      name: 'Omega-3 (EPA/DHA)',
      asin: 'B0AAAAAAAAA',
      reason: 'focus_goal',
    });
  }

  // Regel 5: Vitamin D3 bei Energielosigkeit/Winter
  if (/energielos|winter|stimmung|mood|seasonal/.test(allNotes)) {
    recommendations.push({
      name: 'Vitamin D3 + K2',
      asin: 'B0BBBBBBBBB',
      reason: 'low_energy_seasonal',
    });
  }

  // FILTER: Bereits genutzte Supplements entfernen
  const currentLower = context.current_supplements.map(s => s.toLowerCase());
  return recommendations.filter(r =>
    !currentLower.some(cs => r.name.toLowerCase().includes(cs) || cs.includes(r.name.toLowerCase()))
  );
}
```

---

## KI-Coaching-Report-Generierung

### Ablauf (14-Tage-Zyklus)

1. Scheduled Backend-Job triggert
2. Aggregiere: Meals + Nährwerte + Wohlbefinden-Scores der letzten 14 Tage
3. Evaluiere Supplement-Matrix → Deterministische Empfehlungen
4. Baue Kontext-JSON für LLM
5. LLM generiert personalisierten Coaching-Report
6. Speichere Report + Supplement-Info in `recommendations`-Tabelle

### LLM-Kontext-Aufbau

```typescript
interface CoachingContext {
  user_profile: {
    age: number;
    gender: string;
    goals: string[];
    diet_type: string;
    weight_kg: number;
    tdee_kcal: number;
  };
  period: string; // "2026-03-01 to 2026-03-14"
  daily_summaries: Array<{
    date: string;
    total_calories: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
    wellbeing_scores: Array<{ score: number; note: string }>;
  }>;
  suggested_supplements: Array<{
    name: string;
    reason: string;
  }>;
  current_supplements: string[];
}
```

### Guardrails für LLM-Output

Der System-Prompt MUSS folgende Anweisungen enthalten:

1. **KEINE medizinischen Diagnosen** stellen
2. **KEINE Krankheiten** diagnostizieren oder Behandlungen vorschlagen
3. Die vom System vorgeschlagenen Supplements **natürlich in den Text einbauen**
4. Am Ende IMMER den Disclaimer anhängen: *"Diese Empfehlungen ersetzen keine ärztliche Beratung. Konsultiere bei gesundheitlichen Beschwerden einen Arzt."*
5. Empathischer, motivierender Ton
6. Konkrete, actionable Handlungsempfehlungen

---

## Affiliate-Link-Generierung

```typescript
// utils/affiliate.ts

export function generateAmazonAffiliateLink(asin: string): string {
  const tag = process.env.AMAZON_ASSOCIATE_TAG;
  if (!tag) throw new Error('AMAZON_ASSOCIATE_TAG not configured');
  return `https://www.amazon.com/dp/${asin}/ref=nosim?tag=${tag}`;
}
```

### Mobile Compliance
- Links MÜSSEN `target="_blank"` und `rel="noopener noreferrer"` verwenden
- KEIN In-App-WebView ohne Adresszeile
- Link muss System-Browser oder native Amazon-App öffnen

---

## Report-Speicherung

Für jede generierte Empfehlung wird ein Record angelegt:

```typescript
// Für jedes empfohlene Supplement ein separater Record
for (const supplement of filteredRecommendations) {
  await supabase.from('recommendations').insert({
    user_id: userId,
    recommendation_text: llmGeneratedReport,
    supplement_asin: supplement.asin,
    supplement_name: supplement.name,
    trigger_condition: supplement.reason,
  });
}
```

## Erweiterbarkeit (Post-MVP)

- Neue Regeln können durch einfaches Hinzufügen zur Matrix ergänzt werden
- Schwellwerte können durch A/B-Testing optimiert werden
- Regionalisierung der ASINs (amazon.de, amazon.co.uk, etc.)
- Personalisierte Makro-Empfehlungen basierend auf Zielen
