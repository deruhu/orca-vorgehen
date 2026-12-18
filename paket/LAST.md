# Lastausgleich

Diese Anleitung gehört zur Sitzung, die den Skill ausführt. Verwende die lokal
bestätigten Befehle auf dem Rechner des Projekts. Gib die Rohantwort von
`orca account list --json` niemals in Chat, Terminal, Protokoll oder Datei aus.
Nur die Verbrauchsfenster aus `result.rateLimits` dürfen in die Rechnung einfließen.

## Lokal einrichten

Lege nach Abnahme im persönlichen Benutzerordner unter
`.orca-vorgehen/KURZNAME/ort.json` die lokale Zuordnung an. Bleibe außerhalb
aller Repos und synchronisierten Projektordner. Verwende einen privaten Ordner
dieses Rechners ohne Umleitungen. Das folgende Beispiel zeigt die Felder.
Setze die eigenen Werte aus den geprüften Antworten ein.

```json
{
  "kurzname": "karten",
  "pfad": "ABSOLUTER PROJEKTORDNER",
  "arbeitsbereich": "IDENTITAET",
  "lauf": "LAUF",
  "ziel": "Karten sortieren",
  "generation": 1,
  "leitung": "rot",
  "vertretung": "blau",
  "je_tag": 5,
  "max_vertretung": 10,
  "kurzstopp": 90,
  "reihe": "eins",
  "budgets": {
    "rot": {"anbieter": "a", "quelle": "codex", "agenten": ["codex"]},
    "blau": {"anbieter": "b", "quelle": "claude", "agenten": ["claude", "claude-agent-teams"]}
  }
}
```

- `pfad` ist der genaue Projektordner, `arbeitsbereich` der Wert
  `result.worktree.identity.key` aus `worktree current`. Fehlt er bei einem normalen Ordner,
  verwende `instance:` gefolgt von `result.worktree.instanceId`. Fehlt auch
  diese Angabe, bleibt die Zuordnung offen. Nur bei gleichem
  kanonischen Pfad und lokalem Host. `lauf`, `ziel` und `generation` entsprechen
  `id`, `objective` und `consumer_generation` aus `run-show --full`.
  Bewahre Freigaben, Proben, Rollen und Startquittungen als weitere lokale Felder auf.
- Ein Eintrag je **gemeinsamem Budget**. Kurze neutrale Kleinbuchstaben als
  Namen verwenden. `quelle` bezeichnet genau einen Schlüssel in `result.rateLimits`.
  Der Anpasser liest darunter `weekly` und `session` mit `usedPercent` und
  `resetsAt` in Millisekunden. Bei fehlender Anzeige einen eindeutigen
  Platzhalter wie `ohne-blau` einsetzen. Abweichende Fenster bis zur fachlichen
  Zuordnung als unbekannt behandeln. Keine Zuordnung anhand persönlicher Kontodaten.
- Alle Programme desselben Budgets in `agenten` bündeln, jeden Agenten nur einmal
  zählen. Gleicher Anbieter erhält dieselbe anonyme Anbieterbezeichnung, auch bei
  getrennten Budgets. Ist die Trennung ungewiss, gemeinsam behandeln. Bei nur
  einem Budget darf die Vertretung dasselbe Kürzel haben. Ohne Vertretung null.
  Nach Wechsel von Abo, Quellen oder Gruppierung eine neue `reihe` wählen.
- Vor der ersten Probe genügt die überprüfte Budgetzuordnung. Eignung für
  Projektaufträge erst nach Probe bestätigen. Nach Leitungswechsel Generation,
  Leitung und Vertretung erneut abgleichen.

## Aufrufen

Arbeite im **genauen Projektordner**. Rufe das mitgelieferte Skript über den
absoluten Paketpfad auf. Im Beispiel steht `python3` für den geprüften Interpreter
ab Python 3.8, unter Windows auch `py -3` oder `python`. Nutze `-I -B` für einen
isolierten Import ohne Bytecode-Dateien. Verwende die installierte Orca-CLI über
einen vertrauenswürdigen Suchpfad. UTF-8 für die Ausgabe wählen.
Unter Windows verwenden die Werkzeuge eine direkt aufrufbare `orca.exe`.
Bei einer reinen Stapeldatei wie `orca.cmd` bleibt der Einzelweg im Skill.
Das gilt auch für Einrichtung, Lagebild und Betreuung.

```text
python3 -I -B -X utf8 "PAKET/werkzeug/last.py" stand --geeignet rot blau
python3 -I -B -X utf8 "PAKET/werkzeug/last.py" stand --lesen --geeignet rot blau
python3 -I -B -X utf8 "PAKET/werkzeug/last.py" vergabe --geeignet rot blau --weiter rot
python3 -I -B -X utf8 "PAKET/werkzeug/last.py" vergabe --geeignet rot blau --bau rot --pflicht
python3 -I -B -X utf8 "PAKET/werkzeug/last.py" messen
```

- Plan ruft das Skript nie auf. Bei einer Leseprobe nur `stand --lesen`. Bei
  ungeprüftem Bestand entfällt der Aufruf oder erfolgt nur mit `--lesen`.
  Bei gültiger Einrichtung erfasst jeder normale Stand und jeder Vergabeversuch
  einen Punkt in `messung-REIHE.jsonl`. `messen` ist derselbe Weg für einen
  optionalen Wecker. Bei dieser Messung und beim Lagebild darf der Absender fehlen, wenn Orca dies
  ausdrücklich meldet und Projekt, Arbeitsbereich und Lauf unabhängig
  übereinstimmen. Es wird kein Zeitplan angelegt. Bei Fehlercode 2 Ergebnis
  melden, keine automatische Vergabe und keinen blinden Wiederholungsversuch.
- Nur die für den konkreten Auftrag am besten geeigneten, erlaubten Kandidaten
  nach Prüfung der Rollen aus dem Skill angeben. Reihenfolge ist die vereinbarte
  Rückfallreihenfolge. Ohne Kandidaten bleibt die Vergabe offen. `--bau` nennt bei
  Prüfungen das Budget des Baus, auch wenn dieses selbst nicht zur Wahl steht.
  `--pflicht` erzwingt Anbietertrennung. Danach bevorzugt `--weiter` belegte
  Kontinuität. Gesperrte Budgets scheiden vorher aus.
- Die Messung speichert pro Kürzel Zeit, Prozentwerte, Rücksetzungen, Gültigkeit
  und Zahl arbeitender Sitzungen dieses Budgets über alle Projekte auf diesem
  Orca-Host aus `agent list --state working`. Keine Titel oder Kennungen.
  Fremdverbrauch außerhalb dieses Hosts kann die geschätzte Rate erhöhen.
  Bei beschädigter Reihe Zustand prüfen und bei Bedarf neue Reihe beginnen.

## Rechnung und Rückfall

1. Liefert der Anbieter einen ausdrücklichen Status ungleich `ok`, bleibt
   das Budget bis zur Klärung gesperrt. Eine fehlende Anzeige ist davon
   getrennt. Ab `kurzstopp` ist das Kurzfenster gesperrt. Eine volle Woche oder weniger
   als ein freier Punkt sperrt ebenfalls. Erst nach erneuter Abfrage starten.
2. Reststunden bis zur Wochenrücksetzung aus aktueller Zeit berechnen, mindestens
   0,1. Bedarf der Leitung in Prozentpunkten ist `je_tag × Reststunden / 24`.
   Die Vertretung erhält denselben Bedarf bis `max_vertretung`. Bei gemeinsamem
   Budget beide addieren. Frei ist `max(0, 100 − genutzt − Reserve)`.
3. Im Verlauf der letzten 72 Stunden zählt je Intervall die vorherige Zahl
   arbeitender Sitzungen mal Dauer. Lücken über 15 Minuten bei Zeit und
   Verbrauch vollständig auslassen. Verbrauch ist der
   Zuwachs der genutzten Wochenpunkte. Bei sinkendem Wert oder einer um mehr
   als eine Stunde nach hinten springenden Rücksetzung zählt der neue Stand ab
   null. Fehlende Werte nicht überbrücken. Erst ab einer Sitzungsstunde und fünf
   Punkten gilt `Rate = Verbrauch / Sitzungsstunden`.
4. Bevorzuge verbleibende Kandidaten mit aktueller Wochenanzeige und gültigem
   Kurzfenster. Vergleiche `frei / Rate / Reststunden`, die gleichmäßig tragbaren
   Sitzungen. Sind alle Raten bekannt, nimm den höchsten Wert. Fehlt bei einem
   Budget die Rate, bleibt seine Tragfähigkeit unbekannt. Trägt das beste gemessene
   Budget weniger als eine Sitzung, beziehe ruhende Alternativen ein. Vergleiche
   dann die freien Punkte je Reststunde, geteilt durch die Anzahl aktiver Sitzungen
   plus eins für den neuen Auftrag. Bei größerem Spielraum zuerst einen kurzen
   freigegebenen Versuch auf dem noch ungemessenen Budget vorschlagen. Gleiches
   gilt, wenn alle Raten fehlen. Ohne Werte gilt die vereinbarte Rückfallreihenfolge.
   Manche Anbieter melden nur das Wochenfenster. Die Wochenrate bleibt nutzbar,
   die kurze Sperre ist dann ungeklärt. Vor dem Start neu prüfen. Ohne bestätigte
   Kurzfreigabe gilt ebenfalls nur der vereinbarte kleine Versuch. Bei jeder
   Unsicherheit nach dem Versuch neu messen. Bei ausgeschöpftem Spielraum pausieren.
   Fehlt eine Freigabe für diesen Rückfall, erst klären.
5. **Ohne Python** rechnet die Sitzung mit denselben Zuordnungen und derselben
   Orca-Abfrage im Speicher. Verwende eine lokale JSON-Projektion der Sitzung,
   die stdout intern auffängt und nur die vier numerischen Fensterwerte je
   freigegebenem Kürzel sowie die Gültigkeit zurückgibt. Kein Mitschnitt.
   Steht keine sichere Filterung zur Verfügung, entfällt die Abfrage und alle
   Verbrauchswerte bleiben unbekannt. Wende 1 und 2 sowie die Auswahlregeln an.
   Ohne Verlauf bleiben Rate und Tragfähigkeit unbekannt, es gilt 4. Weise
   „ohne Verlauf, nur gelesen“ aus. Dieser Weg gilt auch, wenn die CLI nicht
   sicher aus Python aufgerufen werden kann.
