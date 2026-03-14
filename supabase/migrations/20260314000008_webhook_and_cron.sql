-- Migration 8: Database Trigger für Wellbeing-Reminder + pg_cron Setup

-- Trigger-Funktion: Bei INSERT in meals → Notification mit scheduled_for erstellen
CREATE OR REPLACE FUNCTION on_meal_insert_schedule_reminder()
RETURNS TRIGGER AS $$
DECLARE
  pref JSONB;
  delay_minutes INTEGER;
BEGIN
  -- User-Präferenz laden
  SELECT tracking_trigger_preference INTO pref
  FROM users WHERE id = NEW.user_id;

  -- Nur bei event_based Trigger
  IF pref IS NOT NULL AND pref->>'type' = 'event_based' THEN
    delay_minutes := COALESCE((pref->>'minutes')::integer, 60);

    INSERT INTO notifications (user_id, type, meal_id, scheduled_for, delivered, read)
    VALUES (
      NEW.user_id,
      'wellbeing_reminder',
      NEW.id,
      NOW() + (delay_minutes || ' minutes')::interval,
      false,
      false
    );
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_meal_insert_reminder
  AFTER INSERT ON meals
  FOR EACH ROW EXECUTE FUNCTION on_meal_insert_schedule_reminder();

-- Trigger-Funktion: Markiere fällige Notifications als delivered
CREATE OR REPLACE FUNCTION process_pending_notifications()
RETURNS void AS $$
BEGIN
  UPDATE notifications
  SET delivered = true
  WHERE delivered = false
  AND scheduled_for <= NOW();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
