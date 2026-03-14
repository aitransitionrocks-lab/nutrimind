-- Migration 1: Users Table
-- Erweiterung der Supabase auth.users mit Profildaten

CREATE TABLE users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,

  -- Physiologische Stammdaten (Sektion 2 Onboarding)
  age INTEGER CHECK (age BETWEEN 15 AND 99),
  gender TEXT CHECK (gender IN ('male', 'female', 'diverse')) NOT NULL,
  height_cm INTEGER CHECK (height_cm BETWEEN 100 AND 250) NOT NULL,
  weight_kg NUMERIC(5,1) CHECK (weight_kg BETWEEN 30 AND 250) NOT NULL,
  activity_level_pal NUMERIC(3,2) NOT NULL,

  -- Ernährungspräferenzen (Sektion 3 Onboarding)
  diet_type TEXT,
  allergies_exclusions TEXT[] DEFAULT '{}',

  -- Ziele (Sektion 4 Onboarding) – maximal 2 Elemente (App-Logik)
  primary_goals TEXT[] DEFAULT '{}',

  -- Aktuelle Beschwerden (Sektion 4 Onboarding, optional)
  current_challenges TEXT[] DEFAULT '{}',

  -- Tracking-Präferenzen (Sektion 5 Onboarding)
  tracking_trigger_preference JSONB DEFAULT '{"type": "event_based", "minutes": 60}',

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
