"""Liest die fachlichen Quellen und die Abschlussmeldungen im bestätigten Lauf."""
import argparse
import hashlib
import json
import os
import re
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
import last

MELDUNG = {
    "syseng": "SysEng offen. Die eigene Fachsitzung muss die aktuelle Grundlage bearbeiten.",
    "offen": "Unabhängiger Abgleich offen. Eine andere Rolle prüft beide Richtungen.",
    "klaeren": "Abgleich ungeklärt. Bericht und offene Punkte mit SysEng prüfen.",
    "passt": "Unabhängig abgeglichen. Der Nachweis ersetzt weder Auftrag noch Produktprüfung.",
    "unbekannt": "Abgleich nicht belegt. Quellen, Zuordnung und Abschlussmeldungen prüfen.",
}
FEHLER = (OSError, ValueError, TypeError, KeyError, AttributeError, RuntimeError, OverflowError)


def code(daten):
    return hashlib.sha256(json.dumps(daten, ensure_ascii=False, sort_keys=True,
                                     separators=(",", ":")).encode("utf-8")).hexdigest()[:24]


def quelle(wurzel, relativ):
    last.pruefe(isinstance(relativ, str) and relativ and not Path(relativ).anchor)
    datei = wurzel / "koordination" / relativ
    ziel = datei.resolve(strict=True)
    last.pruefe(wurzel in ziel.parents and ziel.is_file()
                and ziel == Path(os.path.abspath(datei))
                and ziel.suffix.lower() in (".md", ".txt") and ziel.stat().st_nlink == 1)
    with ziel.open("rb") as f:
        roh = f.read(1024 * 1024 + 1)
    last.pruefe(len(roh) <= 1024 * 1024 and roh.decode("utf-8-sig").strip())
    # Ignore additional blank lines at EOF. Never fold indentation, tables or code.
    return hashlib.sha256(roh.rstrip(b"\r\n")).hexdigest()


def quellen():
    wurzel = Path.cwd().resolve()
    ort = wurzel / "koordination" / "projekt.json"
    last.pruefe(ort.resolve() == ort and ort.is_file() and ort.stat().st_size <= 1024 * 1024)
    projekt = last.lesen(ort)
    # Nur die bei Einrichtung oder Wechsel ausdrücklich zugeordneten Fachtexte.
    weitere = projekt["fachquellen"]
    last.pruefe(isinstance(weitere, list) and len(weitere) <= 32)
    haupttexte = [quelle(wurzel, projekt["quellen"][k]) for k in ("absicht", "umfang")]
    zusatz = {name: quelle(wurzel, name) for name in weitere}
    last.pruefe(len(zusatz) == len(weitere))
    return haupttexte, zusatz, projekt.get("fachbereiche", {})


def grundlage():
    haupttexte, zusatz, mapping = quellen()
    return code([haupttexte, zusatz, mapping] if mapping else haupttexte + sorted(zusatz.values()))


def bereiche(nodes):
    """Keep the approved per-source mapping private. Unmapped sources are common."""
    common, extra, mapping = quellen()
    ids = {n["id"] for n in nodes}
    last.pruefe(isinstance(mapping, dict) and mapping.keys() <= extra.keys())
    for name, targets in mapping.items():
        last.pruefe(isinstance(targets, list) and targets and set(targets) <= ids)
    shared = {k: v for k, v in extra.items() if k not in mapping}
    return dict(common=code([common, shared, mapping]),
                parts={code(k): [extra[k], v] for k, v in mapping.items()})


def meldung(task):
    roh = task.get("result")
    if not isinstance(roh, str):
        return {}
    try:
        daten = json.loads(roh)
    except ValueError:
        # Alte manuell abgeschlossene Aufgaben können Klartext enthalten.
        # Beschädigte strukturierte Berichte dagegen nicht übergehen.
        last.pruefe(not roh.lstrip().startswith("{"))
        return {}
    return daten if isinstance(daten, dict) else {}


def bericht(r):
    last.pruefe(r["provenance"] == "worker_report" and r["outcome"] == "succeeded"
                and isinstance(r["reportedBy"], str) and r["reportedBy"].strip()
                and r["reportedBy"] == r["completedBy"]
                and isinstance(r["body"], str) and r["body"].strip())
    return r["reportedBy"].strip().casefold(), r["subject"], r["body"]


def auswerten(antwort, lauf, basis):
    tasks = antwort["tasks"]
    last.pruefe(antwort["runId"] == lauf and isinstance(tasks, list)
                and type(antwort["count"]) is int and antwort["count"] == len(tasks) and not antwort.get("truncated")
                and not antwort.get("hasMore") and not antwort.get("nextCursor"))
    autoren = {}
    fachrollen = set()
    gesehen = set()
    for t in tasks:
        last.pruefe(t["run_id"] == lauf and isinstance(t["id"], str) and t["id"].strip()
                    and t["id"] not in gesehen)
        gesehen.add(t["id"])
        titel = t["task_title"]
        if not (isinstance(titel, str) and titel.startswith("SysEng ") and t["status"] == "completed"):
            continue
        r = meldung(t)
        # Auch wer eine Vorfassung verantwortet hat, darf die Korrektur nicht abgleichen.
        for feld in ("reportedBy", "completedBy"):
            if isinstance(r.get(feld), str):
                fachrollen.add(r[feld].strip().casefold())
        if r.get("subject") != "SysEng " + basis:
            continue
        wer, _, text = bericht(r)
        autoren[t["id"]] = (wer, code(text))
    if not autoren:
        return "syseng", None
    # Der zweite Auftrag bezieht sich genau auf diese Ableitung und diesen Lauf.
    titel = "Abgleich " + code([lauf, basis, autoren])
    pruefungen = [t for t in tasks if t["task_title"] == titel]
    if not pruefungen:
        return "offen", titel
    if len(pruefungen) != 1:
        return "klaeren", None
    t = pruefungen[0]
    if t["status"] in ("pending", "ready", "dispatched"):
        return "offen", titel
    if t["status"] in ("failed", "blocked", "cancelled", "canceled"):
        return "klaeren", titel
    last.pruefe(t["status"] == "completed")
    wer, betreff, text = bericht(meldung(t))
    # A positive subject cannot overrule an explicit negative result in the report.
    # Ignore explicit all-clear findings, not the rest of the same sentence.
    body = re.sub(r"\b(?:weder verengt noch erweitert|neither narrowed nor expanded)\b", "",
                  " ".join(text.split()), flags=re.I)
    body = re.sub(
        r"\b(?:kein(?:e|en)? (?:offenen? )?(?:lücken?|widersprüche|widerspruch|abweichungen?|punkte?)|"
        r"nichts (?:mehr )?(?:offen|fehlt)|no (?:remaining |open )?(?:gaps?|issues?|contradictions?|discrepancies)|"
        r"nothing (?:remains )?(?:open|missing))\b", "", body, flags=re.I)
    conflict = re.search(
        r"\b(fehl[te]n?|fehlend\w*|widerspruch|widersprüche|widersprüchlich|unbelegt\w*|"
        r"offen|offene[rns]? (?:punkte?|fragen?|abweichung\w*)|ungeklärt\w*|nicht (?:erfüllt|abgedeckt|belegt)|"
        r"verengt\w*|erweitert\w*|unvollständig\w*|abweich\w*|weicht\b.{0,100}\bab|außer|bis auf|"
        r"narrowed|expanded|discrepanc(?:y|ies)|except|apart from|deviat\w*|"
        r"passt nicht|lücke[n]?|missing|gaps?|contradict\w*|unresolved|incomplete|"
        r"not (?:met|covered|aligned|supported|satisfied)|does not match)\b", body, re.I)
    if wer in fachrollen or betreff != "Abgleich passt" or conflict:
        return "klaeren", titel
    return "passt", titel


def stand(lokal, teil=None):
    try:
        basis = grundlage()
        lauf = lokal["lauf"]
        daten = last.orca("orchestration", "task-list", "--run", lauf, "--full")
        ergebnis = auswerten(daten, lauf, basis)
        if teil is not None:
            import lage
            ort, scope = last.zuordnung(ohne_absender=True)
            last.pruefe(scope == lokal and scope["lagebild"] is True)
            alt = lage.teilgrundlage(ort, lokal, teil)
            # The new report covers the changed scope. Only reuse a confirmed
            # old review for a task outside that scope, checked twice.
            if ergebnis[0] in ("syseng", "offen", "klaeren") and alt != basis:
                ergebnis = auswerten(daten, lauf, alt)
            last.pruefe(lage.teilgrundlage(ort, lokal, teil) == alt)
        last.pruefe(grundlage() == basis)
        return ergebnis
    except FEHLER:
        return "unbekannt", None


def main():
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    gruppe = parser.add_mutually_exclusive_group()
    gruppe.add_argument("--kennung", action="store_true", help="Betreff für die SysEng-Sitzung")
    gruppe.add_argument("--bau", action="store_true", help="Code 0 nur bei passendem Abgleich")
    parser.add_argument("--teil", help="Nur für diesen bestätigten freien Auftragsbezug")
    args = parser.parse_args()
    if args.teil is not None and not args.bau:
        parser.error("--teil erfordert --bau")
    try:
        if args.kennung:
            print("SysEng", grundlage())
            return 0
        _, lokal = last.zuordnung()
        status, titel = stand(lokal, args.teil)
        print(MELDUNG[status])
        if titel:
            print("Auftrag im Lauf ·", titel)
        if status != "unbekannt" and (not args.bau or status == "passt"):
            return 0
    except FEHLER:
        print(MELDUNG["unbekannt"])
    return 2


if __name__ == "__main__":
    sys.exit(main())
