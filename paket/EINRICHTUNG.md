# Vom Gespräch zum vorbereiteten Bauauftrag

Die Leitung füllt das [Interview](vorlagen/interview.json) aus dem Gespräch und dem
zugelassenen Bestand. Die Person im Projekt muss weder JSON bearbeiten noch
Orca-Kennungen kopieren. Der normale Einstieg steht in der [Liesmich](LIESMICH.md).

Die folgenden Felder dienen der Leitung als interne Arbeitshilfe. Ein Ziel kann für die erste Empfehlung schon reichen. Schlage für offene Punkte jeweils eine passende Vorgabe mit kurzem Grund vor. Für den ersten Entwurf von Anforderungen und MVP werden weder ein ausgefülltes Interview noch eine Budgetkonfiguration benötigt. Der Helfer kommt erst bei der konkreten Einrichtung zum Einsatz. Nur bestätigte Entscheidungen und zulässige Angaben an ihn übergeben.

## Projektsprache und Projektregeln

Die Leitung setzt im Interview `sprache` auf `de` oder `en`. Ohne Feld bleibt die Ausgabe deutsch. Für englische Projekte gibt es eine [englische Vorlage](vorlagen/en/interview.json). Die Gesprächssprache kann davon abweichen.

Liegt eine `AGENTS.md` in der Projektwurzel, gleicht die Leitung alle Regeln nach Abschnitt 1 des Skills mit Fundstellen und Begründung ab. Das gilt auch ohne Plugin. Die lokale Vorprüfung erkennt Textmuster und ersetzt die inhaltliche Prüfung nicht. Unterstützt wird eine reguläre UTF-8-Datei bis 1 MiB ohne Verknüpfungen und NUL-Zeichen. Die Leitung ergänzt das Interview um `regelabgleich` wie im [Beispiel](SETUP.md#record-the-rules-review). Bei fehlendem Abgleich meldet der Helfer den SHA-256-Wert der Originalbytes. Mit dem geprüften Stand vergleichen. Fehlt die Datei, entfällt das Feld.

- `sha256` enthält den Prüfwert der Regeldatei in kleinen Hexziffern.
- `behalten`, `ergaenzen` und `klaeren` sind Listen mit zusammen mindestens einem Befund. Je Eintrag eine Zeile mit höchstens 500 Zeichen, Fundstelle und Begründung ohne vertraulichen Dateitext. Bei offenen Fragen zur Einrichtung in `klaeren` gibt es keine anwendbare Vorschau.
- `offen` ist eine optionale Liste für Fragen, die erst vor späteren Arbeiten relevant werden. Die betroffene Arbeit wartet auf die Entscheidung.

Eine Zustimmung gilt für den gezeigten Umfang. Die vereinbarten Ergänzungen und zurückgestellten Fragen stehen anschließend in der Übergabe oder in `uebergabe-ergaenzung.md` mit Verweis auf die frühere Übergabe. Der Helfer lässt die Regeldatei unberührt. Bei Änderungen den Stand erneut prüfen.

## Wann der Helfer passt

Verwende `werkzeug/einrichten.py` bei einem **neuen Lauf** im genau zugeordneten lokalen
Projekt. Auch ein bestehendes Projekt mit eigenen Fachunterlagen eignet sich. Die
Leitung muss im Ziel arbeiten, ungebunden sein und den Bestand fachlich geprüft haben.
Der Helfer erkennt ein gleiches Laufziel, aber keine sinngleiche Bezeichnung.
Besteht das Vorhaben schon oder ist das unklar, zuerst die Übergabe und die private
Zuordnung nach [Abschnitt 4 des Skills](skills/entwicklung-mit-orca/SKILL.md) lesen.

Der Helfer erstellt die fehlenden Unterlagen in `koordination/`, richtet die lokale
Zuordnung unter `.orca-vorgehen/KURZNAME/` ein und legt einen neuen Orca-Lauf an.
Der erste Bauauftrag liegt danach als Entwurf vor. Rollenproben und die Anlage einer
Aufgabe im Lauf folgen getrennt. Es startet keine Sitzung. Die Betreuung bleibt
manuell. Der Helfer setzt weder Zeitpläne noch Plugin oder Wissensablage in Betrieb.

Bei eigenen Dokumentkonventionen, umfangreichen Vorgaben, abweichendem Prüfmaßstab,
ungeeigneter CLI oder ausgeschlossener lokaler Interviewkopie den Einzelweg im Skill verwenden.
Ohne gesicherte Zuordnung
bleibt es bei der lesenden Bestandsaufnahme.

## Vom Vorschlag zum ersten Bau

Die Leitung zeigt die erste Empfehlung schon im Gespräch. Nach der Zustimmung
leitet eine eigene SysEng-Sitzung die Anforderungen ab. Eine andere, unbeteiligte
Rolle prüft beide Richtungen. Stimmen die Anforderungen mit dem Wortlaut überein?
Ist jede Forderung belegt? Vor dem betroffenen Bau die Meldungen und die aktuelle
Grundlage nach [Abschnitt 5a](skills/entwicklung-mit-orca/SKILL.md) prüfen.
Im Lesemodus und beim bloßen Wiedereinstieg startet keine weitere Sitzung.

Für den Nachweis zählen die zugeordneten Dateien für Absicht und Umfang sowie
alle Einträge in `fachquellen` in `koordination/projekt.json`. Die Liste enthält
bei Übernahme einer früheren Absicht deren Original. Weitere fachliche Beilagen
relativ zur Projektdatei eintragen, auch bei einer Änderung nach der Einrichtung.
Bis zu 32 zusätzliche Dateien im Projekt sind möglich. Unterstützt sind einzelne
UTF-8-Dateien mit der Endung .md oder .txt bis je 1 MiB ohne Verknüpfungen.
Unlesbare oder unvollständige Quellen vor dem Bau klären. Der Helfer ermittelt
keine Nachweise aus frei formulierten Altberichten.

## Interview im Speicher der Sitzung

Alle Felder des Beispiels ersetzen. Die Beispielwerte sind erfunden. Der Zuschnitt
ist ein einzelnes UTF-8-Objekt, höchstens ein MiB groß. Texte außer `aussage` bleiben einzeilig.
Nur Angaben verwenden, die im Projekt und im Lauf zulässig sind.

- `kurzname` bezeichnet einen freien privaten Ordner. Er beginnt mit einem kleinen
  lateinischen Buchstaben. Danach sind bis zu 47 kleine Buchstaben, Ziffern oder
  Bindestriche erlaubt. `ansichten` und reservierte Gerätenamen bleiben frei.
- `datum` ist der Tag der Aussage im Format JJJJ-MM-TT, `quelle` nennt die Rolle
  und die Fundstelle, `aussage` enthält den belegten Wortlaut einschließlich Zeilenumbrüchen (LF). `ziel` wird zugleich
  das sichtbare Laufziel. Keine vertraulichen Inhalte aufnehmen.
- Erfasse die aktuelle Absicht unter `aussage`. Gibt es eine frühere Absicht,
  ordne das Original unter `vorhanden.absicht` zu. Dann verweist die Projektdatei automatisch
  auf die neue `koordination/absicht-ergaenzung.md`, die auf das Original verweist.
  Der Prüfwert umfasst beide. Ohne frühere Absicht entsteht wie gewohnt `absicht.md`.
  Wähle nur für die neue Handlung noch passende Unterlagen als vollständig aus.
  Bei einem vorhandenen Lauf die Ergänzung nach dem Skill abstimmen, den Helfer auslassen.
- `nutzer`, `handlung`, `soll`, `gegenprobe`, `start`, `bestand` und `aufbau`
  beschreiben die erste nutzbare Änderung. Fehlende Angaben offen benennen.
- Unter `auftrag` stehen Ausgangsfassung, Arbeitsplatz, Nachbarfunktion,
  Sicherungsziel und Berichtsort. Verwende fachliche Bezeichnungen und
  projektbezogene Orte. Fehlende Festlegungen als offen kennzeichnen und
  vor einer Zuteilung mit der Leitung klären.
- `grenzen` gelten im Projekt. `trennung` legt fest, ob für Bau und Prüfung
  verschiedene Anbieter vorgeschrieben sind. Das Ergebnis des Helfers setzt die
  Sperrgründe „falsches Verhalten, drohender Datenschaden, fehlender Pflichtumfang“ voraus.
  Nur anwenden, wenn alle vorgesehenen Schreiborte und Inhalte freigegeben sind.
- Unter `vorhanden` stehen ausschließlich bereits geprüfte, vollständige Originale.
  Erlaubt sind `einstieg`, `absicht`, `umfang`, `architektur`, `pruefung`, `uebergabe`
  und `bau`. Beispiel für zwei vorhandene Unterlagen ist
  `{"einstieg":"Lies mich.md","pruefung":"Doku/Abnahme.md"}`. Verwende normale
  UTF-8-Dateien mit Endung .md oder .txt bis ein MiB, relativ zum Projekt mit
  Schrägstrichen, ohne Links oder versteckte Ordner. Sie bleiben unverändert.
  Für jede fehlende Rolle erzeugt der Helfer einen Text nach den Projektvorlagen.
  Der erste neue Auftrag liegt in `koordination/auftraege/01-bau.md`.
  Bei eigener Einstiegsdatei einen nötigen Verweis gesondert nach dem Skill abstimmen.
- Die Werte unter `last` entsprechen [LAST.md](LAST.md). Nur geprüfte Zuordnungen
  und neutrale Budgetnamen verwenden. Sie bleiben im privaten Benutzerordner.
  `lagebild` ist nur nach ausdrücklicher Wahl wahr. Die erste Ansicht erzeugt die
  Leitung später mit [LAGE.md](LAGE.md).

## Vorschau und Bestätigung

Die Sitzung startet den Helfer im genauen Projektordner. Sie übergibt das Objekt
direkt als Standardeingabe des Prozesses, ohne Umweg über eine Projektdatei,
Befehlsargumente oder den Befehlsverlauf. Die Zeichenfolge PAKET durch den absoluten
Paketpfad ersetzen. Für den Interpreter und die lokale CLI gilt [LAST.md](LAST.md).

```text
python3 -I -B -X utf8 "PAKET/werkzeug/einrichten.py"
```

Dieser Aufruf liest nur. Die Leitung prüft die Entwürfe und nennt der Person
Schreiborte, Originale, neue Inhalte, Laufziel, Kosten, Rollen und Optionen.
Zeige auch den Ort der privaten Interviewkopie für die Fortsetzung und kläre
deren Zulässigkeit. Die Kopie enthält den bestätigten Zuschnitt einschließlich
Wortlaut und Budgetzuordnung. Die Originaldateien selbst werden dort nicht kopiert.
Bei Änderungen eine neue Vorschau erstellen. Erst nach ausdrücklicher Zustimmung
denselben Input mit dem zugehörigen Prüfwert erneut übergeben.

```text
python3 -I -B -X utf8 "PAKET/werkzeug/einrichten.py" --freigabe PRÜFWERT
```

Der Prüfwert bindet Angaben, Arbeitsort, Paketpfad, Version, Entwürfe und
Originalinhalte. Er belegt die Übereinstimmung. Die tatsächliche Zustimmung
mit Datum und Umfang hält die Leitung separat fest. Das Werkzeug legt jede neue
Datei exklusiv an. Unter Unix entstehen neue Dateien mit Rechten 0600 und
Ordner mit 0700, auch im Projekt. Bei gemeinsamer Arbeit Zugriffsrechte
gesondert abstimmen. Projektquellen stehen in `koordination/projekt.json`. Unter
dem privaten Kurznamen stehen Interview und Prüfwert in `einrichtung.json`, die Vormerkung
`laufversuch.json`, die Laufkennung in `laufbeleg.json` und nach Bestätigung
`ort.json`. Der Abgleich nutzt `run-current` und `run-show` mit Generation und Ziel.

## Nach Abschluss oder Unterbrechung

- Code 0 bedeutet erfolgreiche Vorschau, bestätigte Einrichtung oder bereits
  eingerichteten Stand. Die Meldung unterscheidet die Fälle. Bei bestätigter
  Einrichtung mit Abschnitt 5 des Skills fortfahren. Bei bestehendem Projekt
  mit `vorgehen stand` einsteigen.
- Code 2 verlangt einen Abgleich. Bei Abbruch vor dem Laufversuch lassen sich
  fehlende Dateien mit unveränderten Angaben und derselben Freigabe ergänzen.
  Schon vorhandene Dateien müssen exakt übereinstimmen. Änderungen erhalten.
- Nach einem Sitzungswechsel liest die Leitung nur die zum Projekt gehörende
  Kopie. Sie nimmt den bestätigten Kurznamen aus der Übergabe oder den
  Projektunterlagen. Kein Durchsuchen privater Ordner. Der folgende Aufruf
  benötigt keine Standardeingabe und zeigt zunächst nur die Vorschau.

  ```text
  python3 -I -B -X utf8 "PAKET/werkzeug/einrichten.py" --fortsetzen KURZNAME
  ```

  Der Prüfwert ersetzt keine Zustimmung. Nur wenn ursprüngliche Zustimmung,
  Arbeitsbereich und Inhalt belegt sind, denselben Aufruf mit
  `--freigabe PRÜFWERT` ergänzen. Andernfalls neu abstimmen. Bei fehlender
  oder beschädigter Kopie nach dem Einzelverfahren im Skill vorgehen.
- Sobald `laufversuch.json` existiert, legt der Helfer keinen weiteren Lauf an.
  Bei fehlender Bestätigung zuerst Bindung, Beleg, Laufübersicht und Übergabe
  nach Abschnitt 4 prüfen. Einen eindeutig belegten Lauf durch Vervollständigung
  der lokalen Zuordnung anschließen. Bei Zweifel nur lesen. Keine Belege löschen,
  keinen zweiten Kurznamen als Ausweg wählen.
