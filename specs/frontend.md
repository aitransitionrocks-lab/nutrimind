# Frontend-Spezifikation – NutriMind MVP

## Technologie
- Next.js 14+ (App Router)
- TypeScript (strict mode)
- Tailwind CSS
- Zustand (Client State)
- React Hook Form + Zod (Formulare)
- Supabase Client SDK (@supabase/ssr)

---

## Seiten und Komponenten

### Layout (`app/layout.tsx`)
- Root Layout mit Supabase Auth Provider
- Navigation (Bottom Bar auf Mobile, Sidebar auf Desktop)
- Auth-Guard: Redirect-Logik basierend auf Auth-Status + Onboarding-Status

### Landing Page (`app/page.tsx`)
- Produkt-Beschreibung
- CTA: "Jetzt starten" → /auth/register

### Auth Pages (`app/auth/`)
- `login/page.tsx`: Email + Password, Supabase Auth
- `register/page.tsx`: Email + Password, Supabase Auth → Redirect auf /onboarding

### Onboarding Wizard (`app/onboarding/page.tsx`)
- **Client Component** (`"use client"`)
- Multi-Step-Wizard mit 5 Sektionen
- State Management: Zustand Store für Step-Progress und Formulardaten
- Formular: React Hook Form mit Zod-Schemas pro Sektion
- Progress Indicator (Step 1/5, 2/5, ...)
- "Zurück" und "Weiter" Buttons
- Finaler "Abschließen" Button → Daten an Supabase → Redirect auf Dashboard
- Detaillierte Logik: siehe `docs/onboarding_flow.md`

### Dashboard (`app/dashboard/page.tsx`)
- **Server Component** (Daten laden) + **Client Components** (interaktive Elemente)
- Tagesübersicht:
  - Kalorien-Fortschrittsbalken (gegessen / TDEE)
  - Makro-Aufschlüsselung (Protein, Fett, Kohlenhydrate)
  - Liste der heutigen Mahlzeiten
- Quick Actions:
  - "Mahlzeit tracken" (→ /meals/new)
  - "Wohlbefinden eintragen" (→ /wellbeing/new)
- Wohlbefinden-Score des Tages (falls vorhanden)
- Link zu Reports (falls verfügbar)

### Neue Mahlzeit (`app/meals/new/page.tsx`)
- **Client Component**
- Bild-Upload (Kamera oder Galerie)
- Client-seitige Bildkompression (max 1024px, JPEG 80%)
- Upload an Supabase Storage
- Loading State während Vision AI analysiert
- **Verifikations-UI (Governor Pattern):**
  - Editierbare Zutaten-Liste
  - Slider/Input für Gewichtsanpassung (Schrittweite 5g)
  - "Zutat löschen" Button
  - "Zutat hinzufügen" Eingabefeld
  - "Bestätigen" → Edge Function → Edamam → DB
- Alternativ: Text-Eingabe für manuelle Erfassung
- Erfolgsanzeige: Zusammenfassung der Nährwerte

### Wohlbefinden (`app/wellbeing/new/page.tsx`)
- **Client Component**
- Score-Eingabe: Slider oder Tap (1-10)
- Freitext-Feld: "Wie fühlst du dich?" (max 500 Zeichen)
- Referenz zur letzten Mahlzeit (automatisch zugeordnet wenn < 3h)
- "Speichern" → DB

### Reports (`app/reports/`)
- `page.tsx`: Liste aller bisherigen Coaching-Reports
- `[id]/page.tsx`: Einzelner Report mit:
  - Coaching-Text
  - Supplement-Empfehlungen mit Affiliate-Links
  - Disclaimer

### Profil (`app/profile/page.tsx`)
- Stammdaten bearbeiten (Gewicht, Aktivitätslevel)
- Bei Gewichtsänderung: BMR/TDEE automatisch neu berechnen
- Ziele und Ernährungspräferenzen ändern
- Supplements aktualisieren
- "Konto löschen" mit Bestätigungsdialog

---

## Zustand Store

```typescript
// stores/onboarding-store.ts
interface OnboardingStore {
  currentStep: number;
  formData: Partial<OnboardingFormData>;
  setStep: (step: number) => void;
  updateFormData: (data: Partial<OnboardingFormData>) => void;
  reset: () => void;
}
```

---

## TypeScript Types (`types/`)

```typescript
// types/database.ts
export interface User {
  id: string;
  age: number;
  gender: 'male' | 'female' | 'diverse';
  height_cm: number;
  weight_kg: number;
  activity_level_pal: number;
  diet_type: string | null;
  allergies_exclusions: string[];
  primary_goals: string[];
  tracking_trigger_preference: TrackingPreference;
  current_supplements: string[];
  liability_accepted: boolean;
  privacy_accepted: boolean;
  bmr_kcal: number | null;
  tdee_kcal: number | null;
}

export interface Meal {
  id: string;
  user_id: string;
  image_url: string | null;
  raw_text_input: string | null;
  ingredients_analyzed: Ingredient[];
  nutrients_total: Record<string, NutrientValue>;
  created_at: string;
}

export interface Ingredient {
  name: string;
  weight_g: number;
}

export interface NutrientValue {
  quantity: number;
  unit: string;
}

export interface WellBeing {
  id: string;
  user_id: string;
  meal_id: string | null;
  score: number;
  qualitative_note: string | null;
  created_at: string;
}

export interface Recommendation {
  id: string;
  user_id: string;
  recommendation_text: string;
  supplement_asin: string | null;
  supplement_name: string | null;
  created_at: string;
}

export interface TrackingPreference {
  type: 'event_based' | 'fixed_time';
  minutes?: number;
  time?: string;
}
```

---

## Responsive Design

- **Mobile First**: Primär für Smartphone-Nutzung optimiert
- **Breakpoints**: Tailwind Defaults (sm: 640px, md: 768px, lg: 1024px)
- **Navigation**: Bottom Bar (Mobile), Sidebar (Desktop)
- **Touch-optimiert**: Große Tap-Targets (min 44×44px), Slider für Grammangaben
