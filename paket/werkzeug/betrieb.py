"""Lokale Betreuung eines eingerichteten Projekts. Aufruf mit -I -B -X utf8."""
import argparse
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import time


def pruefe(wert):
    if not wert:
        raise ValueError()


def paketmodul():
    basis = Path(__file__).resolve().parent
    datei = basis / "last.py"
    pruefe(sys.flags.isolated and Path.cwd().resolve() not in datei.parents)
    pruefe(datei.resolve(strict=True) == datei and datei.is_file())
    spec = importlib.util.spec_from_file_location("paket_last", str(datei))
    modul = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(modul)
    return modul


def hashwert(text):
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def ort(last, name, art):
    last.kurzname(name)
    last.lokales_ziel()
    datei = Path.home().resolve() / ".orca-vorgehen" / name / "ort.json"
    last.dateipruefung(datei)
    lokal = last.lesen(datei)
    wahl = lokal["betrieb"]
    feld = {"einstieg": "wissen", "melden": "wecker"}.get(art, art)
    pruefe(wahl[feld] is True)
    if art == "stunde":
        pruefe(lokal.get("lagebild") is True)
    pruefe(lokal["kurzname"] == name and Path(lokal["pfad"]).is_absolute())
    pruefe(Path(lokal["pfad"]).resolve(strict=True) == Path.cwd().resolve())
    for feld in ("arbeitsbereich", "lauf", "generation"):
        pruefe(wahl[feld] == lokal[feld] and type(wahl[feld]) is type(lokal[feld]))
    vorpruefung = art in ("wecker", "stunde", "messen")
    ordner, bestaetigt = last.zuordnung(ohne_absender=vorpruefung)
    pruefe(ordner == datei.parent and lokal == bestaetigt)
    return ordner, lokal


def einstieg(wahl):
    regel, eingang = (Path(wahl[k]) for k in ("regeldatei", "eingang"))
    for pfad in (regel, eingang):
        pruefe(pfad.is_absolute() and not pfad.as_posix().startswith("//"))
        pruefe(pfad.resolve(strict=True) == pfad)
    pruefe(eingang not in regel.parents)
    pruefe(regel.is_file() and regel.stat().st_nlink == 1 and eingang.is_dir())
    pruefe(os.access(regel, os.R_OK))
    pruefe(os.access(eingang, os.R_OK | os.X_OK))
    return ("Wissensablage zugeordnet. Leitung prüft die freigegebene Regeldatei "
            "gemäß Skill. Eingang geschlossen lassen.")


def aufruf(datei, *args):
    programm = Path(__file__).resolve().parent / datei
    pruefe(programm.resolve(strict=True) == programm and programm.is_file())
    subprocess.run([sys.executable, "-I", "-B", "-X", "utf8", str(programm), *args],
                   stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                   stderr=subprocess.DEVNULL, timeout=100, check=True)


def stunde(last, lokal):
    arbeit = last.orca("worktree", "current")["worktree"]
    pruefe(last.bereich(arbeit) == lokal["arbeitsbereich"])
    pruefe(arbeit["hostId"] == "local" and Path(arbeit["path"]).resolve() == Path.cwd().resolve())
    identitaet = (arbeit.get("identity") or {}).get("key")
    arbeitsort = "identity:" + identitaet if identitaet else arbeit["id"]
    pruefe(isinstance(arbeitsort, str) and arbeitsort.strip())
    schluessel = hashwert(arbeitsort)
    datei = Path.home().resolve() / ".orca-vorgehen" / "ansichten" / (schluessel + ".json")
    last.dateipruefung(datei)
    start = int(time.time() * 1000)
    aufruf("lage.py")
    last.dateipruefung(datei)
    lage = last.lesen(datei)
    jetzt = int(time.time() * 1000)
    pruefe(type(lage["schema"]) is int and lage["schema"] == 1)
    pruefe(lage["arbeitsbereich"] == schluessel and lage["projekt"] == lokal["kurzname"])
    pruefe(type(lage["zeit"]) is int and max(start, jetzt - 900000) <= lage["zeit"] <= jetzt)
    aufgaben, entscheidungen = lage["auftraege"], lage["entscheidungen"]
    pruefe(isinstance(aufgaben, list) and isinstance(entscheidungen, list))
    pruefe(isinstance(lage["budgets"], list) and isinstance(lage["hinweise"], list))
    pruefe(all(isinstance(e, str) and e for e in entscheidungen))
    status = [a["zustand"] for a in aufgaben]
    pruefe(all(s in ("pending", "ready", "dispatched", "failed", "blocked") for s in status))
    fach = lage.get("fachfragen")
    anzahl = len(fach["offen"]) if fach is not None else "unbekannt"
    if fach and fach["offen"]:
        aktion = "Antworten im laufenden Gespräch mit der Leitung klären."
    elif entscheidungen:
        aktion = "Offene Entscheidung mit der zuständigen Person klären."
    elif "failed" in status or "blocked" in status:
        aktion = "Hindernis mit dem letzten Prüfbeleg abgleichen."
    elif "dispatched" in status:
        aktion = "Zusätzlich die aktiven Zuteilungen und Rückfragen abgleichen."
    elif "ready" in status:
        aktion = "Für den nächsten freien Auftrag Rollen, Trennung und Kosten prüfen."
    else:
        aktion = "Übergabe und Abnahmekriterien abgleichen."
    return ("Aufträge {}, Orca-Sperren {}, Fachfragen {}, Hinweise {}. Leitung führt "
            "„vorgehen stand --lesen“ aus. {} Keine automatische Vergabe."
            .format(len(status), len(entscheidungen), anzahl, len(lage["hinweise"]), aktion))


def offen(last, lokal):
    lauf = lokal["lauf"]
    antwort = last.orca("orchestration", "gate-list", "--run", lauf, "--full")
    pruefe(isinstance(antwort["gates"], list))
    for key in ("truncated", "hasMore", "has_more", "nextCursor", "next_cursor"):
        pruefe(antwort.get(key) in (None, False, ""))
    for key in ("run_id", "runId"):
        pruefe(antwort.get(key, lauf) == lauf)
    pruefe(antwort.get("total", len(antwort["gates"])) == len(antwort["gates"]))
    gesehen, ausloeser = set(), set()
    for gate in antwort["gates"]:
        kennung = gate["id"]
        pruefe(isinstance(kennung, str) and kennung.strip() and kennung not in gesehen)
        gesehen.add(kennung)
        pruefe(gate["run_id"] == lauf and gate["status"] in ("pending", "resolved"))
        if gate["status"] == "pending":
            pruefe(gate.get("resolution") is None)
            ausloeser.add(hashwert(json.dumps([lauf, lokal["generation"], kennung])))
    return ausloeser


def kostenpruefung(last, ordner, lokal):
    datei = ordner / ("messung-" + lokal["reihe"] + ".jsonl")
    last.dateipruefung(datei)
    punkt = {}
    with datei.open(encoding="utf-8") as quelle:
        for zeile in quelle:
            if zeile.strip():
                punkt = json.loads(zeile)
    jetzt = time.time()
    pruefe(0 <= jetzt - punkt["zeit"] < 300)
    werte = last.verteilung(lokal, [punkt])
    for name in (lokal["betrieb"]["meldebudget"], lokal["leitung"]):
        pruefe(name in lokal["budgets"])
        wert = werte[name]
        pruefe(wert["ok"] is True and wert["sperre"] is None and wert["aktiv"] is not None)
        for fenster in ("woche", "kurz"):
            pruefe(wert[fenster]["ende"] > jetzt)


def wecken(last, ordner, lokal, senden, lesen):
    datei = ordner / "wecker.jsonl"
    sperre = ordner / "wecker.lock"
    last.dateipruefung(datei)
    if not lesen:
        sperre.touch(mode=0o600, exist_ok=False)
        marke = sperre.stat()
    try:
        # Eine Reservierung pro Entscheidung. Bei Unsicherheit manuell abgleichen.
        bereit, versucht = {}, set()
        if datei.exists():
            with datei.open(encoding="utf-8") as quelle:
                for zeile in quelle:
                    eintrag = json.loads(zeile)
                    zeit, ids = eintrag["zeit"], eintrag["ids"]
                    pruefe(type(zeit) is int and isinstance(ids, list) and ids)
                    pruefe(all(re.fullmatch("[a-f0-9]{64}", i) for i in ids))
                    if eintrag["art"] == "bereit":
                        bereit.update(dict.fromkeys(ids, zeit))
                    else:
                        pruefe(eintrag["art"] == "versucht")
                        versucht.update(ids)
        aktuell = offen(last, lokal)
        jetzt = int(time.time())
        wartend = (aktuell & bereit.keys()) - versucht
        if any(not 0 <= jetzt - bereit[i] < 300 for i in wartend):
            return 2, "Unbestätigte Reservierung. Post und Zeitplan von Hand prüfen."
        if senden:
            ids = wartend
        else:
            ids = aktuell - bereit.keys() - versucht
        if not ids:
            return 1, "Kein neuer belegter Anlass. Nur Entscheidungssperren geprüft."
        if lesen:
            return 1, "Vorschau mit neuer wartender Entscheidung. Keine Reservierung."
        # Ein kurzer, vorher genehmigter Aufruf auch ohne belastbare Langzeitrate.
        try:
            kostenpruefung(last, ordner, lokal)
        except (ValueError, KeyError, TypeError, OSError):
            return 2, "Meldebudget gesperrt oder unklar. Entscheidung von Hand prüfen."
        # Unmittelbar vor der Reservierung erneut prüfen. Keine fremde Bindung nutzen.
        pruefe(last.zuordnung(ohne_absender=not senden) == (ordner, lokal))
        if senden:
            pruefe(last.orca("orchestration", "run-current", "--full")["run"] is None)
        with datei.open("a", encoding="utf-8") as ziel:
            ziel.write(json.dumps(dict(zeit=jetzt, ids=sorted(ids),
                                       art="versucht" if senden else "bereit")) + "\n")
            ziel.flush()
            os.fsync(ziel.fileno())
        if not senden:
            return 0, "Neue wartende Entscheidung. Meldesitzung freigegeben."
        beleg = last.orca("orchestration", "send", "--to", "run:" + lokal["lauf"],
                          "--type", "handoff", "--subject", "Entscheidung prüfen",
                          "--body", "Bitte vorgehen stand --lesen ausführen und die wartende "
                                    "Entscheidung nach Projektregeln klären.")
        if not beleg:
            return 2, "Versand unklar. Post von Hand prüfen, nicht erneut senden."
        return 0, "Versand versucht. Empfang im Lauf prüfen."
    finally:
        if not lesen:
            pruefe(os.path.samestat(marke, sperre.lstat()) and sperre.stat().st_size == 0)
            sperre.unlink()


def main():
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    parser.add_argument("projekt")
    parser.add_argument("art", choices=("messen", "wecker", "melden", "stunde", "einstieg"))
    parser.add_argument("--lesen", action="store_true", help="Nur Zuordnung und ggf. Sperren prüfen")
    args = parser.parse_args()
    abschnitt = "Zuordnung oder Freigabe"
    auskunft = None
    try:
        last = paketmodul()
        ordner, lokal = ort(last, args.projekt, args.art)
        if args.art == "einstieg":
            abschnitt = "Wissensablage"
            print(einstieg(lokal["betrieb"]))
            return 0
        last.konfiguration(lokal)
        if not args.lesen:
            auskunft = ordner / ("betrieb-" + args.art + ".txt")
            last.dateipruefung(auskunft)
        if args.art != "melden" and not args.lesen:
            abschnitt = "Messung"
            aufruf("last.py", "messen")
        code, meldung = 1, "Zuordnung geprüft." if args.lesen else "Messaufruf abgeschlossen."
        if args.art in ("wecker", "melden"):
            abschnitt = "Entscheidung oder Meldestatus"
            code, meldung = wecken(last, ordner, lokal, args.art == "melden", args.lesen)
        elif args.art == "stunde" and not args.lesen:
            abschnitt = "Stundenrunde"
            meldung = stunde(last, lokal)
    except (OSError, ValueError, KeyError, TypeError, AttributeError, ImportError,
            OverflowError, RuntimeError, subprocess.SubprocessError):
        code, meldung = 2, abschnitt + " unklar. Manuell mit „vorgehen stand --lesen“ prüfen."
    if auskunft:
        try:
            last.dateipruefung(auskunft)
            zeit = time.strftime("%Y-%m-%d %H:%M:%S UTC", time.gmtime())
            auskunft.write_text(zeit + "  " + meldung + "\n", encoding="utf-8")
        except (OSError, ValueError, RuntimeError):
            print("Betriebsprotokoll unklar. Wirkung manuell prüfen.")
            return 2
    print(meldung)
    return code


if __name__ == "__main__":
    sys.exit(main())
