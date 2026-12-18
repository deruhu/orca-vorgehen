"""Offline-Proben. Nur temporäre Projektdaten, kein Orca-Aufruf."""
import contextlib
import hashlib
import importlib.util
import io
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import time
import unittest
from unittest.mock import patch


QUELLE = Path(__file__).resolve().parents[1] / "werkzeug"


def schreibe(pfad, wert):
    pfad.write_text(json.dumps(wert), encoding="utf-8")


class Betrieb(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory(prefix="Probe mit Platz ")
        self.addCleanup(temp.cleanup)
        wurzel = Path(temp.name).resolve()
        self.addCleanup(lambda: self.assertFalse(any(p.is_symlink() for p in wurzel.rglob("*"))))
        self.projekt = wurzel / "Bunte Karten"
        k = self.projekt / "koordination"
        k.mkdir(parents=True)
        self.ordner = wurzel / ".orca-vorgehen" / "karten"
        self.ordner.mkdir(parents=True)
        env = patch.dict(os.environ, {"HOME": str(wurzel), "USERPROFILE": str(wurzel),
                                      "PATH": str(wurzel), "ORCA_ENVIRONMENT": "local",
                                      "ORCA_PAIRING_CODE": ""})
        env.start()
        self.addCleanup(env.stop)
        self.assertEqual(Path.home().resolve(), wurzel)
        self.addCleanup(os.chdir, Path.cwd())
        os.chdir(self.projekt)
        for modul in ("last", "json", "betrieb"):
            Path(modul + ".py").write_text("raise AssertionError()", encoding="ascii")
        paket = wurzel / "Test Paket"
        paket.mkdir()
        for datei in ("betrieb.py", "last.py"):
            shutil.copyfile(QUELLE / datei, paket / datei)
        self.skript = paket / "betrieb.py"
        spec = importlib.util.spec_from_file_location("probe", str(self.skript))
        self.b = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(self.b)
        self.last = self.b.paketmodul()
        self.b.paketmodul = lambda: self.last
        self.last.orca = self.orca
        self.b.aufruf = self.aufruf
        version = (QUELLE.parent / "VERSION").read_text(encoding="utf-8").strip()
        self.assertEqual(version, self.last.VERSION)
        rollen = "einstieg absicht umfang architektur pruefung uebergabe bau".split()
        schreibe(k / "projekt.json", dict(kurzname="karten", paket=version,
                 grenzen={"kosten": "keine"}, quellen=dict.fromkeys(rollen, "karte.md")))
        (k / "karte.md").touch()
        self.regel = wurzel / "Spielregeln.md"
        self.regel.write_text("Vertraulicher Testinhalt", encoding="utf-8")
        self.eingang = wurzel / "Nur Eingang"
        self.eingang.mkdir()
        (self.eingang / "Eintrag").touch()
        self.wahl = dict(arbeitsbereich="pappe", lauf="spiel", generation=3,
                         messen=True, wecker=True, stunde=True, wissen=True, meldebudget="rot",
                         regeldatei=str(self.regel), eingang=str(self.eingang))
        self.ort = dict(kurzname="karten", lagebild=True, pfad=str(self.projekt), arbeitsbereich="pappe",
                        lauf="spiel", ziel="Sortieren", generation=3, betrieb=self.wahl,
                        leitung="rot", vertretung=None, je_tag=5, max_vertretung=10,
                        kurzstopp=90, reihe="test", budgets={
                            "rot": dict(anbieter="a", quelle="holz", agenten=["pinseln"])})
        self.runinfo = dict(id="spiel", objective="Sortieren", consumer_generation=3)
        self.gebunden = None
        self.terminal = True
        self.arbeit = dict(path=str(self.projekt), identity=dict(key="pappe"),
                           id="papier", hostId="local")
        self.gate = dict(id="frage", status="pending", run_id="spiel")
        self.gates = {"gates": [self.gate]}
        self.post = []
        self.beleg = {"ok": True}
        self.fenster = dict(usedPercent=10, resetsAt=int(time.time()*1000) + 3600000)
        self.messung = self.ordner / "messung-test.jsonl"
        self.schluessel = hashlib.sha256(b"identity:pappe").hexdigest()
        self.ansicht = dict(schema=1, arbeitsbereich=self.schluessel, projekt="karten",
                             auftraege=[dict(zustand="ready")], entscheidungen=[],
                             budgets=[], hinweise=[])
        self.befehle = []

    def orca(self, *args, ohne_absender=False):
        self.befehle.append(args)
        if args == ("worktree", "current"):
            return dict(worktree=self.arbeit)
        if args == ("orchestration", "run-current", "--full"):
            if not self.terminal and not ohne_absender:
                return {}
            return dict(run=self.gebunden)
        if args == ("orchestration", "run-show", "--id", "spiel", "--full"):
            return dict(run=self.runinfo)
        if args == ("orchestration", "gate-list", "--run", "spiel", "--full"):
            return self.gates
        if args[:2] == ("orchestration", "send"):
            self.post.append(args)
            return self.beleg
        if args == ("account", "list"):
            return dict(rateLimits=dict(holz=dict(weekly=self.fenster, session=self.fenster)))
        if args == ("agent", "list", "--state", "working"):
            return dict(agents=[])
        self.fail(args)

    def aufruf(self, *args):
        if args == ("lage.py",):
            pfad = self.ordner.parent / "ansichten"
            pfad.mkdir(exist_ok=True)
            self.ansicht.setdefault("zeit", int(time.time() * 1000))
            schreibe(pfad / (self.schluessel + ".json"), self.ansicht)
        else:
            self.assertEqual(args, ("last.py", "messen"))
            with patch.object(sys, "argv", list(args)), contextlib.redirect_stdout(io.StringIO()):
                self.assertEqual(self.last.main(), 0)

    def start(self, *args):
        schreibe(self.ordner / "ort.json", self.ort)
        ausgabe = io.StringIO()
        with patch.object(sys, "argv", ["betrieb", "karten", *args]), \
                contextlib.redirect_stdout(ausgabe):
            code = self.b.main()
        self.text = ausgabe.getvalue()
        self.assertNotIn("Vertraulicher", self.text)
        self.assertNotIn(str(self.projekt.parent), self.text)
        return code

    def test_isolierter_start_ohne_freigabe(self):
        self.wahl["wissen"] = False
        schreibe(self.ordner / "ort.json", self.ort)
        prozess = subprocess.run([sys.executable, "-I", "-B", "-X", "utf8", str(self.skript),
                                  "karten", "einstieg"], capture_output=True, timeout=10)
        self.assertEqual(prozess.returncode, 2)
        self.assertIn(b"Freigabe", prozess.stdout)

    def test_aus_bleibt_aus(self):
        self.wahl.clear()
        for art in ("wecker", "messen", "stunde", "melden", "einstieg"):
            self.assertEqual(self.start(art), 2)
        self.assertFalse(self.befehle)
        self.assertFalse(self.messung.exists())

    def test_lokale_auswahl(self):
        for wert in (None, "", " ", "local", " local "):
            with self.subTest(wert=wert), patch.dict(os.environ):
                if wert is None:
                    os.environ.pop("ORCA_ENVIRONMENT", None)
                else:
                    os.environ["ORCA_ENVIRONMENT"] = wert
                self.assertEqual(self.start("stunde", "--lesen"), 1)
                self.assertEqual(self.last.zuordnung()[0], self.ordner)
        self.assertFalse(self.messung.exists())

    def test_fremdes_ziel(self):
        for name in ("ORCA_ENVIRONMENT", "ORCA_PAIRING_CODE"):
            with self.subTest(feld=name), patch.dict(os.environ, {name: "anderes"}):
                self.assertEqual(self.start("stunde"), 2)
                with self.assertRaises(ValueError):
                    self.last.zuordnung()
        self.assertFalse(self.befehle)
        self.assertFalse(self.messung.exists())

    def test_stunde_ohne_ansicht(self):
        for wert in (False, None, "true"):
            self.ort["lagebild"] = wert
            self.assertEqual(self.start("stunde"), 2)
        del self.ort["lagebild"]
        self.assertEqual(self.start("stunde"), 2)
        self.assertFalse(self.messung.exists())
        self.assertFalse(self.befehle)

    def test_bindung(self):
        self.runinfo["consumer_generation"] = 4
        self.assertEqual(self.start("wecker"), 2)
        self.runinfo["consumer_generation"] = 3
        self.gebunden = {"id": "anderes"}
        self.assertEqual(self.start("einstieg"), 2)
        self.gebunden = None
        self.wahl["lauf"] = "anderes"
        self.assertEqual(self.start("wecker"), 2)
        self.assertFalse(self.messung.exists())

    def test_ordner_ohne_identitaet(self):
        del self.arbeit["identity"]
        self.arbeit["instanceId"] = "karton"
        self.wahl["arbeitsbereich"] = self.ort["arbeitsbereich"] = "instance:karton"
        self.schluessel = hashlib.sha256(b"papier").hexdigest()
        self.ansicht["arbeitsbereich"] = self.schluessel
        self.assertEqual(self.start("stunde"), 1)
        self.arbeit["instanceId"] = "fremd"
        self.assertEqual(self.start("stunde"), 2)

    def test_ohne_terminal_nur_vorpruefung(self):
        self.terminal = False
        self.assertEqual(self.start("messen"), 1)
        self.assertEqual(self.start("stunde"), 1)
        self.assertEqual(self.start("wecker"), 0)
        self.assertEqual(self.start("melden"), 2)
        self.assertEqual(self.start("einstieg"), 2)
        self.assertFalse(self.post)

    def test_leerlauf_und_messung(self):
        self.gate["status"] = "resolved"
        self.assertEqual(self.start("wecker"), 1)
        self.assertEqual(self.start("messen"), 1)
        self.assertEqual(len(self.messung.read_text().splitlines()), 2)
        self.assertFalse(self.post)

    def test_doppelschutz(self):
        self.assertEqual(self.start("wecker", "--lesen"), 1)
        self.assertFalse(self.messung.exists())
        self.assertEqual(self.start("melden"), 1)
        self.assertEqual(self.start("wecker"), 0)
        self.assertEqual(self.start("wecker"), 1)
        self.assertEqual(self.start("melden"), 0)
        self.assertEqual(self.start("melden"), 1)
        self.assertEqual(len(self.post), 1)
        self.assertEqual(self.post[0][2:6], ("--to", "run:spiel", "--type", "handoff"))
        self.gate["id"] = "zweite"
        self.assertEqual(self.start("wecker"), 0)

    def test_budget(self):
        for grenze in (None, 90, 100):
            self.fenster["usedPercent"] = grenze
            self.assertEqual(self.start("wecker"), 2)
            self.assertIn("Meldebudget", self.text)
        self.assertFalse((self.ordner / "wecker.jsonl").exists())

    def test_unbekannt(self):
        for antwort in ({}, {"gates": None}, {"gates": [], "truncated": True},
                        {"gates": [], "nextCursor": "mehr"},
                        {"gates": [dict(self.gate, status="vielleicht")]},
                        {"gates": [dict(self.gate, run_id="fremd")]}):
            self.gates = antwort
            self.assertEqual(self.start("wecker"), 2)
        self.assertFalse(self.post)

    def test_zwischenzeitlich_erledigt(self):
        self.assertEqual(self.start("wecker"), 0)
        self.gate["status"] = "resolved"
        self.assertEqual(self.start("melden"), 1)
        self.assertFalse(self.post)

    def test_sperre_und_unklarer_versand(self):
        self.beleg = {}
        self.assertEqual(self.start("wecker"), 0)
        self.assertEqual(self.start("melden"), 2)
        self.assertEqual(self.start("melden"), 1)
        self.assertEqual(len(self.post), 1)
        (self.ordner / "wecker.lock").touch()
        self.assertEqual(self.start("wecker"), 2)

    def test_stunde(self):
        self.assertEqual(self.start("stunde"), 1)
        self.assertIn("Kosten", self.text)
        self.assertEqual(len(self.messung.read_text().splitlines()), 1)
        for aenderung in (dict(zeit=1), dict(zeit=10**14), dict(entscheidungen=None),
                          dict(arbeitsbereich="unbekannt"), dict(auftraege=[dict(zustand="?")])):
            with patch.dict(self.ansicht, aenderung):
                if "zeit" not in aenderung:
                    self.ansicht.pop("zeit", None)
                self.assertEqual(self.start("stunde"), 2)
        self.assertFalse(self.post)

    def test_einstieg(self):
        alt = Path.open
        def geprueft(pfad, *args, **kwargs):
            self.assertNotEqual(pfad, self.regel)
            self.assertNotIn(self.eingang, pfad.parents)
            return alt(pfad, *args, **kwargs)
        with patch.object(Path, "open", geprueft), patch.object(Path, "iterdir",
                                                               side_effect=AssertionError):
            for _ in range(2):
                self.assertEqual(self.start("einstieg"), 0)
            self.wahl["regeldatei"] = str(self.eingang / "Eintrag")
            self.assertEqual(self.start("einstieg"), 2)
            self.wahl["regeldatei"] = "datei"
            self.assertEqual(self.start("einstieg"), 2)
        self.assertFalse(self.messung.exists())


if __name__ == "__main__":
    unittest.main()
