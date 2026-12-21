"""Local process monitor. Evaluate private evidence before asking the existing lead."""
import argparse
import json
import os
from pathlib import Path
import re
import secrets
import shlex
import shutil
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
import abgleich
import architektur
import roadmap
import runde
import wechsel as w
from wechsel import last, lage, check, SHA, einstieg

HOUR = 3600000
CODES = ("requirements", "alignment", "questions", "roadmap", "architecture", "quality", "tasks", "review")
REPORTS = ("questions", "roadmap", "architecture")
LABELS = {
    "de": ("Fachgrundlage prüfen", "unabhängigen Abgleich klären", "Fragenstand abgleichen",
           "Roadmap erstellen oder abgleichen", "Architektur und Abhängigkeiten abgleichen",
           "Qualitätsbelege und Sperren prüfen", "Aufgaben zuordnen", "Stand der Prüfrunde klären"),
    "en": ("check requirements", "check independent alignment", "reconcile questions",
           "create or reconcile roadmap", "reconcile architecture and dependencies",
           "check quality evidence and blockers", "map tasks", "check hourly review status")
}


def digest(obj):
    return SHA(w.encode(obj))


def context(focus=None):
    info = w.read(Path.cwd() / "koordination/projekt.json")[1]
    check(info["paket"] == last.VERSION, "version")
    directory, local = last.zuordnung(ohne_absender=True)
    check(w.read(directory / "ort.json")[1] == local)
    check(local.get("lagebild") is True, "disabled")
    check(not einstieg.vorhanden(directory / "wechsel-offen.json"), "busy")
    work = last.arbeitsort()
    key = lage.schluessel(work)
    check((focus is None or focus == key) and last.bereich(work) == local["arbeitsbereich"])
    check(re.fullmatch(r"[a-zA-Z0-9_-]{1,128}", local["lauf"]))
    version, fingerprint, _ = einstieg.paketdaten(w.ROOT)
    check(version == last.VERSION, "package")
    source = Path(local["paketpfad"])
    check(source.is_absolute() and Path.cwd() not in source.parents and source != Path.cwd())
    if source != w.ROOT:
        w.package(source, version, fingerprint)
    # A confirmed handover keeps the preference but invalidates outstanding mail.
    scope = digest([key, local["pfad"], lage.bindung(local), local["ziel"]])
    return directory, local, work, scope, info.get("sprache", "de")


def state(directory, scope):
    path = directory / "prozess.json"
    last.dateipruefung(path)
    if not path.exists():
        return path, None, dict(scope=scope, enabled=False, epoch=None, order=None)
    raw, record = w.read(path)
    check(record["scope"] == scope and type(record["enabled"]) is bool)
    if os.name == "posix":
        check(path.stat().st_uid == os.getuid() and not path.stat().st_mode & 0o077)
    order = record["order"]
    if order is not None:
        check(isinstance(order, dict) and type(order["once"]) is bool)
        check(order["reason"] in ("switch", "resume", "change", "hourly", "check"))
        check(re.fullmatch("[a-f0-9]{24}", order["ref"]) and type(order["since"]) is int)
        check(order["delivery"] in ("sent", "pending", "queued", "unknown"))
        check(isinstance(order["issues"], list) and order["issues"] and set(order["issues"]) <= set(CODES))
    return path, raw, record


def proof(directory, local, name, reader, basis, at):
    try:
        report = reader(directory, local)
        if report is None:
            return "missing", None
        if report["reported"] > at:
            return "invalid", None
        mark = lage.privat_lesen(directory, local, name + "-basis.json")
        current = basis and mark and mark.get("basis") == basis and mark.get("digest") == digest({k: v for k, v in report.items() if k != "proofs"})
        if current and name == "architektur":
            current = not lage.auswirkung(directory, local, report)
        return ("reported" if current else "stale"), report
    except lage.FEHLER:
        return "invalid", None


def quality(plan, checked):
    if not plan or not plan["mvps"]:
        return "unknown"
    for m in plan["mvps"]:
        if not roadmap.complete(m, checked):
            if m["builds"] and "blocker" in m["builds"][-1]:
                return "blocked"
            return "pending"
    return "reported" if all(x == "met" for x in roadmap.coverage(plan, checked)) else "pending"


def schedule(directory, work, run):
    try:
        path = directory / "runde.json"
        last.dateipruefung(path)
        record = w.read(path)[1] if path.exists() else {}
        row = runde.schedules(work, run, record)
        if not row:
            return "off"
        check(row["enabled"] is record["active"])
        return "active" if row["enabled"] else "paused"
    except (w.Stop,) + lage.FEHLER:
        return "unknown"


def evidence(ctx, reason):
    directory, local, work, scope, lang = ctx
    at = runde.now()
    try:
        basis = abgleich.grundlage()
    except abgleich.FEHLER:
        basis = None
    status, _ = abgleich.stand(local)
    try:
        questions = lage.fachfragen(directory, local)
    except lage.FEHLER:
        questions = None
    jobs, _, _ = lage.auftragsliste(local["lauf"])
    plan_state, r = proof(directory, local, "roadmap", lage.planstand, basis, at)
    model_state, a = proof(directory, local, "architektur", lage.modellstand, basis, at)
    plan = r and r["plan"]
    if plan and (not plan["goals"] or not plan["mvps"]):
        plan_state = "invalid"
    if basis:
        check(abgleich.grundlage() == basis, "changed")
    waiting = None
    unmapped = jobs is None
    if a:
        model = a["model"]
        ids = {x["id"] for x in plan["goals"]} if plan else set()
        planned = {x["id"] for x in plan["goals"] if x["parts"]} if plan else set()
        mapped = {k for n in model["nodes"] for k in n["goals"]}
        task_ids = {k for n in model["nodes"] for k in n["tasks"]}
        live = {j["bezug"] for j in jobs or []}
        known, affected = architektur.impact(a, questions, r, at)
        wording = {q["id"]: q["question"] for q in model["decisions"]}
        revised = any(q["frage"] != wording.get(q["id"]) for q in (questions or {}).get("offen", []))
        if (revised or not known or plan_state != "reported" or not mapped or not planned <= mapped <= ids
                or (jobs is not None and not task_ids <= live)):
            model_state = "stale"
        if model_state == "reported" and jobs is not None:
            blocked = set().union(*affected.values())
            independent = {k for n in model["nodes"] if n["id"] not in blocked for k in n["tasks"]}
            waiting = len(live - independent) if affected else 0
            unmapped = bool(live - task_ids)
    q = quality(plan, r["proofs"]) if plan_state == "reported" else "unknown"
    review = schedule(directory, work, local["lauf"])
    findings = dict(requirements=status in ("syseng", "unbekannt"), alignment=status in ("offen", "klaeren"),
                    questions=questions is None, roadmap=plan_state != "reported",
                    architecture=model_state != "reported", quality=q != "reported",
                    tasks=unmapped, review=review == "unknown")
    issues = [key for key in CODES if findings[key]]
    result = dict(status="ok", project=local["kurzname"], run=SHA(local["lauf"].encode())[:10],
                  time=at, reason=reason, requirements=status, roadmap=plan_state,
                  architecture=model_state, quality=q, questions=len(questions["offen"]) if questions else None,
                  total=len(jobs) if jobs is not None else None, waiting=waiting, review=review,
                  planTime=r and r["reported"], modelTime=a and a["reported"], issues=issues)
    return result, digest([basis, local["generation"]])


def describe(lang, order, issues):
    actions = ", ".join(LABELS[lang][CODES.index(k)] for k in issues)
    ref = order["ref"]
    if order["reason"] == "hourly":
        if lang == "de":
            return (f"Prozessprüfung {ref} · Als aktuelle Leitung einmal nur diese Berichte abgleichen · "
                    f"{actions}. Vorher mit werkzeug/prozess.py --lesen Kennung und Lücken prüfen. "
                    "Nur bei gleicher Kennung im freigegebenen Lagebild nach Abschnitt 8 belegen und "
                    "zurücklesen. Keine neuen Befugnisse oder Starts.")
        return (f"Process Health {ref} · As current lead reconcile only these reports once · {actions}. "
                "Check werkzeug/prozess.py --lesen for the same reference and remaining gaps first. "
                "Use the approved snapshot under section 8 and read back. No new permissions or launches.")
    if lang == "de":
        return (f"Prozessprüfung {ref} · Als aktuelle Leitung im selben Lauf einmal bearbeiten. "
                "Vorher mit werkzeug/prozess.py --lesen Kennung und offene Punkte prüfen. Nur bei gleicher "
                f"Kennung und weiterhin offenem Befund handeln. Auftrag · {actions}. "
                "Im freigegebenen Lagebild Fragen, Roadmap und Architektur nach Abschnitt 8 belegen und "
                "zurücklesen. Komponenten anhand des Codes prüfen. Für alle Rollen den Arbeitsbereich nach Abschnitt 6 wiederverwenden. Unabhängige Arbeit fortsetzen, soweit erlaubt. Keine neuen Befugnisse, "
                "Starts, Abnahmen oder Zeitpläne. Nenne fehlende Belege und nächste Zuständigkeit.")
    return (f"Process Health {ref} · As current lead in this run handle once. Check werkzeug/prozess.py "
            "--lesen first. Act only on remaining gaps for this same reference. "
            f"Assignment · {actions}. Publish evidence for questions, roadmap and architecture in the "
            "approved snapshot under section 8 and read back. Check components against code. Reuse the workspace across roles under section 6. Continue authorized independent work. "
            "No new permissions, launches, acceptance or schedules. Identify missing evidence and next owner.")


def report(view, record, key):
    order = record["order"]
    issues = set(view["issues"])
    valid = order and order["key"] == key and issues <= set(order["issues"])
    delivery = "ready" if record["enabled"] else "off"
    if not issues:
        delivery = "verified"
    elif valid:
        if view["time"] - order["since"] >= HOUR:
            delivery = "overdue"
        elif issues < set(order["issues"]):
            delivery = "partial"
        else:
            delivery = order["delivery"]
            if delivery == "pending" and view["time"] - order["since"] > 120000:
                delivery = "unknown"
    receipt = order["delivery"] if valid else None
    if receipt == "pending" and view["time"] - order["since"] > 120000:
        receipt = "unknown"
    return dict(view, cause=order["reason"] if valid else None, receipt=receipt, enabled=record["enabled"], token=digest([record["scope"], record["epoch"], key]),
                delivery=delivery, ref=order["ref"] if valid else None, since=order["since"] if valid else None)


def evaluate(ctx, reason, *, read_only=False, setting=None, token=None, reservation=None):
    """Writers hold the switch lock. Reserve before sending. A receipt never proves completion."""
    directory, local, work, scope, lang = ctx
    path, raw, record = state(directory, scope)
    view, key = evidence(ctx, reason)
    current = report(view, record, key)
    if read_only or (not record["enabled"] and setting is None and not reservation and reason != "switch"):
        return current
    # Evidence collection may take time. Re-resolve the project and run before any side effect.
    check(last.zuordnung(ohne_absender=True) == (directory, local), "changed")
    check(not einstieg.vorhanden(directory / "wechsel-offen.json"), "busy")
    if setting is not None:
        check(current["token"] == token and setting != record["enabled"], "changed")
        record.update(enabled=setting, epoch=secrets.token_hex(12))
        if not setting:
            record["order"] = None
    issues = view["issues"]
    previous = record["order"]
    if not issues or previous and previous["key"] != key:
        record["order"] = None
    if reservation is None and (record["enabled"] or reason == "switch") and issues:
        new = set(issues) - set((record["order"] or {}).get("issues", []))
        if new and (reason != "hourly" or new.intersection(REPORTS)):
            order = dict(key=key, reason=reason, issues=issues, since=view["time"], ref=secrets.token_hex(12),
                         delivery="pending", once=reason == "switch")
            record["order"] = order
    if reservation:
        order = record["order"]
        check(order and order["ref"] == reservation and order["delivery"] == "pending", "changed")
        check(record["enabled"] or order["once"], "changed")
        check(0 <= view["time"] - order["since"] < 120000, "changed")
    if not raw and not record["order"] and setting is None:
        return report(view, record, key)
    if record != (w.read(path)[1] if raw else None):
        raw = runde.save(path, raw, record)
    if reservation:
        order["delivery"] = "unknown"
        raw = runde.save(path, raw, record)
        response = last.orca("orchestration", "send", "--run", local["lauf"], "--to", "run:" + local["lauf"],
                             "--type", "handoff", "--subject", "Process Health",
                             "--body", describe(lang, order, [k for k in order["issues"] if k in issues]))
        if response.get("messageId"):
            order["delivery"] = "queued" if response.get("warnings") else "sent"
            runde.save(path, raw, record)
    return report(view, record, key)


def run(focus=None, reason="resume", *, read_only=False, setting=None, token=None, relay=None):
    ctx = context(focus)
    directory = ctx[0]
    if read_only:
        # Never create a lock file for a preview. Reject concurrent state changes.
        _, raw, _ = state(directory, ctx[3])
        result = evaluate(ctx, reason, read_only=True)
        check(state(directory, ctx[3])[1] == raw and context(focus)[:2] == ctx[:2], "changed")
        return result
    # A concurrent snapshot may take several CLI calls. Only the background
    # relay waits longer. Its reference and 120 s lifetime are checked again.
    with lage.wechselsperre(directory, warten=True, frist=45 if relay else 5) as locked:
        _, _, previous = state(directory, ctx[3])
        if relay:
            check(os.environ.get("ORCA_TERMINAL_HANDLE"))
        locked()
        result = evaluate(ctx, reason, setting=setting, token=token, reservation=relay)
        if (relay or result["delivery"] != "pending" or
                previous["order"] and previous["order"]["ref"] == result["ref"]):
            return result
    cli = last._desktop_cli or shutil.which("orca")
    check(cli and Path(cli).is_absolute(), "runtime")
    args = [sys.executable, "-I", "-B", "-X", "utf8", str(Path(__file__).resolve()), "--cli", cli,
            "--fokus", lage.schluessel(ctx[2]), "--relay", result["ref"]]
    cmd = "exec " + shlex.join(args)
    check(not re.search(r"[\x00-\x1f\x7f]", cmd))
    created = last.orca("terminal", "create", "--worktree", "path:" + str(Path.cwd()),
                        "--title", "Process Health", "--command", cmd)
    if not created:
        with lage.wechselsperre(directory, warten=True):
            path, raw, saved = state(directory, ctx[3])
            if saved["order"] and saved["order"]["ref"] == result["ref"] and saved["order"]["delivery"] == "pending":
                saved["order"]["delivery"] = "unknown"
                runde.save(path, raw, saved)
        result["delivery"] = result["receipt"] = "unknown"
    return result


def hourly(ctx):
    """Reuse the authorized hourly envelope. Already inside the switch lock."""
    directory = ctx[0]
    path = directory / "prozess.json"
    last.dateipruefung(path)
    if not path.exists() or w.read(path)[1].get("enabled") is False:
        return "", None
    target = context()
    check(target[0] == directory and target[1]["lauf"] == ctx[10])
    path, raw, before = state(directory, target[3])
    if not before["enabled"]:
        return "", None
    result = evaluate(target, "hourly")
    if result["delivery"] != "pending" or (before["order"] or {}).get("ref") == result["ref"]:
        return "", None
    path, raw, record = state(directory, target[3])
    order = record["order"]
    order["delivery"] = "unknown"
    raw = runde.save(path, raw, record)
    missing = [k for k in order["issues"] if k in REPORTS]
    return describe(target[-1], order, missing) + "\n", (path, raw, record)


def accepted(ticket, response):
    if ticket and response.get("messageId"):
        path, raw, record = ticket
        record["order"]["delivery"] = "queued" if response.get("warnings") else "sent"
        runde.save(path, raw, record)


def after(reason, focus=None):
    """An unavailable check cannot undo a completed setup, report or migration."""
    try:
        if reason == "setup":
            return run(focus, reason, read_only=True)
        return run(focus, reason)
    except Exception:
        return {"status": "unknown"}


def main():
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--lesen", action="store_true")
    group.add_argument("--ein")
    group.add_argument("--aus")
    group.add_argument("--relay")
    parser.add_argument("--fokus")
    parser.add_argument("--cli")
    args = parser.parse_args()
    if args.cli is not None:
        check(Path(args.cli).is_absolute() and Path(args.cli).is_file(), "runtime")
        last._desktop_cli = args.cli
    setting = None
    if args.ein is not None or args.aus is not None:
        setting = args.ein is not None
        check(re.fullmatch("[a-f0-9]{64}", args.ein or args.aus or ""), "changed")
    if args.relay is not None:
        check(re.fullmatch("[a-f0-9]{24}", args.relay) and args.fokus)
    result = run(args.fokus, "check" if args.lesen or setting is not None else "resume",
                 read_only=args.lesen, setting=setting, token=args.ein or args.aus, relay=args.relay)
    return result


if __name__ == "__main__":
    os.umask(0o077)
    try:
        check(sys.flags.isolated and sys.dont_write_bytecode)
        response = main()
    except BlockingIOError:
        response = {"status": "busy"}
    except w.Stop as error:
        response = {"status": str(error)}
    except einstieg.Halt:
        response = {"status": "package"}
    except Exception:
        response = {"status": "binding"}
    print(json.dumps(response))
    sys.exit(0 if response["status"] == "ok" else 2)
