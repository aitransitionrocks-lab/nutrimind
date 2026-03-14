# Phase 2: Datenbank-Setup

## Ziel
Vollständiges Datenbankschema mit allen Tabellen, RLS-Policies, Storage-Bucket und Cleanup-Triggern.

## Vorbedingungen
- Phase 1 abgeschlossen
- Supabase CLI konfiguriert und verlinkt

## Aufgaben

### 2.1 SQL-Migrationen erstellen

Erstelle die Migrationen in `supabase/migrations/` gemäß `specs/database.md`:

1. `001_create_users_table.sql` – Users-Tabelle mit allen Feldern und Constraints
2. `002_create_meals_table.sql` – Meals-Tabelle mit JSONB-Feldern und Index
3. `003_create_well_being_table.sql` – Well-Being-Tabelle mit Score-Constraint
4. `004_create_recommendations_table.sql` – Recommendations-Tabelle
5. `005_enable_rls_policies.sql` – RLS auf ALLEN Tabellen + Policies
6. `006_storage_and_triggers.sql` – Storage Cleanup Trigger + updated_at Trigger

### 2.2 Migrationen anwenden
```bash
npx supabase db push
```

### 2.3 Storage Bucket erstellen

- Name: `meal-images`
- Typ: **Privat** (public = false)
- Max Dateigröße: 5MB
- Erlaubte MIME-Types: image/jpeg, image/png, image/webp
- Storage RLS Policies anwenden (siehe `docs/data_schema.md`)

### 2.4 RLS verifizieren

Für JEDE Tabelle testen:
- [ ] Unauthentifizierter Zugriff wird abgelehnt
- [ ] User A kann NICHT auf Daten von User B zugreifen
- [ ] User kann eigene Daten lesen, erstellen, ändern, löschen
- [ ] Storage: User kann nur eigene Bilder hochladen/lesen/löschen

### 2.5 CASCADE-Verhalten testen

- Testuser erstellen
- Testdaten in allen Tabellen anlegen
- Testbild hochladen
- User löschen → Verifizieren dass ALLE Daten + Bilder gelöscht sind

### 2.6 Generated Types (optional)

```bash
npx supabase gen types typescript --linked > src/types/supabase.ts
```

## Akzeptanzkriterien
- [ ] Alle 4 Tabellen existieren mit korrekten Constraints
- [ ] RLS ist auf JEDER Tabelle aktiviert (0 Ausnahmen)
- [ ] JSONB-Felder akzeptieren korrekte Strukturen
- [ ] CHECK-Constraints funktionieren (z.B. Score 1-10)
- [ ] ON DELETE CASCADE funktioniert über alle Tabellen
- [ ] Storage Bucket ist privat mit RLS
- [ ] Cleanup Trigger löscht Bilder bei User-Löschung

## Relevante Dokumente
- `docs/data_schema.md` – Vollständiges Schema mit SQL
- `specs/database.md` – Migrationsreihenfolge
- `docs/security_and_gdpr.md` – RLS-Anforderungen
