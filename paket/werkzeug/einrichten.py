"""Ersten lokalen Lauf aus dem Interview einrichten. Standard ist die reine Vorschau."""
import argparse
import datetime
import hashlib
import json
import os
from pathlib import Path, PureWindowsPath
import re
import stat
import sys

if __name__ == "__main__" and not (sys.flags.isolated and sys.dont_write_bytecode):
    print("Bitte mit den Python-Optionen -I -B -X utf8 starten.")
    sys.exit(2)

sys.path.insert(0, str(Path(__file__).resolve().parent))
import last

PAKET = Path(__file__).resolve().parents[1]
FELDER = "kurzname datum quelle aussage ziel nutzer handlung soll gegenprobe start bestand aufbau".split()
GRENZEN = "schreiben geschuetzt dienste kosten trennung abnahme betreuung".split()
BUDGET = "leitung vertretung je_tag max_vertretung kurzstopp reihe budgets".split()
AUFTRAG = "ausgang arbeitsplatz nachbarfunktion sicherung bericht".split()
GRENZE = 1024 * 1024
REGELLISTEN = ("behalten", "ergaenzen", "klaeren")


class Konflikt(Exception):
    pass


def fordere(wert, meldung):
    if not wert:
        raise Konflikt(meldung)


def eindeutig(paare):
    daten = dict(paare)
    fordere(len(daten) == len(paare), "Doppeltes Feld im Interview.")
    return daten


def kodiert(objekt):
    return json.dumps(objekt, ensure_ascii=False, sort_keys=True, indent=2, allow_nan=False) + "\n"


def summe(daten):
    return hashlib.sha256(daten).hexdigest()


def text(wert):
    return isinstance(wert, str) and wert.strip() and all(c.isprintable() for c in wert)


def eingabe(d):
    fordere(set(d) - {"sprache", "regelabgleich"} == set(FELDER + ["grenzen", "last", "lagebild", "vorhanden", "auftrag"]),
            "Felder des Interviews mit EINRICHTUNG.md abgleichen.")
    fordere(d.get("sprache", "de") in ("de", "en"), "Als Projektsprache genau de oder en angeben.")
    for feld in FELDER:
        if feld == "aussage":
            wert = d[feld]
            fordere(isinstance(wert, str) and wert.strip() and
                    not re.search(r"[\x00-\x09\x0b-\x1f\x7f-\x9f\u061c\u200e\u200f\u2028-\u202e\u2066-\u2069\ud800-\udfff]", wert),
                    "Wortlaut fehlt oder enthält Steuerzeichen.")
        else:
            fordere(text(d[feld]), "Einzeilige Angabe fehlt für " + feld + ".")
    last.kurzname(d["kurzname"])
    datetime.date.fromisoformat(d["datum"])
    last.pruefe(not d["ziel"].startswith("-") and d["ziel"] == d["ziel"].strip())
    last.pruefe(type(d["lagebild"]) is bool)
    last.pruefe(set(d["auftrag"]) == set(AUFTRAG))
    for feld in AUFTRAG:
        fordere(text(d["auftrag"][feld]), "Angabe für den Bau fehlt bei " + feld + ".")
    last.pruefe(isinstance(d["vorhanden"], dict) and set(d["vorhanden"]) <= set(last.QUELLEN))
    g = d["grenzen"]
    last.pruefe(set(g) == set(GRENZEN) and type(g["trennung"]) is bool)
    for feld in ("schreiben", "geschuetzt"):
        last.pruefe(isinstance(g[feld], list) and all(text(s) for s in g[feld]))
    for feld in ("dienste", "kosten", "abnahme", "betreuung"):
        last.pruefe(text(g[feld]))
    fordere(g["betreuung"] == "manuell", "Automatik erst nach der Einrichtung getrennt wählen.")
    last.pruefe(set(d["last"]) == set(BUDGET))
    last.konfiguration(d["last"])
    for b in d["last"]["budgets"].values():
        last.pruefe(set(b) == {"anbieter", "quelle", "agenten"})
        last.pruefe(all(text(s) for s in [b["anbieter"], b["quelle"], *b["agenten"]]))


def regelstand(wurzel):
    pfad = wurzel / "AGENTS.md"
    try:
        vorher = pfad.lstat()
    except FileNotFoundError:
        return None
    hinweis = "AGENTS.md muss eine reguläre UTF-8-Datei bis 1 MiB ohne Verknüpfungen und NUL-Zeichen sein."

    def pruefen(s):
        fordere(stat.S_ISREG(s.st_mode) and s.st_nlink == 1 and s.st_size <= GRENZE
                and os.path.samestat(vorher, s), hinweis)

    pruefen(vorher)
    flags = getattr(os, "O_NOFOLLOW", 0) | getattr(os, "O_NONBLOCK", 0)
    with open(pfad, "rb", opener=lambda p, f: os.open(p, f | flags)) as quelle:
        pruefen(os.fstat(quelle.fileno()))
        roh = quelle.read(GRENZE + 1)
    pruefen(pfad.lstat())
    fordere(len(roh) <= GRENZE and b"\0" not in roh, hinweis)
    try:
        roh.decode("utf-8-sig")
    except UnicodeDecodeError:
        raise Konflikt(hinweis) from None
    return summe(roh)


def pruefe_regelstand(d, wurzel):
    stand = regelstand(wurzel)
    if stand is None:
        fordere("regelabgleich" not in d, "AGENTS.md fehlt. Regelabgleich und Vorschau neu prüfen.")
        return
    r = d.get("regelabgleich")
    fordere(isinstance(r, dict) and r.get("sha256") == stand,
            "Regelabgleich fehlt oder ist veraltet. regelabgleich für AGENTS.md ergänzen. sha256 " + stand)


def regelabgleich(d, wurzel):
    pruefe_regelstand(d, wurzel)
    if "regelabgleich" not in d:
        return
    r = d["regelabgleich"]
    fordere(set(r) - {"offen"} == {"sha256", *REGELLISTEN},
            "regelabgleich erwartet sha256, behalten, ergaenzen, klaeren und optional offen.")
    for feld in (*REGELLISTEN, "offen"):
        liste = r.get(feld, [])
        fordere(isinstance(liste, list) and all(text(s) and len(s) <= 500 for s in liste),
                f"Für {feld} eine Liste angeben. Je Aussage eine Zeile bis 500 Zeichen ohne vertraulichen Dateitext.")
    fordere(any(r[k] for k in REGELLISTEN), "Mindestens eine Aussage in behalten, ergaenzen oder klaeren angeben.")


def regelhinweise(d):
    r = d.get("regelabgleich", {})
    englisch = d.get("sprache") == "en"
    teile = []
    for feld, titel in (
            ("ergaenzen", "Approved additions to the project rules" if englisch else
             "Genehmigte Ergänzungen der Projektregeln"),
            ("offen", "Resolve before starting the affected work" if englisch else
             "Vor Beginn der betroffenen Arbeit klären")):
        if r.get(feld):
            teile.append("## " + titel + "\n\n" + "".join("- " + s + "\n" for s in r[feld]))
    return "\n".join(teile)


def entwerfen(d, quellen, frueher=None):
    englisch = d.get("sprache", "de") == "en"
    namen = ({"absicht": "Intent", "umfang": "Scope", "architektur": "Architecture",
              "pruefung": "Acceptance", "uebergabe": "Handover", "bau": "Implementation task"}
             if englisch else {"pruefung": "Prüfung", "uebergabe": "Übergabe"})
    verweise = "\n".join("- " + namen.get(k, k.capitalize()) + " · `" + pfad + "`"
                         for k, pfad in quellen.items() if k != "einstieg")
    absicht = ("# Intent · " if englisch else "# Absicht · ") + d["ziel"] + "\n\n"
    if frueher:
        absicht += (f"Previous intent · `{frueher}` (relative to this file). The original is preserved.\n\n"
                    if englisch else
                    f"Bisherige Absicht · `{frueher}` (relativ zu dieser Datei). Das Original bleibt erhalten.\n\n")
    # Der Wortlaut bleibt einschließlich Zeilenumbrüchen ein eigener, wörtlicher Block.
    zaun = "~" * max(3, 1 + max(map(len, re.findall(r"~+", d["aussage"])), default=0))
    absicht += f"## {d['datum']} · {d['quelle']}\n\n{zaun}\n{d['aussage']}\n{zaun}\n"
    vorlage = englische_unterlagen if englisch else deutsche_unterlagen
    return vorlage(d, quellen, verweise, absicht)


def deutsche_unterlagen(d, quellen, verweise, absicht):
    g = d["grenzen"]
    a = d["auftrag"]
    titel = d["ziel"]
    trennung = ("Bau und Prüfung erfordern verschiedene Anbieter." if g["trennung"]
                else "Bau und Prüfung möglichst bei verschiedenen Anbietern, immer getrennte Sitzungen.")
    erfolg = "{nutzer} · {handlung}\n\nErkennbarer Erfolg · {soll}".format(**d)
    probe = ("Start · {start}\n\nSoll · {soll}\n\nGegenprobe · {gegenprobe}").format(**d)
    zugriff = ("Schreibbereiche für den Bau · " + (", ".join(g["schreiben"]) or "keine")
               + "\n\nGeschützt · " + (", ".join(g["geschuetzt"]) or "keine weiteren Angaben")
               + "\n\nDienste · {dienste}\n\nKosten · {kosten}\n\nAbnahme · {abnahme}".format(**g))
    return {
        "einstieg": f"""# {titel}

{erfolg}

{probe}

## Vor Arbeitsbeginn

Die geltenden Projektregeln und die Übergabe lesen. Mit „vorgehen stand“ die Zuordnung prüfen.
Mit bereitgestelltem Skill genügt „Arbeite nach unserem üblichen Vorgehen für die Softwareentwicklung.“
Die Quellen stehen relativ zu dieser Datei in folgender Liste.

{verweise}

## Zuständigkeit

Die Leitung sichert den Wortlaut und beauftragt eine eigene SysEng-Sitzung.
Eine andere Rolle gleicht die Anforderungen mit der Absicht in beiden Richtungen ab.
Beim Wiedereinstieg zuerst die Übergabe, die Ableitung und den belegten Abgleich lesen.
Vor jedem Start Besetzung, Eignung, Erlaubnis und Reserve prüfen.

{zugriff}

{trennung}
""",
        "absicht": absicht,
        "umfang": f"""# Erste Lieferung · {titel}

{erfolg}

## Fachliche Ableitung

Dies ist der erste Vorschlag der Leitung. Die eigene SysEng-Sitzung ergänzt hier die
Anforderungen mit Bezug auf `{quellen['absicht']}`, sichtbaren Annahmen, Sollfall
und Gegenprobe. Die Beurteilung einer anderen Rolle gehört in die Übergabe.

{zugriff}

Weitere Lieferungen bleiben bis zur Auswertung der ersten Probe offen.
""",
        "architektur": "# Aufbau · " + titel + "\n\n## Bestand\n\n{bestand}\n\n## Ablauf und Grenzen\n\n{aufbau}\n".format(**d),
        "pruefung": f"""# Abnahme · {titel}

{probe}

{trennung} Getrennte Sitzungen verwenden den vorhandenen Arbeitsbereich. Technisch nötige Ausnahmen, Wiederverwendung und Aufräumen nach Abschnitt 6 des Skills.
Die Prüfung vergleicht auch die Nachbarfunktion mit dem Ausgangsstand.
{a['nachbarfunktion']}
Falsches Verhalten, drohender Datenschaden und fehlender Pflichtumfang sperren die Lieferung.
Bei neuer oder geänderter Absicht oder Anforderung prüft eine andere Rolle als die
Verfasser, ob jede Aussage vollständig erfasst und jede Anforderung begründet ist.
Annahmen sichtbar machen. Beide Richtungen, Befund und offene Punkte festhalten.
Nur inhaltliche Unklarheiten mit Auswirkung und Empfehlung zur Entscheidung vorlegen.
Je Fassung verifiziert eine unbeteiligte Sitzung am Produkt gegen Anforderungen und
Architektur, einschließlich Gegenfall, Nachbarfunktion und Datenerhalt. Nach Korrekturen
nur die Änderungen nachprüfen. Die Leitung validiert selbst am ursprünglichen Nutzerfall.
Verfehlter Nutzen geht an SysEng zurück. Eine Nachbildung belegt nur den geprüften Teil.
Stand, Belege und offene Fragen festhalten.
Über die Abnahme entscheidet {g['abnahme']}.
""",
        "uebergabe": f"""# Übergabe · {d['datum']}

{titel}

## Ausgangsstand

{d['bestand']}

Start · {d['start']}

## Roadmap

Erster Vorschlag · {d['handlung']} · {d['soll']}
Die Leitung ordnet die vereinbarten Ziele nummerierten, startbaren MVPs zu.
Hier je Fassung Prüfungen, Befunde, Sicherung, Abnahmebedingungen und nächste Schritte mit Rolle festhalten.

Die erste Lieferung und ihre Abnahme stehen aus.

## Wiedereinstieg

Mit „vorgehen stand“ den lokalen Lauf und die offenen Aufgaben prüfen.
Zuerst die Absicht in `{quellen['absicht']}`, den Umfang in `{quellen['umfang']}`
und die Fachquellen in `projekt.json` lesen. Die letzte Ableitung steht im Umfang
oder bei geschütztem Original in der zugeordneten SysEng-Beilage. Ihre Fundstelle
hier festhalten. Eigene SysEng-Sitzung und unabhängiger Abgleich
sind bei der Einrichtung offen. Hier je Änderung Zuständigkeit, Ergebnis, Fundstelle
und offene Punkte fortschreiben. Mit abgleich.py die aktuellen Belege prüfen.
Unveränderte Grundlagen nach Sitzungs- oder Versionswechsel weiterverwenden.
Vor dem ersten Bau die erlaubten Rollen, Freigaben und Kontingente bestätigen.
Der vorbereitete Auftrag steht in `{quellen['bau']}`.

{erfolg}
""",
        "bau": f"""# 01-bau · {titel}

Ausgangsstand am {d['datum']} · {a['ausgang']}
Arbeitsplatz · {a['arbeitsplatz']}
Sicherung · {a['sicherung']}
Bericht · {a['bericht']}

{erfolg}

## Grundlage und Grenzen

Die Quellen stehen relativ zu dieser Auftragsdatei in den folgenden Dateien.

- Absicht · `../{quellen['absicht']}`
- SysEng und Anforderungen · `../{quellen['umfang']}`
- Prüfmaßstab · `../{quellen['pruefung']}`
- Architektur · `../{quellen['architektur']}`
- Übergabe · `../{quellen['uebergabe']}`

{d['bestand']}

{d['aufbau']}

{zugriff}

{trennung} Die Leitung klärt die Besetzung und den Arbeitsplatz vor der Zuteilung.

## Prüfung und Lieferung

Dieser Entwurf wird erst nach der Ableitung durch SysEng und unabhängigem Abgleich
der aktuellen Grundlage zum Bau vergeben. Zuvor Übergabe und abgleich.py --bau prüfen.
Zuerst den Bestand im Code prüfen und die Lücke belegen. Nur die vereinbarte Handlung ergänzen.

{probe}

Nachbarfunktion · {a['nachbarfunktion']}

Sichere die startbare Fassung am vereinbarten Ort.
Melde Fundstelle, Startweg, Soll, Ist, Belege und Rest. Stelle Fragen per `question`,
halte Fortschritt mit `task-update --note` fest und melde einmal `worker_done`.
"""
    }


def englische_unterlagen(d, quellen, verweise, absicht):
    g = d["grenzen"]
    a = d["auftrag"]
    titel = d["ziel"]
    trennung = ("Implementation and verification require different providers." if g["trennung"]
                else "Always use separate sessions for implementation and verification, "
                     "with different providers whenever possible.")
    erfolg = "{nutzer} · {handlung}\n\nSuccess criterion · {soll}".format(**d)
    probe = "Start · {start}\n\nExpected result · {soll}\n\nCounterexample · {gegenprobe}".format(**d)
    zugriff = ("Write access for implementation · " + (", ".join(g["schreiben"]) or "none")
               + "\n\nProtected · " + (", ".join(g["geschuetzt"]) or "no further details")
               + "\n\nServices · {dienste}\n\nCosts · {kosten}\n\nAcceptance decision · {abnahme}".format(**g))
    return {
        "einstieg": f"""# {titel}

{erfolg}

{probe}

## Before starting work

Read the applicable project rules and the handover. Use “vorgehen stand” to check the project mapping.
With the skill installed, say “Follow our standard software development process.”
The following paths are relative to this file.

{verweise}

## Responsibilities

The lead preserves the original wording and assigns a separate SysEng session.
Another role checks the requirements against the intent in both directions.
When resuming, first read the handover, the requirements and their rationale, and the recorded review.
Before each launch, check role assignments, suitability, permission and remaining capacity.

{zugriff}

{trennung}
""",
        "absicht": absicht,
        "umfang": f"""# First delivery · {titel}

{erfolg}

## Deriving the requirements

This is the lead’s initial proposal. In a separate session, SysEng adds the requirements here,
traces them to `{quellen['absicht']}`, states assumptions and describes the expected
behavior and a counterexample. Record the review by another role in the handover.

{zugriff}

Leave later deliveries open until the first test has been evaluated.
""",
        "architektur": f"""# Architecture · {titel}

## Current state

{d['bestand']}

## Process and boundaries

{d['aufbau']}
""",
        "pruefung": f"""# Acceptance · {titel}

{probe}

{trennung} Compare the related feature with the baseline as well.
{a['nachbarfunktion']}
Incorrect behavior, risk of data damage or loss, and missing required functionality block delivery.
Whenever the intent or a requirement is new or changes, a role other than the authors checks
that every statement is fully covered and each requirement is justified.
State assumptions explicitly. Record both directions of the review, findings and open points.
Refer only substantive ambiguities that affect the outcome for a decision. Include a recommendation.
For each version, an independent session verifies the product against the requirements and
architecture, including the counterexample, the related feature and data preservation.
After corrections, recheck only the changes. The lead personally validates the result
using the original user scenario. If the intended benefit is missing, return the issue to SysEng.
A simulation provides evidence only for what it tested.
Record the current state, evidence and open questions.
Final acceptance decision · {g['abnahme']}
""",
        "uebergabe": f"""# Handover · {d['datum']}

{titel}

## Baseline

{d['bestand']}

Start · {d['start']}

## Roadmap

First proposal · {d['handlung']} · {d['soll']}
The lead maps agreed goals to numbered runnable MVPs.
Record checks, findings, saved versions, acceptance conditions and next steps with roles for each build.

The first delivery and its acceptance are pending.

## Resuming work

Use “vorgehen stand” to check the local run and open tasks.
First read the intent in `{quellen['absicht']}`, the scope in `{quellen['umfang']}`
and the supporting sources listed in `projekt.json`. Find the latest requirements and
their rationale in the scope or, if the original is protected, in the designated SysEng supplement.
Record its location here. The separate SysEng session and independent review are pending at setup.
For each change, update this handover with the responsible role, result, source location
and open points. Use abgleich.py to check the current evidence.
Reuse unchanged source material across sessions and versions.
Before the first implementation task, confirm permitted roles, approvals and quotas.
The draft task is in `{quellen['bau']}`.

{erfolg}
""",
        "bau": f"""# 01-bau · {titel}

Baseline on {d['datum']} · {a['ausgang']}
Workspace · {a['arbeitsplatz']}
How to save the work · {a['sicherung']}
Report · {a['bericht']}

{erfolg}

## Sources and boundaries

The following paths are relative to this task file.

- Intent · `../{quellen['absicht']}`
- SysEng and requirements · `../{quellen['umfang']}`
- Acceptance criteria · `../{quellen['pruefung']}`
- Architecture · `../{quellen['architektur']}`
- Handover · `../{quellen['uebergabe']}`

{d['bestand']}

{d['aufbau']}

{zugriff}

{trennung} Separate sessions use the existing workspace. Follow skill section 6 for necessary isolation, reuse and cleanup.
The lead confirms role assignments and the workspace before assigning the task.

## Verification and delivery

Assign this draft for implementation only after SysEng derives the requirements and
another role independently reviews the current requirements against the intent.
First check the handover and run abgleich.py --bau.
Inspect the existing code and document the gap before making changes. Implement only the agreed action.

{probe}

Related feature · {a['nachbarfunktion']}

Save a runnable version in the agreed location.
Report its location, how to start it, expected and actual results, evidence and remaining work.
Ask questions via `question`, record progress with `task-update --note` and send `worker_done` once.
"""
    }


def original(wurzel, relativ):
    teile = relativ.split("/")
    last.pruefe(text(relativ) and "\\" not in relativ and not PureWindowsPath(relativ).anchor)
    last.pruefe(all(t not in ("", ".", "..") and not t.startswith(".") and
                    not any(c in t for c in ':*?"<>|`') and t == t.rstrip(" .") and
                    not re.fullmatch(r"con|aux|prn|nul|conin\$|conout\$|(?:com|lpt)[0-9¹²³]",
                                     t.split(".")[0].rstrip().lower()) for t in teile))
    pfad = wurzel.joinpath(*teile)
    last.pruefe(pfad.suffix.lower() in (".md", ".txt") and pfad.resolve(strict=True) == pfad)
    last.pruefe(pfad.is_file() and pfad.stat().st_nlink == 1 and pfad.stat().st_size <= GRENZE)
    inhalt = pfad.read_bytes()
    last.pruefe(inhalt.decode("utf-8-sig").strip())
    return os.path.relpath(pfad, wurzel / "koordination").replace(os.sep, "/"), summe(inhalt)


def lauf_frei(ziel):
    fordere(last.orca("orchestration", "run-current", "--full")["run"] is None,
            "Sitzung ist schon gebunden. Bisherigen Lauf und Übergabe prüfen.")
    cursor, gesehen = None, set()
    while True:
        optionen = ("--cursor", cursor) if cursor else ()
        seite = last.orca("orchestration", "run-list", "--full", *optionen)
        last.pruefe(isinstance(seite["runs"], list) and not seite.get("truncated"))
        for lauf in seite["runs"]:
            fordere(lauf["objective"] != ziel, "Gleiches Laufziel gefunden. Zuerst Anschluss prüfen.")
        cursor = seite.get("nextCursor")
        if not cursor:
            last.pruefe(not seite.get("hasMore"))
            return
        last.pruefe(isinstance(cursor, str) and cursor not in gesehen and len(gesehen) < 100)
        gesehen.add(cursor)


def neu(pfad, inhalt):
    # Exklusive Anlage. Ein abgebrochener Schreibversuch bleibt für den Abgleich sichtbar.
    last.pruefe(pfad.resolve() == pfad)
    pfad.parent.mkdir(mode=0o700, exist_ok=True)
    with open(pfad, "xb", opener=lambda p, flags: os.open(p, flags, 0o600)) as f:
        f.write(inhalt.encode("utf-8"))
        f.flush()
        os.fsync(f.fileno())


def gleich(pfad, inhalt):
    last.pruefe(pfad.resolve() == pfad)
    return (pfad.is_file() and pfad.stat().st_nlink == 1 and pfad.stat().st_size == len(inhalt.encode("utf-8"))
            and pfad.read_bytes() == inhalt.encode("utf-8"))


def fortsetzung(name):
    last.lokales_ziel()
    last.kurzname(name)
    datei = Path.home().resolve() / ".orca-vorgehen" / name / "einrichtung.json"
    last.dateipruefung(datei)
    last.pruefe(datei.stat().st_size <= 2 * GRENZE)
    beleg = last.lesen(datei)
    d = beleg["interview"]
    last.pruefe(d["kurzname"] == name and beleg["pfad"] == str(Path.cwd().resolve()))
    last.pruefe(beleg["arbeitsbereich"] == last.bereich(last.arbeitsort()))
    return d


def plan(d):
    eingabe(d)
    wurzel = Path.cwd().resolve()
    last.pruefe(wurzel not in PAKET.parents and PAKET != wurzel and PAKET not in wurzel.parents)
    last.pruefe((PAKET / "VERSION").read_text(encoding="utf-8").strip() == last.VERSION)
    ordner = Path.home().resolve() / ".orca-vorgehen" / d["kurzname"]
    last.pruefe(wurzel not in ordner.parents and ordner.parent not in (wurzel, *wurzel.parents))
    for datei in ("ort.json", "einrichtung.json", "laufversuch.json", "laufbeleg.json"):
        last.dateipruefung(ordner / datei)
    identitaet = last.bereich(last.arbeitsort())
    ort = ordner / "ort.json"
    if ort.exists():
        _, lokal = last.zuordnung()
        fordere(lokal["kurzname"] == d["kurzname"] and lokal["ziel"] == d["ziel"],
                "Bestehende Einrichtung prüfen. Keine erneute Anlage.")
        print("Bereits eingerichtet. „vorgehen stand“ ausführen. Nichts geändert.")
        return
    regelabgleich(d, wurzel)
    quellen, bestand = {}, {}
    for rolle in last.QUELLEN:
        if rolle == "einstieg" and d["vorhanden"].get(rolle) == "AGENTS.md":
            # Auch eine leere Regeldatei ist gültig. Den bereits geprüften Stand verwenden.
            fordere("regelabgleich" in d, "Als Einstieg angegebene AGENTS.md fehlt.")
            quellen[rolle], bestand[rolle] = "../AGENTS.md", d["regelabgleich"]["sha256"]
        elif rolle in d["vorhanden"]:
            quellen[rolle], bestand[rolle] = original(wurzel, d["vorhanden"][rolle])
        else:
            quellen[rolle] = "auftraege/01-bau.md" if rolle == "bau" else rolle + ".md"
    frueher = None
    if "absicht" in bestand:
        # Den Prüfwert des Originals behalten. Neue Aussagen niemals hineinmischen.
        frueher = quellen["absicht"]
        quellen["absicht"] = "absicht-ergaenzung.md"
    hinweise = regelhinweise(d)
    beilage = bool(hinweise) and "uebergabe" in bestand
    if beilage:
        alt = quellen["uebergabe"]
        quellen["uebergabe"] = "uebergabe-ergaenzung.md"
        hinweise = ((f"# Handover supplement\n\nRead the original handover in `{alt}` first.\n\n"
                     if d.get("sprache") == "en" else
                     f"# Ergänzung zur Übergabe\n\nZuerst die bisherige Übergabe in `{alt}` lesen.\n\n")
                    + hinweise)
    verzeichnis = wurzel / "koordination"
    fordere(not verzeichnis.exists() or verzeichnis.is_dir(),
            "Der Name koordination ist belegt. Bestand abgleichen.")
    projekt = dict(kurzname=d["kurzname"], paket=last.VERSION, grenzen=d["grenzen"], quellen=quellen,
                   fachquellen=[frueher] if frueher else [])
    if "sprache" in d:
        projekt["sprache"] = d["sprache"]
    dateien = {"projekt.json": kodiert(projekt)}
    for rolle, inhalt in entwerfen(d, quellen, frueher).items():
        if rolle == "uebergabe" and hinweise:
            dateien[quellen[rolle]] = hinweise if beilage else inhalt + "\n" + hinweise
        elif rolle not in bestand or (rolle == "absicht" and frueher):
            dateien[quellen[rolle]] = inhalt
    basis = dict(pfad=str(wurzel), paketpfad=str(PAKET), arbeitsbereich=identitaet,
                 kurzname=d["kurzname"], ziel=d["ziel"], lagebild=d["lagebild"], **d["last"])
    abdruck = summe(kodiert([basis, d, bestand, dateien]).encode("utf-8"))
    quittung = kodiert(dict(freigabe=abdruck, pfad=str(wurzel), arbeitsbereich=identitaet, interview=d))
    last.pruefe(len(quittung.encode("utf-8")) <= 2 * GRENZE)
    wieder = ordner.exists()
    fordere(not wieder or gleich(ordner / "einrichtung.json", quittung),
            "Lokaler Name belegt oder Plan geändert. Vorhandene Zuordnung abgleichen.")
    fehlt = []
    for relativ, inhalt in dateien.items():
        pfad = verzeichnis / relativ
        last.pruefe(pfad.resolve() == pfad and not pfad.is_symlink())
        last.pruefe(len(inhalt.encode("utf-8")) <= GRENZE)
        fordere(not pfad.parent.exists() or pfad.parent.is_dir(), "Übergeordneten Ordner prüfen.")
        if pfad.exists():
            fordere(wieder and gleich(pfad, inhalt),
                    "Bestand an koordination/" + relativ + " erhalten. Quelle oder Übergabe prüfen.")
        else:
            fehlt.append(relativ)
    fordere(not (ordner / "laufversuch.json").exists() and not (ordner / "laufbeleg.json").exists(),
            "Ein Laufversuch liegt vor. Bindung, Beleg und Laufübersicht abgleichen. Keine Wiederholung.")
    lauf_frei(d["ziel"])
    return ordner, basis, dateien, fehlt, quittung, abdruck


def einrichten(d, freigabe=None):
    zustand = plan(d)
    if zustand is None:
        return
    ordner, basis, dateien, fehlt, quittung, abdruck = zustand
    wurzel = Path(basis["pfad"])
    pruefe_regelstand(d, wurzel)
    sperre = d.get("regelabgleich", {}).get("klaeren")
    halt = "Halt. Offene Fragen zur Einrichtung zuerst klären und Vorschau neu vorlegen."
    if freigabe is None:
        print("Vorschau für", basis["pfad"])
        if "regelabgleich" in d:
            print("Regelabgleich für AGENTS.md. Das Original bleibt unverändert.", kodiert(d["regelabgleich"]))
        print("Vorhandene Quellen bleiben unverändert.", kodiert(d["vorhanden"]))
        print("Neue Dateien unter koordination", kodiert(fehlt))
        print("Geplanter Inhalt", kodiert(dateien))
        print("Private Zuordnung, Interview und Belege in", ordner, kodiert(basis))
        print("Ein neuer Lauf. Kein Agentenstart. Keine Aktivierung von Diensten.")
        if basis["lagebild"]:
            print("Process Health · one check by the current lead in the new run. This may use AI quota. "
                  "No ongoing follow-ups are enabled." if d.get("sprache") == "en" else
                  "Process Health · einmaliger Abgleich durch die aktuelle Leitung im neuen Lauf, "
                  "möglicher KI-Verbrauch. Keine dauerhafte Aktivierung.")
        if sperre:
            print(halt)
        else:
            print("Nur gelesen. Prüfwert", abdruck)
        return
    fordere(not sperre, halt)
    fordere(freigabe == abdruck, "Die Vorschau stimmt nicht mehr. Neu vorlegen.")
    if not ordner.exists():
        ordner.parent.mkdir(mode=0o700, exist_ok=True)
        ordner.mkdir(mode=0o700)
        neu(ordner / "einrichtung.json", quittung)
    for name in fehlt:
        pruefe_regelstand(d, wurzel)
        neu(wurzel / "koordination" / name, dateien[name])
    # Direkt vor der einzigen Orca-Änderung erneut Ziel, Belege, Inhalte und Bindung lesen.
    aktuell = plan(d)
    fordere(aktuell and aktuell[-1] == abdruck and not aktuell[3], "Bestand geändert. Anlage angehalten.")
    pruefe_regelstand(d, wurzel)
    neu(ordner / "laufversuch.json", kodiert(dict(freigabe=abdruck, datum=d["datum"], ziel=d["ziel"])))
    pruefe_regelstand(d, wurzel)
    antwort = last.orca("orchestration", "run-create", "--objective", d["ziel"], "--full")
    fordere(antwort.get("run", {}) and antwort["run"].get("id"),
            "Laufergebnis unklar. Laufübersicht prüfen. Keinen weiteren Lauf anlegen.")
    lauf = antwort["run"]["id"]
    neu(ordner / "laufbeleg.json", kodiert(dict(lauf=lauf)))
    last.pruefe(isinstance(lauf, str) and not lauf.startswith("-"))
    jetzt = last.orca("orchestration", "run-current", "--full")["run"]
    gezeigt = last.orca("orchestration", "run-show", "--id", lauf, "--full")["run"]
    generation = gezeigt["consumer_generation"]
    last.pruefe(type(generation) is int and generation > 0)
    for r in (jetzt, gezeigt):
        last.pruefe(r["id"] == lauf and r["objective"] == d["ziel"] and not r.get("legacy")
                    and r["consumer_generation"] == generation)
    last.pruefe(last.bereich(last.arbeitsort()) == basis["arbeitsbereich"])
    lokal = dict(basis, lauf=lauf, generation=generation, freigabe=abdruck, datum=d["datum"])
    neu(ordner / "ort.json", kodiert(lokal))
    last.pruefe(last.zuordnung() == (ordner, lokal))
    print("Lauf und Unterlagen bestätigt. Erster Bauauftrag lokal vorbereitet.")
    print("Als Nächstes Rollen, SysEng und unabhängigen Abgleich klären. Kein Auftrag gestartet.")
    if lokal["lagebild"]:
        import prozess
        result = prozess.after("setup")
        if d.get("sprache", "de") == "en":
            print("Lead assignment · reconcile questions, roadmap and architecture now under section 8. "
                  "Read back the reports and check Process Health.")
        else:
            print("Auftrag an die Leitung · Fragen, Roadmap und Architektur jetzt nach Abschnitt 8 "
                  "abgleichen, zurücklesen und Prozessstand prüfen.")
        print("Process Health", result.get("issues", result["status"]))


def main():
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    parser.add_argument("--freigabe", help="Prüfwert der ausdrücklich angenommenen Vorschau")
    parser.add_argument("--fortsetzen", help="Privates Interview für den bestätigten Kurznamen lesen")
    args = parser.parse_args()
    try:
        if args.fortsetzen is not None:
            d = fortsetzung(args.fortsetzen)
        else:
            roh = sys.stdin.buffer.read(GRENZE + 1)
            last.pruefe(len(roh) <= GRENZE)
            d = json.loads(roh.decode("utf-8-sig"), object_pairs_hook=eindeutig)
        einrichten(d, args.freigabe)
        return 0
    except Konflikt as e:
        print(str(e))
    except (OSError, ValueError, KeyError, TypeError, AttributeError, RuntimeError, OverflowError):
        print("Interview, Pfade oder lokale Orca-Zuordnung unklar. Einstellungen und Belege prüfen.")
    if args.freigabe is not None:
        print("Vor einer Fortsetzung vorhandene Belege und Stand abgleichen.")
    return 2


if __name__ == "__main__":
    sys.exit(main())
