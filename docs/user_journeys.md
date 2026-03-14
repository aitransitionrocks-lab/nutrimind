# User Journeys – NutriMind MVP

## Journey 1: Erstnutzung (Registrierung → Onboarding → Erstes Tracking)

```
[Landing Page]
    │
    ▼
[Registrierung] ← Supabase Auth (Email/Password)
    │
    ▼
[Onboarding Wizard] ← 5 Sektionen (siehe onboarding_flow.md)
    │ S1: Rechtliches (Gate)
    │ S2: Stammdaten
    │ S3: Ernährungspräferenzen
    │ S4: Ziele & Herausforderungen
    │ S5: Tracking-Setup
    │
    ▼
[Dashboard] ← BMR/TDEE berechnet, Tagesziel angezeigt
    │
    ▼
[Erste Mahlzeit tracken]
    │ Foto aufnehmen/wählen
    │ Vision AI analysiert
    │ Nutzer verifiziert Zutaten
    │ Nährwerte werden berechnet
    │
    ▼
[Dashboard aktualisiert] ← Kalorien + Makros des Tages
    │
    ▼ (nach X Minuten)
[Wohlbefinden-Abfrage] ← Score 1-10 + Freitext
    │
    ▼
[Daten gespeichert]
```

## Journey 2: Tägliches Tracking (wiederkehrend)

```
[Dashboard] ← Tagesübersicht: Kalorien, Makros, Mahlzeiten
    │
    ├──▶ [Mahlzeit tracken]
    │       │ ┌─ Foto Upload
    │       │ ├─ Text-Eingabe (manuell)
    │       │ └─ Voice-to-Text (Post-MVP)
    │       ▼
    │    [AI-Analyse → Verifikation → Nährwerte]
    │       │
    │       ▼
    │    [Dashboard aktualisiert]
    │
    ├──▶ [Wohlbefinden eintragen]
    │       │ Score 1-10
    │       │ Optionaler Freitext
    │       ▼
    │    [Gespeichert]
    │
    └──▶ [Profil bearbeiten]
            │ Gewicht aktualisieren → TDEE neu berechnen
            │ Ziele ändern
            │ Supplements aktualisieren
```

## Journey 3: 14-Tage-Report (Coaching-Zyklus)

```
[Ausreichend Daten gesammelt] ← ≥ 14 Tage Tracking
    │
    ▼
[Backend-Job triggert]
    │ Aggregiert: Mahlzeiten + Nährwerte + Wohlbefinden
    │ Evaluiert: Supplement-Matrix
    │ Generiert: LLM-Coaching-Report
    │
    ▼
[Benachrichtigung an Nutzer]
    │
    ▼
[Report-Ansicht]
    │ Zusammenfassung der letzten 2 Wochen
    │ Muster-Analyse (z.B. "Hohe Carbs → niedriger Score")
    │ Handlungsempfehlungen
    │ Supplement-Vorschläge mit Affiliate-Links
    │ Disclaimer
    │
    ▼
[Nutzer klickt auf Supplement-Link]
    │ → Öffnet Amazon im System-Browser / Amazon App
```

## Journey 4: Account-Löschung (DSGVO)

```
[Profil / Einstellungen]
    │
    ▼
[Konto löschen]
    │
    ▼
[Bestätigungsdialog]
    │ "Alle Daten werden unwiderruflich gelöscht."
    │ Passworteingabe zur Bestätigung
    │
    ▼
[Löschung ausgeführt]
    │ auth.users → DELETE CASCADE auf alle Tabellen
    │ Storage Trigger → Bilder physisch gelöscht
    │
    ▼
[Redirect auf Landing Page]
```

## Seiten-Struktur (Next.js App Router)

```
app/
├── page.tsx                    # Landing Page
├── auth/
│   ├── login/page.tsx          # Login
│   └── register/page.tsx       # Registrierung
├── onboarding/
│   └── page.tsx                # Multi-Step Wizard
├── dashboard/
│   ├── page.tsx                # Tagesübersicht
│   └── history/page.tsx        # Vergangene Tage
├── meals/
│   ├── new/page.tsx            # Neue Mahlzeit tracken
│   └── [id]/page.tsx           # Mahlzeit-Detail
├── wellbeing/
│   └── new/page.tsx            # Wohlbefinden eintragen
├── reports/
│   ├── page.tsx                # Report-Übersicht
│   └── [id]/page.tsx           # Einzelner Report
├── profile/
│   └── page.tsx                # Profil bearbeiten
└── layout.tsx                  # Root Layout mit Auth-Guard
```

## Auth-Guard-Logik

```
Nicht eingeloggt → Redirect auf /auth/login
Eingeloggt, kein Onboarding → Redirect auf /onboarding
Eingeloggt, Onboarding abgeschlossen → Dashboard
```
