# Phase 5: Recommendation Engine + Affiliate

## Ziel
Funktionierende 14-Tage-Coaching-Pipeline: Daten aggregieren → Supplement-Matrix evaluieren → LLM-Report generieren → Report + Affiliate-Links speichern und anzeigen.

## Vorbedingungen
- Phase 4 abgeschlossen (Tracking funktioniert, Daten in DB vorhanden)
- Mindestens 14 Tage Testdaten (oder Seed-Daten für Entwicklung)

## Aufgaben

### 5.1 Utility: Supplement-Matrix

**Datei:** `src/utils/supplement-matrix.ts`

Implementiere `evaluateSupplementRules()` exakt nach der Spezifikation in `docs/recommendation_engine.md`.

**5 Regeln implementieren:**
1. Protein-Defizit bei Muskelaufbau → Whey Protein
2. Vegan/Vegetarisch + Müdigkeit → Vitamin B12
3. Anti-Müdigkeit + Kalorienrestriktion → Magnesium
4. Fokus-Ziel → Omega-3
5. Energielosigkeit/Winter → Vitamin D3

**Kritisch:**
- Bereits genutzte Supplements (`current_supplements`) HERAUSFILTERN
- Keyword-Matching in `qualitative_note` case-insensitive
- Logik ist HARTKODIERT – kein LLM-Involvement bei der Entscheidung

**Tests:**
```typescript
describe('evaluateSupplementRules', () => {
  test('muscle goal + low protein → recommends whey', () => { ... });
  test('vegan + fatigue notes → recommends B12', () => { ... });
  test('already taking B12 → filters out B12', () => { ... });
  test('no matching rules → empty array', () => { ... });
});
```

### 5.2 Utility: Affiliate-Link-Generierung

**Datei:** `src/utils/affiliate.ts`

```typescript
export function generateAmazonAffiliateLink(asin: string): string {
  const tag = process.env.AMAZON_ASSOCIATE_TAG;
  if (!tag) throw new Error('AMAZON_ASSOCIATE_TAG not configured');
  return `https://www.amazon.com/dp/${asin}/ref=nosim?tag=${tag}`;
}
```

**ASIN-Mapping (statische Config oder DB-Tabelle):**

```typescript
// utils/supplement-catalog.ts
export const SUPPLEMENT_CATALOG: Record<string, { name: string; asin: string }> = {
  whey_protein: { name: 'Whey Protein Isolat', asin: 'B0XXXXXXXXX' },
  vitamin_b12: { name: 'Vitamin B12 Komplex', asin: 'B0YYYYYYYYY' },
  magnesium: { name: 'Magnesium Glycinat', asin: 'B0ZZZZZZZZZ' },
  omega3: { name: 'Omega-3 (EPA/DHA)', asin: 'B0AAAAAAAAA' },
  vitamin_d3_k2: { name: 'Vitamin D3 + K2', asin: 'B0BBBBBBBBB' },
};
```

> ASINs sind Platzhalter – vor Launch mit echten Produkten ersetzen.

### 5.3 Daten-Aggregation für Coaching

**Datei:** `src/utils/coaching-data.ts`

Funktion: `aggregateCoachingData(userId: string, days: number = 14)`

**Ablauf:**
1. Meals der letzten X Tage laden (mit `nutrients_total`)
2. Wohlbefinden-Einträge der letzten X Tage laden
3. Pro Tag aggregieren:
   - Gesamtkalorien
   - Protein (g), Fett (g), Kohlenhydrate (g)
   - Wohlbefinden-Scores + Notizen
4. Durchschnittswerte berechnen
5. User-Profil laden (Ziele, Diät, Gewicht, TDEE, Supplements)
6. Structured JSON aufbauen (siehe `docs/api_integrations.md` → Coaching Context)

### 5.4 Edge Function: `generate-coaching-report`

**Datei:** `supabase/functions/generate-coaching-report/index.ts`

**Ablauf:**
1. User-ID aus Parameter (Cron) oder JWT (manuell)
2. `aggregateCoachingData()` aufrufen
3. `evaluateSupplementRules()` aufrufen
4. Kontext-JSON für LLM aufbauen (inkl. suggested_supplements)
5. OpenAI Chat Completions aufrufen (System-Prompt aus `specs/ai_services.md`)
6. LLM-Report-Text erhalten
7. Für jedes empfohlene Supplement:
   - Affiliate-Link generieren
   - Record in `recommendations`-Tabelle erstellen:
     - `recommendation_text` = LLM-Report
     - `supplement_asin` = ASIN
     - `supplement_name` = Name
     - `trigger_condition` = Regel-Reason

**Guardrails im LLM-Output verifizieren:**
- Disclaimer vorhanden?
- Keine medizinischen Diagnosen?
- Supplements nur die vom System vorgeschlagenen?

### 5.5 Cron-Job Setup

**Option A: Supabase pg_cron**
```sql
SELECT cron.schedule(
  'generate-coaching-reports',
  '0 8 */14 * *',  -- Alle 14 Tage um 08:00 UTC
  $$
  SELECT net.http_post(
    url := 'https://<project>.supabase.co/functions/v1/generate-coaching-report',
    headers := '{"Authorization": "Bearer <service-role-key>"}'::jsonb,
    body := '{}'::jsonb
  );
  $$
);
```

**Option B: Inngest (falls komplexere Logik nötig)**
- Event: `coaching/report.generate`
- Trigger: Alle 14 Tage pro User (individuell basierend auf Registrierungsdatum)

**Logik:** Der Job muss für JEDEN User prüfen ob genügend Daten vorliegen (≥ 7 Mahlzeiten, ≥ 3 Wohlbefinden-Einträge in den letzten 14 Tagen).

### 5.6 Frontend: Report-Ansicht

**`src/app/reports/page.tsx`:** Server Component
- Liste aller bisherigen Reports (chronologisch, neuester zuerst)
- Karte pro Report: Datum, kurzer Excerpt

**`src/app/reports/[id]/page.tsx`:** Server Component
- Vollständiger Coaching-Report-Text
- Supplement-Empfehlungen als Cards:
  - Supplement-Name
  - Kurze Begründung
  - "Bei Amazon ansehen" Button → Affiliate-Link
  - Link öffnet in neuem Tab / System-Browser (`target="_blank" rel="noopener noreferrer"`)
- Disclaimer am Ende (prominent, aber nicht störend)

### 5.7 Seed-Daten für Entwicklung

Erstelle ein Seed-Script das 14 Tage Testdaten generiert:
- 2-3 Mahlzeiten pro Tag mit realistischen Nährwerten
- Wohlbefinden-Scores mit Varianz (1-10)
- Qualitative Notizen: Mix aus positiven und negativen
- User-Profil: Vegane Ernährung + Ziel "Energie" (triggert B12 + Vitamin D Regeln)

## Akzeptanzkriterien
- [ ] Supplement-Matrix evaluiert korrekt basierend auf Regeln
- [ ] Bereits genutzte Supplements werden herausgefiltert
- [ ] LLM generiert personalisierten Report mit Kontext
- [ ] Report enthält Disclaimer
- [ ] Report enthält keine medizinischen Diagnosen
- [ ] Affiliate-Links korrekt generiert mit Associate-Tag
- [ ] Links öffnen in neuem Tab / System-Browser (NICHT In-App-WebView)
- [ ] Reports werden in DB gespeichert und in UI angezeigt
- [ ] Cron-Job / Scheduler funktioniert
- [ ] Edge Function schlägt bei unzureichenden Daten nicht fehl

## Relevante Dokumente
- `docs/recommendation_engine.md` – Matrix, Coaching-Logik, Guardrails
- `docs/api_integrations.md` – OpenAI Coaching Prompt + Amazon Affiliate
- `specs/ai_services.md` – LLM-Konfiguration + System-Prompt
- `docs/security_and_gdpr.md` – Supplement-Disclaimer-Anforderungen
