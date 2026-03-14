# Metabolische Engine – NutriMind MVP

## Übersicht

Die metabolische Engine berechnet den individuellen Kalorienbedarfs des Nutzers basierend auf der Mifflin-St. Jeor-Gleichung. Die Berechnung ist reaktiv: Bei Änderung der Eingabewerte (z.B. neues Gewicht) wird automatisch neu berechnet.

## Implementierung

Datei: `utils/metabolism.ts` – isolierte, testbare TypeScript-Utility-Klasse.

---

## Schritt 1: Grundumsatz (BMR / RMR)

### Mifflin-St. Jeor-Gleichung

Die Formeln nutzen die Variablen:
- `m` = Körpergewicht in kg
- `h` = Körpergröße in cm
- `a` = Alter in Jahren

**Männlich:**
```
BMR = (10 × m) + (6.25 × h) - (5 × a) + 5
```

**Weiblich:**
```
BMR = (10 × m) + (6.25 × h) - (5 × a) - 161
```

**Divers:**
```
BMR = (10 × m) + (6.25 × h) - (5 × a) - 78
```

> Anmerkung: Für "Divers" wird ein geschlechtsneutraler Korrekturfaktor von -78 verwendet (Durchschnitt aus +5 und -161, basierend auf neuerer Literatur). Dies sollte dem Nutzer transparent kommuniziert werden.

### TypeScript-Implementierung

```typescript
type Gender = 'male' | 'female' | 'diverse';

interface BMRInput {
  weight_kg: number;
  height_cm: number;
  age: number;
  gender: Gender;
}

const GENDER_CONSTANTS: Record<Gender, number> = {
  male: 5,
  female: -161,
  diverse: -78,
};

export function calculateBMR(input: BMRInput): number {
  const { weight_kg, height_cm, age, gender } = input;
  const bmr = (10 * weight_kg) + (6.25 * height_cm) - (5 * age) + GENDER_CONSTANTS[gender];
  return Math.round(bmr * 10) / 10; // Eine Dezimalstelle
}
```

### Beispielberechnung

Männlich, 80kg, 180cm, 30 Jahre:
```
BMR = (10 × 80) + (6.25 × 180) - (5 × 30) + 5
    = 800 + 1125 - 150 + 5
    = 1780 kcal/Tag
```

---

## Schritt 2: Täglicher Gesamtenergieverbrauch (TDEE)

### Formel
```
TDEE = BMR × PAL
```

### PAL-Multiplikatoren

| Onboarding-Auswahl | PAL-Wert |
|---|---|
| Sitzend (Bürojob, wenig Bewegung) | 1.20 |
| Leicht aktiv (Leichter Sport 1-2x/Woche) | 1.38 |
| Aktiv (Regelmäßiger Sport 3-4x/Woche) | 1.55 |
| Sehr aktiv (Körperliche Arbeit / Leistungssport) | 1.73 |

> Für "Sehr aktiv" ist ein Bereich von 1.73 bis 1.90 möglich. Im MVP wird der konservative Wert 1.73 verwendet. Post-MVP kann ein Slider oder eine feingranulare Auswahl implementiert werden.

### TypeScript-Implementierung

```typescript
interface TDEEInput {
  bmr: number;
  activity_level_pal: number;
}

export function calculateTDEE(input: TDEEInput): number {
  const tdee = input.bmr * input.activity_level_pal;
  return Math.round(tdee);
}
```

### Beispielberechnung

BMR = 1780, PAL = 1.55 (Aktiv):
```
TDEE = 1780 × 1.55 = 2759 kcal/Tag
```

---

## Schritt 3: Ziel-Kalorien (Maintenance Calories)

Für den MVP ist der TDEE der Maintenance-Wert. Post-MVP können Ziel-basierte Anpassungen implementiert werden:

| Ziel | Anpassung |
|---|---|
| Maintenance (Default) | TDEE × 1.0 |
| Gewichtsverlust (Post-MVP) | TDEE × 0.80 (-20%) |
| Muskelaufbau (Post-MVP) | TDEE × 1.10 (+10%) |

---

## Reaktive Neuberechnung

Wenn der Nutzer sein Profil aktualisiert (insbesondere Gewicht), MUSS die Berechnung sofort neu ausgeführt werden:

```typescript
// Trigger bei Profil-Update
export async function recalculateMetabolism(userId: string, updatedProfile: BMRInput & { activity_level_pal: number }) {
  const bmr = calculateBMR(updatedProfile);
  const tdee = calculateTDEE({ bmr, activity_level_pal: updatedProfile.activity_level_pal });

  await supabase
    .from('users')
    .update({ bmr_kcal: bmr, tdee_kcal: tdee, updated_at: new Date().toISOString() })
    .eq('id', userId);

  return { bmr, tdee };
}
```

---

## Dashboard-Integration

Das Dashboard zeigt den täglichen Fortschritt:

```
Tagesübersicht
━━━━━━━━━━━━━━━━━━━━━━━━━
Kalorien:   1250 / 2759 kcal  [▓▓▓▓▓▓░░░░░░░░] 45%
Protein:      62 / 138 g      [▓▓▓▓▓░░░░░░░░░] 45%
Fett:         45 / 92 g       [▓▓▓▓▓▓░░░░░░░░] 49%
Kohlenhydr.: 140 / 345 g      [▓▓▓▓▓░░░░░░░░░] 41%
```

### Makronährstoff-Verteilung (Default-Empfehlung)

| Makro | Anteil am TDEE | Berechnung |
|---|---|---|
| Protein | 20% | TDEE × 0.20 / 4 kcal/g |
| Fett | 30% | TDEE × 0.30 / 9 kcal/g |
| Kohlenhydrate | 50% | TDEE × 0.50 / 4 kcal/g |

> Post-MVP: Anpassbare Makro-Verteilung basierend auf Zielen (z.B. Keto = high fat, low carb).

---

## Tests

Die metabolische Engine muss umfassend getestet werden:

```typescript
// Testfälle
describe('calculateBMR', () => {
  test('male, 80kg, 180cm, 30y → 1780', () => {
    expect(calculateBMR({ weight_kg: 80, height_cm: 180, age: 30, gender: 'male' })).toBe(1780);
  });

  test('female, 60kg, 165cm, 25y → 1353.3', () => {
    expect(calculateBMR({ weight_kg: 60, height_cm: 165, age: 25, gender: 'female' }))
      .toBeCloseTo(1353.3, 0);
  });

  test('diverse uses neutral constant -78', () => {
    const diverseBMR = calculateBMR({ weight_kg: 70, height_cm: 175, age: 28, gender: 'diverse' });
    expect(diverseBMR).toBeCloseTo(1578.8, 0);
  });

  test('edge case: minimum values', () => {
    expect(calculateBMR({ weight_kg: 30, height_cm: 100, age: 15, gender: 'female' })).toBeGreaterThan(0);
  });
});

describe('calculateTDEE', () => {
  test('BMR 1780, PAL 1.55 → 2759', () => {
    expect(calculateTDEE({ bmr: 1780, activity_level_pal: 1.55 })).toBe(2759);
  });
});
```
