# Datenbankschema – NutriMind MVP

## Übersicht

Die PostgreSQL-Datenbank wird über Supabase bereitgestellt. Das Schema besteht aus 4 Haupttabellen, die über Foreign Keys miteinander verbunden sind. Variable Nährwertdaten werden als JSONB gespeichert.

## Entity-Relationship-Diagramm

```
auth.users (Supabase Auth)
    │
    │ 1:1
    ▼
┌─────────┐
│  users   │ ← Stammdaten, Präferenzen, Consent
└────┬─────┘
     │ 1:N
     ├──────────────┐──────────────────┐
     ▼              ▼                  ▼
┌─────────┐  ┌────────────┐  ┌─────────────────┐
│  meals   │  │ well_being │  │ recommendations  │
└────┬─────┘  └─────┬──────┘  └─────────────────┘
     │              │
     │    0..1:N    │
     └──────────────┘
     (meal_id optional FK)
```

---

## Tabelle: `users`

Erweiterung der Supabase `auth.users`-Tabelle. Speichert physiologische Stammdaten und Nutzer-Präferenzen.

```sql
CREATE TABLE users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,

  -- Physiologische Stammdaten (Sektion 2 Onboarding)
  age INTEGER CHECK (age BETWEEN 15 AND 99),
  gender TEXT CHECK (gender IN ('male', 'female', 'diverse')) NOT NULL,
  height_cm INTEGER CHECK (height_cm BETWEEN 100 AND 250) NOT NULL,
  weight_kg NUMERIC(5,1) CHECK (weight_kg BETWEEN 30 AND 250) NOT NULL,
  activity_level_pal NUMERIC(3,2) NOT NULL,
  -- PAL-Werte: 1.20 (Sitzend), 1.38 (Leicht aktiv), 1.55 (Aktiv), 1.73-1.90 (Sehr aktiv)

  -- Ernährungspräferenzen (Sektion 3 Onboarding)
  diet_type TEXT,
  -- Werte: 'omnivore', 'vegetarian', 'vegan', 'pescatarian', 'keto', 'paleo', etc.
  allergies_exclusions TEXT[] DEFAULT '{}',
  -- Werte: 'gluten', 'lactose', 'nuts', 'soy', 'shellfish', etc.

  -- Ziele (Sektion 4 Onboarding) – maximal 2 Elemente (App-Logik)
  primary_goals TEXT[] DEFAULT '{}',
  -- Werte: 'muscle_building', 'weight_loss', 'energy', 'focus', 'wellbeing', 'anti_fatigue'

  -- Aktuelle Beschwerden (Sektion 4 Onboarding, optional)
  current_challenges TEXT[] DEFAULT '{}',
  -- Werte: 'bloating', 'food_coma', 'poor_sleep', 'digestive_issues', 'poor_focus', 'none'

  -- Tracking-Präferenzen (Sektion 5 Onboarding)
  tracking_trigger_preference JSONB DEFAULT '{"type": "event_based", "minutes": 60}',
  -- Alternativ: {"type": "fixed_time", "time": "21:00"}

  -- Bestehende Supplements (Sektion 5 Onboarding)
  current_supplements TEXT[] DEFAULT '{}',

  -- Rechtliches (Sektion 1 Onboarding) – beide MÜSSEN true sein
  liability_accepted BOOLEAN NOT NULL DEFAULT false,
  privacy_accepted BOOLEAN NOT NULL DEFAULT false,

  -- Berechnete Werte (werden bei Profiländerung aktualisiert)
  bmr_kcal NUMERIC(7,1),
  tdee_kcal NUMERIC(7,1),

  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

### JSONB-Schema für `tracking_trigger_preference`

```json
{
  "type": "object",
  "required": ["type"],
  "properties": {
    "type": { "enum": ["event_based", "fixed_time"] },
    "minutes": { "type": "integer", "minimum": 15, "maximum": 180 },
    "time": { "type": "string", "pattern": "^\\d{2}:\\d{2}$" }
  }
}
```

---

## Tabelle: `meals`

Protokolliert erfasste Mahlzeiten mit JSONB für Zutaten und Nährwerte.

```sql
CREATE TABLE meals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,

  -- Eingabedaten
  image_url TEXT,
  -- Pfad im Supabase Storage Bucket: meal-images/{user_id}/{uuid}.jpg
  raw_text_input TEXT,
  -- Für manuelle oder Voice-to-Text-Eingaben

  -- Von Vision AI erkannt + vom Nutzer validiert
  ingredients_analyzed JSONB NOT NULL DEFAULT '[]',
  -- Schema: [{"name": "salmon", "weight_g": 200}, {"name": "spinach", "weight_g": 50}]

  -- Aggregierte Nährwerte von Edamam (Ontology Identifiers)
  nutrients_total JSONB NOT NULL DEFAULT '{}',
  -- Schema: {"ENERC_KCAL": {"quantity": 450, "unit": "kcal"}, "PROCNT": {...}, ...}

  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index für zeitbasierte Abfragen (Dashboard, Reports)
CREATE INDEX idx_meals_user_timestamp ON meals(user_id, created_at DESC);
```

### JSONB-Schema für `ingredients_analyzed`

```json
{
  "type": "array",
  "items": {
    "type": "object",
    "required": ["name", "weight_g"],
    "properties": {
      "name": { "type": "string" },
      "weight_g": { "type": "number", "minimum": 0 }
    }
  }
}
```

### JSONB-Schema für `nutrients_total`

Die Nährstoff-Keys folgen dem Edamam Ontology Identifier Format:

| Key | Nährstoff | Einheit |
|---|---|---|
| `ENERC_KCAL` | Kalorien | kcal |
| `PROCNT` | Protein | g |
| `FAT` | Fett | g |
| `CHOCDF` | Kohlenhydrate | g |
| `FIBTG` | Ballaststoffe | g |
| `SUGAR` | Zucker | g |
| `NA` | Natrium | mg |
| `CA` | Calcium | mg |
| `FE` | Eisen | mg |
| `VITB12` | Vitamin B12 | µg |
| `VITD` | Vitamin D | IU |
| `MG` | Magnesium | mg |
| `K` | Kalium | mg |
| `VITC` | Vitamin C | mg |

```json
{
  "type": "object",
  "patternProperties": {
    "^[A-Z_]+$": {
      "type": "object",
      "required": ["quantity", "unit"],
      "properties": {
        "quantity": { "type": "number" },
        "unit": { "type": "string" }
      }
    }
  }
}
```

---

## Tabelle: `well_being`

Erfasst das subjektive Wohlbefinden nach Mahlzeiten.

```sql
CREATE TABLE well_being (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  meal_id UUID REFERENCES meals(id) ON DELETE SET NULL,
  -- Optionale Referenz zur konkreten Mahlzeit für direkte Korrelation

  score INTEGER NOT NULL CHECK (score BETWEEN 1 AND 10),
  qualitative_note TEXT,
  -- Freitext: "Blähungen", "Viel Energie", "Suppenkoma", etc.

  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_wellbeing_user_timestamp ON well_being(user_id, created_at DESC);
```

---

## Tabelle: `recommendations`

Historie der KI-generierten Coaching-Reports und Supplement-Empfehlungen.

```sql
CREATE TABLE recommendations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,

  recommendation_text TEXT NOT NULL,
  -- Der KI-generierte Coaching-Report-Text

  supplement_asin TEXT,
  -- Amazon Standard Identification Number für Affiliate-Link (optional)

  supplement_name TEXT,
  -- Menschenlesbarer Name des Supplements (z.B. "Vitamin B12 Komplex")

  trigger_condition TEXT,
  -- Welche Regel hat die Empfehlung ausgelöst (für Debugging/Audit)

  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_recommendations_user_timestamp ON recommendations(user_id, created_at DESC);
```

---

## Row Level Security (RLS)

**RLS MUSS auf JEDER Tabelle aktiviert sein.** Das Standard-Pattern:

```sql
-- Für jede Tabelle (users, meals, well_being, recommendations):

ALTER TABLE {table_name} ENABLE ROW LEVEL SECURITY;

-- SELECT: Nur eigene Daten lesen
CREATE POLICY "Users can view own {table_name}"
ON {table_name} FOR SELECT
TO authenticated
USING ((SELECT auth.uid()) = user_id);

-- INSERT: Nur unter eigener ID anlegen
CREATE POLICY "Users can insert own {table_name}"
ON {table_name} FOR INSERT
TO authenticated
WITH CHECK ((SELECT auth.uid()) = user_id);

-- UPDATE: Nur eigene Daten ändern
CREATE POLICY "Users can update own {table_name}"
ON {table_name} FOR UPDATE
TO authenticated
USING ((SELECT auth.uid()) = user_id)
WITH CHECK ((SELECT auth.uid()) = user_id);

-- DELETE: Nur eigene Daten löschen
CREATE POLICY "Users can delete own {table_name}"
ON {table_name} FOR DELETE
TO authenticated
USING ((SELECT auth.uid()) = user_id);
```

### Sonderfall: `users`-Tabelle

Die `users`-Tabelle verwendet `id` statt `user_id`:

```sql
ALTER TABLE users ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own profile"
ON users FOR SELECT TO authenticated
USING ((SELECT auth.uid()) = id);

CREATE POLICY "Users can update own profile"
ON users FOR UPDATE TO authenticated
USING ((SELECT auth.uid()) = id)
WITH CHECK ((SELECT auth.uid()) = id);

CREATE POLICY "Users can insert own profile"
ON users FOR INSERT TO authenticated
WITH CHECK ((SELECT auth.uid()) = id);

CREATE POLICY "Users can delete own profile"
ON users FOR DELETE TO authenticated
USING ((SELECT auth.uid()) = id);
```

---

## Supabase Storage

### Bucket: `meal-images`

- **Typ**: Privat (nicht öffentlich)
- **Pfad-Konvention**: `{user_id}/{meal_id}.jpg`
- **Max. Dateigröße**: 5 MB (nach Client-seitiger Komprimierung)
- **Erlaubte MIME-Types**: `image/jpeg`, `image/png`, `image/webp`

**RLS-Policies für Storage:**

```sql
-- Nutzer dürfen nur in ihren eigenen Ordner hochladen
CREATE POLICY "Users can upload own meal images"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'meal-images'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

-- Nutzer dürfen nur eigene Bilder lesen
CREATE POLICY "Users can view own meal images"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'meal-images'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

-- Nutzer dürfen eigene Bilder löschen
CREATE POLICY "Users can delete own meal images"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'meal-images'
  AND (storage.foldername(name))[1] = auth.uid()::text
);
```

---

## Database Trigger: Auto-Cleanup bei Account-Löschung

```sql
-- Trigger-Funktion: Löscht Storage-Objekte wenn User gelöscht wird
CREATE OR REPLACE FUNCTION delete_user_storage_objects()
RETURNS TRIGGER AS $$
BEGIN
  DELETE FROM storage.objects
  WHERE bucket_id = 'meal-images'
  AND (storage.foldername(name))[1] = OLD.id::text;
  RETURN OLD;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_user_delete_cleanup_storage
  BEFORE DELETE ON users
  FOR EACH ROW EXECUTE FUNCTION delete_user_storage_objects();
```

## Optional: pg_jsonschema Validierung

Falls die Supabase-Instanz die Erweiterung `pg_jsonschema` unterstützt:

```sql
ALTER TABLE meals
ADD CONSTRAINT check_nutrients_schema
CHECK (
  jsonb_matches_schema(
    nutrients_total,
    '{
      "type": "object",
      "patternProperties": {
        "^[A-Z_]+$": {
          "type": "object",
          "required": ["quantity", "unit"],
          "properties": {
            "quantity": {"type": "number"},
            "unit": {"type": "string"}
          }
        }
      }
    }'::json
  )
);
```
