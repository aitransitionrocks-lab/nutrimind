# Phase 4: Frontend (Onboarding, Dashboard, Tracking)

## Ziel
Vollständige Benutzeroberfläche: Auth-Flow, Onboarding-Wizard, Dashboard mit Tagesübersicht, Mahlzeiten-Tracking mit Foto-Upload und Human-in-the-Loop Verifikation.

## Vorbedingungen
- Phase 1-3 abgeschlossen
- Supabase Auth konfiguriert
- Edge Functions deployed und getestet
- TypeScript Types definiert

## Aufgaben

### 4.1 Auth-Middleware und Layout

**`src/middleware.ts`:**
- Supabase Auth Middleware für Session-Refresh
- Redirect-Logik:
  - Nicht eingeloggt → `/auth/login`
  - Eingeloggt, kein Onboarding → `/onboarding`
  - Eingeloggt, Onboarding fertig → `/dashboard`

**`src/app/layout.tsx`:**
- Root Layout mit `<html>`, `<body>`, Tailwind
- Supabase Auth Provider
- Conditional Navigation (nur nach Onboarding)

### 4.2 Auth-Seiten

**`src/app/auth/login/page.tsx`:**
- Email + Password Formular (React Hook Form + Zod)
- Supabase `signInWithPassword()`
- Fehleranzeige bei ungültigen Credentials
- Link zu Register

**`src/app/auth/register/page.tsx`:**
- Email + Password + Passwort-Bestätigung
- Supabase `signUp()`
- Redirect auf `/onboarding` nach Erfolg
- Passwort-Mindestanforderungen (min. 8 Zeichen)

### 4.3 Onboarding Wizard

**`src/app/onboarding/page.tsx`:** Client Component

**Zustand Store** (`src/stores/onboarding-store.ts`):
```typescript
interface OnboardingStore {
  currentStep: number; // 1-5
  formData: Partial<OnboardingFormData>;
  setStep: (step: number) => void;
  updateFormData: (data: Partial<OnboardingFormData>) => void;
  reset: () => void;
}
```

**Sektionen (jeweils eigene Komponente):**

1. **`OnboardingLegal.tsx`** (Sektion 1 – Gate)
   - 2 Checkboxen (initial unchecked!)
   - "Weiter" disabled bis beide true
   - Zod: `z.literal(true)` für beide Felder

2. **`OnboardingProfile.tsx`** (Sektion 2 – Stammdaten)
   - Alter (Number Input, 15-99)
   - Geschlecht (Radio: Männlich, Weiblich, Divers)
   - Größe in cm (Number Input, 100-250)
   - Gewicht in kg (Number Input, 30-250, 1 Dezimalstelle)
   - Aktivitätslevel (Cards: 4 Optionen mit PAL-Zuordnung)

3. **`OnboardingDiet.tsx`** (Sektion 3 – Ernährung)
   - Ernährungstyp (Cards, Single Select)
   - Allergien/Ausschlüsse (Chips, Multi Select)

4. **`OnboardingGoals.tsx`** (Sektion 4 – Ziele)
   - Primäre Ziele (Cards, Multi Select, **MAX 2**)
   - Bei 2 ausgewählt → restliche Optionen `disabled` (ausgegraut)
   - Beschwerden (Chips, Multi Select, optional)

5. **`OnboardingTracking.tsx`** (Sektion 5 – Setup)
   - Trigger-Typ: "Nach dem Essen" vs "Feste Tageszeit" (Cards)
   - Conditional Sub-Optionen:
     - Event-basiert: Minuten-Slider (15-180, Default 60)
     - Feste Zeit: Time-Picker (Default 21:00)
   - Bestehende Supplements (Chips, Multi Select aus Top-20-Liste + Freitext)

**Finaler Submit:**
- Alle Daten validieren (Zod Full Schema)
- INSERT in `users`-Tabelle
- BMR + TDEE berechnen (`calculateBMR()`, `calculateTDEE()`)
- Berechnete Werte UPDATE in `users`
- Redirect auf `/dashboard`

**UI-Details:**
- Progress Bar oben (Step X von 5)
- "Zurück" und "Weiter" Buttons
- Animation/Transition zwischen Steps
- Mobile-first Layout

### 4.4 Dashboard

**`src/app/dashboard/page.tsx`:**

**Daten laden (Server Component):**
- User-Profil (TDEE als Tagesziel)
- Heutige Mahlzeiten aus `meals`
- Heutige Wohlbefinden-Einträge aus `well_being`
- Kalorien und Makros aggregieren

**UI-Komponenten:**

1. **`CalorieProgress.tsx`** (Client Component)
   - Kreisförmiger oder linearer Fortschrittsbalken
   - Gegessen / Tagesziel (TDEE)
   - Farbkodierung: Grün (on track), Gelb (>90%), Rot (>110%)

2. **`MacroSummary.tsx`**
   - 3 Fortschrittsbalken: Protein, Fett, Kohlenhydrate
   - Aktuell / Tagesziel (basierend auf TDEE-Aufteilung)

3. **`MealList.tsx`**
   - Chronologische Liste der heutigen Mahlzeiten
   - Thumbnail (Bild), Uhrzeit, Kalorien-Summe
   - Tap → Mahlzeit-Detail

4. **`QuickActions.tsx`**
   - "Mahlzeit tracken" Button → `/meals/new`
   - "Wohlbefinden eintragen" Button → `/wellbeing/new`

5. **`DailyWellbeing.tsx`**
   - Durchschnittlicher Wohlbefinden-Score des Tages
   - Letzte qualitative Notiz

### 4.5 Mahlzeit tracken

**`src/app/meals/new/page.tsx`:** Client Component

**Step 1: Eingabe**
- Kamera-Button (öffnet Kamera oder Galerie)
- Alternativ: Text-Eingabe für manuelle Erfassung
- Nach Auswahl: Bild komprimieren + hochladen

**Step 2: AI-Analyse (Loading)**
- Ladeanimation / Skeleton
- "Analysiere deine Mahlzeit..."
- Timeout nach 15 Sekunden → Fehlermeldung

**Step 3: Verifikation (Governor Pattern)**

Komponente: **`IngredientVerification.tsx`**
- Liste der erkannten Zutaten
- Pro Zutat:
  - Name (anzeigen)
  - Gewicht: Slider (0-1000g, Schrittweite 5g) + numerisches Feld
  - Löschen-Button (X)
- "Zutat hinzufügen" Button:
  - Öffnet Eingabefeld: Name + Gewicht
  - Hinzufügen zur Liste
- "Bestätigen" Button → Phase 3 (Edamam)
- "Abbrechen" Button → Verwerfen

**Step 4: Ergebnis**
- Zusammenfassung der Nährwerte
- Kalorien, Protein, Fett, Kohlenhydrate prominent
- "Zum Dashboard" Button
- Optional: Hinweis auf unresolved Zutaten

### 4.6 Wohlbefinden eintragen

**`src/app/wellbeing/new/page.tsx`:** Client Component

- Score: Slider oder Emoji-Scale (1-10)
  - 1-3: 😫 Schlecht
  - 4-6: 😐 Mittel
  - 7-10: 😊 Gut
- Freitext: "Wie fühlst du dich?" (max 500 Zeichen)
- Auto-Zuordnung: Wenn letzte Mahlzeit < 3 Stunden → `meal_id` setzen
- "Speichern" → INSERT in `well_being` → Redirect Dashboard

### 4.7 Profil

**`src/app/profile/page.tsx`:** Client Component

- Stammdaten anzeigen und bearbeiten
- Bei Gewichtsänderung: BMR/TDEE neu berechnen + UPDATE
- Ziele ändern (Max 2 Begrenzung)
- Supplements aktualisieren
- **"Konto löschen":**
  - Bestätigungsdialog mit Warnung
  - Passworteingabe
  - Supabase Auth `deleteUser()` aufrufen
  - Redirect auf Landing Page

### 4.8 Navigation

**Mobile (< 768px):** Bottom Navigation Bar
- Dashboard (Home Icon)
- Mahlzeit tracken (+ / Kamera Icon)
- Wohlbefinden (Herz Icon)
- Profil (Person Icon)

**Desktop (≥ 768px):** Sidebar Navigation
- Gleiche Items, vertikal angeordnet
- Logo oben

## Akzeptanzkriterien
- [ ] Registrierung + Login funktioniert
- [ ] Onboarding: Alle 5 Sektionen navigierbar
- [ ] Onboarding: Sektion 1 blockiert ohne beide Checkboxen
- [ ] Onboarding: Sektion 4 limitiert auf max. 2 Ziele
- [ ] Onboarding: Daten korrekt in DB gespeichert
- [ ] Onboarding: BMR/TDEE nach Abschluss berechnet
- [ ] Dashboard: Tagesübersicht zeigt Kalorien + Makros
- [ ] Mahlzeit: Foto-Upload → AI-Analyse → Verifikation → Nährwerte
- [ ] Mahlzeit: Zutaten bearbeitbar (Slider, Löschen, Hinzufügen)
- [ ] Wohlbefinden: Score + Text speicherbar
- [ ] Profil: Gewichtsänderung triggert TDEE-Neuberechnung
- [ ] Profil: Account-Löschung funktioniert (CASCADE)
- [ ] Responsive: Mobile + Desktop funktionsfähig
- [ ] Auth-Guard: Korrekte Redirects basierend auf Status

## Relevante Dokumente
- `docs/onboarding_flow.md` – Detaillierte Onboarding-Logik + Zod-Schemas
- `docs/user_journeys.md` – Seiten-Struktur + Flows
- `docs/ai_pipeline.md` – Governor Pattern UI-Anforderungen
- `docs/metabolism_engine.md` – BMR/TDEE-Berechnung
- `specs/frontend.md` – Komponenten, Types, State Management
