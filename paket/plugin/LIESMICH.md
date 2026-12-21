# Orca Engineering Workflow · Projektlage · 0.21.0

Das Plugin folgt den [Grundsätzen für Softwareentwicklung](../GRUNDSAETZE.md). Mit dem [einmalig bereitgestellten Einstieg](../EINSTIEG.md) genügt später auch ohne Seitenleiste „Arbeite nach unserem üblichen Vorgehen für die Softwareentwicklung.“

## Process Health

Öffne **Process Health**. Du siehst, welche Berichte fehlen oder veraltet sind und wer als Nächstes handelt. Mit freigegebenem Lagebild erhält die Leitung beim bestätigten Upgrade bei Bedarf einen einmaligen Auftrag. Über **Folgeaufträge einschalten** kann sie weitere Aufträge erhalten. Das kann KI-Kontingent verbrauchen. Du kannst sie hier jederzeit wieder ausschalten. Die Stundenrunde bleibt separat steuerbar. [So funktioniert die Kontrolle](../BETRIEB.md#process-health)

## Architektur

Die **Architektur** öffnet mit den logischen Komponenten. Ein Pfeil führt zur benötigten Komponente. Öffne eine Komponente und wähle dann einen Teil für Schnittstellen, Änderungsfolgen und Prüfbelege. Der Wechsel zwischen Funktion, Logik und Technik behält die Auswahl. „Alle Teile“ führt zurück. Bei älteren Modellen ohne Gruppen öffnest du Teile direkt. Mit **Weiterarbeiten** kann die Leitung die Zuordnung anhand des Projekts ergänzen.

Die **Roadmap** zeigt zuerst die erreichten Ziele, die aktuelle und die nächste nutzbare Fassung. Öffne eine Etappe für ihre Prüfungen oder ein Ziel für die ausstehenden Ergebnisse. Offene Fragen und Schalter findest du in der Übersicht.

Die Rollen arbeiten grundsätzlich in getrennten Sitzungen im selben Arbeitsbereich. Die Leitung prüft vor jeder technisch notwendigen Ausnahme die Wiederverwendung und bewahrt frühere Kopien und Branches.

Mit **Weiterarbeiten** gleicht die Leitung das Modell im freigegebenen Lagebild ab. Lade die Ansicht nach ihrer Antwort neu. Der optionale [SysML-v2-Austausch](../OPERATIONS.md#local-sysml-v2-exchange) umfasst flache Bausteine und Abhängigkeiten. Der Tab funktioniert ohne Zusatzinstallation.

## Stündliche Prüfrunde

Wähle im laufenden Projekt **Stündliche Prüfrunde** und prüfe Projekt und Lauf. **Stündlich aktivieren** erinnert die aktuelle Leitung jede Stunde zur Minute 13. Sie prüft Eingänge, Ressourcen, Freigaben, Kontingente und Warteschlange. Dabei kann KI-Kontingent anfallen. Im selben Dialog siehst du das letzte belegte Ergebnis und kannst die Runde dauerhaft pausieren und bewusst fortsetzen. Vor einem Wechsel der Projektversion die Runde pausieren.

## Einmal installieren

Siehe auch die [Installation aus dem Katalog](../LIESMICH.md#mit-dem-plugin-beginnen). Die Seitenleiste heißt **Project Overview**. Bei deutscher Orca-Sprache zeigt sie **Projektlage** mit deutschen Bedienelementen. Für die lokale Installation gilt der folgende Weg.

In Orca Desktop ab 1.4.312 unter **Settings → Plugins → Install plugin → Local folder** den Pfad zum entpackten Ordner `orca-vorgehen-0.21.0` einfügen. Die Datei `orca-plugin.json` liegt direkt darin. Bei einer älteren Installation den Austausch und die zusätzlichen Rechte zuerst prüfen. Das Plugin enthält die Anleitung und die Werkzeuge. Für die automatisierte Einrichtung und das Lagebild werden Python ab 3.8 und die lokale Orca-CLI gebraucht.

## Laufendes Projekt

Aktualisiere zuerst das Plugin. Öffne im Projekt **Project Overview → Projektversion prüfen**. Prüfe zwischen zwei Arbeitsschritten den angezeigten Lauf und die Fassungen und wähle einmal **Jetzt wechseln**. Arbeite im selben Gespräch weiter. Über denselben Knopf kommst du zur vorherigen Fassung zurück. Für den Wechsel braucht das Plugin lokales Python und Orca. Fehlt das alte Paket, kündigt die Vorschau den einmaligen Download von GitHub für den Rückweg an.

Öffne unter **Offene Fragen** eine Frage. Du siehst die Empfehlung und die bekannten Folgen für die Arbeit. Gib deine Antwort ein und wähle **Antwort an die Leitung senden**. Bis die Leitung sie geklärt hat, bleibt die Frage offen. Zurückgehen sendet nichts. Bei älteren Berichten oder unklarer Zustellung nutze das laufende Leitungsgespräch. Eine Orca-Sperre hat ihren eigenen Entscheidungsweg. Den unabhängigen Abgleich übernimmt eine andere Rolle. Die offene Seitenleiste liest im Ruhezustand alle 30 Sekunden die lokale Ansicht. Sie durchsucht keine Chats.

## Einstieg

- **Ausprobieren** gleicht die fest vorgegebene Dateien mit den Prüfsummen im Paket ab und zeigt eine erfundene Aufgabe. Wähle **Zähler bauen** und danach **Beenden**. Die Probe braucht weder Python noch einen KI-Anbieter. Sie prüft keine Agentenverbindung. Die ausführliche [Offline-Selbstprobe](../LIESMICH.md) ist separat verfügbar.
- **Projekt einrichten** öffnet die Auswahl für die Leitung. Prüfe den Projektpfad und wähle einen eingerichteten, erlaubten Agenten. Die Liste zeigt mögliche Agenten. Auch nicht installierte Agenten erscheinen in der Liste. Erst der Startknopf beauftragt Orca, eine Sitzung zu öffnen. Wenn das Ziel klar ist, empfiehlt die Leitung direkt eine erste nutzbare Handlung und fragt vor dem Schreiben nach deiner Zustimmung. Erlaube das lokale Lagebild, wenn du den Projektstand hier sehen möchtest.
- **Weiterarbeiten** eignet sich auch für ein von anderen begonnenes Projekt ohne bisherige Orca-Einrichtung. Trage unter **Meine Absicht (optional)** ein, was bleiben und was sich ändern soll. Die Leitung prüft den Bestand und empfiehlt eine erste Änderung samt Gegenprobe. Ohne Eingabe ruft sie den Stand ab und aktualisiert bereits freigegebene Messungen und Ansichten.

Beide Einstiege erlauben bis zu 10.000 Zeichen. Beim Abbrechen oder Projektwechsel verwirft das Plugin die Eingabe. Erst der Startknopf übergibt den Wortlaut an den gewählten Agenten. Seine Sitzung und sein Anbieter können ihn speichern. Gib nur Inhalte ein, die du mit ihm teilen darfst. Die Auswahl gilt fünf Minuten. Der Start ist auf den aktuell ausgewählten lokalen Arbeitsbereich begrenzt. Ein bestätigter Terminalstart ist noch keine Rückmeldung des Agenten.

Mit Absicht beginnt die Sitzung lesend. Frühere Ziele bleiben mit ihrer Herkunft erhalten. Vor Änderungen prüfst du die Vorschau und entscheidest, ob du die Ergänzung oder die erstmalige Einrichtung erlaubst. Eine bestehende Leitung behält ihren Lauf. Bei einer älteren Paketfassung erst den Wechsel klären. Ist die Leitung schon aktiv, arbeite in deren Sitzung weiter.

## Chat oder Terminal

Wähle Claude Code oder Codex. Unter **Starten als** ist **Chat** voreingestellt. Das Plugin fordert den Chat im gewählten lokalen Projekt an und prüft, ob Orca den Auftrag im Chat gespeichert hat. Die Antwort des Agenten steht erst im Chat. Andere Agenten starten im Terminal.

- **Chat nicht verfügbar** · Öffne einen Chat für den Agenten direkt in Orca. Prüfe, ob Orca die Chat-Laufzeit installieren möchte oder eine Anmeldung erwartet.
- **Terminal geöffnet** · Das Terminal ist bei beiden Agenten wählbar. Auch Orca selbst kann beim Start auf das Terminal ausweichen. Prüfe, ob Claude oder Codex auf eine Bestätigung wartet. Steht der Auftrag schon in der Eingabe, prüfe ihn und sende ihn einmal ab.
- **Auftrag fehlt** · Prüfe zuerst die vorhandenen Chats und Terminals. Wähle **Auftrag zum Kopieren anzeigen**. Prüfe den Projektpfad und füge den vollständigen Text einmal ins leere Eingabefeld des Agenten im selben Projekt ein. Niemals in eine Shell einfügen. Die Anzeige allein startet und sendet nichts. Sie funktioniert auch vor dem Start für einen bereits geöffneten Chat. Die Vorschau gilt fünf Minuten. Bei Projektwechsel oder Neuladen wird die Eingabe verworfen.

Die Plugin-Schnittstelle in Orca 1.4.312 öffnet ein Terminal. Für **Chat** verwendet der Worker deshalb die lokale Orca-CLI der Desktop-App unter macOS oder Linux. Er prüft Kennung und Pfad und fordert mit `agent launch --surface chat --focus` einen Chat an. Auch bei **Terminal** verwendet das Plugin diesen Weg mit `--surface terminal`, sobald der gesamte Auftrag einschließlich Anweisungen mehr als 4.096 UTF-16-Einheiten umfasst. Dabei kann der Auftrag als Argument in der lokalen Prozessliste sichtbar sein. Für sensible Inhalte nutze die manuelle Übergabe und prüfe die Freigabe für den Anbieter. Ohne unterstützte CLI, auch unter Windows, verwende für lange Aufträge die manuelle Übergabe. Kürzere Aufträge funktionieren auch direkt über **Terminal**. Es gibt keinen automatischen zweiten Versuch. Die Startsperre für bestätigte Chats gilt fünf Minuten und erkennt manuell geöffnete Sitzungen nicht.

## Selbständig weiterarbeiten

Schalte **Selbständig weiterarbeiten** in der Projektlage ein. Die bisherige Leitung bekommt direkt den Auftrag, im vereinbarten Rahmen weiterzumachen. Sie prüft auch offene Fragen einzeln und dokumentiert eigene Entscheidungen mit Begründung. Sie kann etwa die Reihenfolge der Suchergebnisse wählen. Wenn eine Fehlentscheidung gravierende Folgen haben kann oder nur mühsam rückgängig zu machen ist, fragt sie dich mit einer Empfehlung. Dasselbe gilt für deine Vorbehalte. Unabhängige Arbeit geht weiter.

Die Wahl ist anfangs aus und wird lokal je Lauf gespeichert. Ausschalten gilt ab dem nächsten Schritt. Laufende Arbeit, Freigaben, Qualitätsprüfungen, Abnahme und Zeitpläne bleiben erhalten. Für den Schalter brauchst du die Projektfassung 0.15.0 oder neuer. Bei Bedarf **Projektversion prüfen** wählen. Beim Rückweg zu älteren Fassungen ruht die Wahl, bei erneuter Rückkehr gilt sie wieder.

Beim Umschalten kann kurz ein Absenderterminal erscheinen und die Bearbeitung kann KI-Kontingent verbrauchen. Gespeichert, im Postfach und zugestellt sind verschiedene Zustände. Die Antwort steht im bisherigen Gespräch. Bleibt sie aus, öffne es und bitte die Leitung, die Post und den Schalter zu prüfen. Du kannst im selben Gespräch auch „Selbständiges Weiterarbeiten einschalten“ oder „… ausschalten“ sagen. Danach zeigt **Neu laden** die aktuelle Wahl.

## Weiterarbeiten per Klick

Klicke im eingerichteten Projekt auf **Weiterarbeiten**. Die bisherige Leitung meldet im selben Gespräch Aufträge, Entscheidungen, Prüfrunde und nächste Schritte. Sie aktualisiert Roadmap und Prüfstand im freigegebenen Lagebild. Der Klick startet keinen Agenten und ändert weder Lauf noch Zeitplan oder Version. Ein neues Ziel gibst du über **Eigene Absicht oder neue Sitzung** mit.

Unter macOS und Linux prüft das Plugin mit lokalem Python und Orca Arbeitsbereich, Paket, Lauf und Zuständigkeit. Ein kurzes Terminal kann die feste Anfrage an das Laufpostfach senden. Die Antwort kann KI-Kontingent verbrauchen. Über **Zustellung prüfen** lässt sich der Eingang ohne Neuversand prüfen. Ein privater Beleg in `weiter.json` schützt eine Minute vor Doppelversand und darüber hinaus bei nachweislich wartender Post. **Neu laden** sendet nie erneut.

- **Im Laufpostfach** bedeutet, dass die Zustellung noch offen ist. Öffne bei Bedarf auch nach einem Neustart das bisherige Gespräch und lass die Leitung die Post prüfen.
- **Zugestellt** bestätigt den Eingang. Erst die Antwort zeigt den geprüften Stand.
- Bei unklarer Zustellung prüfe zuerst das bisherige Gespräch. Übergib den angebotenen Text nur bei Bedarf einmal dort. Nur bei verlorener Sitzung eine neue zur Leseprüfung öffnen. Die Übernahme erfordert eine geklärte Übergabe.

Eine geprüfte 0.13.0 am zugeordneten Ort genügt. Bei älterer oder fehlender Fassung nutze **Projektversion prüfen**. Ohne lokales Python oder unterstützte Orca-CLI steht der Text zum Kopieren bereit.

## Projektunterlagen gefunden

Klicke auf **Weiterarbeiten**. Die Leitung prüft den bisherigen Lauf und erstellt bei Freigabe das lokale Lagebild. Die Ansicht aktualisiert sich im Leerlauf selbst. Du brauchst keine zweite Einrichtung.

Wenn das Lagebild fehlt, prüft das Plugin im ausgewählten lokalen Arbeitsbereich, ob `koordination/projekt.json` als reguläre Datei vorhanden ist. Es liest dabei keinen Dateiinhalt. Die Datei allein belegt keinen Lauf. Ein gültiges Lagebild hat Vorrang.

## Projektregeln

Das Startformular prüft lokal nur die `AGENTS.md` direkt im gewählten Projektordner. Die Vorprüfung schreibt nichts und startet keinen Agenten. Sie sucht deutsche und englische Formulierungen zu Zustimmung, SysEng, unabhängigem Anforderungsabgleich, unabhängiger Produktprüfung, Validierung, Architektur, Schreibzuständigkeiten und Übergabe. Sie zeigt je Gruppe bis zu zwölf Zeilennummern und die Anzahl weiterer Stellen. Beispiele, Ausnahmen und unbekannte Formulierungen können offen bleiben. Eine fehlende Übereinstimmung ist ein Hinweis. Sie beweist keine Lücke.

Der Worker liest eine reguläre UTF-8-Datei bis 1 MiB ohne Verknüpfungen. Das Panel erhält Kategorien und Fundstellen. Beim Start geht der Prüfwert zusammen mit der Arbeitsanweisung an den Agenten. Der Worker überträgt keinen Dateitext. Der gewählte Agent liest die Datei und kann dabei Inhalte mit seinem Anbieter teilen. Prüfe deshalb zuerst die Zugriffsrechte. Bei einer geänderten Datei starte die Vorschau neu.

Die Leitung vergleicht alle Regeln im Zusammenhang und zeigt dir eine Vorschau mit Empfehlungen. Darin kannst du Ergänzungen eingrenzen. Die einmalige Zustimmung gilt für den gezeigten Umfang. Das Original bleibt standardmäßig bestehen. Ungeklärte Widersprüche halten die betroffene Arbeit an.

Die Grenze zählt Unicode-Codepunkte. Zu lange Eingaben bleiben zum Korrigieren stehen. Für längere Texte kannst du eine freigegebene Projektdatei nennen oder die Absicht im Gespräch ergänzen.

## Absicht und Anforderungen

Bei der Einrichtung startest du nur die Leitung. Sie organisiert die freigegebenen Rollen. Im aktuellen lokalen Lagebild siehst du den Stand.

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

Der Worker bildet selbst den SHA-256-Hash der exakten Arbeitsbereichskennung und liest dazu ausschließlich die aggregierte JSON-Datei von `lage.py`. Der Worker liest außerdem fest benannte Paketdateien und für die Vorprüfung die AGENTS.md in der Projektwurzel. Beim Versionswechsel ruft er Python und Orca lokal auf, ändert die bestätigte Zuordnung und kann mit Zustimmung die fehlende vorige Fassung von GitHub abrufen. Die Startsperre erkennt nur Sitzungen, die der laufende Worker selbst geöffnet hat. Prüfe deshalb zuerst die offenen Terminals. Für die Zuordnung eines bestehenden Laufs prüft die Sitzung zusätzlich die Übergabe und die Laufübersicht. Die Seitenleiste übernimmt automatisch das helle oder dunkle Orca-Design.

## Lokal prüfen

Im Paketordner mit einer vollständigen Orca-CLI ausführen. Die Tests verwenden erfundene Daten und ein temporäres Verzeichnis.

```sh
orca plugin test . --json
orca plugin check . --json
orca plugin validate . --json
orca plugin inspect . --json
```

## Roadmap

Öffne **Projektlage → Roadmap**. Die Leitung zeigt das aktuelle und nächste MVP, die nächsten Schritte mit Zuständigkeit und die belegten Ziele. Unter **Prüfverlauf** stehen frühere Fassungen und Korrekturen. Befunde und deine persönliche Abnahme sind getrennt ausgewiesen. Erst wenn alle Beiträge zu einem Ziel abgeschlossen sind, zählt es einmal. Noch nicht zugeordnete Ziele gehören zur Gesamtzahl.

Bei einem bestehenden Lauf zuerst die Projektversion wechseln. Beim nächsten Stand übernimmt die Leitung belegte Ergebnisse in den [ersten Bericht](../OPERATIONS.md#roadmap-reports). Ohne Bericht bleibt die Erfüllung unbekannt. Beachte dessen Datum. Ein neueres Lagebild kann noch einen älteren Bericht zeigen. Der Tab benötigt keine weiteren Rechte.
