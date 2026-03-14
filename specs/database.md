# Datenbank-Spezifikation – NutriMind MVP

## Übersicht

Alle SQL-Migrationen werden in `supabase/migrations/` gespeichert und über die Supabase CLI angewendet.

## Migrationen (Reihenfolge)

### Migration 1: Core Tables

```sql
-- 001_create_users_table.sql

CREATE TABLE users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  age INTEGER CHECK (age BETWEEN 15 AND 99),
  gender TEXT CHECK (gender IN ('male', 'female', 'diverse')) NOT NULL,
  height_cm INTEGER CHECK (height_cm BETWEEN 100 AND 250) NOT NULL,
  weight_kg NUMERIC(5,1) CHECK (weight_kg BETWEEN 30 AND 250) NOT NULL,
  activity_level_pal NUMERIC(3,2) NOT NULL,
  diet_type TEXT,
  allergies_exclusions TEXT[] DEFAULT '{}',
  primary_goals TEXT[] DEFAULT '{}',
  current_challenges TEXT[] DEFAULT '{}',
  tracking_trigger_preference JSONB DEFAULT '{"type": "event_based", "minutes": 60}',
  current_supplements TEXT[] DEFAULT '{}',
  liability_accepted BOOLEAN NOT NULL DEFAULT false,
  privacy_accepted BOOLEAN NOT NULL DEFAULT false,
  bmr_kcal NUMERIC(7,1),
  tdee_kcal NUMERIC(7,1),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

### Migration 2: Meals Table

```sql
-- 002_create_meals_table.sql

CREATE TABLE meals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  image_url TEXT,
  raw_text_input TEXT,
  ingredients_analyzed JSONB NOT NULL DEFAULT '[]',
  nutrients_total JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_meals_user_timestamp ON meals(user_id, created_at DESC);
```

### Migration 3: Well-Being Table

```sql
-- 003_create_well_being_table.sql

CREATE TABLE well_being (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  meal_id UUID REFERENCES meals(id) ON DELETE SET NULL,
  score INTEGER NOT NULL CHECK (score BETWEEN 1 AND 10),
  qualitative_note TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_wellbeing_user_timestamp ON well_being(user_id, created_at DESC);
```

### Migration 4: Recommendations Table

```sql
-- 004_create_recommendations_table.sql

CREATE TABLE recommendations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  recommendation_text TEXT NOT NULL,
  supplement_asin TEXT,
  supplement_name TEXT,
  trigger_condition TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_recommendations_user_timestamp ON recommendations(user_id, created_at DESC);
```

### Migration 5: RLS Policies

```sql
-- 005_enable_rls_policies.sql

-- USERS
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own profile" ON users FOR SELECT TO authenticated USING ((SELECT auth.uid()) = id);
CREATE POLICY "Users can insert own profile" ON users FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = id);
CREATE POLICY "Users can update own profile" ON users FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = id) WITH CHECK ((SELECT auth.uid()) = id);
CREATE POLICY "Users can delete own profile" ON users FOR DELETE TO authenticated USING ((SELECT auth.uid()) = id);

-- MEALS
ALTER TABLE meals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own meals" ON meals FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
CREATE POLICY "Users can insert own meals" ON meals FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "Users can update own meals" ON meals FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "Users can delete own meals" ON meals FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id);

-- WELL_BEING
ALTER TABLE well_being ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own wellbeing" ON well_being FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
CREATE POLICY "Users can insert own wellbeing" ON well_being FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "Users can update own wellbeing" ON well_being FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "Users can delete own wellbeing" ON well_being FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id);

-- RECOMMENDATIONS
ALTER TABLE recommendations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own recommendations" ON recommendations FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
CREATE POLICY "Users can insert own recommendations" ON recommendations FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "Users can delete own recommendations" ON recommendations FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id);
```

### Migration 6: Storage & Cleanup Triggers

```sql
-- 006_storage_and_triggers.sql

-- Storage Cleanup Trigger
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

-- Auto-update updated_at on users
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();
```

## Storage Bucket Setup

```bash
# Via Supabase Dashboard oder CLI
supabase storage create meal-images --public=false
```

Storage RLS Policies – siehe `docs/data_schema.md` für vollständige SQL.

## Checkliste vor Go-Live

- [ ] Alle Migrationen angewendet
- [ ] RLS auf JEDER Tabelle aktiv
- [ ] Storage Bucket erstellt (privat)
- [ ] Storage RLS Policies aktiv
- [ ] Cleanup-Trigger getestet (User löschen → Bilder gelöscht)
- [ ] CASCADE-Verhalten getestet (User löschen → alle Daten gelöscht)
- [ ] JSONB-Daten korrekt lesbar und querybar
