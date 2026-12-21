# Orca Engineering Workflow · 0.21.0

[English](README.md) · [Download](https://github.com/deruhu/orca-vorgehen/releases/tag/v0.21.0)

[Compact Hooks](BETRIEB.md#compact-hooks) sichern den Stand vor der Kontextverdichtung. Unter **Process Health** für Claude Code und Codex getrennt einschalten.

## Unabhängig weiterarbeiten

Ändert sich die Leihfrist, kann der Filter für offene Ausleihen weitergebaut werden, wenn er die Frist nicht braucht. Die [Projektlage](LAGE.md#unabhängige-arbeit-und-belege) zeigt betroffene Teile und lokale Qualitätsbelege. In der aktiven Prüfrunde lassen sich [fünf Hinweise](BETRIEB.md#wecker-in-der-stündlichen-prüfrunde) einzeln einschalten.

## Signal und GitLab

Öffne **Kontakt** für Direktnachrichten und Kommentare an privaten Issues. Beide Wege sind optional und benötigen einen separat laufenden lokalen Helfer. [Einrichten und widerrufen](KONTAKT.md)

## Process Health

Öffne **Process Health**. Du siehst, welche Berichte fehlen oder veraltet sind und wer als Nächstes handelt. Mit freigegebenem Lagebild erhält die Leitung beim bestätigten Upgrade bei Bedarf einen einmaligen Auftrag. Über **Folgeaufträge einschalten** kann sie weitere Aufträge erhalten. Das kann KI-Kontingent verbrauchen. Du kannst sie hier jederzeit wieder ausschalten. Die Stundenrunde bleibt separat steuerbar. [So funktioniert die Kontrolle](BETRIEB.md#process-health)

## Architektur

Die **Architektur** öffnet mit den logischen Komponenten. Ein Pfeil führt zur benötigten Komponente. Öffne eine Komponente und wähle dann einen Teil für Schnittstellen, Änderungsfolgen und Prüfbelege. Der Wechsel zwischen Funktion, Logik und Technik behält die Auswahl. „Alle Teile“ führt zurück. Bei älteren Modellen ohne Gruppen öffnest du Teile direkt. Mit **Weiterarbeiten** kann die Leitung die Zuordnung anhand des Projekts ergänzen.

Die **Roadmap** zeigt zuerst die erreichten Ziele, die aktuelle und die nächste nutzbare Fassung. Öffne eine Etappe für ihre Prüfungen oder ein Ziel für die ausstehenden Ergebnisse. Offene Fragen und Schalter findest du in der Übersicht.

Die Rollen arbeiten grundsätzlich in getrennten Sitzungen im selben Arbeitsbereich. Die Leitung prüft vor jeder technisch notwendigen Ausnahme die Wiederverwendung und bewahrt frühere Kopien und Branches.

## Stündliche Prüfrunde

Wähle im laufenden Projekt **Stündliche Prüfrunde** und prüfe Projekt und Lauf. **Stündlich aktivieren** erinnert die aktuelle Leitung jede Stunde zur Minute 13. Sie prüft Eingänge, Ressourcen, Freigaben, Kontingente und Warteschlange. Dabei kann KI-Kontingent anfallen. Im selben Dialog siehst du das letzte belegte Ergebnis und kannst die Runde dauerhaft pausieren und bewusst fortsetzen. Vor einem Wechsel der Projektversion die Runde pausieren.

## Mit einem Satz beginnen

> Arbeite nach unserem üblichen Vorgehen für die Softwareentwicklung.

Öffne dein Projekt in Orca und sage diesen Satz. Nenne dein Ziel gern direkt dazu. Bei einem bestehenden Lauf siehst du den Stand und den nächsten Schritt. Bei einem neuen oder bisher außerhalb von Orca bearbeiteten Projekt erhältst du eine Empfehlung und vor Änderungen eine Vorschau.

**Einmalig** die ZIP lokal entpacken und einer zugelassenen Sitzung [EINSTIEG.md](EINSTIEG.md) zeigen. Sage ihr „Stelle den Einstieg für die Softwareentwicklung für meinen Agenten bereit. Zeig mir vorher, was sich ändert.“ Nach der Zustimmung eine neue Sitzung öffnen. Der Agent muss lokale Skills oder persönliche Anweisungen unterstützen.

Die [Grundsätze](GRUNDSAETZE.md) gelten auch beim Einstieg über das Plugin. Die projektspezifischen Regeln und die Übergabe bleiben beim Projekt.

## Laufendes Projekt

Aktualisiere zuerst das Plugin. Öffne im Projekt **Project Overview → Projektversion prüfen**. Prüfe zwischen zwei Arbeitsschritten den angezeigten Lauf und die Fassungen und wähle einmal **Jetzt wechseln**. Arbeite im selben Gespräch weiter. Über denselben Knopf kommst du zur vorherigen Fassung zurück. Für den Wechsel braucht das Plugin lokales Python und Orca. Fehlt das alte Paket, kündigt die Vorschau den einmaligen Download von GitHub für den Rückweg an.

Öffne unter **Offene Fragen** eine Frage. Du siehst die Empfehlung und die bekannten Folgen für die Arbeit. Gib deine Antwort ein und wähle **Antwort an die Leitung senden**. Bis die Leitung sie geklärt hat, bleibt die Frage offen. Zurückgehen sendet nichts. Bei älteren Berichten oder unklarer Zustellung nutze das laufende Leitungsgespräch. Eine Orca-Sperre hat ihren eigenen Entscheidungsweg. Den unabhängigen Abgleich übernimmt eine andere Rolle. Die offene Seitenleiste liest im Ruhezustand alle 30 Sekunden die lokale Ansicht. Sie durchsucht keine Chats.

## Mit dem Plugin beginnen

1. Öffne in Orca **Plugins → Plugin-Einstellungen → Katalogquellen**. Füge `https://github.com/deruhu/orca-vorgehen.git` mit Git-Referenz `main` hinzu. Suche unter **Alle** nach **Orca Engineering Workflow** von **deruhu**. Prüfe [Zugriff und Wirkung](plugin/LIESMICH.md#zugriff) und installiere das Plugin. Für Updates aus dem Katalog kannst du die automatische Aktualisierung von Plugins in Orca einschalten. Ein bestehender Projektlauf bleibt bis zum vereinbarten Wechsel an seine Fassung gebunden.
2. Öffne rechts **Project Overview → Ausprobieren** und wähle **Zähler bauen**. Die Ansicht prüft die Paketdateien für den Einstieg und zeigt eine Beispielverteilung ohne Agentenstart.
3. Schon eingerichtet? Klicke auf **Weiterarbeiten**. Die bisherige Leitung prüft Stand, Aufgaben, Entscheidungen, Roadmap und Qualität und meldet die nächsten Schritte im selben Gespräch. Für ein neues Ziel gibt es **Eigene Absicht oder neue Sitzung**. [Zur Zustellung](plugin/LIESMICH.md#weiterarbeiten-per-klick)

Mit [Selbständig weiterarbeiten](plugin/LIESMICH.md#selbständig-weiterarbeiten) überlässt du der Leitung Routineentscheidungen. Kritische oder schwer umkehrbare Fragen bleiben bei dir.

Ohne bisherigen Lauf wähle **Projekt einrichten** für ein neues Vorhaben oder **Weiterarbeiten** für ein begonnenes Projekt. Unter **Meine Absicht (optional)** kannst du dein Ziel direkt mitgeben. Prüfe den Ordner, wähle einen zugelassenen Agenten und starte die Sitzung. Für Claude Code und Codex ist **Chat** voreingestellt. Unter **Starten als** kannst du **Terminal** wählen. Nutze für eine bestehende Sitzung [Auftrag zum Kopieren anzeigen](plugin/LIESMICH.md#chat-oder-terminal).

Bei deutscher Orca-Sprache zeigt die Seitenleiste **Projektlage** auf Deutsch, sonst auf Englisch. Der feste Titel bleibt **Project Overview**. Die Leitung spricht mit dir in deiner bevorzugten Sprache und schreibt Unterlagen in der Projektsprache. Dein Wortlaut bleibt erhalten.

**Lokale Installation aus der ZIP** · Entpacke die ZIP lokal. Installiere in Orca unter **Settings → Plugins → Install plugin → Local folder** den gesamten entpackten Ordner mit `orca-plugin.json`. Auf dem Mac kannst du den Ordner im Finder auswählen und seinen Pfad mit ⌥⌘C kopieren. Prüfe vor der Freigabe [Zugriff und Wirkung](plugin/LIESMICH.md#zugriff).

Auch wenn jemand anderes das Projekt begonnen hat und es noch keine Orca-Einrichtung gibt, genügt etwa

> Die Kartenliste soll bleiben. Ich möchte sehen, wenn dieselbe Karte zweimal gescannt wird.

Die Leitung prüft den Bestand, gleicht frühere Vorgaben mit deinem Ziel ab und empfiehlt den nächsten Schritt. Vor Änderungen siehst du die Vorschau. Lässt du das Feld für die Absicht leer, fragt die Sitzung den Stand ab. **Neu laden** liest die zuletzt erstellte Ansicht.

Unter **Absicht und Anforderungen** siehst du im aktuellen Lagebild, wer als Nächstes dran ist. Eine eigene Sitzung für Systems Engineering (SysEng) leitet aus deinem Ziel die Anforderungen ab. Eine andere Rolle prüft, ob etwas fehlt oder ohne Grundlage hinzugekommen ist. Nur wenn eine Unklarheit das Ergebnis verändern würde, kommt die Leitung mit einer Empfehlung auf dich zu. Die Produktprüfung folgt separat.

## Vorhandene Projektregeln

Im Formular vor dem Sitzungsstart siehst du eine lokale Vorprüfung der `AGENTS.md` in der Projektwurzel. Sie nennt mögliche Widersprüche, offene Stellen und passende Regeln mit Zeilennummern. Fehlende Schritte werden empfohlen. Die Leitung prüft die Bedeutung im Zusammenhang und legt die Vorschläge gemeinsam mit der Einrichtung vor. [Einzelheiten zum Abgleich](plugin/LIESMICH.md#projektregeln)

## Direkt aus der ZIP ohne Installation

Entpacke die ZIP vollständig in einen eigenen lokalen Ordner außerhalb des Projekts.
Öffne in Orca den genauen Projektordner. Gib der Sitzung die Datei
[SKILL.md](skills/entwicklung-mit-orca/SKILL.md) samt Paketpfad und sage ihr

> Lies diese SKILL.md und richte das geöffnete Projekt mit „vorgehen init“ ein.

Orca nutzt vorhandene Entscheidungen und empfiehlt einen ersten Schritt mit kurzer Begründung. Du kannst direkt korrigieren, was nicht passt.
Du siehst vorab, welche Dateien, Rollen, Kosten und Dienste vorgesehen sind.
Erst nach deiner Zustimmung ergänzt die Sitzung die Unterlagen und verbindet den Lauf.
Bei einem neuen Vorhaben nutzt sie dafür die [geführte Einrichtung](EINRICHTUNG.md).
Eine Änderung am Ziel, am vereinbarten Inhalt oder an einer verwendeten Quelle
erfordert eine neue Vorschau. Vorhandene Originale bleiben erhalten.
Zur Fortsetzung nach einem Abbruch kann die Sitzung mit deiner Zustimmung eine
private Kopie des Interviews speichern. Ohne Kopie führt sie die Schritte einzeln aus.
Sie prüft die erlaubten Rollen mit erfundenen Daten und stellt den ersten Bauauftrag bereit.
Der Start eines echten Auftrags braucht eine passende Freigabe. Beim nächsten Mal genügt

> Zeige mit „vorgehen stand“ die startbare Fassung und den nächsten Schritt.

Bei einem Abbruch wiederhole den ersten Satz. Die Sitzung gleicht Lauf, Dateien und Aufträge ab.
Falls eine neue Sitzung den Skill noch nicht kennt, nenne ihr die Datei erneut.
Die Aufträge sind Sätze an die Sitzung. Eine Installation als Skill ist dafür entbehrlich.

| Dein Ziel | Auftrag an die Sitzung |
|---|---|
| Nur die Einrichtung planen | „vorgehen init --plan“ |
| An bisherige Arbeit anknüpfen | „vorgehen weiterführen. Die Kartenliste soll bleiben. Ich möchte doppelte Scans erkennen.“ |
| Stand prüfen, ohne etwas zu schreiben | „vorgehen stand --lesen“ |
| Freie Kapazität für einen Bau oder eine unabhängige Prüfung finden | „Prüfe die Vergabe mit dem Lastausgleich.“ |
| Lokale Übersicht aktualisieren | „Zeige mein Lagebild.“ |
| Neuere ZIP im synchronisierten Ordner prüfen | „Zeige die Vorschau für das Paketupdate.“ |

## Die entpackte ZIP ohne Projekt testen

Auf Wunsch führt die Sitzung eine Selbstprobe aus. Sie prüft die Paketdateien
und erprobt mit erfundenen Daten die Zuordnung, den Wechsel der Sitzung,
den Lesemodus, die Verteilung und die Anzeige. Eine Orca-Anmeldung ist dafür
entbehrlich. Der Test arbeitet in einem temporären Ordner und startet keine Agenten.

```text
python3 -I -B -X utf8 "PAKET/optional/selbstprobe.py"
```

Ersetze PAKET durch den entpackten Ordner. Unter Windows geht auch `py -3` anstelle
von `python3`. Die Prüfung erwartet eine frische ZIP ohne weitere Dateien.
Lokale Finder-Ansichtsoptionen in `.DS_Store` stören nicht. Bei einer Abweichung
die Lieferung in einen neuen Ordner entpacken und die Quelle prüfen. Die Prüfliste
im Paket allein belegt dessen Herkunft nicht.

## Den nächsten Auftrag verteilen

Das [Lagebild](LAGE.md) zeigt offene Aufträge und Entscheidungen, die letzte Empfehlung
und den Datenstand. Die optionale [Orca-Seitenleiste Projektlage](plugin/LIESMICH.md)
bereitet aus einer freien Aufgabe einen Vorschlag für die Leitung vor.
Beide nutzen denselben lokal erzeugten Stand. Die Leitung prüft Eignung, Trennung von
Bau und Prüfung sowie die verfügbaren Kontingente erneut, bevor sie einen Auftrag startet.

Beim normalen Stand und bei der Vergabe ergänzt [der Lastausgleich](LAST.md) eine lokale
Messreihe. Fehlen belastbare Werte, bleibt die Tragfähigkeit unbekannt.
[Früherer Entscheidungswecker, Stundenrunde und Wissensablage](BETRIEB.md) sind einzeln wählbar.
Ohne Freigabe bleiben sie aus. Das gilt auch für das Plugin. Persönliche Angaben, Messwerte
und die aktuelle Laufzuordnung gehören in den privaten Benutzerordner außerhalb des Projekts.

## Voraussetzungen und Wechsel

Nutze Orca mit erreichbarem Kommandozeilenprogramm und einem zugelassenen Agenten.
Für die Rollenproben braucht die Leitung einen getrennten, leeren Arbeitsbereich.
Die Zusatzwerkzeuge verwenden Python ab 3.8 mit Standardbibliothek.
Ohne Python bleiben Gespräch, Projektunterlagen, Lauf und eine manuelle
[Kontingentprüfung ohne Verlauf](LAST.md) verfügbar. Das Plugin benötigt Orca Desktop ab 1.4.312. Für die Übersicht über laufende Aufträge braucht es ein lokal erzeugtes Lagebild. Unter Linux wurde die
Einrichtung mit Orca erprobt. Die Offline-Proben liefen zusätzlich mit
Windows-Python unter Wine. Die Geräteproben auf macOS und Windows stehen aus.

Eine neue Fassung kann per Kopie, ZIP im synchronisierten Ordner oder aus einer freigegebenen
Git-Quelle kommen. Die [Vorschau](LAGE.md#fassungen-vergleichen) ändert nichts.
Die alte Fassung bleibt bis zum bestätigten Wechsel erhalten.
`VERSION` benennt den Paketstand. `SHA256SUMS` enthält die Prüfsummen aller anderen Paketdateien.

## Von MVP zu MVP

Unter **Projektlage → Roadmap** siehst du die vereinbarten Ziele, ihre Erfüllung und den Prüfstand der startbaren Fassungen. Die Leitung aktualisiert den Bericht und arbeitet im vereinbarten Umfang weiter. Ohne Plugin genügt „vorgehen stand“. [Zur Anleitung](plugin/LIESMICH.md#roadmap)
