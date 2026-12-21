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

## Process Health

Öffne **Projektlage → Process Health** oder frage die Leitung mit `vorgehen stand`. Unter **Projektversion prüfen** siehst du die Bindung des Laufs nach einem Katalogupdate. Bei freigegebenem Lagebild erhält die Leitung bei der Einrichtung den ersten Abgleich direkt. Nach dem bestätigten Upgrade geht bei Lücken einmalig ein Auftrag an die bestehende Leitung. Beides kann KI-Kontingent verbrauchen. Automatische Folgeaufträge bleiben zunächst aus.

Die lokale Kontrolle prüft beim Öffnen, Auffrischen und Melden den Bezug zu den Fachquellen, den unabhängigen Abgleich, Fragen, Roadmap, Architektur, Qualitätsbelege, Aufgaben und Prüfrunde. Andere Änderungen erscheinen erst bei der nächsten Prüfung. Sind Folgeaufträge und Stundenrunde aktiv, kann die bestehende Erinnerung auch einen Auftrag enthalten. Eine Pause der Runde beendet die zeitgesteuerten Prüfungen. Es entsteht kein weiterer Zeitplan.

Eine gemeldete Roadmap lässt die Architektur offen, bis die Leitung unter anderem alle eingeplanten Ziele ihren Bausteinen zugeordnet hat. Änderungen an Absicht, Umfang oder weiteren zugeordneten Fachquellen machen alte Meldungen kenntlich. Die Leitung prüft die Inhalte und gleicht sie mit der tatsächlichen Arbeit ab. Ein Eingang im Postfach, eine Erledigtmeldung oder ein Stundenvermerk genügen dafür nicht.

Aus der Projektwurzel mit dem bestätigten Paket nur lesen oder regulär prüfen. Der zweite Aufruf kann bereits erlaubte Aufträge zustellen.

```sh
python3 -I -B -X utf8 "<Paket>/werkzeug/prozess.py" --lesen
python3 -I -B -X utf8 "<Paket>/werkzeug/prozess.py"
```

Vor der Wahl Projekt, Laufkürzel, zuständige Leitung, offene Befunde, möglichen KI-Verbrauch und Abschaltweg zeigen. Erst bei ausdrücklicher Zustimmung **Folgeaufträge einschalten** oder im Gespräch statt `--lesen` die Option `--ein TOKEN` mit dem Wert der Vorschau verwenden. Zum Widerruf **Folgeaufträge ausschalten** oder `--aus TOKEN` mit dem aktuellen Wert nutzen. Stand zurücklesen. Damit verfällt auch die offene Kennung. Ältere Post kann noch eintreffen. Der Zeitplan der Stundenrunde bleibt erhalten.

Ein kurzes lokales Terminal übergibt den Auftrag. Kennung, Anlass, Zeitpunkt, Zustellung, Lücken und Nachprüfung stehen in `ref`, `cause`, `since`, `receipt`, `issues` und `delivery`. Bei wartender Post gegebenenfalls dieselbe Leitungssitzung öffnen und das Postfach prüfen. Bei unklarer Übergabe oder nach einer Stunde ohne vollständige Belege die Bearbeitung dort klären. Der Helfer unterdrückt Wiederholungen für dieselben offenen Lücken. Privat liegen der aktuelle Stand in `prozess.json` und die Zuordnungen in `roadmap-basis.json` und `architektur-basis.json`. Ältere Berichte ohne Zuordnung brauchen einen Abgleich. Bei nicht freigegebenem Lagebild die vereinbarte Übergabe verwenden.

## Wecker in der stündlichen Prüfrunde

In der aktiven Prüfrunde unter **Wecker** jeden Anlass einzeln ansehen und bestätigen. Anfangs sind alle aus. Ohne Plugin liest die Leitung mit dem zugeordneten `werkzeug/runde.py` ohne Argumente den Stand. Sie nennt Lauf, bisherige Wahl, konkrete Änderung, möglichen Kontingentverbrauch und Pause. Erst nach Zustimmung mit dem frischen privaten Prüfwert genau einen Anlass umschalten, etwa mit `--wecker-mail TOKEN`. Danach die Wahl prüfen. Zum Abschalten dieselbe Vorschau und Bestätigung verwenden. Bei unklarer Rückmeldung erneut lesen. Pausieren setzt die ganze Runde aus.

Die fünf Optionen sind `idle` für Leerlauf trotz freier Aufgabe, `mail` für seit 15 Minuten ungelesene Post, `status` für neue stille Meldungen, `quota` für Reserve, Kurzstopp, Wochenverbrauch und Verbrauchstempo sowie `updates` für lokal bekannte Werkzeugstände. Die [Einstellungen und Formate](OPERATIONS.md#hourly-watch) liegen privat. Fehlende Daten bleiben unbekannt. Für Updates braucht es einen höchstens einen Tag alten lokalen Bestand. Das Plugin fragt keine Anbieter ab und installiert nichts.

Alle Hinweise erreichen die Leitung gemeinsam in der bestehenden Erinnerung zur Minute 13. Eine ungeklärte Übergabe oder ausstehende Prüfung bleibt offen. Der Wecker startet keine weitere Sitzung, keine Aufgabe und keinen Zeitplan. Die gesonderte Freigabe zur Prozesskontrolle gilt weiter. Der ältere Messweg über `betrieb.wecker` bleibt getrennt.

## Compact Hooks

Entferne die Hooks vor dem Löschen des privaten Profils. Kann der Helfer die Leitung nicht bestätigen, bleibt er still. Fehlt nach der Verdichtung eine neue Meldung, prüfe den Lauf mit **vorgehen stand**.

Bei der Kontextverdichtung fasst der Anbieter einen langen Chat zusammen. Damit die Leitung danach im richtigen Lauf bleibt, öffne **Projektlage → Process Health → Compact Hooks**. Wähle die Vorschau für **Claude Code** oder **Codex** und bestätige die Einrichtung für dieses Projekt. Wiederhole die Vorschau zum Entfernen. Die Auswahl ist je Anbieter getrennt. Installation, Update und Stundenrunde richten keine Hooks ein.

Auf macOS und Linux ergänzt das Paket für Claude Code `.claude/settings.local.json`, für Codex `.codex/hooks.json`. Es speichert eine geprüfte Paketkopie im privaten Projektprofil. Die Einträge enthalten lokale Programmpfade. Diese Einstellungsdateien vor dem Einchecken prüfen und lokale Einträge privat halten. Bestehende Einträge bleiben erhalten. Bei einer mehrdeutigen Datei oder geänderten eigenen Befehlen den Konflikt mit der Leitung klären. Der Rückbau entfernt die eigenen Einträge und den Zwischenstand. Paketkopie und ein zufälliger Wert gegen alte Bestätigungen bleiben privat.

Der Anbieter muss die lokalen Hooks zulassen und laden. Prüfe das im Projekt über die jeweilige Hook-Verwaltung. Die Vorschau zeigt nach einer Verdichtung die letzte lokale Meldung. „Zwischenstand gesichert“ belegt den Aufruf vor der Verdichtung, „Wiederaufnahme gemeldet“ die Bereitstellung des Hinweises. Die Leitung bestätigt die fachliche Prüfung separat im Gespräch.

- Bei **PreCompact** (manuell oder automatisch) sichert der Helfer lokal die Kennungen und Zustände der Aufgaben, Zuständigkeiten und offenen Entscheidungen, dazu Prüfwerte von Absicht, Übergabe und gemeldetem nächsten Schritt. Claude bekommt zusätzlich Hinweise für die Zusammenfassung. Die Leitung hält getroffene Entscheidungen und nächste Schritte laufend in den vereinbarten Originalen fest.
- Bei **SessionStart** mit Grund **compact** vergleicht die Leitung den bisherigen Stand mit den erneut abgefragten Daten. Nur für dieselbe Sitzung und höchstens zehn Minuten wird der Zwischenstand einmal ausgegeben. Ein neuer Aufruf vor der Verdichtung ersetzt den vorigen Stand. Neue Antworten, Lieferungen oder Widerrufe haben Vorrang. Unbekannte oder zu umfangreiche Listen erscheinen als `null`.
- Die Hooks lesen keine Gesprächsprotokolle, senden keine Post, vergeben keine Aufträge und ändern keine Freigaben. Bei Wechsel von Paket oder Leitung die Bindung erneut prüfen, gegebenenfalls die bisherigen Einträge entfernen und die neue Einrichtung bestätigen. Bei fehlender Anbieterunterstützung, falschem Arbeitsordner, Zeitüberschreitung oder unklarer Bindung im Leitungsgespräch **vorgehen stand** verwenden. Im Zweifel nur lesen.

Ohne Panel die Leitung um die Vorschau bitten. Im Projektstamm das zugeordnete Paket verwenden. Für Claude `--claude` einsetzen. Der erste Aufruf zeigt Einrichtung oder Rückbau. Erst nach ausdrücklicher Zustimmung zur angezeigten Aktion den Prüfwert an dieselbe Option anhängen.

```sh
python3 -I -B -X utf8 "PAKET/werkzeug/compact.py" --codex
python3 -I -B -X utf8 "PAKET/werkzeug/compact.py" --codex PRUEFWERT
```

## Arbeitsbereiche und Komponenten

Die Leitung verwendet für jede Rolle eine eigene Sitzung im bestätigten Arbeitsbereich. Während der unabhängigen Prüfung bleibt der gesicherte Stand unverändert. Prüfergebnisse liegen außerhalb der Kopie.

Im Projektordner zeigt `python3 -I -B -X utf8 "$PKG/werkzeug/arbeitsplatz.py"` den Arbeitsbereich. Nur bei technisch nötiger und erlaubter Trennung zuerst einen passenden freien Ort prüfen. Mit `--isolate Filter` für den Auftrag Filter eine passende eigene Kopie wiederverwenden oder die Neuanlage am gesicherten Stand prüfen. Nur bei genehmigter Neuanlage und passendem Ausgangsstand mit `--apply TOKEN` aus der Vorschau wiederholen.

Nach Sicherung, Übernahme und Ende der Sitzungen mit `--finish Filter` prüfen. Erst nach Abgleich von Pfad und vereinbartem Umfang mit `--apply TOKEN` aus dieser Vorschau wiederholen. Der Branch bleibt erhalten. Auch eine von Orca geöffnete Shell schützt die Kopie. Bei unklarer Zuordnung, laufender Sitzung, nicht übernommenen Änderungen oder fehlender Unterstützung für den Branch-Erhalt bleibt sie bestehen. Bei Unterbrechung die private Zuordnung in `arbeitskopie.json` mit Orca und Git abgleichen. Je Projekt verwaltet der Helfer höchstens eine eigene Kopie gleichzeitig. Frühere Kopien bleiben unberührt.

Die Leitung ordnet die Teile im [Architekturbericht](OPERATIONS.md#architecture-reports) anhand der Schnittstellen echten Komponenten zu. Jede Kennung unter `members` gehört zu höchstens einer Komponente. Abhängigkeiten ergeben sich aus `needs`. Die Pfeile führen zur benötigten Komponente. Beim Austausch einer flachen SysML-Sicht bleibt die Gruppierung im Bericht.

## Antwort auf eine Fachfrage

Bei einem aktuellen Lagebild ab 0.21.0 in der Übersicht eine Frage öffnen. Die Leitung erhält die bewusst gesendete Antwort im bestehenden Lauf über ein kurzlebiges Sendeterminal. Der Antworttext wird lokal im privaten Beleg zwischengespeichert und vor dem Versand daraus entfernt. Bei Unterbrechung kann er dort verbleiben. Das Laufpostfach erhält den Wortlaut. Keine automatische Freigabe. Bei unklarer Zustellung zuerst mit der Leitung klären. Entwürfe im Panel gehen beim Neuladen oder Projektwechsel verloren. Das Leitungsgespräch bleibt verfügbar.
