"""One local dependency graph. Goals and work status always come from the live snapshot."""
from html import escape
import re

from last import pruefe
from roadmap import fields, line, rows, coverage

ID = r"[A-Za-z][A-Za-z0-9_-]{0,31}"
TASK = r"[a-f0-9]{10}"
LABELS = ("function", "logic", "technology", "requirement", "interface")


def keys(values, pattern=ID):
    pruefe(len(rows(values)) <= 60)
    for value in values:
        pruefe(isinstance(value, str) and re.fullmatch(pattern, value))
    pruefe(len(set(values)) == len(values))
    return set(values)


def downstream(nodes, roots):
    affected = set(roots)
    while True:
        before = len(affected)
        affected.update(n["id"] for n in nodes if affected.intersection(n["needs"]))
        if len(affected) == before:
            return affected


def validate(model):
    fields(model, ["revision", "roadmapRevision", "nodes", "decisions"], ["components"])
    for key in ("revision", "roadmapRevision"):
        pruefe(type(model[key]) is int and 0 <= model[key] < 2**53 - 1)
    nodes, decisions = rows(model["nodes"]), rows(model["decisions"])
    ids = keys([n["id"] for n in nodes])
    pruefe(ids and len(decisions) <= 40)
    # A component groups existing parts. No second copy of edges or progress.
    groups = rows(model.get("components", []))
    pruefe(keys([c["id"] for c in groups]).isdisjoint(ids))
    assigned = set()
    for c in groups:
        fields(c, ["id", "name", "members"])
        line(c["name"])
        members = keys(c["members"])
        pruefe(members and members <= ids and assigned.isdisjoint(members))
        assigned.update(members)
    seen = set()
    for n in nodes:
        fields(n, ("id", "needs", "tasks", "goals") + LABELS)
        for label in LABELS:
            line(n[label])
        tasks = keys(n["tasks"], TASK)
        pruefe(not seen.intersection(tasks))
        seen.update(tasks)
        keys(n["goals"])
        pruefe(keys(n["needs"]) <= ids)
    for n in nodes:
        pruefe(downstream(nodes, [n["id"]]).isdisjoint(n["needs"]))
    keys([q["id"] for q in decisions])
    for q in decisions:
        fields(q, ["id", "blocks", "question", "reason", "recommendation", "owner", "next"])
        for label in ("reason", "recommendation", "owner", "next"):
            line(q[label])
        text = q["question"]
        pruefe(isinstance(text, str) and len(text) <= 500 and text.replace("\ufeff", "").strip())
        pruefe(not re.search(r"[\x00-\x1f\x7f-\x9f\ud800-\udfff\u2028-\u202e\u2066-\u2069]", text))
        pruefe(q["blocks"] and keys(q["blocks"]) <= ids)


class ViewError(ValueError):
    """The supplied structure was incomplete or did not match the reviewed mapping."""


def from_view(report):
    """Read the selected SysML v2 structure view only. Never retain the source export."""
    try:
        fields(report, ["model", "view"])
        model = report["model"]
        entries = rows(report["view"]["entries"])
        keys([n["id"] for n in rows(model["nodes"])])
        nodes = {n["id"]: n for n in model["nodes"]}
        parts, needs, seen = {}, {k: [] for k in nodes}, set()
        for e in entries:
            entry = e["id"]
            pruefe(isinstance(entry, str) and entry and entry not in seen)
            seen.add(entry)
            if e["kind"] == "Dependency":
                continue
            pruefe(e["kind"] == "PartUsage" and "ends" not in e and not e.get("parent"))
            match = re.fullmatch("<(" + ID + ")>", e["elementId"])
            pruefe(match and match[1] in nodes)
            parts[entry] = match[1]
            n = nodes[match[1]]
            pruefe(n.setdefault("logic", e["label"]) == e["label"])
        pruefe(keys(list(parts.values())) == nodes.keys())
        for e in entries:
            if e["kind"] == "Dependency":
                ends = e["ends"]
                pruefe(len(ends) == 2)
                pair = {a["role"]: parts[a["entry"]] for a in ends}
                needs[pair["source"]].append(pair["target"])
        for k, n in nodes.items():
            # A missing edge must not silently release a previously held task.
            expected, actual = keys(n["needs"]), keys(needs[k])
            if expected != actual:
                # Name only validated short IDs. Never repeat labels or arbitrary source text.
                if expected - actual:
                    raise ViewError("Fehlende Beziehung – " + k + " benötigt " + min(expected - actual))
                raise ViewError("Zusätzliche Beziehung – " + k + " benötigt " + min(actual - expected))
            n["needs"] = needs[k]
        return model
    except ViewError:
        raise
    except (ValueError, KeyError, TypeError, AttributeError) as error:
        raise ViewError() from error


def sysml(model):
    """Portable structure projection. Stable short names, no task or decision data."""
    def quoted(value):
        return "'" + value.replace("\\", "\\\\").replace("'", "\\'") + "'"

    names = [name for n in model["nodes"] for name in (n["id"], n["logic"])]
    pruefe(len(set(names)) == len(names))
    lines = ["package Architecture {"]
    for n in model["nodes"]:
        lines.append("    part <" + quoted(n["id"]) + "> " + quoted(n["logic"]) + ";")
    for n in model["nodes"]:
        for target in n["needs"]:
            lines.append("    dependency from " + quoted(n["id"]) + " to " + quoted(target) + ";")
    return "\n".join(lines + ["}"])


def revision(roadmap):
    return roadmap["plan"]["revision"] if roadmap else 0


def update(old, report, d):
    model = from_view(report) if "view" in report else report
    validate(model)
    previous = old["model"] if old else None
    pruefe(model["revision"] == (previous["revision"] if previous else 0))
    pruefe(model["roadmapRevision"] == revision(d["roadmap"]))
    goals = {g["id"] for g in d["roadmap"]["plan"]["goals"]} if d["roadmap"] else set()
    tasks = {a["bezug"] for a in d["auftraege"] or []}
    for node in model["nodes"]:
        pruefe(set(node["goals"]) <= goals and set(node["tasks"]) <= tasks)
    pending = {q["id"]: q["frage"] for q in (d["fachfragen"] or {}).get("offen", [])}
    pruefe({q["id"]: q["question"] for q in model["decisions"]} == pending)
    result = dict(model, revision=model["revision"] + 1)
    # The private flat record is reassembled with components last. Match
    # that key order before computing the existing order-sensitive stamp.
    if "components" in result:
        result["components"] = result.pop("components")
    validate(result)
    return dict(model=result, reported=d["zeit"])


def impact(architecture, questions, roadmap, now):
    model = architecture["model"]
    by_id = {q["id"]: q for q in model["decisions"]}
    known = (architecture["reported"] <= now and (not roadmap or roadmap["reported"] <= now)
             and model["roadmapRevision"] == revision(roadmap)
             and questions is not None)
    affected = {}
    for q in (questions or {}).get("offen", []):
        decision = by_id.get(q["id"])
        if not decision:
            known = False
        else:
            affected[q["id"]] = downstream(model["nodes"], decision["blocks"])
    return known, affected


def restrict(tasks, architecture, questions, roadmap, now, changed=None):
    if not architecture or (not changed and questions is not None and not questions["offen"]):
        return
    known, affected = impact(architecture, questions, roadmap, now)
    blocked = set(changed or ()).union(*affected.values())
    sources = {ref for n in architecture["model"]["nodes"] if n["id"] in (changed or ()) for ref in n["tasks"]}
    independent = {ref for n in architecture["model"]["nodes"] if n["id"] not in blocked
                   for ref in n["tasks"]}
    for task in tasks or []:
        if not known or (blocked and task["bezug"] not in independent):
            task.update(frei=False, auswahl=False)
            if task["bezug"] in sources:
                task["recheck"] = True


def html(d, t):
    a = d["architektur"]
    model = a["model"]
    known, affected = impact(a, d["fachfragen"], d["roadmap"], d["zeit"])
    nodes = model["nodes"]
    tasks = {x["bezug"]: x for x in d["auftraege"] or []}
    plan = d["roadmap"]["plan"] if d["roadmap"] else None
    status = dict(zip((g["id"] for g in plan["goals"]), coverage(plan, d["roadmap"].get("proofs", {})))) if plan and known else {}
    labels = {"open": t("Offen", "Open"), "partial": t("Teilweise", "Partial"), "met": t("Erfüllt", "Met")}
    unknown = t("Zu prüfen", "Check mapping")
    out = ["<section><h2>" + t("Architektur", "Architecture") + " · " + str(model["revision"]) + "</h2>"]
    if not known:
        out.append('<p class="warn">' + unknown + '</p>')
    groups = model.get("components", [])
    owner = {k: c["id"] for c in groups for k in c["members"]}
    names = {n["id"]: n["logic"] for n in nodes}
    names.update({g["id"]: g["name"] for g in groups})
    if groups:
        out.append("<h3>" + t("Komponenten · Pfeil zur benötigten Komponente",
                              "Components · arrow points to the required component") + "</h3>")
        for key in dict.fromkeys(owner.get(n["id"], n["id"]) for n in nodes):
            parts = [n for n in nodes if owner.get(n["id"], n["id"]) == key]
            needs = dict.fromkeys(owner.get(k, k) for n in parts for k in n["needs"])
            links = ", ".join('<a href="#part-' + k + '">' + escape(names[k]) + '</a>'
                              for k in needs if k != key)
            out.append('<p id="part-' + key + '"><strong>' + escape(names[key]) + '</strong>'
                       + (' → ' + links if links else '') + '</p>')
            for n in parts:
                out.append('<details><summary>' + escape(n["logic"]) + '</summary>'
                           + '<p>' + ' · '.join(escape(n[k]) for k in ("function", "technology", "interface"))
                           + ' · <a href="#detail-' + n["id"] + '">' + t("Details", "Details") + '</a></p></details>')
    current = {q["id"]: q["frage"] for q in (d["fachfragen"] or {}).get("offen", [])}
    for q in model["decisions"]:
        if q["id"] in affected and q["question"] != current[q["id"]]:
            out.append("<p>" + q["id"] + " · " + unknown + " · " + escape(current[q["id"]]) + "</p>")
        elif q["id"] in affected:
            out.append("<p><b>" + q["id"] + " → " + ", ".join(sorted(affected[q["id"]])) + "</b><br>"
                       + "<br>".join(escape(q[k]) for k in ("reason", "recommendation", "owner", "next")) + "</p>")
    for n in nodes:
        k = n["id"]
        wait = [i for i in affected if k in affected[i]]
        state = (t("Wartet auf ", "Waiting for ") + ", ".join(wait) if wait else
                 t("Von den Fragen unabhängig", "Independent of these decisions") if known else unknown)
        if any((tasks.get(ref) or {}).get("recheck") for ref in n["tasks"]):
            state = t("Fachquelle erneut prüfen", "Recheck source")
        out.append('<details id="detail-' + k + '"><summary><strong>' + k + " · " + escape(n["function"]) + "</strong> · "
                   + state + "</summary><p>" + escape(n["logic"]) + " → " + escape(n["technology"])
                   + "<br>" + escape(n["requirement"]) + "<br>" + t("Schnittstelle", "Interface")
                   + " · " + escape(n["interface"]) + "<br>" + t("Benötigt", "Needs") + " · "
                   + (", ".join(n["needs"]) or "–") + "<br>" + t("Wirkt auf", "Affects") + " · "
                   + (", ".join(sorted(downstream(nodes, [k]) - {k})) or "–"))
        for goal in n["goals"]:
            out.append("<br>" + goal + " · " + labels.get(status.get(goal), unknown))
        for ref in n["tasks"]:
            task = tasks.get(ref)
            out.append("<br>" + (escape(task["titel"] + " · " + task["zustand"]) if task else unknown))
        out.append("</p></details>")
    return "".join(out) + "</section>"
