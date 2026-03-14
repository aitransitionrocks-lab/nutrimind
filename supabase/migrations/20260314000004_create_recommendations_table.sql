-- Migration 4: Recommendations Table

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
