# Phase 6: Notification System (Event-Driven Triggers)

## Ziel
Funktionierendes Benachrichtigungssystem, das Nutzer nach Mahlzeiten zum Wohlbefinden-Tracking auffordert – entweder ereignisbasiert (X Minuten nach Mahlzeit) oder zu einer festen Tageszeit.

## Vorbedingungen
- Phase 4-5 abgeschlossen (Mahlzeiten-Tracking + Wohlbefinden-UI funktionsfähig)
- `tracking_trigger_preference` im User-Profil gespeichert

## Aufgaben

### 6.1 Architektur-Entscheidung

Es gibt zwei Trigger-Typen mit unterschiedlicher technischer Umsetzung:

| Typ | Trigger | Implementierung |
|---|---|---|
| Event-basiert | INSERT in `meals`-Tabelle | Database Webhook → Edge Function → Delayed Notification |
| Feste Tageszeit | Täglich um konfigurierte Uhrzeit | pg_cron Job → Edge Function |

### 6.2 Event-basierter Trigger

**Ablauf:**
1. Nutzer speichert Mahlzeit → INSERT in `meals`
2. Supabase Database Webhook feuert
3. Webhook ruft Edge Function `schedule-wellbeing-reminder` auf
4. Edge Function:
   a. Lädt User-Profil (`tracking_trigger_preference`)
   b. Prüft `type === 'event_based'`
   c. Liest `minutes` (Default: 60)
   d. Plant verzögerte Benachrichtigung

**Verzögerungsmechanismus (MVP-Optionen):**

**Option A: Supabase pg_cron (einfachste)**
```sql
-- Dynamischer Einmal-Job
SELECT cron.schedule(
  'wellbeing-reminder-{meal_id}',
  NOW() + INTERVAL '{minutes} minutes',
  $$
  -- Trigger Notification Logic
  $$
);
```

**Option B: Inngest (robuster)**
```typescript
inngest.send({
  name: 'wellbeing/reminder.schedule',
  data: { userId, mealId, delayMinutes },
});

// Inngest Function
export const wellbeingReminder = inngest.createFunction(
  { id: 'wellbeing-reminder' },
  { event: 'wellbeing/reminder.schedule' },
  async ({ event, step }) => {
    await step.sleep('wait-for-digestion', `${event.data.delayMinutes}m`);
    await step.run('send-notification', async () => {
      // Notification senden
    });
  }
);
```

**Option C: Simple setTimeout in Edge Function (nur für MVP/Demo)**
- NICHT produktionsreif (Edge Functions haben Timeout-Limits)
- Nur als Fallback wenn pg_cron und Inngest nicht verfügbar

### 6.3 Fester Tageszeit-Trigger

**Ablauf:**
1. pg_cron Job läuft täglich (z.B. jede volle Stunde)
2. Query: Alle User mit `tracking_trigger_preference.type = 'fixed_time'`
3. Filter: Nur User deren konfigurierte Uhrzeit in der aktuellen Stunde liegt
4. Für jeden: Benachrichtigung senden

```sql
-- pg_cron: Jede Stunde prüfen
SELECT cron.schedule(
  'fixed-time-wellbeing-check',
  '0 * * * *',
  $$
  SELECT net.http_post(
    url := 'https://<project>.supabase.co/functions/v1/check-fixed-reminders',
    headers := '{"Authorization": "Bearer <service-role-key>"}'::jsonb
  );
  $$
);
```

### 6.4 Benachrichtigungs-Methode (MVP)

Für das MVP gibt es mehrere Optionen, sortiert nach Komplexität:

**Level 1: In-App Notification (empfohlen für MVP)**
- Eintrag in eine neue `notifications`-Tabelle
- Frontend pollt oder nutzt Supabase Realtime Subscription
- Banner/Toast im Dashboard: "Wie fühlst du dich nach deiner letzten Mahlzeit?"
- Tap → Redirect auf `/wellbeing/new?meal_id={mealId}`

```sql
CREATE TABLE notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL DEFAULT 'wellbeing_reminder',
  meal_id UUID REFERENCES meals(id) ON DELETE SET NULL,
  read BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
-- Standard RLS-Policies anwenden
```

**Level 2: Push Notifications (Post-MVP)**
- Web Push API (Service Worker)
- Erfordert Nutzer-Permission
- Komplexer, aber bessere UX bei geschlossener App

**Level 3: Email (Post-MVP)**
- Supabase Edge Function → SendGrid/Resend
- Für passive Nutzer die die App nicht täglich öffnen

### 6.5 Supabase Realtime für In-App Notifications

```typescript
// hooks/use-notifications.ts
export function useNotifications(userId: string) {
  const [notifications, setNotifications] = useState<Notification[]>([]);

  useEffect(() => {
    // Initial laden
    loadNotifications();

    // Realtime Subscription
    const channel = supabase
      .channel('notifications')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          setNotifications(prev => [payload.new as Notification, ...prev]);
          // Optional: Sound/Vibration
        }
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [userId]);

  return notifications;
}
```

### 6.6 Notification UI-Komponente

**`src/components/WellbeingReminder.tsx`:**
- Slide-in Banner oder Modal
- Text: "Wie fühlst du dich nach deinem [Mahlzeit-Name]?"
- Quick-Score: 5 Emoji-Buttons für schnelle Eingabe
- "Details eingeben" → Vollständige Wohlbefinden-Seite
- "Später" → Notification als gelesen markieren
- "Nicht mehr fragen" → Einstellungen-Link

### 6.7 Database Webhook Setup

In Supabase Dashboard:
1. Database → Webhooks → New Webhook
2. Table: `meals`
3. Events: `INSERT`
4. URL: `https://<project>.supabase.co/functions/v1/schedule-wellbeing-reminder`
5. Headers: `Authorization: Bearer <service-role-key>`

### 6.8 Edge Function: `schedule-wellbeing-reminder`

**Datei:** `supabase/functions/schedule-wellbeing-reminder/index.ts`

```typescript
// Pseudocode
export async function handler(req: Request) {
  const { record } = await req.json(); // Webhook payload
  const { user_id, id: meal_id } = record;

  // User-Präferenz laden
  const { data: user } = await supabase
    .from('users')
    .select('tracking_trigger_preference')
    .eq('id', user_id)
    .single();

  const pref = user.tracking_trigger_preference;

  if (pref.type === 'event_based') {
    const delayMinutes = pref.minutes || 60;

    // Option: Inngest oder pg_cron delay
    // Nach Ablauf: Notification in DB schreiben
    await scheduleNotification(user_id, meal_id, delayMinutes);
  }
  // fixed_time wird separat via Cron behandelt

  return new Response('OK');
}
```

## Akzeptanzkriterien
- [ ] Event-basiert: Notification erscheint X Minuten nach Mahlzeit
- [ ] Feste Zeit: Notification erscheint zur konfigurierten Tageszeit
- [ ] Notification verlinkt korrekt auf Wohlbefinden-Eingabe
- [ ] Meal-ID wird korrekt an Wohlbefinden-Eintrag übergeben
- [ ] Notifications sind per RLS geschützt (nur eigene sichtbar)
- [ ] Realtime Subscription funktioniert (sofortige Anzeige)
- [ ] "Später" markiert Notification als gelesen
- [ ] CASCADE: Notifications werden bei User-Löschung gelöscht
- [ ] Kein Spam: Max 1 Notification pro Mahlzeit

## Relevante Dokumente
- `docs/onboarding_flow.md` – Sektion 5: Tracking Setup
- `docs/system_architecture.md` – Hintergrund-Jobs
- `specs/backend.md` – Edge Function Spezifikationen
- `docs/data_schema.md` – Für neue notifications-Tabelle (RLS!)
