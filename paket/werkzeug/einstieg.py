"""Den Aufruf für neue Sitzungen bereitstellen. Ohne Prüfwert nur Vorschau."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import sys
import tempfile

if __name__ == "__main__" and not (sys.flags.isolated and sys.dont_write_bytecode):
    sys.exit("Bitte mit den Python-Optionen -I -B -X utf8 starten.")

PAKET = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(PAKET / "werkzeug"), str(PAKET / "optional")]
import fassungen
import selbstprobe

# Gemeinsame und gesonderte Suchorte aus Orcas globaler Installationsvorschau.
ZIELE = dict.fromkeys("codex gemini droid qwen-code opencode pi copilot gemeinsam".split(), ".agents")
ZIELE.update(claude=".claude", cursor=".cursor", grok=".grok", kiro=".kiro",
             antigravity=".gemini/config")
NAME = "entwicklung-mit-orca"
BASIS = ".orca-vorgehen/.softwareentwicklung"


class Halt(Exception):
    pass


def fordere(ok, grund):
    if not ok:
        raise Halt(grund)


def vorhanden(pfad):
    try:
        pfad.lstat()
        return True
    except FileNotFoundError:
        return False


def art(pfad):
    try:
        return selbstprobe.typ(pfad)
    except ValueError:
        raise Halt("Verknüpfung oder ungeeigneter Eintrag. Bestand erhalten und Suchort prüfen.") from None


def ordner(heim, relativ):
    ort = heim
    for teil in Path(relativ).parts:
        ort /= teil
        if vorhanden(ort):
            fordere(art(ort) == "ordner", "Zielordner belegt oder verknüpft.")
        else:
            return False
    return True


def inhalt(pfad):
    fordere(art(pfad) == "datei", "Keine eigenständige Datei.")
    return pfad.read_bytes()


def paketdaten(paket):
    # Auch bei der Kontrolle einer alten Kopie ausschließlich mit dem neuen Werkzeug prüfen.
    liste = inhalt(paket / "SHA256SUMS")
    tabelle = fassungen.manifest(liste)
    daten = {p.relative_to(paket).as_posix(): inhalt(p)
             for p in selbstprobe.dateien(paket, list(tabelle)) if p.name != ".DS_Store"}
    del daten["SHA256SUMS"]
    fordere({n: fassungen.sha(b) for n, b in daten.items()} == tabelle,
            "Paket lokal verändert. Frische Lieferung und Herkunft prüfen.")
    version = daten["VERSION"].decode().strip()
    fassungen.nummer(version)
    fordere({"vorlagen/aufruf.md", "GRUNDSAETZE.md", "werkzeug/einstieg.py"} <= daten.keys(),
            "Einstieg fehlt in der Lieferung.")
    daten["SHA256SUMS"] = liste
    return version, fassungen.sha(liste), daten


def verweis(version, summe):
    # Compare a managed pointer against the exact format used by its own version.
    if fassungen.nummer(version) >= (0, 9, 0):
        return (f"# Orca Engineering Workflow · {version}\n\n"
                f"Read `~/{BASIS}/{version}/skills/{NAME}/SKILL.md` and follow the requested mode.\n"
                "Preserve existing project bindings. If versions differ, stay read-only.\n\n"
                f"SHA-256 of SHA256SUMS · {summe}\n").encode()
    return (f"# Softwareentwicklung · {version}\n\n"
            f"Lies `~/{BASIS}/{version}/skills/{NAME}/SKILL.md` und beachte die beauftragte Betriebsart.\n"
            "Behalte bestehende Projektbindungen bei. Bei abweichendem Stand nur lesen.\n\n"
            f"SHA-256 von SHA256SUMS · {summe}\n").encode()


def skillstand(pfad, neu, bisher):
    if not ordner(pfad.parent, pfad.name):
        return "neu"
    if {p.name for p in pfad.iterdir()} - {".DS_Store"} == {"SKILL.md"}:
        roh = inhalt(pfad / "SKILL.md")
        if roh == neu:
            return "vorhanden"
        if roh == bisher:
            return "ersetzen"
    raise Halt("Eigener oder abweichender Skill. Bestand erhalten und Suchort prüfen.")


def plan(heim, agenten):
    version, summe, daten = paketdaten(PAKET)
    basis = heim / BASIS
    fordere(PAKET not in (basis, *basis.parents), "Lieferung separat entpacken.")
    ordner(heim, BASIS)
    start = basis / "START.md"
    alt = None
    bisher = None
    hashwert = None
    if vorhanden(start):
        original = inhalt(start)
        alt = original.decode().splitlines()[0].split(" · ")[-1]
        fassungen.nummer(alt)
        fordere(ordner(basis, alt), "Bisherige Fassung fehlt.")
        stand, hashwert, frueher = paketdaten(basis / alt)
        bisher = frueher["vorlagen/aufruf.md"]
        fordere(stand == alt and original == verweis(alt, hashwert),
                "Bisheriger Start oder Paketinhalt verändert. Bestand erhalten.")
        fordere(fassungen.nummer(alt) <= fassungen.nummer(version),
                "Neuere Fassung bereits bereitgestellt.")
    kopie = ordner(basis, version)
    if kopie:
        fordere(paketdaten(basis / version)[1] == summe, "Andere Kopie derselben Fassung vorhanden.")
    ziele = {}
    for ziel in sorted({ZIELE[a] for a in agenten if a != "manuell"}):
        relativ = Path(ziel) / "skills" / NAME
        ordner(heim, relativ.parent)
        ziele[relativ.as_posix()] = skillstand(heim / relativ, daten["vorlagen/aufruf.md"], bisher)
    zustand = [str(heim), str(PAKET), sorted(set(agenten)), ziele, version, summe, alt, kopie, hashwert]
    wert = hashlib.sha256(json.dumps(zustand, sort_keys=True).encode()).hexdigest()
    return wert, ziele, version, summe, daten, alt, kopie, bisher, hashwert


def bereitstellen(heim, agenten, freigabe):
    wert, ziele, version, summe, daten, alt, kopie, bisher, hashwert = plan(heim, agenten)
    basis = heim / BASIS
    print("Paket", version, "vorhanden" if kopie else "neu", f"~/{BASIS}/{version}")
    for pfad, aktion in ziele.items():
        print("Skill", aktion, f"~/{pfad}/SKILL.md")
    if not ziele:
        print("Persönliche Anweisung einmal selbst hinterlegen. Keine Agentenordner gewählt.")
    if alt == version and all(a == "vorhanden" for a in ziele.values()):
        print("Bereits bereitgestellt. Nichts geändert.")
        return
    if alt == version:
        print("START.md bleibt unverändert.")
    else:
        print(f"~/{BASIS}/START.md · {alt or 'neu'} → {version} für alle angeschlossenen Agenten.")
    if bisher and bisher != daten["vorlagen/aufruf.md"]:
        print("Geänderter Aufruf. Alle bisherigen Suchorte gemeinsam auswählen. Nur gewählte Skills werden aktualisiert.")
    print("Projektregeln, laufende Projekte und Plugin bleiben unverändert.")
    if not freigabe:
        print("Nur Vorschau. Vor Freigabe Quelle und Suchorte prüfen.")
        print("Prüfwert", wert)
        return
    fordere(freigabe == wert, "Stand oder Auswahl geändert. Vorschau wiederholen.")
    basis.mkdir(mode=0o700, parents=True, exist_ok=True)
    sperre = basis / ".bereitstellung"
    try:
        sperre.open("xb").close()
    except FileExistsError:
        raise Halt("Sperre .bereitstellung vorhanden. Laufende oder abgebrochene Bereitstellung prüfen.") from None
    try:
        fordere(plan(heim, agenten)[0] == wert, "Stand geändert. Vorschau wiederholen.")
        if not kopie:
            with tempfile.TemporaryDirectory(dir=basis) as tmp:
                neu = Path(tmp) / version
                for name, roh in daten.items():
                    datei = neu / name
                    datei.parent.mkdir(parents=True, exist_ok=True)
                    with datei.open("xb") as f:
                        f.write(roh)
                fordere(paketdaten(neu)[1] == summe, "Kopie prüfen.")
                neu.rename(basis / version)
        for pfad, aktion in ziele.items():
            if aktion == "vorhanden":
                continue
            ziel = heim / pfad
            ziel.parent.mkdir(parents=True, exist_ok=True)
            with tempfile.TemporaryDirectory(dir=ziel.parent) as tmp:
                neu = Path(tmp) / NAME
                neu.mkdir(mode=0o700)
                (neu / "SKILL.md").write_bytes(daten["vorlagen/aufruf.md"])
                ordner(heim, Path(pfad).parent)
                fordere(skillstand(ziel, daten["vorlagen/aufruf.md"], bisher) == aktion,
                        "Skill geändert. Vorschau wiederholen.")
                if aktion == "ersetzen":
                    (neu / "SKILL.md").replace(ziel / "SKILL.md")
                else:
                    neu.rename(ziel)
        if alt != version:
            with tempfile.TemporaryDirectory(dir=basis) as tmp:
                neu = Path(tmp) / "START.md"
                neu.write_bytes(verweis(version, summe))
                stand = plan(heim, agenten)
                fordere(stand[2:4] == (version, summe) and stand[5:] == (alt, True, bisher, hashwert)
                        and all(a == "vorhanden" for a in stand[1].values()),
                        "Stand geändert. Vorschau wiederholen.")
                neu.replace(basis / "START.md")
    finally:
        sperre.unlink()
    print("Bereitgestellt. Prüfe den Aufruf in einer neuen Sitzung des gewählten Agenten.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--agent", nargs="+", choices=sorted(ZIELE) + ["manuell"], default=["gemeinsam"])
    parser.add_argument("--freigabe", metavar="PRÜFWERT")
    args = parser.parse_args()
    try:
        fordere(not os.environ.get("ORCA_PAIRING_CODE") and
                os.environ.get("ORCA_ENVIRONMENT", "").strip() in ("", "local"),
                "Auf dem Zielrechner lokal bereitstellen.")
        fordere("manuell" not in args.agent or len(args.agent) == 1, "Manuell einzeln wählen.")
        bereitstellen(Path.home().resolve(strict=True), args.agent, args.freigabe)
        return 0
    except Halt as e:
        print(e)
    except (OSError, ValueError, KeyError, IndexError, RuntimeError):
        print("Bereitstellung nicht bestätigt. Paket, Rechte und Zielordner auf Konflikte prüfen.")
    return 2


if __name__ == "__main__":
    sys.exit(main())
