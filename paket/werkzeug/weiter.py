"""One explicit status request to the current run's lead. No agent launch."""
import argparse
import json
import os
from pathlib import Path
import re
import secrets
import shlex
import sys
import time

sys.path.insert(0, str(Path(__file__).resolve().parent))
import wechsel as w
from wechsel import last, lage, check, einstieg, SHA
from runde import now, save


def binding(focus):
    project, info = w.read(Path.cwd() / "koordination/projekt.json")
    version = info["paket"]
    check(version in (last.VERSION, "0.13.0"), "version")
    directory, local = last._bindung(version, True)
    private, config = w.read(directory / "ort.json")
    check(config == local and not einstieg.vorhanden(directory / "wechsel-offen.json"))
    work = last.arbeitsort()
    check(lage.schluessel(work) == focus and last.bereich(work) == local["arbeitsbereich"])
    source = Path(local["paketpfad"])
    check(source.is_absolute() and Path.cwd() not in source.parents and source != Path.cwd())
    current, digest, _ = einstieg.paketdaten(w.ROOT)
    check(current == last.VERSION, "package")
    if version != current:
        digest = w.read(w.ROOT / "werkzeug/versionen.json")[1][version][0]
    check(source.exists(), "version")
    w.package(source, version, digest)
    run = local["lauf"]
    check(re.fullmatch(r"[a-zA-Z0-9_-]{1,128}", run))
    lead = last.orca("orchestration", "run-show", "--id", run, "--full")["run"]
    # A native chat has a null terminal handle. The run routes to its consumer.
    handle = lead["coordinator_handle"]
    check(handle is None or (isinstance(handle, str) and handle.strip()))
    check(lead["id"] == run and lead["consumer_generation"] == local["generation"]
          and not lead.get("legacy") and lead["objective"] == local["ziel"])
    check(w.read(Path.cwd() / "koordination/projekt.json")[0] == project and
          w.read(directory / "ort.json")[0] == private)
    scope = SHA(w.encode([focus, SHA(project), SHA(private), digest, handle]))
    return directory / "weiter.json", scope, run, info.get("sprache", "de")


def message(lang, ref):
    if lang == "de":
        return ("Weiterarbeiten", "vorgehen stand · " + ref + ". Als zuständige Leitung im selben Lauf "
                "prüfe die Bindung und den Stand nach Abschnitt 7 und 8 des zugeordneten Skills. "
                "Melde dem Nutzer im bestehenden Gespräch laufende Aufträge, offene Entscheidungen, "
                "Stand der Prüfrunde und nächste Schritte mit Zuständigkeiten. Aktualisiere Roadmap und "
                "Qualitätsstand anhand der Belege nur in der freigegebenen Ansicht. Fehlendes offenlassen. "
                "Kein Start, Wechsel oder neue Freigabe. Dieselbe Kennung nur einmal bearbeiten, auch bei manueller Übergabe.")
    return ("Continue", "vorgehen stand · " + ref + ". As current lead in the same run verify the binding "
            "and check status under sections 7 and 8 of the bound skill. Report active tasks, open decisions, "
            "hourly review and next steps with owners to the user in the existing conversation. Update the roadmap "
            "and quality status from evidence only in the approved snapshot. Identify gaps. No launches, switches "
            "or new approvals. Handle this reference only once, including manual handover.")


def receipt(state, run):
    status = state["status"]
    if status == "queued":
        rows = last.orca("orchestration", "inbox", "--terminal", "run:" + run, "--limit", "50", "--full")
        status = "unknown"
        for row in rows.get("messages", []):
            if (row.get("id") == state["id"] and row.get("run_id") == run
                    and row.get("to_handle") == "run:" + run):
                status = "delivered" if row.get("delivered_at") else "queued"
                break
    if status not in ("queued", "delivered", "failed", "binding"):
        status = "unknown"
    return dict(status=status, ref=state["ref"])


def wait_for(path, ref, phases, seconds):
    end = time.monotonic() + seconds
    while time.monotonic() < end:
        raw, state = w.read(path)
        check(state["ref"] == ref, "unknown")
        if state["status"] not in phases:
            return raw, state
        time.sleep(0.15)
    raise w.Stop("unknown")


def prepare(focus):
    path, scope, run, lang = binding(focus)
    last.dateipruefung(path)
    with lage.wechselsperre(path.parent) as locked:
        raw, prior = w.read(path) if path.exists() else (None, {})
        if prior:
            recent = now() - prior["time"] < 60000
            if recent:
                check(prior["scope"] == scope)
            if prior["scope"] == scope and (recent or prior["status"] == "queued"):
                evidence = receipt(prior, run)
                # A sleeping lead may still have the original request after restart.
                if recent or evidence["status"] == "queued":
                    return evidence
        ref = secrets.token_hex(12)
        args = [sys.executable, "-I", "-B", "-X", "utf8", str(Path(__file__).resolve()),
                "--cli", last._desktop_cli, "--fokus", focus, "--relay", ref]
        command = "exec " + shlex.join(args)
        check(not re.search(r"[\x00-\x1f\x7f]", command))
        locked()
        save(path, raw, dict(time=now(), scope=scope, ref=ref, status="waiting"))
    # The plugin has no sender identity. Its own temporary terminal cannot
    # submit anything until the worker has checked the foreground again.
    last.orca("terminal", "create", "--worktree", "path:" + str(Path.cwd()),
              "--title", message(lang, ref)[0], "--command", command)
    try:
        _, state = wait_for(path, ref, ("waiting",), 14)
    except w.Stop:
        return dict(status="failed", ref=ref)
    check(state["status"] == "ready" and state["scope"] == scope)
    return dict(status="ready", ref=ref)


def authorize(focus, ref):
    path, scope, run, _ = binding(focus)
    with lage.wechselsperre(path.parent) as locked:
        raw, state = w.read(path)
        check(state["scope"] == scope and state["ref"] == ref and state["status"] == "ready")
        check(0 <= now() - state["time"] < 30000, "failed")
        locked()
        save(path, raw, dict(state, status="approved"))
    try:
        _, result = wait_for(path, ref, ("approved", "sending"), 15)
        return receipt(result, run)
    except Exception:
        return dict(status="unknown", ref=ref)


def relay(focus, ref):
    check(os.environ.get("ORCA_TERMINAL_HANDLE"))
    path, scope, run, lang = binding(focus)
    with lage.wechselsperre(path.parent, warten=True) as locked:
        raw, state = w.read(path)
        check(state["scope"] == scope and state["ref"] == ref and state["status"] == "waiting")
        locked()
        save(path, raw, dict(state, status="ready"))
    wait_for(path, ref, ("ready",), 30)
    with lage.wechselsperre(path.parent, warten=True) as locked:
        raw, state = w.read(path)
        check(state["scope"] == scope and state["ref"] == ref and state["status"] == "approved")
        check(binding(focus) == (path, scope, run, lang))
        check(0 <= now() - state["time"] < 35000)
        locked()
        raw = save(path, raw, dict(state, status="sending"))
        title, body = message(lang, ref)
        response = last.orca("orchestration", "send", "--run", run, "--to", "run:" + run,
                             "--type", "handoff", "--subject", title, "--body", body)
        ident = response.get("messageId")
        status = "queued" if isinstance(ident, str) and ident else "unknown"
        save(path, raw, dict(state, status=status, id=ident if status == "queued" else None))


def main():
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--beleg")
    group.add_argument("--relay")
    group.add_argument("--freigabe")
    parser.add_argument("--cli", required=True)
    parser.add_argument("--fokus", required=True)
    args = parser.parse_args()
    check(Path(args.cli).is_absolute() and Path(args.cli).is_file())
    last._desktop_cli = args.cli
    check(re.fullmatch("[a-f0-9]{64}", args.fokus))
    if args.beleg is not None:
        check(re.fullmatch("[a-f0-9]{24}", args.beleg))
        path, scope, run, _ = binding(args.fokus)
        state = w.read(path)[1]
        check(state["ref"] == args.beleg and state["scope"] == scope, "unknown")
        print(json.dumps(receipt(state, run)))
        return
    if args.relay is not None or args.freigabe is not None:
        check(re.fullmatch("[a-f0-9]{24}", args.relay or args.freigabe or ""))
    if args.relay:
        relay(args.fokus, args.relay)
        return
    print(json.dumps(authorize(args.fokus, args.freigabe) if args.freigabe else prepare(args.fokus)))


if __name__ == "__main__":
    try:
        check(sys.flags.isolated and sys.dont_write_bytecode)
        os.umask(0o077)
        main()
        sys.exit(0)
    except BlockingIOError:
        reason = "busy"
    except einstieg.Halt:
        reason = "package"
    except w.Stop as error:
        reason = str(error)
    except Exception:
        reason = "binding"
    print(json.dumps(dict(status=reason)))
    sys.exit(2)
