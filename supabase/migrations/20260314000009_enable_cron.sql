-- Migration 9: pg_cron Jobs

-- Aktiviere pg_cron Extension (muss im Dashboard unter Extensions aktiviert sein)
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Job 1: Verarbeite fällige Notifications jede Minute
SELECT cron.schedule(
  'process-notifications',
  '* * * * *',
  $$SELECT process_pending_notifications()$$
);

-- Job 2: Feste Tageszeit-Reminder (stündlich prüfen)
-- Erstellt Notifications für User mit fixed_time Präferenz
SELECT cron.schedule(
  'fixed-time-reminders',
  '0 * * * *',
  $$
  INSERT INTO notifications (user_id, type, scheduled_for, delivered, read)
  SELECT
    u.id,
    'wellbeing_reminder',
    NOW(),
    true,
    false
  FROM users u
  WHERE u.tracking_trigger_preference->>'type' = 'fixed_time'
  AND (u.tracking_trigger_preference->>'time') = to_char(NOW() AT TIME ZONE 'Europe/Berlin', 'HH24:MI')
  AND NOT EXISTS (
    SELECT 1 FROM notifications n
    WHERE n.user_id = u.id
    AND n.type = 'wellbeing_reminder'
    AND n.created_at >= NOW() - interval '1 hour'
  )
  $$
);
