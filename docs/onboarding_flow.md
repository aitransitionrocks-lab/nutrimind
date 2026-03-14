# Onboarding Flow – NutriMind MVP

## Übersicht

Das Onboarding ist ein Multi-Step-Wizard mit 5 Sektionen. Es sammelt alle Daten, die für BMR/TDEE-Berechnung, diätetische Filter, Coaching-Personalisierung und Tracking-Konfiguration benötigt werden.

**Tech:** React Hook Form + Zod + Zustand (Client-State für Step-Progress)

---

## State Machine

```
[Start] → [S1: Rechtliches] → [S2: Stammdaten] → [S3: Ernährung] → [S4: Ziele] → [S5: Tracking] → [Dashboard]
              │                    │                    │                 │               │
              │ GATE: Beide        │ Validierung:       │ Optional:       │ Max 2 Ziele   │ Trigger-Typ
              │ Checkboxen         │ Realistische       │ Keine Pflicht-  │ Frontend-     │ wählen
              │ MÜSSEN aktiv       │ Wertebereiche      │ felder          │ Begrenzung    │
              │ angeklickt sein    │                    │                 │               │
              ▼                    ▼                    ▼                 ▼               ▼
         liability_accepted   age, gender,         diet_type,       primary_goals,   trigger_preference,
         privacy_accepted     height, weight,      allergies        challenges       current_supplements
                              activity_level
```

---

## Sektion 1: Rechtliches & Sicherheit (GATING)

### Funktion
Striktes Gate. Der Nutzer KANN NICHT fortfahren ohne aktiven Opt-In.

### UI-Elemente
- **Checkbox 1**: Haftungsausschluss
  - Text: "Ich verstehe, dass NutriMind algorithmische Empfehlungen generiert und keine ärztliche Diagnose oder medizinische Beratung ersetzt."
  - Muss aktiv angeklickt werden (NICHT vorab aktiviert – DSGVO!)
- **Checkbox 2**: Datenschutzerklärung
  - Text: "Ich stimme der Verarbeitung meiner Gesundheitsdaten gemäß der Datenschutzerklärung zu."
  - Link zur vollständigen Datenschutzerklärung
  - Muss aktiv angeklickt werden

### Validierung
```typescript
const sectionOneSchema = z.object({
  liability_accepted: z.literal(true, {
    errorMap: () => ({ message: "Bitte bestätigen Sie den Haftungsausschluss." })
  }),
  privacy_accepted: z.literal(true, {
    errorMap: () => ({ message: "Bitte stimmen Sie der Datenschutzerklärung zu." })
  }),
});
```

### Logik
- "Weiter"-Button ist `disabled` bis beide Checkboxen `true`
- Werte werden in `users.liability_accepted` und `users.privacy_accepted` gespeichert

---

## Sektion 2: Stammdaten (Metabolische Fundamente)

### Funktion
Erhebt die mathematischen Variablen für BMR/TDEE-Berechnung.

### UI-Elemente

| Feld | Typ | Validierung | DB-Spalte |
|---|---|---|---|
| Alter | Number Input | 15-99, ganzzahlig | `age` |
| Geschlecht | Radio/Select: Männlich, Weiblich, Divers | Pflicht | `gender` |
| Körpergröße (cm) | Number Input | 100-250, ganzzahlig | `height_cm` |
| Gewicht (kg) | Number Input | 30-250, eine Dezimalstelle | `weight_kg` |
| Aktivitätslevel | Radio/Cards | Pflicht, 4 Optionen | `activity_level_pal` |

### Aktivitätslevel-Mapping

| UI-Label | Beschreibung | PAL-Wert |
|---|---|---|
| Sitzend | Bürojob, wenig Bewegung | 1.20 |
| Leicht aktiv | Leichter Sport 1-2x/Woche | 1.38 |
| Aktiv | Regelmäßiger Sport 3-4x/Woche | 1.55 |
| Sehr aktiv | Körperliche Arbeit / Leistungssport | 1.73 |

### Validierung
```typescript
const sectionTwoSchema = z.object({
  age: z.number().int().min(15).max(99),
  gender: z.enum(['male', 'female', 'diverse']),
  height_cm: z.number().int().min(100).max(250),
  weight_kg: z.number().min(30).max(250),
  activity_level_pal: z.number().refine(
    (v) => [1.20, 1.38, 1.55, 1.73].includes(v),
    { message: "Ungültiges Aktivitätslevel" }
  ),
});
```

---

## Sektion 3: Ernährungsgewohnheiten (Filter-Logik)

### Funktion
Definiert globale Filter für alle zukünftigen API-Aufrufe und KI-Empfehlungen.

### UI-Elemente

**Ernährungstyp** (Single Select – Cards/Radio):
- Omnivor (Alles)
- Vegetarisch
- Vegan
- Pescetarisch
- Keto
- Paleo
- Anderes (Freitext)

**Allergien & Ausschlüsse** (Multi Select – Chips/Checkboxen):
- Glutenfrei
- Laktosefrei
- Nussfrei
- Sojafrei
- Schalentierfrei
- Eifrei
- Keine

### Mapping zu Edamam Health Labels

```typescript
const dietToEdamam: Record<string, string[]> = {
  vegan: ['vegan'],
  vegetarian: ['vegetarian'],
  pescatarian: ['pescatarian'],
  keto: ['keto-friendly'],
  paleo: ['paleo'],
};

const allergyToEdamam: Record<string, string[]> = {
  gluten: ['gluten-free'],
  lactose: ['dairy-free'],
  nuts: ['tree-nut-free', 'peanut-free'],
  soy: ['soy-free'],
  shellfish: ['shellfish-free'],
  eggs: ['egg-free'],
};
```

### Validierung
```typescript
const sectionThreeSchema = z.object({
  diet_type: z.string().optional(),
  allergies_exclusions: z.array(z.string()).default([]),
});
```

---

## Sektion 4: Ziele & Herausforderungen (Gewichtungs-Logik)

### Funktion
Steuert die Supplement-Empfehlungsmatrix und das Coaching-Profil.

### UI-Elemente

**Primäre Ziele** (Multi Select – Cards, MAX 2):
- Muskelaufbau
- Gewichtsmanagement
- Mehr Energie
- Besserer Fokus / Konzentration
- Allgemeines Wohlbefinden
- Anti-Müdigkeit

**HARTE BEGRENZUNG:** Sobald 2 Ziele ausgewählt sind, werden alle anderen Optionen ausgegraut (`disabled`). Deselektiert der Nutzer ein Ziel, werden die Optionen wieder aktiv.

**Aktuelle Beschwerden** (Optional, Multi Select – Chips):
- Völlegefühl nach dem Essen
- Energielosigkeit nach dem Essen ("Suppenkoma")
- Schlechter Schlaf
- Verdauungsprobleme
- Konzentrationsschwäche
- Keine besonderen Beschwerden

### Validierung
```typescript
const sectionFourSchema = z.object({
  primary_goals: z.array(z.string()).min(1).max(2),
  current_challenges: z.array(z.string()).default([]),
});
```

---

## Sektion 5: Tracking Setup (Event-Driven Triggers)

### Funktion
Konfiguriert wann und wie das System den Nutzer nach seinem Wohlbefinden fragt.

### UI-Elemente

**Wann sollen wir dich nach deinem Wohlbefinden fragen?** (Single Select – Cards):

1. **Nach dem Essen** (Default)
   - Sub-Option: Zeitverzögerung in Minuten (Slider oder Dropdown)
   - Default: 60 Minuten
   - Range: 15 – 180 Minuten
   - → `{"type": "event_based", "minutes": 60}`

2. **Zu einer festen Tageszeit**
   - Sub-Option: Uhrzeit-Picker
   - Default: 21:00
   - → `{"type": "fixed_time", "time": "21:00"}`

**Nimmst du bereits Nahrungsergänzungsmittel?** (Optional, Multi Select – Chips):
- Top 20 gebräuchlichste Supplements als vorgegebene Chips
- Freitext-Feld für weitere
- Dient als Filter: Bereits genutzte Supplements werden NICHT empfohlen

### Supplements-Vorgabeliste
Vitamin D3, Magnesium, Omega-3, Vitamin B12, Vitamin C, Zink, Eisen, Calcium, Probiotika, Kreatin, Protein Pulver, BCAAs/EAAs, Vitamin K2, Folsäure, Selen, Coenzym Q10, Kurkuma, Ashwagandha, L-Theanin, Melatonin

### Validierung
```typescript
const sectionFiveSchema = z.object({
  tracking_trigger_preference: z.object({
    type: z.enum(['event_based', 'fixed_time']),
    minutes: z.number().min(15).max(180).optional(),
    time: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  }),
  current_supplements: z.array(z.string()).default([]),
});
```

---

## Daten-Speicherung nach Abschluss

Nach Abschluss aller 5 Sektionen:

1. Alle Daten in einem einzigen `INSERT` in die `users`-Tabelle schreiben
2. BMR und TDEE sofort berechnen (siehe `metabolism_engine.md`)
3. Berechnete Werte in `users.bmr_kcal` und `users.tdee_kcal` speichern
4. Redirect zum Dashboard

### Post-Onboarding Trigger
- Wenn `tracking_trigger_preference.type === 'fixed_time'`: Cron-Job registrieren
- Wenn `tracking_trigger_preference.type === 'event_based'`: Kein sofortiger Job nötig (wird bei Meal-INSERT getriggert)
