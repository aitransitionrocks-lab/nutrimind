# Produktübersicht – NutriMind MVP

## Vision

NutriMind minimiert den Aufwand beim Ernährungstracking durch Vision-AI und korreliert Ernährungsdaten mit dem subjektiven Wohlbefinden des Nutzers. Das Ergebnis ist kein Kalorienzähler, sondern ein personalisierter Gesundheits-Coach.

## Kernproblem

Herkömmliche Ernährungs-Apps zwingen Nutzer zur manuellen Suche nach Einzelzutaten. Das ist zeitaufwändig, fehleranfällig und führt zu hohen Abbruchraten.

## Lösung (MVP-Scope)

1. **Smart Tracking**: Foto der Mahlzeit → Vision AI erkennt Zutaten → Nutzer validiert → Edamam liefert exakte Nährwerte
2. **Wohlbefindens-Korrelation**: Zeitgesteuerte Abfrage nach Mahlzeiten → Score + Freitext → Muster-Erkennung
3. **KI-Coaching**: Aggregierte Daten werden analysiert → Personalisierte Empfehlungen + Supplement-Vorschläge
4. **Monetarisierung**: Supplement-Empfehlungen mit Amazon Affiliate-Links

## Zielgruppe

- Gesundheitsbewusste Erwachsene (25-45 Jahre)
- Personen mit spezifischen Ernährungszielen (Muskelaufbau, Gewichtsmanagement, Energiesteigerung)
- Nutzer mit diätetischen Einschränkungen (vegan, glutenfrei, laktosefrei)

## MVP Features

### Must-Have (Phase 1-4)
- Nutzer-Registrierung und Authentifizierung (Supabase Auth)
- Multi-Step Onboarding mit Stammdaten, Ernährungspräferenzen, Zielen
- Mahlzeiten-Foto-Upload mit Vision-AI-Analyse
- Human-in-the-Loop Verifikation der erkannten Zutaten
- Nährwertberechnung via Edamam API
- Tägliches Dashboard mit Kalorienübersicht und Makronährstoffen
- BMR/TDEE-Berechnung basierend auf Nutzerprofil

### Must-Have (Phase 5-6)
- Wohlbefindens-Tracking (Score 1-10 + Freitext)
- Event-basierte Benachrichtigungen (X Minuten nach Mahlzeit)
- 14-Tages-Analyse mit KI-generiertem Coaching-Report
- Regelbasierte Supplement-Empfehlungen mit Affiliate-Links

### Nice-to-Have (Post-MVP)
- Voice-to-Text für manuelle Eingaben
- Progressive Web App (PWA) mit Offline-Fähigkeit
- Rezeptvorschläge basierend auf Nährstoffdefiziten
- Social Features / Community

## Geschäftsmodell

- **Primär**: Amazon Associates Affiliate-Provisionen auf Supplement-Empfehlungen
- **Sekundär (Post-MVP)**: Premium-Abo für erweiterte Analysen und Coaching-Features

## Erfolgskriterien (MVP)

- Nutzer kann in < 30 Sekunden eine Mahlzeit per Foto tracken
- Nährwertgenauigkeit innerhalb von ±15% gegenüber manueller Eingabe
- Mindestens 60% der Nutzer schließen das Onboarding ab
- Wohlbefindens-Korrelation zeigt nach 14 Tagen verwertbare Muster
