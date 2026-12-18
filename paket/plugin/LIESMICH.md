# Orca Engineering Workflow · Projektlage · 0.10.0

Das Plugin folgt den [Grundsätzen für Softwareentwicklung](../GRUNDSAETZE.md). Mit dem [einmalig bereitgestellten Einstieg](../EINSTIEG.md) genügt später auch ohne Seitenleiste „Arbeite nach unserem üblichen Vorgehen für die Softwareentwicklung.“

## Einmal installieren

Siehe auch die [Installation aus dem Katalog](../LIESMICH.md#mit-dem-plugin-beginnen). Die Seitenleiste heißt **Project Overview**. Bei deutscher Orca-Sprache zeigt sie **Projektlage** mit deutschen Bedienelementen. Für die lokale Installation gilt der folgende Weg.

In Orca Desktop ab 1.4.312 unter **Settings → Plugins → Install plugin → Local folder** den Pfad zum entpackten Ordner `orca-vorgehen-0.10.0` einfügen. Die Datei `orca-plugin.json` liegt direkt darin. Bei einer älteren Installation den Austausch und die zusätzlichen Rechte zuerst prüfen. Das Plugin enthält die Anleitung und die Werkzeuge. Für die automatisierte Einrichtung und das Lagebild werden Python ab 3.8 und die lokale Orca-CLI gebraucht.

## Einstieg

- **Ausprobieren** gleicht sechzehn fest vorgegebene Dateien mit den Prüfsummen im Paket ab und zeigt eine erfundene Aufgabe. Wähle **Zähler bauen** und danach **Beenden**. Die Probe braucht weder Python noch einen KI-Anbieter. Sie prüft keine Agentenverbindung. Die ausführliche [Offline-Selbstprobe](../LIESMICH.md) ist separat verfügbar.
- **Projekt einrichten** öffnet die Auswahl für die Leitung. Prüfe den Projektpfad und wähle einen eingerichteten, erlaubten Agenten. Die Liste zeigt mögliche Agenten. Auch nicht installierte Agenten erscheinen in der Liste. Ob der gewählte Agent startet, siehst du im Terminal. Erst der Startknopf beauftragt Orca, ein neues Agenten-Terminal mit dem Einrichtungsdialog zu öffnen. Wechsle dorthin. Wenn das Ziel klar ist, empfiehlt die Leitung direkt eine erste nutzbare Handlung und fragt vor dem Schreiben nach deiner Zustimmung. Erlaube das lokale Lagebild, wenn du den Projektstand hier sehen möchtest.
- **Weiterarbeiten** eignet sich auch für ein von anderen begonnenes Projekt ohne bisherige Orca-Einrichtung. Trage unter **Meine Absicht (optional)** ein, was bleiben und was sich ändern soll. Die Leitung prüft den Bestand und empfiehlt eine erste Änderung samt Gegenprobe. Ohne Eingabe ruft sie den Stand ab und aktualisiert bereits freigegebene Messungen und Ansichten.

Beide Einstiege erlauben bis zu 1.000 Zeichen. Beim Abbrechen oder Projektwechsel verwirft das Plugin die Eingabe. Erst der Startknopf übergibt den Wortlaut an den gewählten Agenten. Seine Sitzung und sein Anbieter können ihn speichern. Gib nur Inhalte ein, die du mit ihm teilen darfst. Die Auswahl gilt fünf Minuten. Der Start ist auf den aktuell ausgewählten lokalen Arbeitsbereich begrenzt. Ein bestätigter Terminalstart ist noch keine Rückmeldung des Agenten.

Mit Absicht beginnt die Sitzung lesend. Frühere Ziele bleiben mit ihrer Herkunft erhalten. Vor Änderungen prüfst du die Vorschau und entscheidest, ob du die Ergänzung oder die erstmalige Einrichtung erlaubst. Eine bestehende Leitung behält ihren Lauf. Bei einer älteren Paketfassung erst den Wechsel klären. Wenn das Agenten-Terminal bereits offen ist, arbeite dort weiter. Scheitert der Start oder bleibt seine Bestätigung aus, prüfe die offenen Terminals, bevor du es erneut versuchst.

## Projektregeln

**Weiterarbeiten** und **Projekt einrichten** prüfen lokal nur die `AGENTS.md` direkt im gewählten Projektordner. Die Vorprüfung schreibt nichts und startet keinen Agenten. Sie sucht deutsche und englische Formulierungen zu Zustimmung, SysEng, unabhängigem Anforderungsabgleich, unabhängiger Produktprüfung, Validierung, Architektur, Schreibzuständigkeiten und Übergabe. Sie zeigt je Gruppe bis zu zwölf Zeilennummern und die Anzahl weiterer Stellen. Beispiele, Ausnahmen und unbekannte Formulierungen können offen bleiben. Eine fehlende Übereinstimmung ist ein Hinweis. Sie beweist keine Lücke.

Der Worker liest eine reguläre UTF-8-Datei bis 1 MiB ohne Verknüpfungen. Das Panel erhält Kategorien und Fundstellen. Beim Start geht der Prüfwert zusammen mit der Arbeitsanweisung an den Agenten. Der Worker überträgt keinen Dateitext. Der gewählte Agent liest die Datei und kann dabei Inhalte mit seinem Anbieter teilen. Prüfe deshalb zuerst die Zugriffsrechte. Bei einer geänderten Datei starte die Vorschau neu.

Die Leitung vergleicht alle Regeln im Zusammenhang und zeigt dir eine Vorschau mit Empfehlungen. Darin kannst du Ergänzungen eingrenzen. Die einmalige Zustimmung gilt für den gezeigten Umfang. Das Original bleibt standardmäßig bestehen. Ungeklärte Widersprüche halten die betroffene Arbeit an.

Das Feld für die Absicht ist eine kurze Startnachricht. Für längere Texte kannst du eine freigegebene Projektdatei nennen oder die Absicht im Gespräch ergänzen.

## Absicht und Anforderungen

Mit **Projekt einrichten** und **Weiterarbeiten** startest du jeweils nur die Leitung. Sie organisiert die freigegebenen Rollen. Im aktuellen lokalen Lagebild siehst du den Stand.

- **SysEng offen** · Die eigene Fachsitzung muss die aktuelle Anforderung ableiten oder ihre Arbeit belegen.
- **Abgleich offen** · Eine andere Rolle vergleicht die Ableitung mit dem ursprünglichen Ziel. Sie prüft auch jede Anforderung auf ihre Herkunft.
- **Klärung nötig** oder **Abgleich nicht belegt** · Die Leitung prüft die offenen Punkte. Betroffene Bauarbeiten warten. Auch eine ältere Ansicht ohne Nachweis zeigt diesen vorsichtigen Stand.
- **Unabhängig abgeglichen** · Die passenden Abschlussmeldungen liegen vor. Jede Lieferung wird anschließend unabhängig am Produkt geprüft. Die Leitung probiert den Nutzerfall selbst aus.

Der Stand bezieht sich auf den Zeitpunkt der letzten Aktualisierung. Bei Änderungen prüft die Leitung die Unterlagen vor dem betroffenen Bau erneut. Du brauchst keine Kennungen einzutragen.

## Aufgaben und Kapazität

1. Öffne das Zielprojekt in Orca. Lass die Leitung dort das lokale Lagebild aktualisieren. Werkzeug und Plugin müssen auf demselben Rechner unter demselben Benutzer laufen.
2. Drücke **Neu laden**. Nach einer Vergabe oder Stundenrunde zuerst das Lagebild erneuern. Bei einem Stand aus der Zukunft, bei mehr als 15 Minuten Alter oder fehlenden Auftrags- oder Entscheidungsdaten bleiben Empfehlung und Vorschlag aus.
3. Wähle unter **Nächste Vergabe** eine freie, bereite Aufgabe. Bei gleichen Titeln vergleiche den Bezug in eckigen Klammern. Ohne eindeutigen Bezug bleiben diese Aufgaben gesperrt. Die Empfehlung gilt nur für die markierte Aufgabe.
4. Kopiere den Vorschlag für die Leitung. Vor dem Start Eignung und Sperren neu prüfen. Die Aufgabenauswahl vergibt keine Arbeit. Bei einem Projektwechsel verschwinden Auswahl und Entwurf.

**Kapazität** zeigt den Verbrauch der Woche und des Kurzfensters in Prozent, freie und reservierte Wochenpunkte in Pkt. Die Tragfähigkeit schätzt, wie viele Sitzungen bis zum Ende des Wochenfensters gleichzeitig laufen könnten. **Offen** bedeutet, dass ein Wert fehlt.

Das Lagebild bleibt bei Schema 1. Bei `frei: false` ist die Aufgabe gesperrt. Fehlt `frei`, zählen wie bisher Bereitschaft und fehlende Besetzung. Der optionale `bezug` besteht aus zehn kleinen Hexziffern. Bei älteren Lagebildern bleiben eindeutig benannte Aufgaben wählbar.

## Zugriff

Orca verlangt eine Freigabe. `workspace:read` erlaubt unter anderem Projekt-, Arbeitsbereichs- und Terminalmetadaten. Das Plugin prüft damit den Fokus, die lokale Zuordnung und bereits von ihm geöffnete Terminals. Neu gegenüber 0.4.0 ist `agent:launch`. Diese Orca-Berechtigung umfasst grundsätzlich auch entfernte Agenten und die Wiederaufnahme einer Sitzung. Projektlage nutzt sie nur für den gewählten lokalen Start. Die Sitzung läuft mit den Einstellungen des gewählten Agenten. Er kann Projektinhalte an seinen Anbieter übertragen und Kontingent verbrauchen. Gib den Start nur für dafür zugelassene Projekte frei. Ein `trusted-worker` läuft als eigener Node-Prozess mit den Rechten des lokalen Benutzers. Orca beschränkt seinen Dateizugriff technisch nicht auf diese Ansicht.

Der Worker bildet selbst den SHA-256-Hash der exakten Arbeitsbereichskennung und liest dazu ausschließlich die aggregierte JSON-Datei von `lage.py`. Der Worker liest außerdem fest benannte Paketdateien und für die Vorprüfung die AGENTS.md in der Projektwurzel. Er startet keine Shell-Befehle, verbindet sich selbst mit keinem Netzwerk und speichert keine dauerhaften Einstellungen. Die Startsperre erkennt nur Sitzungen, die der laufende Worker selbst geöffnet hat. Prüfe deshalb zuerst die offenen Terminals. Für die Zuordnung eines bestehenden Laufs prüft die Sitzung zusätzlich die Übergabe und die Laufübersicht. Die Seitenleiste übernimmt automatisch das helle oder dunkle Orca-Design.

## Lokal prüfen

Im Paketordner mit einer vollständigen Orca-CLI ausführen. Die Tests verwenden erfundene Daten und ein temporäres Verzeichnis.

```sh
orca plugin test . --json
orca plugin check . --json
orca plugin validate . --json
orca plugin inspect . --json
```
