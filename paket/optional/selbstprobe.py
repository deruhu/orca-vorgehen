"""Offline-Selbstprobe mit erfundenen Daten. Start mit -I -B -X utf8."""
from contextlib import redirect_stderr, redirect_stdout
import hashlib
import html
import importlib.util
import io
import json
import os
from pathlib import Path
import stat
import subprocess
import sys
import tempfile
import time
from types import SimpleNamespace
from unittest.mock import patch


def pruefe(wert):
    if not wert:
        raise ValueError()


def typ(pfad):
    stand = pfad.lstat()
    # Auch Verzeichnisverbindungen unter Windows nicht betreten.
    pruefe(not getattr(stand, "st_file_attributes", 0) & stat.FILE_ATTRIBUTE_REPARSE_POINT)
    if stat.S_ISDIR(stand.st_mode):
        return "ordner"
    pruefe(stat.S_ISREG(stand.st_mode) and stand.st_nlink == 1)
    pruefe(stand.st_size <= 32 * 1024 * 1024)
    return "datei"


def dateien(ordner, namen=None):
    for pfad in ordner.iterdir():
        if typ(pfad) == "ordner":
            kinder = None
            if namen is not None:
                kinder = [n.split("/", 1)[1] for n in namen if n.startswith(pfad.name + "/")]
                pruefe(kinder)
            yield from dateien(pfad, kinder)
        else:
            yield pfad


def laden(paket, name):
    pfad = paket / "werkzeug" / (name + ".py")
    spec = importlib.util.spec_from_file_location(name, str(pfad))
    modul = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(modul)
    return modul


def lieferung(paket):
    # Keine Pfade aus der Prüfliste öffnen. Erst nach dem Abgleich Code laden.
    pruefe(typ(paket / "SHA256SUMS") == "datei")
    liste = (paket / "SHA256SUMS").read_bytes()
    zeilen = liste.decode("utf-8").splitlines()
    namen = [z.split("  ", 1)[1] for z in zeilen]
    # Der Finder legt beim Öffnen eines Ordners eigene Ansichtsoptionen an.
    bestand = {p.relative_to(paket).as_posix(): p for p in dateien(paket, namen)
               if p.name != ".DS_Store"}
    del bestand["SHA256SUMS"]
    pruefe(len(namen) == len(bestand) and set(namen) == bestand.keys())
    pruefe({"optional/selbstprobe.py", "werkzeug/fassungen.py", "werkzeug/last.py",
            "werkzeug/compact.py", "werkzeug/wecker.py", "werkzeug/prozess.py", "werkzeug/abgleich.py", "werkzeug/lage.py", "werkzeug/roadmap.py", "werkzeug/architektur.py", "werkzeug/lage.html", "werkzeug/einrichten.py",
            "vorlagen/interview.json", "VERSION"} <= bestand.keys())
    for zeile, name in zip(zeilen, namen):
        summe = hashlib.sha256(bestand[name].read_bytes()).hexdigest()
        pruefe(zeile == summe + "  " + name)
    fassungen = laden(paket, "fassungen")
    fassungen.manifest(liste)
    version = bestand["VERSION"].read_text(encoding="utf-8").strip()
    fassungen.nummer(version)
    return version


def probe(paket, version, wurzel):
    projekt = wurzel / "Bunte Würfel"
    quelle = projekt / "koordination"
    quelle.mkdir(parents=True)
    ort = wurzel / ".orca-vorgehen" / "spiel"
    ort.mkdir(parents=True)
    os.chdir(projekt)
    projekt = Path.cwd().resolve()
    pruefe(Path.home().resolve() == wurzel)

    rollen = "einstieg absicht umfang architektur pruefung uebergabe bau".split()
    (quelle / "Entwürfe.md").write_text("Würfel sortieren", encoding="utf-8")
    plan = dict(kurzname="spiel", paket=version, fachquellen=[], grenzen={"kosten": "keine"},
                quellen=dict.fromkeys(rollen, "Entwürfe.md"))
    (quelle / "projekt.json").write_text(json.dumps(plan), encoding="utf-8")
    lokal = dict(kurzname="spiel", pfad=str(projekt), arbeitsbereich="instance:wiese",
                 lauf="runde", generation=1, ziel="Sortieren", lagebild=True, reihe="probe",
                 leitung="rot", vertretung=None, je_tag=5, max_vertretung=10, kurzstopp=90,
                 budgets={"rot": dict(quelle="ton", anbieter="a", agenten=["formen"]),
                          "blau": dict(quelle="farbe", anbieter="b", agenten=["malen"])})
    (ort / "ort.json").write_text(json.dumps(lokal), encoding="utf-8")

    arbeit = dict(id="brett", path=str(projekt), instanceId="wiese", hostId="local")
    lauf = dict(id="runde", objective="Sortieren", consumer_generation=1)
    auftrag = dict(id="wurf", title="Würfel prüfen", status="ready")
    ende = int(time.time() * 1000) + 86400000
    rot = dict(usedPercent=65, resetsAt=ende)
    blau = dict(usedPercent=10, resetsAt=ende)
    antworten = {
        "worktree current": dict(worktree=arbeit),
        "orchestration run-current --full": dict(run=lauf),
        "orchestration run-show --id runde --full": dict(run=lauf),
        "account list": dict(rateLimits=dict(ton=dict(weekly=rot, session=rot),
                                             farbe=dict(weekly=blau, session=blau))),
        "agent list --state working": dict(agents=[dict(agent="formen", state="working")]),
        "orchestration task-list --run runde": dict(runId="runde", tasks=[auftrag]),
        "orchestration task-list --run runde --full": dict(runId="runde", count=1, tasks=[
            dict(id="wurf", task_title="Würfel prüfen", run_id="runde", status="ready")]),
        "orchestration gate-list --run runde --status pending": dict(runId="runde", gates=[]),
        "orchestration worker-list --run runde": dict(workers=[], scope=dict(run="runde"),
                                                       page=dict(nextCursor=None)),
    }
    anfragen = set()

    def orca(*args, ohne_absender=False):
        befehl = " ".join(args)
        anfragen.add(befehl)
        if args[:2] == ("orchestration", "worker-list") and args[-1] == "--full":
            befehl = " ".join(args[:-1])
        return antworten[befehl]

    last = laden(paket, "last")
    last.orca = orca
    with patch.dict(sys.modules, {"last": last}), patch.object(sys, "path", sys.path.copy()):
        lage = laden(paket, "lage")
    pruefe(lage.last is last)
    pruefe(last.zuordnung() == (ort, lokal))
    antworten["orchestration run-current --full"] = dict(run=None)
    pruefe(last.zuordnung() == (ort, lokal))
    with patch.dict(arbeit, instanceId="fremd"):
        try:
            last.zuordnung()
        except ValueError:
            pass
        else:
            raise ValueError()

    last.konfiguration(lokal)
    punkt = last.messpunkt(lokal["budgets"])
    messung = ort / "messung-probe.jsonl"
    messung.write_text(json.dumps(punkt) + "\n", encoding="utf-8")

    def stand():
        return {p: (p.stat().st_mtime_ns, p.read_bytes()) for p in dateien(wurzel)}

    vorher = stand()
    anfragen.clear()
    with patch.object(sys, "argv", ["last.py", "messen", "--lesen"]):
        pruefe(last.main() == 0)
    pruefe({"account list", "agent list --state working"} <= anfragen and vorher == stand())

    args = SimpleNamespace(aufgabe="wurf", geeignet=["rot", "blau"], weiter=None,
                           bau=None, pflicht=False)
    werte = last.verteilung(lokal, [punkt])
    rat = last.empfehlung(lokal, werte, args.geeignet)
    pruefe(werte["rot"]["aktiv"] == 1 and "blau" in rat)
    pruefe(lokal["lagebild"] is True)
    daten = lage.sammeln(args, ort, lokal)
    pruefe(daten["abgleich"] == "syseng")
    pruefe(daten["auftraege"][0]["auswahl"] and rat in daten["empfehlung"])
    pruefe(daten["entscheidungen"] == [] and not daten["hinweise"])
    seite = lage.schreiben(ort, daten)
    pruefe(seite == ort.parent / "ansichten" / (daten["arbeitsbereich"] + ".html"))
    pruefe(last.lesen(seite.with_suffix(".json")) == daten)
    ansicht = seite.read_text(encoding="utf-8")
    pruefe(html.escape(daten["empfehlung"]) in ansicht and str(daten["zeit"]) in ansicht)


def main():
    if not sys.flags.isolated or not sys.dont_write_bytecode or not sys.flags.utf8_mode:
        print("Bitte mit den Python-Optionen -I -B -X utf8 starten.")
        return 2
    meldung = "Paket unvollständig oder verändert. ZIP erneut in einen leeren Ordner entpacken."
    try:
        with redirect_stdout(io.StringIO()), redirect_stderr(io.StringIO()):
            skript = Path(__file__).absolute()
            pruefe(skript.parent.name == "optional")
            paket = skript.parents[1].resolve(strict=True)
            version = lieferung(paket)
            meldung = ("Offline-Selbstprobe fehlgeschlagen. Temporären Ordner auf Schreibrechte "
                       "prüfen und die frisch entpackte ZIP erneut testen.")
            start = Path.cwd()
            with tempfile.TemporaryDirectory(prefix="Probe ") as temp:
                wurzel = Path(temp).resolve()
                umgebung = dict(HOME=str(wurzel), USERPROFILE=str(wurzel), PATH=str(wurzel))
                try:
                    with patch.object(os, "environ", umgebung), \
                            patch.object(subprocess, "Popen", side_effect=RuntimeError):
                        probe(paket, version, wurzel)
                finally:
                    os.chdir(start)
    except (Exception, SystemExit):
        print(meldung)
        return 2
    print("Offline-Selbstprobe " + version + " bestanden. Alle Prüfsummen stimmen.")
    print("Mit Beispieldaten geprüft wurden Zuordnung, Lesemodus, Lastausgleich und Lagebild (HTML und JSON).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
