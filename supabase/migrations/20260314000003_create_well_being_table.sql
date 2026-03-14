-- Migration 3: Well-Being Table

CREATE TABLE well_being (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  meal_id UUID REFERENCES meals(id) ON DELETE SET NULL,

  score INTEGER NOT NULL CHECK (score BETWEEN 1 AND 10),
  qualitative_note TEXT,

  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_wellbeing_user_timestamp ON well_being(user_id, created_at DESC);
