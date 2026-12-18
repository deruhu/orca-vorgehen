"""Lokal synchronisierte Fassungen vergleichen. Keine Übernahme oder Ausführung."""
import argparse
import hashlib
import io
from pathlib import Path
import re
import stat
import zipfile
import zlib

PAKET = Path(__file__).resolve().parents[1]
GRENZE = 32 * 1024 * 1024
MUSTER = re.compile(r"orca-vorgehen-((?:0|[1-9][0-9]{0,5})(?:\.(?:0|[1-9][0-9]{0,5})){2})\.zip")


def pruefe(wert):
    if not wert:
        raise ValueError()


def nummer(version):
    pruefe(MUSTER.fullmatch("orca-vorgehen-" + version + ".zip"))
    return tuple(map(int, version.split(".")))


def name(pfad):
    pruefe(len(pfad) <= 240 and "\\" not in pfad)
    for teil in pfad.split("/"):
        pruefe(re.fullmatch(r"[a-zA-Z0-9_.-]+", teil) and not teil.endswith("."))
        pruefe(teil.upper().split(".")[0] not in {"CON", "PRN", "AUX", "NUL"})
        pruefe(not re.fullmatch(r"(COM|LPT)[0-9]", teil.upper().split(".")[0]))
    return pfad


def sha(daten):
    return hashlib.sha256(daten).hexdigest()


def manifest(daten):
    tabelle = {}
    for zeile in daten.decode("utf-8").splitlines():
        summe, pfad = zeile.split("  ", 1)
        pruefe(re.fullmatch("[a-f0-9]{64}", summe) and pfad not in tabelle)
        tabelle[name(pfad)] = summe
    pruefe({"VERSION", "LIESMICH.md", "skills/entwicklung-mit-orca/SKILL.md"} <= tabelle.keys())
    return tabelle


def archiv(datei, version):
    pruefe(datei.is_file() and datei.stat().st_size <= GRENZE)
    roh = datei.read_bytes()
    prefix = "orca-vorgehen-" + version + "/"
    with zipfile.ZipFile(io.BytesIO(roh)) as archivdatei:
        eintraege = archivdatei.infolist()
        pruefe(len(eintraege) < 3000 and sum(f.file_size for f in eintraege) <= GRENZE)
        inhalt, gesehen = {}, set()
        for f in eintraege:
            pruefe(f.filename.startswith(prefix) and f.filename == f.orig_filename)
            pruefe(not stat.S_ISLNK(f.external_attr >> 16) and not f.flag_bits & 1)
            rel = f.filename[len(prefix):]
            if rel == "":
                continue
            pfad = name(rel[:-1] if f.is_dir() else rel)
            pruefe(pfad.casefold() not in gesehen)
            gesehen.add(pfad.casefold())
            if not f.is_dir():
                inhalt[pfad] = archivdatei.read(f)
    tabelle = manifest(inhalt.pop("SHA256SUMS"))
    pruefe(inhalt["VERSION"].decode().strip() == version)
    pruefe(tabelle == {p: sha(v) for p, v in inhalt.items()})
    return sha(roh), tabelle


def kandidaten(ordner, aktuell):
    """Gleicher Ordner oder ein Unterordner für die neue Lieferung."""
    funde = []
    for pfad in ordner.iterdir():
        if pfad.is_symlink() or pfad.resolve() != pfad:
            continue
        if pfad.is_dir():
            funde.extend(pfad.glob("orca-vorgehen-*.zip"))
        else:
            funde.append(pfad)
    ziel = []
    for f in funde:
        m = MUSTER.fullmatch(f.name)
        if m and not f.is_symlink() and f.resolve() == f and nummer(m[1]) > nummer(aktuell):
            ziel.append((nummer(m[1]), m[1], f))
    return sorted(ziel, reverse=True)


def vorschau(paket, ordner):
    aktuell = (paket / "VERSION").read_text(encoding="utf-8").strip()
    nummer(aktuell)
    auswahl = kandidaten(ordner.resolve(strict=True), aktuell)
    if not auswahl:
        return ["Keine neuere lokal verfügbare ZIP gefunden. Eingesetzt ist " + aktuell + "."]
    _, version, pfad = auswahl[0]
    if len(auswahl) > 1 and version == auswahl[1][1]:
        return ["Mehrere Archive für " + version + ". Quelle klären, kein Wechsel."]
    summe, neu = archiv(pfad, version)
    alt = manifest((paket / "SHA256SUMS").read_bytes())
    zeilen = ["Vorschau " + aktuell + " → " + version, "Archiv " + pfad.name, "SHA-256 " + summe]
    for datei in sorted(alt.keys() | neu.keys()):
        ort = paket / datei
        lokal = ort.is_symlink() or ort.resolve() != ort
        if not lokal:
            if datei in alt:
                lokal = not ort.is_file() or ort.stat().st_size > GRENZE or sha(ort.read_bytes()) != alt[datei]
            else:
                lokal = ort.exists()
        if lokal:
            zeilen.append("Lokal abweichend, erhalten und abgleichen  " + datei)
        if alt.get(datei) != neu.get(datei):
            art = "Neu" if datei not in alt else "Entfällt" if datei not in neu else "Geändert"
            zeilen.append(art + "  " + datei)
    return zeilen + ["Nur gelesen. Quelle und Änderungen vor einer Übernahme prüfen."]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("ordner", type=Path, help="Freigegebener lokaler Synchronisationsordner")
    try:
        zeilen = vorschau(PAKET, parser.parse_args().ordner)
        for zeile in zeilen:
            print(zeile)
        return 2 if zeilen[0].startswith("Mehrere Archive") else 0
    except (OSError, ValueError, KeyError, zipfile.BadZipFile, zlib.error, RuntimeError, EOFError):
        print("Quelle, Archiv oder Paket unvollständig. Kein Wechsel.")
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
