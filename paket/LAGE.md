# Lagebild und neue Fassungen

## Lagebild erzeugen

Die Leitung prüft im aktuellen Projekt die örtliche Zuordnung gemäß [LAST.md](LAST.md).
Sie fragt bei der Einrichtung, ob die lokale Ansicht gewünscht ist, und zeigt Speicherort
und Inhalt vorab. Nur nach Freigabe setzt sie in der privaten `ort.json`
das Feld `"lagebild": true` auf der obersten Ebene. Dann führt sie im genauen Projektordner nach dem normalen Stand
und nach einer Vergabe das Werkzeug aus. Bei einer Leseprobe unterbleibt das.

```text
python3 -I -B -X utf8 "PAKET/werkzeug/lage.py"
python3 -I -B -X utf8 "PAKET/werkzeug/lage.py" --aufgabe "AUFGABE" --geeignet rot blau --bau rot --pflicht
```

Der zweite Aufruf bereitet eine unabhängige Prüfung vor. Die Sitzung setzt für
AUFGABE die bestätigte Orca-Kennung des bereiten Auftrags ein. Die Empfehlung
gilt ausschließlich für diese Aufgabe. Bei anderer Auswahl wird neu geprüft. Nur tatsächlich erlaubte,
geprüfte und gleich geeignete Rollen angeben. Alle Auswahloptionen entsprechen
[der Vergaberechnung](LAST.md). Ohne konkrete Auswahl zeigt die Ansicht die noch
erforderliche Rollenprüfung. Das Werkzeug speichert keinen zusätzlichen Messpunkt.
Es liest die aktuellen Orca-Aufgaben, aktiven Zuteilungen, offenen Entscheidungssperren
und Verbrauchsfenster des zugeordneten Laufs bzw. seiner gemeinsamen Budgets.
Fragen im Postfach prüft die Leitung beim Wiedereinstieg gesondert.

**Absicht und Anforderungen** zeigt den Stand zum Zeitpunkt der Erhebung.
Dazu vergleicht `abgleich.py` die Inhalte der [zugeordneten Fachtexte](EINRICHTUNG.md)
mit den SysEng- und Prüfmeldungen im bestätigten Lauf. Aus den Berichten fließt
nur der Status in die Ansicht ein. Der Nachweis erfordert unterschiedliche
meldende Sitzungen und ein ausdrückliches positives Urteil für dieselbe Grundlage.
Alle im Lauf erkennbaren meldenden Sitzungen abgeschlossener SysEng-Aufträge
scheiden für den Abgleich aus. Alte Klartextmeldungen liefern keinen Nachweis.
Die Leitung prüft zusätzlich die tatsächliche Unabhängigkeit und die Begründungen.
Vor dem betroffenen Bau prüft sie den Stand frisch mit `abgleich.py --bau`.
Die Prüfung liest nur und löst keine Aufträge aus. Andere Aufgaben bleiben wählbar.

Jeder offene Auftrag trägt einen kurzen Bezug. Er bleibt auch bei gleichen
Titeln unterscheidbar. Gibt jemand der Leitung einen Vorschlag aus dem Plugin,
prüft sie den Bezug im selben Projekt erneut.

```text
python3 -I -B -X utf8 "PAKET/werkzeug/lage.py" --aufloesen BEZUG
```

Dieser Aufruf liest nur und liefert bei eindeutiger, weiterhin freier Aufgabe
deren Orca-Kennung an die Sitzung. Die Leitung prüft Aufgabe, Inhalt, Entscheidungen
und Kosten anschließend wie im Skill. Eine geänderte Besetzung oder eine unvollständige
Liste kann die Auswahl sperren. Die Liste der Zuteilungen wird seitenweise gelesen.
Ein älter als 15 Minuten datierter Stand oder eine Zeit in der Zukunft blendet
die Empfehlung im Browser und im Plugin aus. Im Browser erfordert die Empfehlung
aktiviertes JavaScript. Keine Netzverbindung erforderlich.

Bei fehlender Zustimmung, unklarer Zuordnung oder einem Fehler entsteht kein
bestätigter neuer Stand. Die letzte Datei kann weiterhin sichtbar sein. In diesem
Fall den alten Stand nicht für eine Zuteilung verwenden. Zum Abschalten die
Stundenrunde und die Seitenleiste deaktivieren, `lagebild` auf `false` setzen
und die beiden lokalen Dateien nach Prüfung auf Wunsch entfernen.

Die Sitzung nennt den ausgegebenen HTML-Pfad. Er lässt sich lokal im Browser öffnen.
Unter `.orca-vorgehen/ansichten/` im persönlichen Benutzerordner stehen eine HTML-Datei
und die entsprechenden JSON-Daten je Arbeitsbereich. Der Dateiname ist der SHA-256-Wert
der Orca-Plugin-Kennung. Beide Dateien enthalten den Projektnamen, kurze Auftrags- und
Entscheidungstexte, Rollen, Auslastung und Empfehlung. Halte den Ordner privat.
Verwende neutrale Titel und Fragen ohne persönliche Daten oder Zugangsdaten.
Beim Wechsel eines Laufs am selben Ort zuerst die Ansicht erneuern.
Vor einer Weitergabe die angezeigten Daten überprüfen. Keine automatische Veröffentlichung.

## Seitenleiste einschalten

Bei `sprache: en` in der Projektzuordnung ist die HTML-Ansicht englisch. Bei `de` und bei fehlender Angabe bleibt sie deutsch. Die JSON-Datei enthält zusätzlich `sprache`, `empfehlung_en`, `hinweise_en` und je Budget `sperre_en`. Die Seitenleiste wählt die Fassung nach der Orca-Sprache. In älteren Ansichten können die vorhandenen deutschen Meldungen stehen bleiben. Titel und Fragen bleiben im Wortlaut.

Für den einfachen Einstieg direkt [Projektlage installieren](plugin/LIESMICH.md). Bereits in Projektlage gestartete Sitzungen überspringen die Installation. Bei Einrichtung per CLI zeigt die Leitung vor der Installation das Ergebnis von
`orca plugin inspect "PAKET" --json` und die [Rechte des Plugins](plugin/LIESMICH.md).
Die angeforderten Orca-Berechtigungen umfassen `workspace:read` und `agent:launch`. Der lokale Hintergrundprozess
läuft mit den Dateirechten des Benutzers. Unterstützt wird die gemeinsame lokale Nutzung
von Werkzeug und Plugin auf demselben Rechner. Ohne eindeutige Fokuskennung kann das
Panel leer bleiben. Dann die HTML-Datei verwenden.

Nur auf Wunsch und nach Prüfung der konkreten Rechte den entpackten Ordner über
`orca plugin install "PAKET" --json` installieren. Die Freigabe in Orca bleibt
bei der verantwortlichen Person. Keine bestehende Installation ungefragt ersetzen.
Danach im Projekt die rechte Seitenleiste **Project Overview** (Projektlage) öffnen, bei Bedarf
**Neu laden** wählen und eine bereite Aufgabe auswählen. Die Leitung erhält den
Vorschlag erst, wenn die Person ihn übergibt. Neu laden liest die letzte lokale
Datei. Den Stand aktualisiert die Leitung oder die optionale Stundenrunde.

## Fassungen vergleichen

Nur bei ausdrücklich gewähltem, lokal synchronisiertem Ordner den Pfad als
`aktualisierungen` in der privaten `ort.json` hinterlegen. Die Leitung kann mit der
eingesetzten Fassung nach einem normalen Stand oder auf Zuruf lesend vergleichen.

```text
python3 -I -B -X utf8 "PAKET/werkzeug/fassungen.py" "LOKALER SYNCHRONISATIONSORDNER"
```

Das Werkzeug erkennt `orca-vorgehen-X.Y.Z.zip` im Ordner oder eine Ebene darunter.
Es vergleicht Versionsnummern als Zahlen, prüft die enthaltenen Prüfsummen und zeigt
neue, geänderte und entfallene Dateien sowie Abweichungen an bekannten lokalen Dateien.
Die Quelle muss zusätzlich vertrauenswürdig sein. Eine passende Prüfsumme innerhalb
eines Archivs allein belegt dessen Herkunft nicht. Archive aus unklarer Quelle,
mehrere Exemplare der neuesten Version und lokale Konflikte vorab klären.
Mehrere Exemplare der neuesten Fassung ergeben Code 2.

Zeige die betroffenen Schritte und biete die Übernahme an. Erst nach Zustimmung
zwischen Aufträgen in einen **neuen** Ordner entpacken. Keine alten oder zusätzlichen
Dateien überschreiben. Paketpfad, Version in `koordination/projekt.json`, optionale
Skill-Kopie und Aufrufpfade freigegebener Zeitpläne gemeinsam prüfen und nachführen.
Bei einem Wechsel von einer Fassung ohne `fachquellen` alle ergänzenden Fachtexte
in der Vorschau aufführen und die Liste nach Zustimmung hinzufügen. Sind Absicht
und Umfang vollständig, genügt eine leere Liste. Einen bisherigen manuellen Abgleich
an den Originalen nach Abschnitt 5a prüfen. Alte Berichte bleiben erhalten.
Pausiere dazu betroffene Zeitpläne nach Absprache. Achte auf Änderungen der Formate
und der Plugin-Rechte. Bestehende Projektentscheidungen, Lauf und Messreihe erhalten.
Mit `vorgehen stand --lesen` gegenprüfen. Bei Fehler die vorherigen Pfade und
Versionsangaben wiederherstellen und die abweichenden Stellen benennen.

Für den [zentralen Einstieg](EINSTIEG.md) die neue Fassung gesondert mit Vorschau bereitstellen. Die Agenten verwenden denselben Startverweis. Dieser Wechsel lässt bestehende Projektbindungen und die installierte Seitenleiste unverändert.

## Fachfragen und Versionswechsel

Bei freigegebener Ansicht meldet die Leitung die tatsächlich gestellten Fragen mit `lage.py --fragen` im Projektordner. Die Eingabe erfolgt als UTF-8-JSON auf der Standardeingabe. Beispiel für zwei Fragen und einen Teilabschluss in zwei getrennten Aufrufen.

```text
{"offen":[{"id":"E1","frage":"Welche Leihfrist gilt?"},{"id":"E2","frage":"Verlängerung erlauben?"}],"danach":"Unabhängiger Abgleich durch Codex"}
{"erledigt":["E2"]}
```

Die erste Form ergänzt oder aktualisiert anhand der Kennung. Sie ersetzt den Folgeschritt, auch wenn dieser unbekannt und daher leer ist. Die zweite schließt nur die genannten Punkte. Die Leitung prüft jeweils den Erfolg. Der private Stand in `fachfragen.json` gehört zu Projekt, Arbeitsbereich und Lauf. In der Ansicht bedeutet ein fehlendes oder leeres Feld `fachfragen` mit Wert `null` unbekannt. Die Liste `entscheidungen` zählt ausschließlich formale Orca-Sperren. Bei veraltetem Stand keine Entwarnung geben. Beim lesenden Abruf nichts melden.

Im laufenden Projekt zeigt **Projektversion prüfen** die Vorschau an. Ohne Plugin nutzt die Leitung [denselben Helfer](OPERATIONS.md#switch-a-running-project) aus der geprüften Zielfassung und erklärt die Vorschau in der Gesprächssprache. Genau eine Zustimmung gilt für den gezeigten Wechsel. Lauf und Freigabeumfang bleiben erhalten.

## Roadmap

Die Leitung meldet die vollständige Roadmap über `lage.py --roadmap` und liest sie mit `--roadmap-lesen`. Beide Wege prüfen die Projektbindung und die Zustimmung zum Lagebild. Der letzte Bericht bleibt beim normalen Auffrischen erhalten. Übernimm ausschließlich belegte Angaben und vergleiche den Bericht beim Wiedereinstieg mit der Übergabe. Maßgeblich sind die [Felder und das Beispiel](OPERATIONS.md#roadmap-reports). Ein leeres Zielverzeichnis belegt keine Erfüllung. Ohne Lagebild führt die Leitung die Roadmap in der Übergabe.

## Unabhängige Arbeit und Belege

Die Leitung ordnet bei Bedarf eine freigegebene Zusatzquelle aus `fachquellen` in `koordination/projekt.json` mit `"fachbereiche":{"frist.md":["A3"]}` zu. Vor der ersten Änderung die Zuordnung im Architekturbericht sichern. Ändert sich die Leihfrist, warten A3 und alle davon abhängigen Teile. Absicht, Umfang und Quellen ohne Zuordnung gelten gemeinsam. Dieselbe Fragenkennung nur für denselben Geltungsbereich verwenden. Bei neuem Wortlaut die Empfehlung prüfen. Bei anderer Reichweite eine neue Kennung und aktualisierte Zuordnung verwenden. Ungeklärte Zuordnungen geben keine Arbeit frei. Für belegbar unabhängige Aufgaben prüft die Leitung unmittelbar vor dem Bau `abgleich.py --bau --teil BEZUG` mit dem zehnstelligen Auftragsbezug. Ein neuer Architekturbericht hält betroffene und zusätzlich veränderte Teile weiter zurück. Nach erfolgreichem Abgleich die Architektur erneut melden. Bis dahin gilt der frühere positive Abgleich nur für nachweislich unabhängige Aufgaben. [Details](OPERATIONS.md#scoped-changes)

**Nur gemeldet** bedeutet, dass der passende lokale Beleg fehlt. Für **Lokal belegt** die gesicherte Fassung als `koordination/belege/HASH/stand` und die [Prüfbelege](OPERATIONS.md#local-build-records) im selben Ordner ablegen. HASH ist die SHA-256-Prüfsumme der unveränderten, UTF-8-kodierten Fassungskennung. Bau, unabhängige Prüfung und Leitung halten getrennt Rolle, Handlung, Ergebnis, Fundstelle und Prüfsumme der gesicherten Datei fest. Korrekturen bekommen eine neue Kennung mit Nachprüfung. Die Leitung prüft die Originale und bedient die Fassung selbst. Die Dateien allein beweisen weder die Identität des Verfassers noch die tatsächliche Bedienung. Eine persönliche Abnahme wird nur bei ausdrücklicher Entscheidung vermerkt. Sie sperrt nur, wenn das vorher vereinbart war. Nach einem Wechsel bleiben ältere Meldungen erhalten. Fehlende Belege anhand der Originale ergänzen und die Ansicht auffrischen.
