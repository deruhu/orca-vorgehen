"""Opt-in project hooks for the current Orca lead. Never start, send or approve."""
import argparse
import json
import os
from pathlib import Path
import re
import secrets
import shlex
import shutil
import sys
import tempfile

sys.path.insert(0, str(Path(__file__).resolve().parent))
import runde
import wechsel as w
from wechsel import last, lage, einstieg, check, SHA

FILES = {"claude": ".claude/settings.local.json", "codex": ".codex/hooks.json"}
EVENTS = {"PreCompact": "manual|auto", "SessionStart": "compact"}
ID = re.compile(r"[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}")


def digest(value):
    return SHA(w.encode(value))


def context(focus=None):
    raw, info = w.read(Path.cwd() / "koordination/projekt.json")
    check(info["paket"] == last.VERSION, "version")
    directory, local = last.zuordnung(ohne_absender=True)
    check(w.read(directory / "ort.json")[1] == local and info["kurzname"] == local["kurzname"])
    check(not einstieg.vorhanden(directory / "wechsel-offen.json"), "busy")
    work = last.arbeitsort()
    key = lage.schluessel(work)
    check((not focus or focus == key) and last.bereich(work) == local["arbeitsbereich"])
    run = local["lauf"]
    check(ID.fullmatch(run))
    lead = last.orca("orchestration", "run-show", "--id", run, "--full")["run"]
    check(lead["id"] == run and lead["consumer_generation"] == local["generation"]
          and not lead.get("legacy") and lead["objective"] == local["ziel"])
    version, fingerprint, files = einstieg.paketdaten(w.ROOT)
    check(version == last.VERSION, "package")
    source = Path(local["paketpfad"])
    check(source.is_absolute() and Path.cwd() not in source.parents and source != Path.cwd())
    if source != w.ROOT:
        w.package(source, version, fingerprint)
    pinned = directory / "pakete" / version
    check(pinned.resolve() == pinned, "package")
    scope = digest([key, local["pfad"], run, local["generation"], lead["coordinator_handle"],
                    local["ziel"], local["kurzname"], fingerprint])
    return directory, local, info, lead, scope, pinned, fingerprint, files, digest([SHA(raw), local])


def registration(provider, pinned, nonce):
    cli = last._desktop_cli or shutil.which("orca")
    check(os.name == "posix" and cli and Path(cli).is_absolute()
          and Path.cwd() not in Path(cli).resolve().parents, "runtime")
    cmd = shlex.join([sys.executable, "-I", "-B", "-X", "utf8", str(pinned / "werkzeug/compact.py"),
                      "--cli", cli, "--event", provider, nonce])
    check(not re.search(r"[\x00-\x1f\x7f]", cmd), "runtime")
    # Python exits 2 for a missing script. A provider can interpret that as a veto.
    cmd += " || true"
    entries = {name: {"matcher": matcher, "hooks": [{"type": "command", "command": cmd, "timeout": 30}]}
               for name, matcher in EVENTS.items()}
    if provider == "codex":
        entries["SessionStart"]["hooks"][0]["additionalContextLimit"] = 8000
    return entries


def private(path):
    last.dateipruefung(path)
    if not path.exists():
        return None
    check(path.stat().st_uid == os.getuid() and not path.stat().st_mode & 0o077, "conflict")
    return w.read(path)[1]


def write(path, value):
    last.dateipruefung(path)
    with tempfile.TemporaryDirectory(dir=path.parent) as tmp:
        stage = Path(tmp) / "new"
        runde.save(stage, None, value)
        os.replace(stage, path)


def settings(path):
    try:
        check(path.resolve() == path)
        if path.parent.exists():
            check(einstieg.art(path.parent) == "ordner")
        raw, data = w.read(path) if einstieg.vorhanden(path) else (None, {})
        check(isinstance(data, dict) and isinstance(data.get("hooks", {}), dict))
        for name in EVENTS:
            check(isinstance(data.get("hooks", {}).get(name, []), list))
        return raw, data
    except (w.Stop, einstieg.Halt, OSError, ValueError, RuntimeError):
        raise w.Stop("conflict") from None


def paths(directory, provider):
    return (directory / ("compact-" + provider + ".json"),
            directory / ("compact-" + provider + "-state.json"), Path.cwd() / FILES[provider])


def update(provider, focus=None, token=None):
    """Preview is read-only. Entries are owned by exact value and private receipt."""
    check(os.name == "posix", "runtime")
    check(w.read(Path.cwd() / "koordination/projekt.json")[1]["paket"] == last.VERSION, "version")
    directory = last.zuordnung(ohne_absender=True)[0]
    with lage.wechselsperre(directory) as locked:
        folder, local, info, lead, scope, pinned, fingerprint, files, binding = context(focus)
        check(folder == directory)
        record, state, target = paths(directory, provider)
        receipt = private(record)
        saved = None if receipt and set(receipt) == {"removed"} else receipt
        raw, data = settings(target)
        mode = "remove" if saved is not None else "enable"
        nonce = saved["nonce"] if saved is not None else secrets.token_hex(16)
        entries = saved["entries"] if saved is not None else registration(provider, pinned, nonce)
        hooks = data.get("hooks", {})
        if saved is not None:
            check(saved["provider"] == provider and set(entries) == set(EVENTS), "conflict")
            for name, entry in entries.items():
                rows = hooks.get(name, [])
                check(rows.count(entry) <= 1, "conflict")
                if entry in rows:
                    rows.remove(entry)
                    if not rows and name not in saved["keys"]:
                        del hooks[name]
            if not hooks and not saved["hooks"]:
                data.pop("hooks", None)
        # A partial, copied or edited registration is never silently adopted or removed.
        check("werkzeug/compact.py" not in json.dumps(hooks), "conflict")
        if saved is None:
            check(not data.get("disableAllHooks"), "conflict")
        check(len(w.encode(data)) < 1024 * 1024 - (8192 if saved is None else 0), "conflict")
        key = digest([scope, binding, provider, mode, receipt, SHA(raw) if raw is not None else None,
                      registration(provider, pinned, "preview") if saved is None else None])
        if token is None:
            try:
                seen = private(state) if saved is not None else None
                last_event = seen["last"] if seen and seen["nonce"] == nonce else None
            except lage.FEHLER + (w.Stop, einstieg.Halt):
                last_event = None
            return dict(status="preview", provider=provider, mode=mode, project=local["kurzname"],
                        token=key, existing=raw is not None, stale=bool(saved and saved["scope"] != scope),
                        last=last_event)
        check(token == key, "changed")
        locked()
        if saved is None:
            w.pin(pinned, last.VERSION, fingerprint, files)
            target.parent.mkdir(mode=0o700, exist_ok=True)
            check(settings(target)[0] == raw, "changed")
            # Leave a receipt first so an interrupted install can always be withdrawn.
            write(record, dict(scope=scope, provider=provider, nonce=nonce, entries=entries,
                               created=raw is None, hooks="hooks" in data, keys=list(hooks)))
            for name, entry in entries.items():
                data.setdefault("hooks", {}).setdefault(name, []).append(entry)
            if raw is None:
                runde.save(target, None, data)
            else:
                w.replace(target, raw, w.encode(data))
        else:
            if raw is not None:
                if not data and saved["created"]:
                    check(settings(target)[0] == raw, "changed")
                    target.unlink()
                else:
                    w.replace(target, raw, w.encode(data))
            last.dateipruefung(state)
            state.unlink(missing_ok=True)
            # Invalidate old approval tokens even after restoring the original config.
            write(record, {"removed": secrets.token_hex(16)})
        return dict(status="done", provider=provider, mode=mode)


def reference(text):
    check(isinstance(text, str) and ID.fullmatch(text))
    return text


def collect(directory, local, info):
    """Only constrained identifiers, statuses and content fingerprints enter the hook."""
    run = local["lauf"]
    def jobs():
        tasks = lage.liste("task-list", "tasks", run)
        check(tasks is not None)
        roles, live = lage.besetzungen(run)
        rows = []
        for t in tasks:
            tid = reference(t["id"])
            status = t["status"]
            if status == "completed" and tid not in live:
                continue
            check(status in lage.STATUS or status == "completed")
            dispatch = t.get("dispatchId")
            role = roles.get(dispatch)
            rows.append([tid, status, reference(dispatch) if dispatch else None,
                         reference(role) if role else None, tid in live])
        return rows

    def questions():
        report = lage.fachfragen(directory, local)
        if report is None:
            return None
        return [[q["id"] for q in report["offen"]], digest(report["danach"])[:12]]

    def gates():
        return [reference(g["id"]) for g in lage.liste("gate-list", "gates", run, "--status", "pending")]

    def source(name):
        p = Path.cwd() / "koordination" / info["quellen"][name]
        resolved = p.resolve(strict=True)
        check(Path.cwd() in resolved.parents and einstieg.art(resolved) == "datei")
        return SHA(resolved.read_bytes())[:12]

    result = {}
    for key, read in (("tasks", jobs), ("gates", gates), ("questions", questions),
                      ("intent", lambda: source("absicht")), ("handover", lambda: source("uebergabe"))):
        try:
            value = read()
            result[key] = value if len(json.dumps(value)) <= (1800 if key == "tasks" else 350) else None
        except lage.FEHLER + (w.Stop, einstieg.Halt):
            result[key] = None
    return result


def instructions(lang, run, before, current, previous=None):
    if lang == "de":
        intro = ("Für die Zusammenfassung bewahren" if before else "Nach der Kontextverdichtung prüfen")
        text = f"""{intro} · Leitung im Orca-Lauf {run}.
Erhalte nutzbare Fassung und nächstes Ergebnis, Nutzerwortlaut mit Datum, vereinbarte und vorbehaltene Entscheidungen, offene Fragen, Verantwortliche, Stand und nächsten Schritt je Auftrag. Unklare Antworten offenlassen.
Vor Weiterarbeit „vorgehen stand“ nur lesend nach Abschnitt 7 des zugeordneten Skills. Rolle und Bindung prüfen, AGENTS.md und über koordination/projekt.json Absicht, Regeln und Übergabe neu lesen. Prüfe Post, Aufgaben, Worker, Entscheidungen, fachfragen.json (offen und danach), Freigaben und weiter.py --modus aktuell. Neue Belege gehen vor. Bei Lücken nur lesend klären. Keine Freigabe aus der Sicherung, kein Start, Versand oder Doppelauftrag durch den Hook.
Daten zum Vergleich, null = unbekannt. tasks = Aufgabe, Status, Zuteilung, Anbieter, aktiv. gates = offene Entscheidungen. questions = offene Kennungen und Prüfwert des nächsten Schritts. intent und handover = Prüfwerte der Absicht und Übergabe."""
        missing, old, live = "Sicherung fehlt oder abgelaufen.", "Vorher", "Jetzt"
    else:
        intro = "Preserve for the summary" if before else "Verify after compaction"
        text = f"""{intro} · Lead in Orca run {run}.
Keep the usable build and next result, dated user wording, agreed and reserved decisions, open questions, owners, progress and next step per task. Leave ambiguous replies open.
Before continuing use read-only “vorgehen stand” under section 7 of the bound skill. Verify role and binding. Reread AGENTS.md and the intent, rules and handover via koordination/projekt.json. Check current inbox, tasks, workers, decisions, fachfragen.json (offen and danach), approvals and weiter.py --modus. New evidence takes precedence. Stay read-only on gaps. No approval from this snapshot, no launch, message or duplicate assignment from this hook.
Comparison data, null = unknown. tasks = task, status, dispatch, provider, live. gates = pending decisions. questions = open IDs and next step fingerprint. intent and handover are fingerprints."""
        missing, old, live = "Missing or expired snapshot.", "Before", "Now"
    if not before:
        text += "\n" + (old + " " + json.dumps(previous) if previous is not None else missing)
    return text + "\n" + live + " " + json.dumps(current)


def coordinator(lead):
    terminal = os.environ.get("ORCA_TERMINAL_HANDLE", "")
    session = os.environ.get("ORCA_AGENT_SESSION_ID", "")
    check(not terminal.lower().startswith("structworker_"))
    check((lead["coordinator_handle"] is None and session) or
          (terminal and terminal == lead["coordinator_handle"]))
    current = last.orca("orchestration", "run-current", "--full")["run"]
    check(current and all(current[k] == lead[k] for k in ("id", "coordinator_handle", "consumer_generation")))
    return digest([terminal, session])


def event(provider, nonce, data):
    name = data["hook_event_name"]
    before = name == "PreCompact"
    check((before and data["trigger"] in ("manual", "auto")) or
          (name == "SessionStart" and data["source"] == "compact"))
    check(not data.get("agent_id") and not data.get("agent_type")
          and not os.environ.get("ORCA_TERMINAL_HANDLE", "").lower().startswith("structworker_"))
    check(Path(data["cwd"]).is_absolute() and Path(data["cwd"]).resolve() == Path.cwd())
    thread = reference(data["session_id"])
    directory, local, info, lead, scope, pinned, _, _, binding = context()
    check(w.ROOT == pinned)
    sender = coordinator(lead)
    key = digest([scope, sender, provider, nonce, thread])
    record, state, target = paths(directory, provider)
    with lage.wechselsperre(directory, warten=True) as locked:
        saved = private(record)
        check(saved and saved.get("nonce") == nonce and saved["scope"] == scope)
        def verify():
            locked()
            cfg = settings(target)[1]
            check(not cfg.get("disableAllHooks"))
            for kind in EVENTS:
                check(cfg["hooks"][kind].count(saved["entries"][kind]) == 1)
            check(not einstieg.vorhanden(directory / "wechsel-offen.json"))
            check(digest([SHA(w.read(Path.cwd() / "koordination/projekt.json")[0]),
                          w.read(directory / "ort.json")[1]]) == binding)
            check(coordinator(lead) == sender)
        verify()
        try:
            prior = None if before else private(state)
        except lage.FEHLER + (w.Stop, einstieg.Halt):
            prior = None
        previous = None
        if before:
            trigger = data["trigger"]
            # Invalidate first, including when a subsequent Orca read times out.
            last.dateipruefung(state)
            state.unlink(missing_ok=True)
        elif prior and prior["key"] == key and prior["nonce"] == nonce and prior["last"]["phase"] == "saved":
            trigger = prior["last"]["trigger"]
            if (0 <= runde.now() - prior["last"]["time"] <= 600000 and
                    prior.get("checksum") == digest([key, prior.get("snapshot")])):
                previous = prior["snapshot"]
        else:
            # Never consume or replace a different thread's pending handoff.
            return json.dumps({"hookSpecificOutput": {"hookEventName": name,
                "additionalContext": instructions(info.get("sprache", "de"), local["lauf"], False, None)}})
        current = collect(directory, local, info)
        verify()
        phase = "saved" if before else "resumed" if previous is not None else "missing"
        stamp = dict(time=runde.now(), trigger=trigger, phase=phase)
        write(state, dict(key=key, nonce=nonce, last=stamp, snapshot=current if before else None,
                          checksum=digest([key, current]) if before else None))
        text = instructions(info.get("sprache", "de"), local["lauf"], before, current, previous)
        if before:
            return text if provider == "claude" else ""
        return json.dumps({"hookSpecificOutput": {"hookEventName": name, "additionalContext": text}})


def main():
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    parser.add_argument("--cli")
    parser.add_argument("--fokus")
    choice = parser.add_mutually_exclusive_group(required=True)
    choice.add_argument("--event", nargs=2)
    for provider in FILES:
        choice.add_argument("--" + provider, nargs="?", const="")
    args = parser.parse_args()
    check(sys.flags.isolated and sys.dont_write_bytecode)
    if args.cli is not None:
        check(Path(args.cli).is_absolute() and Path(args.cli).is_file(), "runtime")
        last._desktop_cli = args.cli
    if args.event:
        provider, nonce = args.event
        check(provider in FILES and re.fullmatch("[a-f0-9]{32}", nonce))
        return event(provider, nonce, lage.objekt(sys.stdin.buffer))
    for provider in FILES:
        value = getattr(args, provider)
        if value is not None:
            return json.dumps(update(provider, args.fokus, value or None))


if __name__ == "__main__":
    os.umask(0o077)
    try:
        answer = main()
        if answer:
            print(answer)
    except Exception as error:
        # Never block compaction, disclose raw output or authorize work on a hook error.
        if "--event" not in sys.argv:
            reason = str(error) if isinstance(error, w.Stop) else "busy" if isinstance(error, BlockingIOError) else "binding"
            print(json.dumps({"status": reason}))
            sys.exit(2)
