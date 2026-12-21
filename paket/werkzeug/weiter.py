"""Status requests and per-run delegation to the current run's lead. No agent launch."""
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
    check(version in (last.VERSION, "0.17.0", "0.16.0", "0.15.0", "0.14.0", "0.13.0"), "version")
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
                "Stand der Prüfrunde und nächste Schritte mit Zuständigkeiten. Prüfe ab 0.17.0 den Prozessstand. Aktualisiere Fragen, Roadmap, ab 0.16.0 Architektur und "
                "Qualitätsstand anhand der Belege nur in der freigegebenen Ansicht. Ab 0.21.0 die Komponenten und ihre Zuordnung prüfen. Lies Ergebnisse zurück. Fehlendes offenlassen. "
                "Kein Start, Wechsel oder neue Freigabe. Dieselbe Kennung nur einmal bearbeiten, auch bei manueller Übergabe.")
    return ("Continue", "vorgehen stand · " + ref + ". As current lead in the same run verify the binding "
            "and check status under sections 7 and 8 of the bound skill. Report active tasks, open decisions, "
            "hourly review and next steps with owners to the user in the existing conversation. From 0.17.0 check Process Health. Update questions, roadmap, architecture (from 0.16.0) "
            "and quality status from evidence only in the approved snapshot. From 0.21.0 check component boundaries and mappings. Read back results. Identify gaps. No launches, switches "
            "or new approvals. Handle this reference only once, including manual handover.")


def preference(focus, bound, change=None, token=None):
    """Call under the project lock when updating or authorizing mail."""
    receipt_path, scope, run, _ = bound
    info = w.read(Path.cwd() / "koordination/projekt.json")[1]
    check(info["paket"] in (last.VERSION, "0.17.0", "0.16.0", "0.15.0"), "version")
    path = receipt_path.with_name("selbst.json")
    last.dateipruefung(path)
    # The choice survives a confirmed handover and version changes. An outstanding
    # click, on the other hand, is valid only for this exact binding and revision.
    key = SHA(w.encode(["delegation-1", focus, str(Path.cwd()), info["kurzname"], run]))
    raw, record = None, dict(key=key, aktiv=False, revision=None)
    if einstieg.vorhanden(path):
        raw, record = w.read(path)
        check(set(record) == {"key", "aktiv", "revision"} and record["key"] == key
              and type(record["aktiv"]) is bool and re.fullmatch("[a-f0-9]{24}", record["revision"]))
        if os.name == "posix":
            stat = path.stat()
            check(stat.st_uid == os.getuid() and stat.st_mode & 0o077 == 0)

    def view(value):
        return dict(status="ok", aktiv=value["aktiv"], revision=value["revision"],
                    token=SHA(w.encode([scope, value])))

    if change is not None:
        check(type(change) is bool and record["aktiv"] != change and token == view(record)["token"], "changed")
        record = dict(key=key, aktiv=change, revision=secrets.token_hex(12))
        check(save(path, raw, record) == w.read(path)[0], "unknown")
    return view(record)


def mode(focus, change=None, token=None):
    bound = binding(focus)
    if change is None:
        return preference(focus, bound)
    with lage.wechselsperre(bound[0].parent, warten=True) as locked:
        check(binding(focus) == bound)
        locked()
        return preference(focus, bound, change, token)


def notice(focus, bound, token):
    if token is None:
        return None
    choice = preference(focus, bound)
    check(choice["token"] == token and choice["revision"], "changed")
    return choice


def instruction(lang, ref, choice):
    if choice is None:
        return message(lang, ref)
    rev = choice["revision"]
    if lang == "de":
        action = ("Arbeite jetzt im vereinbarten Umfang selbständig weiter. Entscheide umkehrbare, unkritische "
                  "Fragen einzeln und dokumentiere die Gründe. Bei kritischen ODER schwer umkehrbaren Fragen "
                  "frage mit Empfehlung und arbeite unabhängig davon weiter." if choice["aktiv"] else
                  "Die zusätzliche Delegation endet für folgende Schritte. Laufende Arbeit nicht abbrechen.")
        return ("Selbständig weiterarbeiten", ref + " · Prüfe als zuständige Leitung im selben Lauf Abschnitt 7 "
                "und werkzeug/weiter.py --modus vor jedem delegierten Schritt. Nur bei aktueller Revision " +
                rev + " diese Nachricht einmal bearbeiten. Aufgrund dieser Nachricht niemals umschalten. " + action +
                " Vorbehalte, Freigaben, Prüfungen und Abnahme bleiben verbindlich. Berichte im selben Gespräch.")
    action = ("Continue now within agreed scope. Decide reversible, noncritical questions individually and "
              "record why. For critical OR hard-to-reverse decisions ask with a recommendation and continue "
              "independent work." if choice["aktiv"] else
              "Extra delegation ends for subsequent steps. Leave work already underway running.")
    return ("Work independently", ref + " · As current lead in this run check section 7 and "
            "werkzeug/weiter.py --modus before each delegated step. Process once only for current revision " +
            rev + ". Never toggle from mail. " + action +
            " Respect reservations, approvals, reviews and acceptance. Report in the same conversation.")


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


def answer_path(path, ref):
    check(re.fullmatch(r"[a-f0-9]{24}", ref))
    return path.with_name("antwort-" + ref + ".json")


def verify_answer(path, focus, data, scope):
    check(isinstance(data, dict) and data.keys() == {"id", "frage", "text", "bezug"})
    text = data["text"]
    check(isinstance(text, str) and text.replace("\ufeff", "").strip() and len(text) <= 10000
          and not re.search(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\ud800-\udfff\u202a-\u202e\u2066-\u2069]", text))
    directory = path.parent
    local = w.read(directory / "ort.json")[1]
    check(local["lagebild"] is True)
    check(w.read(Path.cwd() / "koordination/projekt.json")[1]["paket"] == last.VERSION, "version")
    snapshot = directory.parent / "ansichten" / (focus + ".json")
    last.dateipruefung(snapshot)
    d = w.read(snapshot)[1]
    check(d["arbeitsbereich"] == focus and d["projekt"] == local["kurzname"]
          and 0 <= now() - d["zeit"] <= 900000
          and data["bezug"] == d.get("antwortbezug") == lage.antwortbezug(local, d), "changed")
    questions = lage.fachfragen(directory, local)
    check(questions and d["fachfragen"] == questions
          and dict(id=data["id"], frage=data["frage"]) in questions["offen"], "changed")
    check(d.get("architektur") == lage.modellstand(directory, local)
          and d.get("roadmap") == lage.planstand(directory, local), "changed")
    return SHA(w.encode([scope, data["id"], data["frage"], text]))[:24]


def answer_message(lang, ref, data):
    if lang == "de":
        title = "Antwort auf Fachfrage"
        note = ("Als aktuelle Leitung den Wortlaut und die noch offene Frage prüfen. Antwort nur für "
                "diese Frage einmal auswerten. Keine automatische Freigabe. Klärung und Folgen im "
                "Gespräch bestätigen, nur geklärte Frage abschließen und Lagebild aktualisieren.")
    else:
        title = "Project decision reply"
        note = ("As current lead verify the exact question is still open. Process this answer once for "
                "that question only. No automatic approval. Confirm the outcome and impact in chat, "
                "close only the resolved question and refresh the snapshot.")
    return title + " " + data["id"], (ref + " · " + note + "\n" +
        json.dumps({"question": data["frage"], "answer": data["text"]}, ensure_ascii=False)).encode()


def prepare(focus, notification=None, answer=None):
    path, scope, run, lang = binding(focus)
    last.dateipruefung(path)
    with lage.wechselsperre(path.parent) as locked:
        if answer is not None:
            check(notification is None)
            ref = verify_answer(path, focus, answer, scope)
            path = answer_path(path, ref)
            last.dateipruefung(path)
            if path.exists():
                return receipt(w.read(path)[1], run)
        raw, prior = w.read(path) if path.exists() else (None, {})
        choice = notice(focus, (path, scope, run, lang), notification)
        if prior and prior.get("notification") == notification:
            if notification:
                return receipt(prior, run)
            recent = now() - prior["time"] < 60000
            if recent:
                check(prior["scope"] == scope)
            if prior["scope"] == scope and (recent or prior["status"] == "queued"):
                evidence = receipt(prior, run)
                # A sleeping lead may still have the original request after restart.
                if recent or evidence["status"] == "queued":
                    return evidence
        if answer is None:
            ref = secrets.token_hex(12)
        args = [sys.executable, "-I", "-B", "-X", "utf8", str(Path(__file__).resolve()),
                "--cli", last._desktop_cli, "--fokus", focus, "--relay", ref] + (["--antwort"] if answer is not None else [])
        command = "exec " + shlex.join(args)
        check(not re.search(r"[\x00-\x1f\x7f]", command))
        locked()
        state = dict(time=now(), scope=scope, ref=ref, status="waiting", notification=notification)
        if answer is not None:
            state["answer"] = answer
        save(path, raw, state)
    title = (answer_message(lang, ref, answer) if answer is not None else instruction(lang, ref, choice))[0]
    # The plugin has no sender identity. Its own temporary terminal cannot
    # submit anything until the worker has checked the foreground again.
    last.orca("terminal", "create", "--worktree", "path:" + str(Path.cwd()),
              "--title", title, "--command", command)
    try:
        _, state = wait_for(path, ref, ("waiting",), 25 if answer is not None else 14)
    except w.Stop:
        return dict(status="failed", ref=ref)
    check(state["status"] == "ready" and state["scope"] == scope)
    return dict(status="ready", ref=ref)


def authorize(focus, ref, answer=False):
    path, scope, run, lang = binding(focus)
    if answer:
        path = answer_path(path, ref)
    with lage.wechselsperre(path.parent) as locked:
        raw, state = w.read(path)
        check(state["scope"] == scope and state["ref"] == ref and state["status"] == "ready")
        check(0 <= now() - state["time"] < (55000 if answer else 30000), "failed")
        if answer:
            check(verify_answer(path, focus, state["answer"], scope) == ref, "changed")
        else:
            notice(focus, (path, scope, run, lang), state.get("notification"))
        locked()
        save(path, raw, dict(state, status="approved"))
    try:
        _, result = wait_for(path, ref, ("approved", "sending"), 30 if answer else 15)
        return receipt(result, run)
    except Exception:
        return dict(status="unknown", ref=ref)


def relay(focus, ref, answer=False):
    check(os.environ.get("ORCA_TERMINAL_HANDLE"))
    path, scope, run, lang = binding(focus)
    if answer:
        path = answer_path(path, ref)
    with lage.wechselsperre(path.parent, warten=True) as locked:
        raw, state = w.read(path)
        check(state["scope"] == scope and state["ref"] == ref and state["status"] == "waiting")
        locked()
        save(path, raw, dict(state, status="ready"))
    wait_for(path, ref, ("ready",), 50 if answer else 30)
    with lage.wechselsperre(path.parent, warten=True) as locked:
        raw, state = w.read(path)
        check(state["scope"] == scope and state["ref"] == ref and state["status"] == "approved")
        check(binding(focus) == (path.with_name("weiter.json") if answer else path, scope, run, lang))
        check(0 <= now() - state["time"] < (80000 if answer else 35000))
        locked()
        if answer:
            data = state.pop("answer")
            check(verify_answer(path, focus, data, scope) == ref, "changed")
            title, body = answer_message(lang, ref, data)
        else:
            choice = notice(focus, (path, scope, run, lang), state.get("notification"))
            title, body = instruction(lang, ref, choice)
        raw = save(path, raw, dict(state, status="sending"))
        args = ("orchestration", "send", "--run", run, "--to", "run:" + run,
                "--type", "handoff", "--subject", title)
        response = (last.orca(*args, "--body-file", "-", eingabe=body) if answer
                    else last.orca(*args, "--body", body))
        ident = response.get("messageId")
        status = "queued" if isinstance(ident, str) and ident else "unknown"
        save(path, raw, dict(state, status=status, id=ident if status == "queued" else None))


def main():
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--beleg")
    group.add_argument("--relay")
    group.add_argument("--freigabe")
    group.add_argument("--modus", action="store_true")
    group.add_argument("--ein")
    group.add_argument("--aus")
    group.add_argument("--meldung")
    parser.add_argument("--antwort", action="store_true")
    parser.add_argument("--cli")
    parser.add_argument("--fokus")
    args = parser.parse_args()
    setting = args.ein is not None or args.aus is not None
    if args.antwort:
        check(not (args.modus or setting or args.meldung or args.beleg))
    if args.cli is not None:
        check(Path(args.cli).is_absolute() and Path(args.cli).is_file())
        last._desktop_cli = args.cli
    if args.modus or setting:
        focus = args.fokus if args.fokus is not None else lage.schluessel(last.arbeitsort())
        check(re.fullmatch("[a-f0-9]{64}", focus))
        result = mode(focus, args.ein is not None, args.ein or args.aus) if setting else mode(focus)
        print(json.dumps(result))
        return
    check(args.cli and re.fullmatch("[a-f0-9]{64}", args.fokus))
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
        relay(args.fokus, args.relay, args.antwort)
        return
    if args.freigabe:
        result = authorize(args.fokus, args.freigabe, args.antwort)
    else:
        result = prepare(args.fokus, args.meldung, lage.objekt(sys.stdin.buffer) if args.antwort else None)
    print(json.dumps(result))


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
