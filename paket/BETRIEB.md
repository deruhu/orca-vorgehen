# Betreuung und Wissensablage

Standard ist manuelle Betreuung mit `vorgehen stand --lesen`. Die ausführende
Leitung klärt nach der Einrichtung jede Option einzeln. Im Plan nichts anlegen.
Nie eine Bindung übernehmen, Post quittieren oder Aufträge aus der Automation starten.

## Lokal freigeben

1. Zeige vor Änderungen Arbeitsort, Lauf, Zeitplan, lokale Dateien, Kosten,
   Datenzugriff und Rückbau. Für den Wecker auch Anbieter, Modell, kurze
   Meldesitzung und mögliches Aufwachen der Leitung freigeben lassen.
   Automatische Projektregeln und Start-Hooks können Anbieter mitlesen lassen.
   Bei ungeklärtem Zugriff, fehlender Isolation oder unklarem Kostenrahmen manuell bleiben.
2. Prüfe [LAST.md](LAST.md) und die Zuordnung wie im Skill. Ergänze nach Zustimmung
   in der privaten `ort.json` das Feld `betrieb`. Übernimm die ersten drei Werte
   aus der geprüften Zuordnung nach `last.bereich`, bei einfachen Ordnern
   gegebenenfalls `instance:` plus `instanceId`. Aktiviere nur Gewähltes mit `true`.
   `meldebudget` benennt das geprüfte Budget des Anbieters der Meldesitzung.
   Fehlende Optionen bleiben aus.

```json
{
  "arbeitsbereich": "IDENTITAET", "lauf": "LAUF", "generation": 1,
  "messen": false, "wecker": false, "meldebudget": "rot", "stunde": false,
  "wissen": false, "regeldatei": "ABSOLUTE REGELDATEI", "eingang": "ABSOLUTER EINGANG"
}
```

3. Starte im exakten Projektordner mit geprüftem Python ab 3.8, sicherem Orca-Suchpfad
   und Paket außerhalb des Projekts. Ersetze den Beispielnamen und die Pfade.
   Übergib Pfade als einzelne Argumente. Bei Fernziel, abweichender Zuordnung
   oder Leitungswechsel anhalten. Nur in der Vorprüfung ist die eindeutige
   Orca-Meldung `no_active_sender_terminal` bei `run-current` zulässig.
   Für `melden` und `einstieg` ist ein eigener Sitzungskontext erforderlich.
   Nach Änderungen erneut prüfen und freigeben.

```text
python3 -I -B -X utf8 "PAKET/werkzeug/betrieb.py" karten wecker --lesen
python3 -I -B -X utf8 "PAKET/werkzeug/betrieb.py" karten stunde
python3 -I -B -X utf8 "PAKET/optional/test_betrieb.py"
```

## Welche Vorprüfung passt?

Als letzten Modus genau einen der folgenden wählen. `--lesen` prüft ohne
Messung, Lagebild, Reservierung oder Post. Die Stundenrunde dabei nur auf Zuordnung.

- `messen` ruft `last.py messen` auf. Verbrauchswerte können unbekannt bleiben.
- `wecker` enthält dieselbe Messung. Plane ihn anstelle von `messen`.
  Er prüft ausschließlich `orca orchestration gate-list --run LAUF --full --json`.
  Vor Ort das Antwortformat bestätigen. Erwartet werden vollständige
  `result.gates` mit eindeutiger `id`, passender `run_id` und `status` gleich
  `pending` ohne Auflösung oder `resolved`. Andere Formen bleiben ungeklärt.
  Für Fragen die gesamte Laufpost und Antwortbezüge nach Skill prüfen.
  Ein Postausschnitt belegt keine offene Frage.
- `stunde` setzt zusätzlich `"lagebild": true` auf der obersten Ebene von
  `ort.json` voraus. Erst nach Freigabe der Ansicht setzen. Die Stundenrunde
  misst einmal und ruft `lage.py` auf. Die frische lokale Ansicht liefert
  Aufgaben, Entscheidungen und den nächsten Prüfschritt. Die Leitung liest
  `betrieb-stunde.txt` und führt den genannten Schritt selbst aus.
  Bei Kombination mit dem Wecker die Runde zeitlich versetzen.

**Für diese drei Vorprüfungen** bedeutet 1 planmäßig ohne Modell, 2 unklar
oder gesperrt. Nur 0 beim Wecker lässt eine Meldesitzung zu.
Neben `ort.json` steht je Modus der letzte Kurzbefund in `betrieb-MODUS.txt`
mit UTC-Zeit. Bei fehlendem oder altem Befund, Fehler oder Zeitüberschreitung
manuell abgleichen. Messung oder Reservierung können schon erfolgt sein.

Der Wecker reserviert neue Entscheidungen gebündelt unter exklusiver
`wecker.lock` in `wecker.jsonl` mit Zeit, Schritt und Hashes. Ein kurzer
Meldeversuch auch ohne Langzeitrate erfordert ausdrückliche Freigabe.
Unklare oder gesperrte Verbrauchsfenster von Leitung oder Meldebudget sperren ihn.
Nur die eigene ungebundene Meldesitzung führt einmal denselben Aufruf mit
`melden` aus. Dieser prüft Anlass und Budget erneut, vermerkt vor dem Senden
den Versuch und sendet per `orchestration send --to run:LAUF --type handoff`
einen festen Prüfhinweis ohne Inhalte. Nach fünf Minuten verfällt die Reservierung.
Bei Ausfall, liegen gebliebener Sperre oder unsicherem Empfang Zeitplan anhalten,
Post und Verlauf prüfen und von Hand klären. Keine automatische Wiederholung.
Nur verwaiste Sperren nach Prüfung entfernen. Journal für den Lauf behalten.

## Beispiel für die ausführende Sitzung

Lokales Schema und Hilfe für `automations create` und `edit` prüfen.
Vor Anlage nach vorhandenen Quittungen und gleichartigen Zeitplänen sehen.
Für PRUEFBEFEHL den vollständigen geprüften Aufruf ohne `--lesen` als **ein**
Argument einsetzen. Orca erwartet hier einen Befehl als Text. Absolute
Interpreter- und Paketpfade für das örtliche Befehlsformat sicher zitieren.
Wenn Arbeitsordner, Argumente oder Absender im Zeitplan ungeprüft bleiben,
nur die direkten Aufrufe verwenden. Erst nach Freigabe deaktiviert anlegen.

```text
orca automations create --name "Karten Wecker" --workspace "path:PROJEKT" --trigger "*/5 * * * *" --provider "AGENT" --fresh-session --precheck "PRUEFBEFEHL" --precheck-timeout 180 --prompt "MELDEAUFTRAG" --disabled --json
orca automations show "ID" --json
```

Für MELDEAUFTRAG den geprüften vollständigen Aufruf mit `melden` einsetzen,
mit der Anweisung „Nur diesen Aufruf genau einmal ausführen. Kein weiterer
Zugriff, keine Übernahme, keine Wiederholung.“ Für reine Messung oder
Stundenrunde denselben Aufbau mit eigenem Namen, passender Vorprüfung und
„Sofort beenden, nichts ausführen“ verwenden. Für die Stunde etwa
`--trigger "2 * * * *"`. Auch diese Zeitpläne verlangen einen Anbieter.

Quittung lokal sichern. Zeige vor Aktivierung die gespeicherte Zuordnung,
Zeit, Befehle, Anbieter und deaktivierten Zustand. Prüfe mit `--lesen` und
den Offline-Tests. **Nie „Jetzt ausführen“ oder `automations run` zur Probe.**
Beide umgehen die Vorprüfung. Nur bei bestätigter Vorschau aktivieren.

```text
orca automations edit "ID" --enabled --json
orca automations runs --id "ID" --limit 5 --json
orca automations edit "ID" --disabled --json
orca automations remove "ID" --json
```

Auch Fehler erscheinen als `skipped_precheck`. Kurzbefunde mitprüfen.
Zum Pausieren deaktivieren, über `show` bestätigen, aktive Aufrufe abgleichen
und lokale Option ausschalten. Entfernen löscht auch den Verlauf und erfordert
gesonderte Zustimmung. Nur eigene geprüfte Dateien nach Freigabe entfernen.
Gemeinsame Messungen, Ansichten und Projektunterlagen erhalten.

## Einstieg ohne Registrierung

Nur für die örtliche Leitung nach ausdrücklicher Wahl. Regeldatei und
Eingang kanonisch ohne Umleitungen auf diesem Rechner benennen.
Die Projektregel verweist nur auf den Skill. Private Pfade bleiben lokal.

```text
python3 -I -B -X utf8 "PAKET/werkzeug/betrieb.py" karten einstieg
```

Der Aufruf prüft die beiden Orte über Dateimerkmale. Er gibt bei Erfolg
einen festen Hinweis und Code 0 aus. Er liest weder Regeltext noch Eingang.
Bei Code 2 bleibt die Ablage aus. Die Leitung liest nach Freigabe selbst
nur die benannte Regeldatei und beachtet deren Ausschlüsse. Keine automatische
Weitergabe an Agenten. Im Plan nichts schreiben.

Diesen Aufruf bei jedem Einstieg per Skill wiederholen. Optional nach
gesonderter Freigabe als Argumentliste in einem bestätigten projektlokalen
Sitzungsstart-Hook nur für die Leitung nutzen. Die Orca-Status-Hooks unter
`agent hooks` bieten dafür keine Registrierung. Bei unklarer Trennung von
Leitung, Arbeitern und Automationen beim Skill bleiben. Zum Rückbau die
eigene Startregel entfernen, `wissen` ausschalten und beide Ortsangaben
aus `betrieb` entfernen. Die Ablage bleibt unangetastet.

## Stündliche Prüfrunde der Leitung

In der Projektlage öffnet **Stündliche Prüfrunde** die schreibfreie Vorschau. Auf macOS und Linux legt **Stündlich aktivieren** nach Zustimmung einen lokalen Orca-Termin zur Minute 13 an. Für den Versand öffnet sich kurz ein eigenes Terminal. Die Leitung prüft Eingänge, Ressourcen, Freigaben, Verbrauch und Reserven sowie die Warteschlange. Ihre Arbeit kann KI-Kontingent verbrauchen. Neue Aufträge oder Freigaben entstehen dadurch keine. Orca muss laufen. Bei einem schlafenden Rechner oder fehlender Leitung kann eine Runde ausfallen.

Ohne Plugin im Projektordner das zugeordnete, geprüfte Paket verwenden.

```sh
python3 -I -B -X utf8 "PAKET/werkzeug/runde.py"
python3 -I -B -X utf8 "PAKET/werkzeug/runde.py" --freigabe TOKEN
```

Bei „vorgehen stand“ Projekt und Lauf, Datenstand, nächsten Termin, letzte Meldung und letzte belegte Prüfung getrennt nennen. Der vorgeschlagene Schritt ist bei ausgeschalteter Runde `enable`, bei aktiver `pause` und bei pausierter `resume`. Die zweite Zeile erst nach einmaliger ausdrücklicher Zustimmung zur unveränderten Vorschau ausführen. Empfänger, Prüfpunkte, Termin, Terminal, Verbrauch und Pausenweg erklären. Abbruch und Wiedereinstieg ändern nichts.

Die Vorprüfung endet regulär mit Code 1, damit kein weiterer Agent startet. **Jetzt ausführen** und `automations run` überspringen diese Vorprüfung und sind ungeeignet. Ein in Orca eingereihter Hinweis belegt nur den Eingang bei Orca. Erst nach den fünf Prüfungen meldet die aktuelle Leitung Ergebnis, offene Punkte und nächsten zulässigen Schritt mit dem geprüften Aufruf `runde.py --geprueft` aus der Erinnerung. Eine bereinigte Zeile mit höchstens 500 Zeichen über die Standardeingabe geben. Fehlende Werte als unbekannt kennzeichnen. Keine privaten Daten übernehmen. Nur tatsächlich beantwortete Fragen schließen. Das Lagebild bei vorhandener Freigabe aktualisieren.

Plan und Verlauf bleiben privat in Orca und im Projektprofil unter `runde.json` und `runden/`. Die bisherige Messrunde mit Lagebild bleibt gesondert. **Pausieren** schaltet die Erinnerungen dauerhaft aus und erhält den Verlauf. Vor Versionswechsel pausieren. Nur **Fortsetzen** mit neuer Zustimmung reaktiviert denselben Plan. Andere Runden bleiben in ihrer bisherigen Verwaltung. Bei Überschneidung, unklarem Versand oder ungeklärter Übergabe mit der Leitung die Automationen und Zuordnung prüfen. Keinen weiteren Plan anlegen.
