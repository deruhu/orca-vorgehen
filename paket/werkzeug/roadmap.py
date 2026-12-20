"""Lead reports. Only a complete chain for the same build can advance a goal."""
from html import escape
import re
import hashlib
import json
import os
from pathlib import Path
import stat
from last import pruefe

CHECKS = ("test", "review", "validation")


def line(value):
    pruefe(isinstance(value, str) and value.replace("\ufeff", "").strip() and len(value) <= 300)
    pruefe(not re.search(r"[\x00-\x1f\x7f-\x9f\u061c\u200e\u200f\u2028-\u202e\u2066-\u2069\ud800-\udfff]", value))


def fields(obj, required, optional=()):
    pruefe(isinstance(obj, dict) and set(required) <= obj.keys() <= set(required).union(optional))


def rows(items):
    pruefe(isinstance(items, list) and len(items) <= 300)
    return items


def _file(path, limit, artifact=False):
    # Fixed paths only. Never follow a report link, directory junction or named pipe.
    before = path.lstat()
    pruefe(path.resolve(strict=True) == path and stat.S_ISREG(before.st_mode)
           and before.st_nlink == 1 and 0 < before.st_size <= limit)
    with path.open("rb") as f:
        pruefe(os.path.samestat(before, os.fstat(f.fileno())))
        if artifact:
            dig = hashlib.sha256()
            remaining = before.st_size
            while remaining:
                chunk = f.read(min(remaining, 1024 * 1024))
                pruefe(chunk)
                dig.update(chunk)
                remaining -= len(chunk)
            pruefe(not f.read(1))
            result = dig.hexdigest()
        else:
            def unique(pairs):
                data = dict(pairs)
                pruefe(len(data) == len(pairs))
                return data
            result = json.loads(f.read(limit + 1).decode("utf-8"), object_pairs_hook=unique)
        after = path.lstat()
        pruefe(os.path.samestat(before, after) and before.st_mtime_ns == after.st_mtime_ns
               and after.st_size == before.st_size and after.st_nlink == 1)
        return result


def proofs(plan, local):
    """Derive evidence on every read. No file names from the report are opened."""
    checked = {}
    root = Path.cwd().resolve() / "koordination" / "belege"
    for m in plan["mvps"]:
        for b in m["builds"]:
            version = b["id"]
            valid = []
            folder = root / hashlib.sha256(version.encode()).hexdigest()
            try:
                digest = _file(folder / "stand", 512 * 1024 * 1024, True)
                actors, references = set(), set()
                for key in (*CHECKS, "accepted"):
                    if key not in b:
                        break
                    ref = b[key] if key == "accepted" else b[key]["ref"]
                    expected = True if key == "accepted" else b[key]["ok"]
                    receipt = _file(folder / (key + ".json"), 16384)
                    fields(receipt, ("project", "run", "build", "sha256", "role", "actor", "ref", "ok", "result"))
                    for value in (receipt["actor"], receipt["result"]):
                        line(value)
                    actor = receipt["actor"].strip().casefold()
                    refkey = ref.strip().casefold()
                    pruefe(receipt["project"] == local["kurzname"] and receipt["run"] == local["lauf"]
                           and receipt["build"] == version and receipt["role"] == key
                           and receipt["sha256"] == digest and receipt["ref"] == ref
                           and receipt["ok"] is expected and actor not in actors and refkey not in references)
                    actors.add(actor)
                    references.add(refkey)
                    valid.append(key)
                    if key == "validation" and expected and b.get("saved"):
                        valid.append("saved")
                    if not expected:
                        break
            except (OSError, ValueError, TypeError, KeyError, RuntimeError, OverflowError):
                pass
            if valid:
                checked[version] = valid
    return checked


def complete(m, checked):
    if not m["builds"]:
        return False
    b = m["builds"][-1]
    return bool(b.get("saved") and (not m["gate"] or b.get("accepted"))
                and (checked is None or ("accepted" if m["gate"] else "saved") in checked.get(b["id"], ())))


def check_build(b, retry):
    fields(b, ["id"], CHECKS + ("blocker", "note", "fix", "saved", "accepted"))
    for key in b.keys() - set(CHECKS):
        line(b[key])
    pruefe(("fix" in b) == retry)
    passed = True
    for key in CHECKS:
        if key in b:
            result = b[key]
            fields(result, ["ok", "ref", "build"])
            pruefe(result["build"] == b["id"])
            line(result["ref"])
            pruefe(passed and type(result["ok"]) is bool)
            passed = result["ok"]
            pruefe(passed or "blocker" in b)
        else:
            passed = False
    pruefe("saved" not in b or (passed and "blocker" not in b))
    pruefe("accepted" not in b or "saved" in b)


def validate(plan):
    fields(plan, ["revision", "goals", "mvps", "now", "next"])
    pruefe(type(plan["revision"]) is int and 0 <= plan["revision"] < 2**53 - 1)
    for key in ("now", "next"):
        if plan[key] is not None:
            line(plan[key])
    numbers, versions, ids, mapped = [], set(), set(), set()
    active = False
    for m in rows(plan["mvps"]):
        fields(m, ["n", "title", "builds", "gate"])
        n = m["n"]
        pruefe(type(n) is int and (numbers[-1] if numbers else 0) < n <= 999999)
        numbers.append(n)
        line(m["title"])
        pruefe(type(m["gate"]) is bool and not (active and m["builds"]))
        for i, b in enumerate(rows(m["builds"])):
            check_build(b, i > 0)
            pruefe(b["id"] not in versions)
            versions.add(b["id"])
            if i:
                pruefe("saved" not in m["builds"][i - 1])
        active = active or not complete(m, None)
    for g in rows(plan["goals"]):
        fields(g, ["id", "title", "parts"], ["gap"])
        line(g["title"])
        pruefe(isinstance(g["id"], str) and re.fullmatch(r"[a-zA-Z][a-zA-Z0-9_-]{0,31}", g["id"]))
        pruefe(g["id"] not in ids)
        ids.add(g["id"])
        if "gap" in g:
            line(g["gap"])
        last = 0
        for part in rows(g["parts"]):
            fields(part, ["mvp", "result"])
            line(part["result"])
            last_number = part["mvp"]
            pruefe(type(last_number) is int and last_number > last and last_number in numbers)
            last = last_number
            mapped.add(last)
    pruefe(mapped == set(numbers))
    return plan


def update(old, report):
    validate(report)
    pruefe(report["revision"] == (old["revision"] if old else 0))
    if old:
        # Keep issued build references and their findings, including failed attempts.
        new = {m["n"]: m for m in report["mvps"]}
        for m in old["mvps"]:
            if not m["builds"]:
                continue
            current = new[m["n"]]
            pruefe(m["gate"] == current["gate"] and m["title"] == current["title"])
            pruefe(len(current["builds"]) >= len(m["builds"]))
            for before, after in zip(m["builds"], current["builds"]):
                pruefe(all(after.get(k) == v for k, v in before.items()))
        # No silently dropped goals or retrospective credit for an unrelated build.
        goals = {g["id"]: g for g in report["goals"]}
        for g in old["goals"]:
            replacement = goals[g["id"]]
            pruefe(replacement["title"] == g["title"])
            if "gap" in g and "gap" not in replacement:
                pruefe(any(p not in g["parts"] for p in replacement["parts"]))
        def scope(plan, n):
            return {(g["id"], p["result"]) for g in plan["goals"] for p in g["parts"] if p["mvp"] == n}
        for m in old["mvps"]:
            if m["builds"]:
                pruefe(scope(old, m["n"]) == scope(report, m["n"]))
    return dict(report, revision=report["revision"] + 1)


def coverage(plan, checked):
    done = {m["n"] for m in plan["mvps"] if complete(m, checked)}
    for g in plan["goals"]:
        count = sum(p["mvp"] in done for p in g["parts"])
        yield "open" if not count else "partial" if "gap" in g or count < len(g["parts"]) else "met"


def html(plan, t, checked):
    if not plan or not plan["goals"]:
        return ""
    states = list(coverage(plan, checked))
    labels = {"open": t("Offen", "Open"), "partial": t("Teilweise", "Partial"), "met": t("Erfüllt", "Met")}
    out = [f'<section><div class="titel"><h2>Roadmap</h2><strong>{states.count("met")} / {len(states)} '
           + t("Ziele erfüllt", "goals met") + '</strong></div><ul>']
    done = {m["n"]: m["builds"][-1]["id"] for m in plan["mvps"] if complete(m, checked)}
    for g, state in zip(plan["goals"], states):
        out.append('<li><div><strong>' + labels[state] + ' · ' + escape(g["title"]) + '</strong>')
        if not g["parts"]:
            out.append('<br>' + t("Noch keinem MVP zugeordnet", "No MVP assigned yet"))
        for p in g["parts"]:
            version = done.get(p["mvp"], labels["open"])
            out.append(f'<br>MVP {p["mvp"]} · ' + escape(version) + ' · ' + escape(p["result"]))
        if "gap" in g:
            out.append('<br>' + t("Fehlt", "Missing") + ' · ' + escape(g["gap"]))
        out.append('</div></li>')
    out.append('</ul><ol>')
    stages = iter([t("Aktuelles MVP", "Current MVP"), t("Nächstes MVP", "Next MVP")])
    for m in plan["mvps"]:
        state = t("Abgeschlossen", "Complete") if complete(m, checked) else next(stages, t("Geplant", "Planned"))
        out.append(f'<li><div>MVP {m["n"]} · ' + escape(m["title"]) + ' · ' + state)
        reviewed = False
        for b in m["builds"]:
            out.append('<br><strong>' + escape(b["id"]) + '</strong>')
            check = t("Nachprüfung", "Recheck") if reviewed else t("Unabhängige Prüfung", "Independent review")
            for key, label in zip(CHECKS, [t("Selbstprüfung", "Self-check"), check,
                                            t("Validierung der Leitung", "Lead validation")]):
                value = b.get(key)
                status = t("Ausstehend", "Pending")
                if value:
                    status = t("Bestanden", "Passed") if value["ok"] else t("Nicht bestanden", "Failed")
                    status += ' · ' + escape(value["ref"])
                out.append('<br>' + label + ' · ' + status)
                if value:
                    status_label = (t("lokal belegt", "local evidence checked") if key in checked.get(b["id"], ())
                                    else t("nur gemeldet", "reported only"))
                    out.append(" · " + status_label)
            reviewed = reviewed or "review" in b
            for key, label in (("fix", t("Korrektur", "Correction")), ("blocker", t("Sperrgrund", "Blocker")),
                               ("note", t("Hinweis", "Finding")), ("saved", t("Sicherung", "Saved version")),
                               ("accepted", t("Abnahme", "Acceptance"))):
                if key in b:
                    out.append('<br>' + label + ' · ' + escape(b[key]))
                    if key in ("saved", "accepted"):
                        out.append(" · " + (t("lokal belegt", "local evidence checked") if key in checked.get(b["id"], ())
                                            else t("nur gemeldet", "reported only")))
        if not m["builds"] or "accepted" not in m["builds"][-1]:
            if m["gate"]:
                out.append('<br>' + t("Abnahme für Abschluss erforderlich", "Acceptance required to complete"))
            elif m["builds"]:
                out.append('<br>' + t("Abnahme ausstehend · keine Sperre", "Acceptance pending · non-blocking"))
        out.append('</div></li>')
    out.append('</ol><p>' + t("Jetzt", "Now") + ' · ' + escape(plan["now"] or "—")
               + '<br>' + t("Danach", "Next") + ' · ' + escape(plan["next"] or "—") + '</p></section>')
    return "".join(out)
