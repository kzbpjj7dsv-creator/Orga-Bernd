# Bernd – Uni-Planer (Web-App)

Persönliche Web-App für Studium, Dienste und Arbeitsphasen – mit Bernd, dem Pinguin.
Läuft im Browser auf iPhone und Windows-Laptop; die Daten liegen in Supabase (Region Frankfurt).

## Etappe 1 (dieser Stand)
- Login (E-Mail + Passwort)
- Studium: alle Module aus dem Studienverlaufsplan (Schwerpunkt Pädagogik), CP, Notenschnitt nach BPO-Gewichten
- Aufgaben mit Teilschritten, Format-Check nach Leitfaden, Abgaben im Kalender
- Kalender (Woche/Monat) mit Dienstvorlagen und automatischer Ruhezeit
- To-do-Listen: Studium, Arbeit, Praxisanleiter, Privat, DLRG
- Arbeitsphase-Timer im eigenen Rhythmus
- Bernd mit Stimmungen, Nachtmodus, Einstellungen

## Etappe 2
- Bernd plant Arbeitsphasen selbst (Lücken, Ruhezeiten, Präsenztage, Tagesmaximum, Dringlichkeit)
- Finanzen (Monat/Jahr, Kreisdiagramm, Fixkosten, Einnahmen nach Quelle)
- Stipendium (Ausgaben, Erstattungen, Bescheide-Ordner) und Steuern (Jahresübersicht, CSV-Export)
- Nachschlagen (PDF-Ablage, Inhaltsverzeichnis RD SH, Suche, Favoriten)
- Urlaube (To-dos, Packliste, Wetter via Open-Meteo)
- Dozierende mit Kleiderschrank, Bernd & Outfits, Brainstorming mit PICO/ECLIPSE (inkl. Claude-Übernahme)

## Etappe 3
- Einkaufsliste (Lidl, Aldi, Rewe, Drogeriemarkt), Dienst-Packliste, Zertifikate mit Ablauf-Erinnerung
- Praxisanleiter (Azubis, Anleitungen, Fortbildungsstunden), Erste-Hilfe-Kurse mit Honorar, Karteikarten, Wochenrückblick
- Kontakte & Karte: rosa Deutschlandkarte mit Männchen (RTW, DLRG, Feuerwehr …), Adressbuch, Geburtstage mit dem Kalender verknüpft
- Push-Benachrichtigungen, privater Kalender-Feed (iCal), Geschenkideen, Desktop-/iPad-Ansicht

## Einrichtung
1. `supabase/schema.sql` einmal im Supabase SQL Editor ausführen.
2. Supabase → Authentication → URL Configuration → **Site URL**: `https://kzbpjj7dsv-creator.github.io/Orga-Bernd/`
3. GitHub → Repository → Settings → Pages → Source: **Deploy from a branch**, Branch `main`, Ordner `/ (root)`.
4. Für den Timer im Hintergrund: `supabase/timer.sql` einmal ausführen (Tabelle `timer_pushes` + Minuten-Takt).
5. Für Kontakte & Karte: `supabase/kontakte.sql` einmal ausführen (Tabelle `contacts`).
6. Auf dem iPhone die Adresse in **Safari** öffnen → Teilen → **Zum Home-Bildschirm**.

`config.js` enthält nur die Projekt-URL und den *publishable key* (öffentlich gedacht). Niemals den secret/service_role key eintragen.
