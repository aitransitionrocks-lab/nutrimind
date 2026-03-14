-- Migration 2: Meals Table

CREATE TABLE meals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,

  -- Eingabedaten
  image_url TEXT,
  raw_text_input TEXT,

  -- Von Vision AI erkannt + vom Nutzer validiert
  ingredients_analyzed JSONB NOT NULL DEFAULT '[]',

  -- Aggregierte Nährwerte von Edamam
  nutrients_total JSONB NOT NULL DEFAULT '{}',

  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index für zeitbasierte Abfragen (Dashboard, Reports)
CREATE INDEX idx_meals_user_timestamp ON meals(user_id, created_at DESC);
