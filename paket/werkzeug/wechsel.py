"""Preview or switch the package of a verified, idle local Orca run."""
import argparse
import io
import json
import os
from pathlib import Path
import re
import stat
import sys
import tempfile
import urllib.request
import zipfile

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "werkzeug"))
import einstieg
import fassungen
import last
import lage

SHA = fassungen.sha


class Stop(Exception):
    pass


def check(ok, reason="binding"):
    if not ok:
        raise Stop(reason)


def unique(pairs):
    result = dict(pairs)
    check(len(result) == len(pairs))
    return result


def read(path):
    check(path.resolve(strict=True) == path and einstieg.art(path) == "datei")
    check(path.stat().st_size <= 1024 * 1024)
    raw = path.read_bytes()
    return raw, json.loads(raw.decode("utf-8-sig"), object_pairs_hook=unique)


def encode(value):
    return (json.dumps(value, indent=2, ensure_ascii=False, allow_nan=False) + "\n").encode()


def package(path, version, digest):
    check(path.resolve(strict=True) == path and einstieg.art(path) == "ordner", "package")
    v, sha, files = einstieg.paketdaten(path)
    check(v == version and sha == digest, "package")
    return files


def restore(version, digest, archive):
    # Only for a known, missing release, after the download was in the approved preview.
    name = "orca-vorgehen-" + version
    url = "https://github.com/deruhu/orca-vorgehen/releases/download/v" + version + "/" + name + ".zip"
    with urllib.request.urlopen(url, timeout=16) as response:
        data = response.read(fassungen.GRENZE + 1)
    check(SHA(data) == archive, "download")
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        manifest = z.read(name + "/SHA256SUMS")
        check(SHA(manifest) == digest, "download")
        files = {f: z.read(name + "/" + f) for f in fassungen.manifest(manifest)}
        files["SHA256SUMS"] = manifest
        return files


def pin(path, version, digest, files):
    if not einstieg.vorhanden(path):
        path.parent.mkdir(mode=0o700, exist_ok=True)
        check(path.parent.resolve() == path.parent and einstieg.art(path.parent) == "ordner")
        with tempfile.TemporaryDirectory(dir=path.parent) as temp:
            stage = Path(temp) / "package"
            for name, raw in files.items():
                target = stage / name
                target.parent.mkdir(parents=True, exist_ok=True)
                with target.open("xb") as f:
                    f.write(raw)
            package(stage, version, digest)
            check(not einstieg.vorhanden(path), "changed")
            stage.rename(path)
    package(path, version, digest)


def replace(path, expected, raw):
    check(read(path)[0] == expected, "changed")
    mode = stat.S_IMODE(path.stat().st_mode) & 0o777
    with tempfile.TemporaryDirectory(dir=path.parent) as tmp:
        staged = Path(tmp) / "new"
        with staged.open("xb") as f:
            f.write(raw)
            f.flush()
            os.fsync(f.fileno())
        staged.chmod(mode)
        check(read(path)[0] == expected, "changed")
        os.replace(staged, path)


def inspect(focus=None, *, locked=False):
    project = Path.cwd().resolve() / "koordination/projekt.json"
    before, info = read(project)
    old = info["paket"]
    name = info["kurzname"]
    last.kurzname(name)
    current = last.VERSION
    releases = read(ROOT / "werkzeug/versionen.json")[1]
    check(old == current or old in releases, "version")
    check(fassungen.nummer(old) <= fassungen.nummer(current), "version")
    directory, local = last._bindung(old, True)
    check(not einstieg.vorhanden(directory / "lage.lock"), "busy")
    if not locked and (os.name != "nt" or (directory / "wechsel.lock").exists()):
        with lage.wechselsperre(directory):
            pass
    private = directory / "ort.json"
    private_raw, config = read(private)
    check(config == local and read(project)[0] == before)
    work = last.arbeitsort()
    key = (work.get("identity") or {}).get("key")
    wid = "identity:" + key if key else work["id"]
    check(wid and (not focus or SHA(wid.encode()) == focus) and last.bereich(work) == local["arbeitsbereich"])
    run = local["lauf"]
    check(re.fullmatch(r"[a-zA-Z0-9_-]{1,128}", run))
    check(not any((local.get("betrieb") or {}).get(k) for k in ("messen", "stunde", "wecker")), "schedule")
    hourly = directory / "runde.json"
    if einstieg.vorhanden(hourly):
        check(read(hourly)[1]["active"] is False, "schedule")
    check(isinstance(info.get("fachquellen"), list), "version")
    last.konfiguration(local)
    tasks = last.orca("orchestration", "task-list", "--run", run, "--full")
    rows = tasks["tasks"]
    check(tasks["runId"] == run and isinstance(rows, list) and tasks["count"] == len(rows)
          and not any(tasks.get(k) for k in ("truncated", "legacyReadOnly", "hasMore", "nextCursor")))
    check(all(t["run_id"] == run and t["status"] in
              ("completed", "cancelled", "canceled", "failed", "ready", "pending", "blocked") for t in rows), "busy")
    # Block also when an assignment still has a live worker despite a blocked task.
    check(lage.besetzungen(run, ruhe=True) is not None, "busy")
    check(not einstieg.vorhanden(directory / "wecker.lock"), "busy")
    source = Path(local["paketpfad"])
    check(source.is_absolute() and source.resolve() == source and Path.cwd() not in source.parents
          and source != Path.cwd() and source != directory and (directory not in ROOT.parents or ROOT == directory / "pakete" / current))
    version, digest, files = einstieg.paketdaten(ROOT)
    check(version == current, "package")
    releases[current] = [digest, None]
    store = directory / "pakete"
    check(store.resolve() == store and (not einstieg.vorhanden(store) or einstieg.art(store) == "ordner"))
    target = store / current
    marker = directory / "wechsel-offen.json"
    last.dateipruefung(marker)
    journal = read(marker)[1] if marker.exists() else None
    prior = local.get("vorversion")
    mode = "upgrade"
    if journal is not None:
        check(isinstance(journal, dict) and journal)
        check(journal["run"] == run and journal["name"] == name and journal["to"] in releases
              and journal["from"] in releases and old in (journal["to"], journal["from"]))
        check(SHA(before) in journal["projects"] and SHA(private_raw) in journal["locals"], "changed")
        mode = "recover"
        dest = journal["from"]
    elif old == current:
        if prior in releases and prior != current:
            mode, dest = "rollback", prior
        elif source == target:
            package(target, current, digest)
            raise Stop("current")
        else:
            mode, dest = "pin", current
    else:
        dest = current
    backup = store / old
    # A replaced catalog directory can now contain the new package.
    old_files = None
    if einstieg.vorhanden(backup):
        old_files = package(backup, old, releases[old][0])
    if not journal and einstieg.vorhanden(source) and source != ROOT and source != backup:
        old_files = package(source, old, releases[old][0])
    if old == current:
        old_files = files
    if dest != current or einstieg.vorhanden(store / dest):
        package(store / dest, dest, releases[dest][0])
    download = old_files is None and not journal
    check(not download or releases[old][1], "package")
    signature = [SHA(before), SHA(private_raw), str(project), str(ROOT), digest, mode, dest, wid,
                 journal, download, sorted((t["id"], t["status"], t.get("assigned_to")) for t in rows)]
    token = SHA(encode(signature))
    result = dict(status="preview", mode=mode, project=name, run=run, previous=old, target=dest,
                  download=download, token=token)
    return result, (directory, project, private, marker, before, info, private_raw,
                    local, files, old_files, releases, journal)


def change(focus=None, approval=None):
    result, state = inspect(focus)
    if not approval:
        return result
    check(approval == result["token"], "changed")
    (directory, project, private, marker, before, info, private_raw,
     local, files, old_files, releases, journal) = state
    old, dest = result["previous"], result["target"]
    store = directory / "pakete"
    with lage.wechselsperre(directory):
        if result["download"]:
            try:
                old_files = restore(old, *releases[old])
            except Exception:
                raise Stop("download")
        check(inspect(focus, locked=True)[0] == result, "changed")
        if old_files is not None:
            pin(store / old, old, releases[old][0], old_files)
        if dest == last.VERSION:
            pin(store / dest, dest, releases[dest][0], files)
        target = store / dest
        package(target, dest, releases[dest][0])
        after = encode(dict(info, paket=dest)) if old != dest else before
        updated = dict(local, paketpfad=str(target))
        if result["mode"] == "upgrade":
            updated["vorversion"] = old
        elif journal and journal.get("prior"):
            updated["vorversion"] = journal["prior"]
        elif result["mode"] in ("recover", "rollback"):
            updated.pop("vorversion", None)
        new_raw = encode(updated)
        recovering = result["mode"] == "recover"
        check(not einstieg.vorhanden(directory / "lage.lock"), "busy")
        check(read(private)[0] == private_raw and read(project)[0] == before, "changed")
        if not recovering:
            # Recognise a second interruption even after recovery has pinned the
            # original release at a new path or normalised the JSON formatting.
            restored = dict(local, paketpfad=str(store / old))
            with tempfile.NamedTemporaryFile(dir=directory, delete=False) as f:
                f.write(encode({"from": old, "to": dest, "name": info["kurzname"], "run": local["lauf"],
                                "prior": local.get("vorversion"),
                                "projects": [SHA(before), SHA(after), SHA(encode(info))],
                                "locals": [SHA(private_raw), SHA(new_raw), SHA(encode(restored))]}))
                f.flush()
                os.fsync(f.fileno())
            check(not einstieg.vorhanden(marker), "changed")
            os.replace(f.name, marker)
        try:
            if before != after:
                replace(project, before, after)
            replace(private, private_raw, new_raw)
            check(read(project)[0] == after and read(private)[0] == new_raw, "changed")
            check(last._bindung(dest, True) == (directory, updated), "binding")
            marker.unlink()
        except Exception:
            if not recovering:
                if read(private)[0] == new_raw:
                    replace(private, new_raw, private_raw)
                if read(project)[0] == after and after != before:
                    replace(project, after, before)
                if read(project)[0] == before and read(private)[0] == private_raw:
                    marker.unlink()
            raise Stop("failed")
    return dict(status="done", target=dest, project=info["kurzname"], run=local["lauf"])


def main():
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    parser.add_argument("--freigabe")
    parser.add_argument("--fokus")
    parser.add_argument("--cli")
    args = parser.parse_args()
    if args.cli:
        check(Path(args.cli).is_absolute() and Path(args.cli).is_file())
        last._desktop_cli = args.cli
    before = read(Path.cwd() / "koordination/projekt.json")[1]
    result = change(args.fokus, args.freigabe)
    if result["status"] == "preview" and result["mode"] == "upgrade":
        result["process"] = ("With an authorized snapshot, request one evidence check from the current lead "
                             "if needed. This may use AI quota. No ongoing follow-ups are enabled."
                             if before.get("sprache") == "en" else
                             "Bei freigegebenem Lagebild und Lücken einmaliger Auftrag an die Leitung. "
                             "KI-Verbrauch möglich. Keine dauerhafte Aktivierung.")
    if result["status"] == "done" and result["target"] == last.VERSION and before["paket"] != last.VERSION:
        import prozess
        prozess.after("switch", args.fokus)
    return result


if __name__ == "__main__":
    try:
        check(sys.flags.isolated and sys.dont_write_bytecode)
        response = main()
    except BlockingIOError:
        response = {"status": "busy"}
    except einstieg.Halt:
        response = {"status": "package"}
    except Stop as e:
        response = {"status": str(e)}
    except Exception:
        response = {"status": "binding"}
    print(json.dumps(response, ensure_ascii=True))
    sys.exit(0 if response["status"] in ("preview", "current", "done") else 2)
