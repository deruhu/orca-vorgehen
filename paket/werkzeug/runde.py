"""Private hourly lead reminders for one verified local Orca run."""
import argparse
import json
import os
from pathlib import Path
import re
import secrets
import shlex
import shutil
import sys
import time

sys.path.insert(0, str(Path(__file__).resolve().parent))
import wechsel as w
import wecker
from wechsel import check, last, lage, einstieg, SHA

RULE = "13 * * * *"
PROMPT = "Exit immediately without doing anything."
NAME = "Orca Engineering Workflow · Hourly review · "


def now():
    return int(time.time() * 1000)


def summary(text):
    check(text and not re.search(r"[\u061c\u200e\u200f]", text))
    return lage.fragensatz(dict(offen=[], danach=text))["danach"]


def save(path, old, value):
    data = w.encode(value)
    if old is None:
        with path.open("xb") as f:
            os.fchmod(f.fileno(), 0o600)
            f.write(data)
            f.flush()
            os.fsync(f.fileno())
    else:
        w.replace(path, old, data)
    return data


def command(directory, scope):
    cli = last._desktop_cli or shutil.which("orca")
    check(os.name == "posix" and cli and Path(cli).is_absolute(), "runtime")
    script = directory / "pakete" / last.VERSION / "werkzeug/runde.py"
    args = [sys.executable, "-I", "-B", "-X", "utf8", str(script), "--cli", cli, "--termin", scope]
    # Even an accidental exit 0 must never release Orca's agent step.
    return "cd " + shlex.quote(str(Path.cwd())) + " || exit 2; " + shlex.join(args) + "; test $? = 1 && exit 1; exit 2"


def hourly(rule):
    rule = rule.strip().lower()
    parts = rule.split()
    if len(parts) == 5:
        return parts[1] in ("*", "*/1", "0-23", "0-23/1") or set(parts[1].split(",")) == set(map(str, range(24)))
    return "freq=hourly" in rule or "freq=minutely" in rule or rule in ("hourly", "@hourly")


def schedules(work, run, state):
    data = last.orca("automations", "list")
    rows = data["automations"]
    check(isinstance(rows, list) and not any(data.get(k) for k in ("truncated", "hasMore", "nextCursor")))
    found = None
    ids = {work["id"]}
    if (work.get("identity") or {}).get("key"):
        ids.add("identity:" + work["identity"]["key"])
    for row in rows:
        path = (row.get("runContext") or {}).get("path")
        local = row.get("workspaceId") in ids or path == work["path"]
        if state and row["id"] == state["id"]:
            check(found is None and local and row["workspaceId"] in ids and (not path or path == work["path"]))
            check(row["workspaceMode"] == "existing" and row["executionTargetType"] == "local"
                  and row["executionTargetId"] == "local" and row["reuseSession"] is False
                  and row["name"] == state["name"] and row["rrule"] == RULE and row["prompt"] == PROMPT
                  and row["agentId"] == "codex" and row["missedRunGraceMinutes"] == 5
                  and row["precheck"] == dict(command=state["command"], timeoutSeconds=180)
                  and type(row["enabled"]) is bool and not row.get("events"), "changed")
            found = row
            continue
        description = " ".join((row.get("name", ""), row.get("prompt") or "",
                                (row.get("precheck") or {}).get("command", "")))
        if not local and run not in description:
            continue
        if re.search(r"hourly (review|check)|stundenrunde|prüfrunde|stündliche (runde|prüfung)|runde\.py", description, re.I):
            raise w.Stop("foreign")
        if row.get("enabled") is not False and hourly(row.get("rrule") or ""):
            raise w.Stop("overlap")
    check(bool(found) == bool(state), "changed")
    return found


def inspect(focus=None):
    project, info = w.read(Path.cwd() / "koordination/projekt.json")
    check(info["paket"] == last.VERSION, "version")
    directory, local = last.zuordnung(ohne_absender=True)
    check(not einstieg.vorhanden(directory / "wechsel-offen.json"))
    private, config = w.read(directory / "ort.json")
    check(config == local and info["kurzname"] == local["kurzname"])
    work = last.arbeitsort()
    key = lage.schluessel(work)
    check((focus is None or key == focus) and last.bereich(work) == local["arbeitsbereich"])
    run = local["lauf"]
    check(re.fullmatch(r"[a-zA-Z0-9_-]{1,128}", run))
    lead = last.orca("orchestration", "run-show", "--id", run, "--full")["run"]
    # Native chat coordinators have no terminal handle. Orca routes run:<id>
    # to the current consumer. Its generation is pinned independently of the UI.
    check(lead["id"] == run and lead["consumer_generation"] == local["generation"]
          and not lead.get("legacy") and lead["objective"] == local["ziel"]
          and (lead["coordinator_handle"] is None or bool(lead["coordinator_handle"])))
    scope = SHA(w.encode([key, local["arbeitsbereich"], str(Path.cwd()), run, local["kurzname"]]))
    path = directory / "runde.json"
    last.dateipruefung(path)
    raw, state = w.read(path) if path.exists() else (None, {})
    name = NAME + local["kurzname"]
    if raw is not None:
        check(state and state["scope"] == scope and state["name"] == name
              and re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9_-]{0,127}", state["id"]))
    check(not (local.get("betrieb") or {}).get("stunde"), "foreign")
    row = schedules(work, run, state)
    active = bool(row and row["enabled"])
    check(active is state.get("active", False), "changed")
    version, digest, files = einstieg.paketdaten(w.ROOT)
    check(version == last.VERSION, "package")
    cmd = command(directory, scope)
    mode = "pause" if active else "resume" if row else "enable"
    if active:
        check(state["version"] == version and state["digest"] == digest, "version")
        w.package(directory / "pakete" / version, version, digest)
    attempt = state.get("attempt")
    report = state.get("report")
    if report:
        summary(report["text"])
    token = SHA(w.encode([SHA(private), SHA(project), digest, cmd, scope, lead["coordinator_handle"],
                          state, mode, row and [row.get("updatedAt"), row.get("nextRunAt")]]))
    result = dict(status="preview", mode=mode, project=local["kurzname"], run=SHA(run.encode())[:10],
                  token=token, time=now(), next=row.get("nextRunAt") if active else None,
                  attempt=attempt, report=report, sent=state.get("sent"), watch=wecker.view(state))
    return result, (directory, path, raw, state, files, digest, scope, name, cmd, work, run, lead, info)


def change(focus=None, approval=None, watch=None):
    preview, ctx = inspect(focus)
    if approval is None:
        return preview
    check(approval == preview["token"], "changed")
    with lage.wechselsperre(ctx[0]) as locked:
        new, ctx = inspect(focus)
        check(new["token"] == approval, "changed")
        directory, path, raw, state, files, digest, scope, name, cmd, work, run, _, _ = ctx
        if watch is not None:
            check(new["mode"] == "pause" and watch in wecker.CODES, "changed")
            wecker.toggle(state, watch, now())
            locked()
            save(path, raw, dict(state, revision=secrets.token_hex(16)))
            return dict(inspect(focus)[0], status="done", token=None)
        enable = new["mode"] != "pause"
        if enable:
            w.pin(directory / "pakete" / last.VERSION, last.VERSION, digest, files)
            check(inspect(focus)[0]["token"] == approval, "changed")
            locked()
            if not state:
                created = last.orca("automations", "create", "--name", name, "--workspace", "path:" + str(Path.cwd()),
                                    "--trigger", RULE, "--provider", "codex", "--fresh-session",
                                    "--missed-run-grace-minutes", "5", "--precheck", cmd, "--precheck-timeout",
                                    "180", "--prompt", PROMPT, "--disabled")
                ident = created.get("automation", {}).get("id")
                check(ident and re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9_-]{0,127}", ident), "unknown")
                state = dict(id=ident, scope=scope, name=name, active=False)
            elif state["command"] != cmd:
                last.orca("automations", "edit", state["id"], "--disabled", "--precheck", cmd)
            if state.get("version") != last.VERSION:
                state.pop("watch", None)
            state.update(version=last.VERSION, digest=digest, command=cmd)
            check(schedules(work, run, state)["enabled"] is False, "unknown")
            raw = save(path, raw, state)
            verified, ctx2 = inspect(focus)
            check(verified["mode"] == "resume" and ctx2[2] == raw and ctx2[11] == ctx[11]
                  and ctx2[12] == ctx[12] and ctx2[6] == scope, "changed")
        locked()
        last.orca("automations", "edit", state["id"], "--enabled" if enable else "--disabled")
        check(schedules(work, run, state)["enabled"] is enable, "unknown")
        state.pop("pending", None)
        save(path, raw, dict(state, active=enable, revision=secrets.token_hex(16)))
        confirmed = inspect(focus)[0]
        check((confirmed["mode"] == "pause") == enable, "unknown")
        return dict(confirmed, status="done", token=None)


def notify(ctx, reference):
    directory, _, _, _, _, _, _, _, _, _, run, _, info = ctx
    script = directory / "pakete" / last.VERSION / "werkzeug/runde.py"
    call = shlex.join([sys.executable, "-I", "-B", "-X", "utf8", str(script), "--geprueft", reference])
    if info.get("sprache", "de") == "de":
        title = "Stündliche Prüfrunde"
        task = ("Als aktuelle Leitung prüfe im selben Lauf Eingänge, Ressourcen, Freigaben, Kontingente mit "
                "Verbrauch und Reserven sowie die Warteschlange. Beachte Abschnitt 8 des gebundenen Skills. "
                "Keine neue Freigabe. Halte Ergebnis, Lücken und nächsten zulässigen Schritt fest. "
                "Melde erst nach Prüfung eine bereinigte Zeile bis 500 Zeichen über die Standardeingabe an ")
    else:
        title = "Hourly review"
        task = ("As current lead in this run check inbox, resources, approvals, quotas including usage and "
                "reserves, and queue. Follow section 8 of the bound skill. No new approvals. Record outcome, "
                "gaps and next allowed step. Only after checking, pass one sanitized line up to 500 characters via stdin to ")
    import prozess
    try:
        extra, ticket = prozess.hourly(ctx)
    except Exception:
        # Keep the agreed review running, but do not claim a successful process check.
        extra, ticket = ("Prozessprüfung unbestätigt. " if title.startswith("Stünd") else "Process check unconfirmed. "), None
    hints = ""
    if wecker.view(ctx[3])["selected"]:
        _, local = last.zuordnung(ohne_absender=True)
        hints = wecker.evaluate(directory, local, ctx[3], now(), info.get("sprache", "de"))
        check(last.zuordnung(ohne_absender=True) == (directory, local), "changed")
        check(local["generation"] == ctx[11]["consumer_generation"], "changed")
    response = last.orca("orchestration", "send", "--run", run, "--to", "run:" + run, "--type", "question",
                     "--subject", title, "--body", hints + extra + task + call)
    prozess.accepted(ticket, response)
    return response


def event(scope=None, reference=None, text=None, relay=None):
    directory = last.zuordnung(ohne_absender=True)[0]
    # A concurrent snapshot may take several CLI calls. Only the background
    # relay waits longer. Its reference and 120 s lifetime are checked again.
    with lage.wechselsperre(directory, warten=True, frist=45 if relay else 5) as locked:
        preview, ctx = inspect()
        _, path, raw, state, _, _, expected, _, _, _, run, lead, _ = ctx
        check(path.parent == directory and state)
        at = now()
        locked()
        if reference is not None:
            current = last.orca("orchestration", "run-current", "--full")["run"]
            check(os.environ.get("ORCA_TERMINAL_HANDLE") or os.environ.get("ORCA_AGENT_SESSION_ID"))
            check(all(current[k] == lead[k] for k in ("id", "coordinator_handle", "consumer_generation")))
            check("pending" not in state and reference == state["attempt"]["ref"] and (state.get("report") or {}).get("ref") != reference)
            item = dict(time=at, text=summary(text), ref=reference)
            store = directory / "runden"
            check(store.resolve() == store and store.is_dir())
            save(store / (reference + ".json"), None, item)
            save(path, raw, dict(state, report=item))
            return
        check(preview["mode"] == "pause" and w.ROOT == directory / "pakete" / last.VERSION)
        slot = (at - 13 * 60000) // 3600000
        store = directory / "runden"
        if relay is None:
            check(scope == expected and slot > state.get("slot", -1))
            store.mkdir(mode=0o700, exist_ok=True)
            check(store.resolve() == store and store.is_dir())
            ref = SHA(w.encode([scope, slot]))[:24]
            state.update(slot=slot, attempt=dict(time=at, ref=ref, status="unknown"), pending=ref)
            save(path, raw, state)
            # A precheck has no reliable sender. Give the CLI its own short-lived
            # terminal, without selecting another pane or starting a model.
            args = [sys.executable, "-I", "-B", "-X", "utf8", str(w.ROOT / "werkzeug/runde.py"),
                    "--cli", last._desktop_cli or shutil.which("orca"), "--melden", ref]
            line = "exec " + shlex.join(args)
            check(not re.search(r"[\x00-\x1f\x7f]", line))
            created = last.orca("terminal", "create", "--worktree", "path:" + str(Path.cwd()),
                                "--title", "Hourly review", "--command", line)
            check(created, "unknown")
            return
        check(os.environ.get("ORCA_TERMINAL_HANDLE") and relay == state.get("pending")
              and relay == state["attempt"]["ref"] and state["slot"] == slot
              and 0 <= at - state["attempt"]["time"] < 120000)
        check(store.resolve() == store and store.is_dir())
        del state["pending"]
        raw = save(path, raw, state)
        log = store / (relay + "-send.json")
        entry = save(log, None, state["attempt"])
        result = notify(ctx, relay)
        if result.get("messageId"):
            state["attempt"]["status"] = "queued" if result.get("warnings") else "sent"
            state["sent"] = at
            save(log, entry, state["attempt"])
            save(path, raw, state)
        else:
            raise w.Stop("unknown")


def main():
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--freigabe")
    for key in wecker.CODES:
        group.add_argument("--wecker-" + key)
    group.add_argument("--termin")
    group.add_argument("--geprueft")
    group.add_argument("--melden")
    parser.add_argument("--cli")
    parser.add_argument("--fokus")
    args = parser.parse_args()
    if args.cli:
        check(Path(args.cli).is_absolute() and Path(args.cli).is_file())
        last._desktop_cli = args.cli
    if args.termin is not None:
        event(scope=args.termin)
        return 1
    if args.melden is not None:
        check(re.fullmatch(r"[a-f0-9]{24}", args.melden))
        event(relay=args.melden)
        return 0
    if args.geprueft is not None:
        check(re.fullmatch(r"[a-f0-9]{24}", args.geprueft))
        event(reference=args.geprueft, text=sys.stdin.buffer.read(2002).decode().rstrip("\r\n"))
        return 0
    key = next((k for k in wecker.CODES if getattr(args, "wecker_" + k) is not None), None)
    print(json.dumps(change(args.fokus, getattr(args, "wecker_" + key) if key else args.freigabe, key)))
    return 0


if __name__ == "__main__":
    try:
        check(sys.flags.isolated and sys.dont_write_bytecode)
        os.umask(0o077)
        sys.exit(main())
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
