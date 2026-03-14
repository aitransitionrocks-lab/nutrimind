# Sicherheit & DSGVO – NutriMind MVP

## Rechtlicher Rahmen

NutriMind verarbeitet Gesundheitsdaten (Körpergewicht, Ernährungsbesonderheiten, Beschwerden). Diese fallen unter **DSGVO Artikel 9** ("besondere Kategorien personenbezogener Daten") und erfordern erhöhte Schutzmaßnahmen.

---

## 1. Privacy by Design (Artikel 25 DSGVO)

### Prinzip
Datenschutz ist kein nachträgliches Feature, sondern in die Architektur eingebaut.

### Umsetzung in NutriMind

| Prinzip | Implementierung |
|---|---|
| Datenminimierung | Nur Daten erheben, die für BMR/TDEE/Tracking nötig sind |
| Zweckbindung | Gesundheitsdaten nur für Ernährungs-Coaching verwenden. Mahlzeitenbilder werden an Google Gemini (primär) bzw. OpenAI (Fallback) gesendet. Wohlbefinden-Daten werden für Coaching-Reports an OpenAI gesendet. |
| Speicherbegrenzung | Daten werden bei Account-Löschung vollständig entfernt |
| Zugriffskontrolle | RLS auf DB-Ebene – jeder sieht nur eigene Daten |
| Verschlüsselung | Supabase nutzt TLS für Transport, AES-256 für Storage |

---

## 2. Explicit Consent (Einwilligung)

### Anforderung
- **Aktiver Opt-In** – Checkboxen dürfen NICHT vorab aktiviert sein
- **Informiert** – Klare Beschreibung welche Daten warum verarbeitet werden
- **Freiwillig** – Kein Zugang zu Features nur bei Zustimmung (außer bei Kern-Features)
- **Widerrufbar** – Einwilligung muss jederzeit widerrufbar sein

### Implementierung im Onboarding (Sektion 1)

```
☐ Haftungsausschluss:
  "Ich verstehe, dass NutriMind algorithmische Empfehlungen generiert
   und keine ärztliche Diagnose oder medizinische Beratung ersetzt."

☐ Datenschutz:
  "Ich stimme der Verarbeitung meiner Gesundheitsdaten gemäß der
   Datenschutzerklärung zu." [Link zur Datenschutzerklärung]
```

- Beide MÜSSEN aktiv angeklickt werden (initial: unchecked)
- "Weiter"-Button bleibt `disabled` bis beide `true`
- Consent-Status gespeichert in `users.liability_accepted` und `users.privacy_accepted`

---

## 3. Recht auf Löschung (Artikel 17 DSGVO)

### Anforderung
Bei Account-Löschung müssen ALLE personenbezogenen Daten rückstandslos entfernt werden.

### Implementierung: ON DELETE CASCADE

Alle Foreign Keys nutzen `ON DELETE CASCADE`:

```
auth.users (Löschung hier) → CASCADE auf:
  ├── users (Profildaten)
  │   ├── meals (Mahlzeiten + Nährwerte)
  │   ├── well_being (Wohlbefinden-Scores)
  │   └── recommendations (Coaching-Reports)
  └── storage.objects (Mahlzeitenfotos) ← via Trigger
```

### Implementierung: Physische Bild-Löschung

Bilder in Supabase Storage werden NICHT automatisch durch CASCADE gelöscht. Ein Database Trigger MUSS implementiert werden:

```sql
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

### Account-Löschung UI
- Einstellung im Nutzerprofil: "Konto löschen"
- Bestätigungsdialog mit Warnung ("Alle Daten werden unwiderruflich gelöscht")
- Erneute Passworteingabe als Bestätigung
- Supabase Auth `deleteUser()` → löst CASCADE auf allen Tabellen aus

---

## 4. Row Level Security (RLS)

### Prinzip
Autorisierung auf **Datenbankebene**, nicht im Applikationscode. Defense in Depth.

### Warum RLS unverzichtbar ist
- Schützt vor fehlerhaften API-Routen
- Schützt vor vergessenen Sicherheitsprüfungen im Code
- Verhindert Datenzugriff selbst bei manipulierten Client-Anfragen
- Multi-Tenant-Isolation: Nutzer A sieht NIEMALS Daten von Nutzer B

### Standard-Pattern

Jede Tabelle bekommt 4 Policies (SELECT, INSERT, UPDATE, DELETE), die auf `auth.uid() = user_id` prüfen. Siehe `data_schema.md` für vollständige SQL-Definitionen.

### Checkliste

- [ ] RLS auf `users` aktiviert
- [ ] RLS auf `meals` aktiviert
- [ ] RLS auf `well_being` aktiviert
- [ ] RLS auf `recommendations` aktiviert
- [ ] RLS auf `storage.objects` (meal-images Bucket) aktiviert
- [ ] Kein anonymer SELECT/INSERT ohne Policy möglich
- [ ] `anon` Key hat keinen Zugriff auf geschützte Daten

---

## 5. API-Key-Sicherheit

### Regel: NIEMALS im Frontend

| Key | Speicherort | Zugriff über |
|---|---|---|
| `SUPABASE_URL` | `.env.local` / Vercel Env | `NEXT_PUBLIC_` Prefix (OK) |
| `SUPABASE_ANON_KEY` | `.env.local` / Vercel Env | `NEXT_PUBLIC_` Prefix (OK, da RLS schützt) |
| `SUPABASE_SERVICE_ROLE_KEY` | Edge Function Secrets | NUR serverseitig |
| `GEMINI_API_KEY` | Edge Function Secrets | NUR serverseitig |
| `OPENAI_API_KEY` | Edge Function Secrets | NUR serverseitig |
| `EDAMAM_APP_ID` | Edge Function Secrets | NUR serverseitig |
| `EDAMAM_APP_KEY` | Edge Function Secrets | NUR serverseitig |
| `AMAZON_ASSOCIATE_TAG` | `.env.local` / Config | Kann öffentlich sein (nur Tag-ID) |

### .gitignore (Pflicht)

```
.env.local
.env*.local
supabase/.env
```

---

## 6. Input-Validierung

### Doppelte Validierung
- **Frontend**: Zod-Schemas für sofortiges User-Feedback
- **Backend/Edge Functions**: Erneute Zod-Validierung (Trust Nothing from Client)
- **Datenbank**: CHECK-Constraints und JSONB-Schema-Validierung (pg_jsonschema)

### Kritische Validierungen

| Feld | Validierung |
|---|---|
| `age` | Integer, 15-99 |
| `weight_kg` | Numeric, 30-250 |
| `height_cm` | Integer, 100-250 |
| `score` (well_being) | Integer, 1-10 |
| `primary_goals` | Array, max. 2 Elemente |
| `image_upload` | Max 5MB, nur JPEG/PNG/WebP |
| `qualitative_note` | Max 500 Zeichen, Sanitization |

---

## 7. Supplement-Disclaimer (Rechtlich)

Jede Supplement-Empfehlung MUSS mit einem Disclaimer versehen werden:

```
"Diese Empfehlung basiert auf algorithmischer Analyse und ersetzt
keine ärztliche Beratung. Nahrungsergänzungsmittel sind kein Ersatz
für eine ausgewogene Ernährung. Konsultiere bei gesundheitlichen
Beschwerden einen Arzt oder Ernährungsberater."
```

Die KI darf KEINE:
- Medizinischen Diagnosen stellen
- Heilversprechen machen
- Dosierungsanweisungen über die Standardempfehlung hinaus geben
- Interaktionen mit Medikamenten bewerten

---

## 8. Rate Limiting

Edge Functions sollten Rate Limiting implementieren:

| Endpunkt | Limit |
|---|---|
| `analyze-meal-image` | 10 Requests / Minute / User |
| `resolve-nutrients` | 20 Requests / Minute / User |
| `generate-coaching` | 2 Requests / Tag / User |

---

## 9. Audit-Trail (Post-MVP)

Für zukünftige regulatorische Anforderungen:
- Logging aller Consent-Änderungen
- Logging aller Account-Löschungen
- Logging aller Supplement-Empfehlungen mit Trigger-Bedingung
