"""Orca-Kontingente für das aktuelle, lokal zugeordnete Projekt. Python 3.8+."""
import argparse
import datetime
import json
import math
import os
from pathlib import Path
import re
import shutil
import stat
import subprocess
import sys
import time

VERSION = "0.21.0"
QUELLEN = ("einstieg", "absicht", "umfang", "architektur", "pruefung", "uebergabe", "bau")


def pruefe(wahr):
    if not wahr:
        raise ValueError()


def zahl(wert):
    return type(wert) in (float, int) and math.isfinite(wert) and wert >= 0


_desktop_cli = None


def orca(*args, ohne_absender=False, eingabe=None):
    """Keine Rohantworten, auch bei Fehlern nicht."""
    try:
        cli = _desktop_cli or shutil.which("orca")
        if not cli or Path.cwd().resolve() in Path(cli).resolve().parents:
            return {}
        # Windows kann eine Stapeldatei auch ohne shell=True durch cmd.exe ausführen.
        if os.name == "nt" and Path(cli).suffix.lower() != ".exe":
            return {}
        aufruf = subprocess.run([cli, *args, "--json"], timeout=40,
                                stdin=subprocess.DEVNULL if eingabe is None else None, input=eingabe, capture_output=True)
        daten = json.loads(aufruf.stdout)
        if (ohne_absender and daten.get("error", {}).get("code") == "no_active_sender_terminal"
                and args == ("orchestration", "run-current", "--full")):
            return {"run": None}
        if not aufruf.returncode and daten.get("ok") and isinstance(daten.get("result"), dict):
            return daten["result"]
    except (OSError, ValueError, subprocess.SubprocessError, AttributeError):
        pass
    return {}


def lesen(datei):
    return json.loads(datei.read_text(encoding="utf-8-sig"))


def bereich(arbeit):
    """Ordner ohne Worktree-Identität tragen eine eigene Instanzkennung."""
    key = (arbeit.get("identity") or {}).get("key")
    if key:
        pruefe(isinstance(key, str))
        return key
    instanz = arbeit["instanceId"]
    pruefe(isinstance(instanz, str) and instanz.strip())
    return "instance:" + instanz


def lokales_ziel():
    # Auch vom Agenten explizit leer gesetzte Umgebungswahl bedeutet lokal.
    pruefe(not os.environ.get("ORCA_PAIRING_CODE"))
    pruefe(os.environ.get("ORCA_ENVIRONMENT", "").strip() in ("", "local"))


def kurzname(name):
    pruefe(re.fullmatch("[a-z][a-z0-9-]{0,47}", name) and name != "ansichten")
    pruefe(not re.fullmatch("con|prn|aux|nul|com[0-9]|lpt[0-9]", name))


def arbeitsort():
    lokales_ziel()
    arbeit = orca("worktree", "current")["worktree"]
    ziel = Path(arbeit["path"])
    pruefe(ziel.is_absolute() and ziel.resolve() == Path.cwd().resolve() and arbeit["hostId"] == "local")
    return arbeit


def zuordnung(ohne_absender=False, *, mit_sprache=False):
    return _bindung(VERSION, ohne_absender, mit_sprache)


def _bindung(version, ohne_absender, mit_sprache=False):
    lokales_ziel()
    wurzel = Path.cwd().resolve()
    quelle = wurzel / "koordination" / "projekt.json"
    pruefe(quelle.resolve() == quelle and quelle.is_file())
    projekt = lesen(quelle)
    name = projekt["kurzname"]
    kurzname(name)
    pruefe(projekt["paket"] == version)
    pruefe(isinstance(projekt["grenzen"], dict) and projekt["grenzen"])
    for rolle in QUELLEN:
        relativ = Path(projekt["quellen"][rolle])
        dokument = (quelle.parent / relativ).resolve()
        pruefe(not relativ.anchor and wurzel in dokument.parents and dokument.is_file())
    ordner = Path.home().resolve() / ".orca-vorgehen" / name
    ort = ordner / "ort.json"
    pruefe(ort.resolve() == ort and wurzel not in ort.parents)
    dateipruefung(ort)
    lokal = lesen(ort)
    pfad = Path(lokal["pfad"])
    pruefe(pfad.is_absolute() and pfad.resolve() == wurzel and lokal["kurzname"] == name)
    arbeit = arbeitsort()
    pruefe(bereich(arbeit) == lokal["arbeitsbereich"] and lokal["arbeitsbereich"])
    lauf = lokal["lauf"]
    pruefe(isinstance(lauf, str) and lauf and not lauf.startswith("-"))
    jetzt = orca("orchestration", "run-current", "--full", ohne_absender=ohne_absender)["run"]
    pruefe(jetzt is None or jetzt["id"] == lauf)
    stand = orca("orchestration", "run-show", "--id", lauf, "--full")["run"]
    pruefe(stand["id"] == lauf and stand["objective"] == lokal["ziel"] and lokal["ziel"])
    pruefe(type(lokal["generation"]) is int and lokal["generation"] > 0)
    pruefe(stand["consumer_generation"] == lokal["generation"] and not stand.get("legacy"))
    if jetzt is not None:
        pruefe(jetzt["consumer_generation"] == lokal["generation"])
    sprache = projekt.get("sprache", "de")
    pruefe(sprache in ("de", "en"))
    return ordner, dict(lokal, sprache=sprache) if mit_sprache else lokal


def konfiguration(lokal):
    quellen, agenten = set(), set()
    budgets = lokal["budgets"]
    for name, b in budgets.items():
        pruefe(re.fullmatch("[a-z][a-z0-9-]{0,31}", name))
        pruefe(b["quelle"] and b["quelle"] not in quellen and b["anbieter"])
        quellen.add(b["quelle"])
        pruefe(isinstance(b["agenten"], list) and b["agenten"])
        for agent in b["agenten"]:
            pruefe(agent and agent not in agenten)
            agenten.add(agent)
    pruefe(lokal["leitung"] in budgets)
    pruefe(lokal["vertretung"] is None or lokal["vertretung"] in budgets)
    for feld in ("je_tag", "max_vertretung", "kurzstopp"):
        pruefe(zahl(lokal[feld]) and lokal[feld] <= 100)
    pruefe(lokal["kurzstopp"] > 0)
    pruefe(re.fullmatch("[a-z0-9-]{1,32}", lokal["reihe"]))


def fenster(w):
    if isinstance(w, dict) and zahl(w.get("usedPercent")):
        ende = w.get("resetsAt")
        gueltig = zahl(ende) and ende < 253402300800000
        return {"genutzt": w["usedPercent"], "ende": ende / 1000 if gueltig else None}


def messpunkt(budgets):
    limits = orca("account", "list").get("rateLimits")
    liste = orca("agent", "list", "--state", "working")
    aktiv = liste.get("agents")
    zaehlbar = (isinstance(aktiv, list) and not liste.get("truncated")
                and all(isinstance(a, dict) and a.get("agent")
                        and a.get("state") == "working" for a in aktiv))
    punkt = {"zeit": time.time(), "werte": {}}
    for name, b in budgets.items():
        r = limits.get(b["quelle"]) if isinstance(limits, dict) else None
        if not isinstance(r, dict):
            r = {}
        punkt["werte"][name] = {
            "woche": fenster(r.get("weekly")), "kurz": fenster(r.get("session")),
            "ok": bool(r) and r.get("status", "ok") == "ok",
            "aktiv": sum(a["agent"] in b["agenten"] for a in aktiv) if zaehlbar else None,
        }
        if r.get("status") not in (None, "ok"):
            punkt["werte"][name]["anbieterfehler"] = True
    return punkt


def rate(punkte, name):
    stunden = verbrauch = 0.0
    for links, rechts in zip(punkte, punkte[1:]):
        a, b = (p["werte"].get(name, {}) for p in (links, rechts))
        x, y = a.get("woche"), b.get("woche")
        if not (x and y and a["ok"] and b["ok"] and zahl(a["aktiv"])
                and x["ende"] and y["ende"] and x["ende"] > links["zeit"]
                and y["ende"] > rechts["zeit"]):
            continue
        dt = rechts["zeit"] - links["zeit"]
        if not 0 < dt <= 900:
            continue
        stunden += dt * a["aktiv"] / 3600
        neu = y["ende"] - x["ende"] > 3600 or y["genutzt"] < x["genutzt"]
        verbrauch += y["genutzt"] if neu else y["genutzt"] - x["genutzt"]
    if stunden >= 1 and verbrauch >= 5:
        return verbrauch / stunden


def verteilung(lokal, punkte):
    jetzt = punkte[-1]
    ergebnis = {}
    for name, daten in jetzt["werte"].items():
        w, k = daten["woche"], daten["kurz"]
        d = ergebnis[name] = dict(daten, reserve=None, frei=None, rate=None,
                                   tragfaehig=None, sperre=None, punkte_je_stunde=None,
                                   kurz_aktuell=bool(k and k["ende"] and k["ende"] > jetzt["zeit"]))
        if daten.get("anbieterfehler"):
            d["sperre"] = "Anbieterstatus prüfen"
            continue
        if k and k["genutzt"] >= lokal["kurzstopp"]:
            d["sperre"] = "Kurzfenster voll"
        if w and w["genutzt"] >= 100:
            d["sperre"] = "Woche voll"
        if not w or not w["ende"] or w["ende"] <= jetzt["zeit"]:
            continue
        stunden = max((w["ende"] - jetzt["zeit"]) / 3600, 0.1)
        bedarf = lokal["je_tag"] * stunden / 24
        reserve = bedarf if name == lokal["leitung"] else 0
        if name == lokal["vertretung"]:
            reserve += min(bedarf, lokal["max_vertretung"])
        frei = max(0, 100 - w["genutzt"] - reserve)
        d.update(reserve=round(reserve, 2), frei=round(frei, 2))
        if frei < 1 and not d["sperre"]:
            d["sperre"] = "Wochenrest zu klein"
        if not daten["ok"] or daten["aktiv"] is None:
            continue
        d["punkte_je_stunde"] = round(frei / stunden, 6)
        wert = rate(punkte, name)
        if wert:
            d.update(rate=round(wert, 4), tragfaehig=round(frei / wert / stunden, 6))
    return ergebnis


def empfehlung(lokal, werte, geeignet, weiter=None, bau=None, pflicht=False, *, englisch=False):
    budgets = lokal["budgets"]
    if (not geeignet or not set(geeignet) <= budgets.keys()
            or (pflicht and not bau) or (bau and bau not in budgets)):
        return ("Eligibility or provider unknown. Do not assign work." if englisch else
                "Eignung oder Anbieter ungeklärt. Keine Vergabe.")
    offen = [n for n in geeignet if not werte[n]["sperre"]]
    hinweis = ""
    if bau:
        andere = [n for n in offen if budgets[n]["anbieter"] != budgets[bau]["anbieter"]]
        if andere or pflicht:
            offen = andere
        else:
            hinweis = ("Same provider. Use separate sessions and review after the build. " if englisch else
                       "Gleicher Anbieter, getrennt und nacheinander prüfen. ")
    if not offen:
        return "Pause. No eligible budget available." if englisch else "Pausieren. Kein freies zulässiges Budget."
    if weiter in offen:
        offen = [weiter]
    elif weiter:
        hinweis += ("Continuity unavailable. Check the wait time before switching. " if englisch else
                    "Kontinuität derzeit nicht möglich. Vor einem Wechsel Wartezeit prüfen. ")

    # Eine fehlende Wochenrate ist kein Beleg für ein schwächeres Budget.
    # Bei dünner Messlage nur einen kurzen Versuch erlauben. Keine Rate erfinden.
    belegt = [n for n in offen if werte[n]["punkte_je_stunde"] is not None]
    valide = [n for n in belegt if werte[n]["kurz_aktuell"]]
    gruppe = valide or belegt or offen
    bekannt = [n for n in gruppe if werte[n]["tragfaehig"] is not None]
    unbekannt = [n for n in gruppe if werte[n]["tragfaehig"] is None]

    def spielraum(n):
        d = werte[n]
        return (d["punkte_je_stunde"] or 0) / (1 + (d["aktiv"] or 0))

    best = max(bekannt, key=lambda n: werte[n]["tragfaehig"]) if bekannt else None
    frei = max(unbekannt, key=spielraum) if unbekannt else None
    if best and werte[best]["tragfaehig"] < 1:
        if frei and spielraum(frei) > spielraum(best):
            best = None
        elif valide:
            unsicher = [n for n in belegt if not werte[n]["kurz_aktuell"]
                         and spielraum(n) > spielraum(best)]
            if unsicher:
                kandidat = max(unsicher, key=spielraum)
                if englisch:
                    return (hinweis + f"{best} cannot sustain a full session. {kandidat} has more weekly "
                            "capacity. Check its short-term quota before assigning work.")
                return (hinweis + best + " trägt weniger als eine Sitzung. Vor der Vergabe "
                        "das Kurzfenster von " + kandidat + " mit mehr Wochenspielraum prüfen.")
    if not valide:
        hinweis += ("Short-term quota unconfirmed. Check again before starting. " if englisch else
                    "Kurzfenster unbestätigt. Vor dem Start erneut prüfen. ")
    if best:
        if valide:
            return hinweis + (f"Prefer {best}." if englisch else best + " bevorzugen.")
        if englisch:
            return (hinweis + f"{best} has the strongest weekly capacity. "
                    "Assign at most one small approved task, then check again.")
        return (hinweis + best + " hat die bevorzugte Wochenkapazität. "
                "Höchstens einen kleinen freigegebenen Auftrag, danach neu prüfen.")
    if englisch:
        return (hinweis + f"Capacity unknown. Assign at most one small task to {frei} "
                "within the approved budget, then check again.")
    return (hinweis + "Tragfähigkeit unbekannt. Höchstens einen kleinen Auftrag an "
            + frei + " im freigegebenen Kostenrahmen, danach neu prüfen.")


def verlauf(datei, punkt):
    punkte = []
    if datei.exists():
        with datei.open(encoding="utf-8") as quelle:
            for zeile in quelle:
                if not zeile.strip():
                    continue
                p = json.loads(zeile)
                if 0 <= punkt["zeit"] - p["zeit"] <= 72 * 3600:
                    punkte.append(p)
    return sorted(punkte, key=lambda p: p["zeit"]) + [punkt]


def dateipruefung(datei):
    pruefe(datei.resolve() == datei)
    if datei.exists():
        s = datei.stat()
        pruefe(stat.S_ISREG(s.st_mode) and s.st_nlink == 1)
    for ort in datei.parents:
        pruefe(not (ort / ".git").exists())


def ausgabe(werte):
    for d in werte.values():
        for key in ("kurz", "woche"):
            if d[key] and d[key]["ende"]:
                d[key]["ende"] = datetime.datetime.fromtimestamp(
                    d[key]["ende"], datetime.timezone.utc).isoformat()
        for key, wert in d.items():
            if wert is None:
                d[key] = "keine bekannt" if key == "sperre" else "unbekannt"
    print(json.dumps(werte, ensure_ascii=False, indent=2))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("anlass", choices=["stand", "vergabe", "messen"])
    parser.add_argument("--lesen", action="store_true")
    parser.add_argument("--geeignet", nargs="+", help="Budgetkürzel in Rückfallreihenfolge")
    parser.add_argument("--weiter", help="Budget mit Kontinuität")
    parser.add_argument("--bau", help="Bei Prüfung das Budget des Baus")
    parser.add_argument("--pflicht", action="store_true", help="Anbietertrennung zwingend")
    args = parser.parse_args()
    fehler = (OSError, ValueError, KeyError, TypeError, AttributeError, OverflowError)
    try:
        ordner, lokal = zuordnung(ohne_absender=args.anlass == "messen")
        konfiguration(lokal)
        datei = ordner / ("messung-" + lokal["reihe"] + ".jsonl")
        dateipruefung(datei)
    except fehler:
        print("Zuordnung oder Konfiguration unklar. Nur gelesen. Kontingente unbekannt.")
        return 2
    try:
        punkt = messpunkt(lokal["budgets"])
    except fehler:
        print("Verbrauch unbekannt. Messung fehlgeschlagen.")
        return 2
    try:
        werte = verteilung(lokal, verlauf(datei, punkt))
    except fehler:
        print("Verlauf unlesbar. Verbrauch unbekannt.")
        werte = verteilung(lokal, [punkt])
    if args.lesen:
        print("Leseprobe ohne Messdateiänderung.")
    else:
        try:
            dateipruefung(datei)
            with open(datei, "a", encoding="utf-8",
                      opener=lambda p, flags: os.open(p, flags, 0o600)) as f:
                f.write(json.dumps(punkt, allow_nan=False) + "\n")
            print("Ein lokaler Messpunkt außerhalb des Projekts.")
        except fehler:
            print("Messpunkt nicht gespeichert. Ablage prüfen.")
            return 2
    if args.anlass != "messen":
        print(empfehlung(lokal, werte, args.geeignet, args.weiter, args.bau, args.pflicht))
    ausgabe(werte)
    return 0


if __name__ == "__main__":
    sys.exit(main())
