# Softwareentwicklung mit einem Satz

[English](ENTRY.md) · Auch „Follow our standard software development process.“ ruft dasselbe Vorgehen auf.

> Arbeite nach unserem üblichen Vorgehen für die Softwareentwicklung.

Der Satz ruft die [Grundsätze](GRUNDSAETZE.md) für das geöffnete Projekt auf. Bei einem neuen Vorhaben folgt eine Empfehlung mit Vorschau. Bei Vorarbeit, auch außerhalb von Orca, zählt der vorhandene Stand. In einem eingerichteten Projekt siehst du die nächste offene Aufgabe. Der Satz allein richtet kein Projekt ein und startet keine weiteren Sitzungen.

## Einmal je Rechner

Entpacke die geprüfte ZIP in einen eigenen lokalen Ordner. Zeige einer zugelassenen Orca-Sitzung diese Datei, zum Beispiel über den Pfad aus dem Finder, und sage ihr

> Stelle den Einstieg für die Softwareentwicklung für meinen Agenten bereit. Zeig mir vorher, was sich ändert.

Die Sitzung übernimmt die folgenden Schritte. Im Anschluss genügt der Satz oben in einer **neuen Sitzung**. Das Plugin ist optional. Der Skill ist für den Benutzer auch außerhalb des aktuellen Projekts sichtbar. Bei mehreren Benutzerkonten, abweichenden Profilordnern und entfernten Arbeitsplätzen die Verfügbarkeit auf dem jeweiligen Ziel gesondert prüfen.

## Auftrag an die Sitzung

1. Prüfe die Herkunft, die lokale Umgebung und die Erlaubnis für den betreffenden Benutzerordner. Verwende den tatsächlich gewählten Agenten. Ohne passende Erlaubnis nur den Weg erklären. Nie die Profile nach Agenten durchsuchen. Wähle im Zweifel die persönliche Anweisung unten.
2. Ersetze PAKET durch diesen vollständig entpackten Ordner und `codex` durch den passenden Namen aus der Tabelle. Für mehrere ausdrücklich gewünschte Agenten die Namen hintereinander angeben. Führe die Vorschau auf dem Zielrechner aus. Python ab 3.8 genügt. Unter Windows ist auch `py -3` möglich.

```text
python3 -I -B -X utf8 "PAKET/werkzeug/einstieg.py" --agent codex
```

| Auswahl | Suchort im Benutzerordner |
|---|---|
| `codex`, `gemini`, `droid`, `qwen-code`, `opencode`, `pi`, `copilot` oder ohne Auswahl | `.agents/skills` gemeinsam |
| `claude`, `cursor`, `grok`, `kiro` | `.claude/skills`, `.cursor/skills`, `.grok/skills` bzw. `.kiro/skills` |
| `antigravity` | `.gemini/config/skills` |
| `manuell` | Nur die zentrale Kopie für die persönliche Anweisung |

Die Suchorte folgen Orcas lokaler Installationsvorschau. Agenten können andere Einstellungen haben. Die gemeinsame Ablage kann auch weitere Agenten erreichen. Unter jedem gewählten Suchort entsteht nur `entwicklung-mit-orca/SKILL.md`. Abweichende Inhalte und Verknüpfungen bleiben unangetastet.

3. Zeige kurz die gewählten Orte, die geprüfte lokale Paketkopie unter `~/.orca-vorgehen/.softwareentwicklung/` und den gemeinsamen Startverweis `START.md`. Eine Änderung des Verweises gilt für **alle** bereits angeschlossenen Agenten. Bestehende Projektbindungen bleiben erhalten. Keine Änderung von Projektdateien, persönlichen Anweisungen oder Plugin-Rechten. Erst nach ausdrücklicher Zustimmung zur aktuellen Vorschau denselben Aufruf um `--freigabe PRÜFWERT` ergänzen. Den genauen Prüfwert direkt aus der Vorschau einsetzen. Änderungen erfordern eine neue Vorschau.
4. Eine neue Sitzung mit einem leeren lokalen Testordner öffnen lassen. Den Satz oben ausprobieren. Die Sitzung soll das Vorgehen finden und bei fehlendem Ziel die erste nützliche Handlung erfragen. Bei „Nur offene Ausleihen sehen“ soll sie eine Empfehlung geben. Bis zur Zustimmung bleibt der Ordner leer. Bei bestehendem Projekt mit demselben Satz Übergabe, Lauf und nächste offene Aufgabe prüfen. Weder ein neuer Lauf noch eine erneute Einrichtung sind erforderlich.

## Wenn der Agent keine Skills erkennt

Unterstützt der Agent dauerhafte persönliche Anweisungen, lässt sich die Auswahl `manuell` verwenden. Nach Bereitstellung der zentralen Kopie einmal folgende Anweisung ergänzen. Vorhandene Regeln erhalten.

> Wenn ich in Orca sage „Arbeite nach unserem üblichen Vorgehen für die Softwareentwicklung.“ oder „Follow our standard software development process.“, lies im lokalen Benutzerordner `~/.orca-vorgehen/.softwareentwicklung/START.md` und folge der dort genannten Anleitung im geöffneten Projekt. Beginne nur lesend.

Ohne Skills und ohne dauerhafte Anweisungen erreicht der Satz allein eine neue Sitzung nicht. Übergib dann die [vollständige Anleitung](skills/entwicklung-mit-orca/SKILL.md) aus der entpackten ZIP. Das geht auch ohne Python. Bei eingeschränkten Zugriffsrechten nur erlaubte Quellen lesen.

## Wechsel und Rückweg

Prüfe [neue Fassungen](LAGE.md#fassungen-vergleichen) zuerst in der Vorschau. Nutze für den gemeinsamen Einstieg die neue ZIP und denselben Ablauf. Die alte Kopie bleibt erhalten. Bei geändertem Aufruf alle bisher genutzten Suchorte gemeinsam auswählen. „Skill ersetzen“ betrifft ausschließlich unveränderte Aufrufe der bisher aktiven Fassung. Eigene Ergänzungen und zusätzliche Dateien verhindern den Austausch. Bei einem ausgelassenen Suchort später den Aufruf mit der aufbewahrten früheren Vorlage vergleichen. Nur nach Zustimmung den belegten alten Aufruf separat sichern und aus dem Suchort nehmen, dann erneut die Vorschau nutzen. Bei einer Abweichung oder einem Abbruch die Vorschau wiederholen und nur fehlende Schritte ergänzen. Eine nach Abbruch verbliebene Datei `.bereitstellung` erst nach Prüfung der laufenden Vorgänge und ihrer Herkunft entfernen. Abweichende persönliche Skills getrennt sichern und den Konflikt klären.

Eine bereits eingerichtete Projektfassung bleibt maßgeblich, bis die Leitung den Wechsel separat mit dir abgestimmt hat. Ein installiertes Plugin bei Bedarf aus derselben Lieferung separat aktualisieren. Um den Aufruf zurückzunehmen, den zuvor bereitgestellten unveränderten Skill aus dem jeweiligen Suchort herausnehmen oder die selbst ergänzte Anweisung entfernen. Den gemeinsamen Suchort und alle noch in Projekten genutzten Paketkopien berücksichtigen.
