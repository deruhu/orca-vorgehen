"""Optional local signals for the existing hourly reminder. No sender, scheduler or updates."""
from datetime import datetime, timezone
import re

import last
import lage

CODES = ("idle", "mail", "status", "quota", "updates")
LABELS = {
    "de": ("Leerlauf", "Post", "Status", "Kontingent", "Werkzeugstände"),
    "en": ("idle work", "mail", "status", "quota", "tool versions")
}
ACTIONS = {
    "de": ("Freie Arbeit ohne aktive Besetzung. Voraussetzungen und Vorarbeiten prüfen.",
           "Ungelesene Post im Lauf. Offene Übergaben prüfen.",
           "Neue stille Statusmeldung. Handlungsbedarf im Postfach prüfen.",
           "Kontingent wird knapp. Verbrauch, Reserve und Verteilung prüfen.",
           "Lokales Update gemeldet. Version und Verträglichkeit prüfen."),
    "en": ("Ready work without an active worker. Check prerequisites first.",
           "Unread run mail. Review pending handoffs.",
           "New silent status. Check the inbox for action.",
           "Quota pressure. Review usage, reserve and allocation.",
           "Local update notice. Review version and compatibility.")
}


def view(state):
    choice = state.get("watch", dict(selected=[], alerts=[], unknown=[], time=None))
    last.pruefe(choice.keys() == {"selected", "alerts", "unknown", "time"})
    for key in ("selected", "alerts", "unknown"):
        items = choice[key]
        last.pruefe(isinstance(items, list) and len(set(items)) == len(items) and set(items) <= set(CODES))
    last.pruefe(set(choice["alerts"] + choice["unknown"]) <= set(choice["selected"]))
    return choice


def toggle(state, name, now):
    current = set(view(state)["selected"])
    last.pruefe(name in CODES)
    current.symmetric_difference_update([name])
    state["watch"] = dict(selected=[k for k in CODES if k in current], time=None, alerts=[], unknown=[])
    if name == "status" and name in current:
        state["statusStart"] = now


def idle(path, local, now):
    run = local["lauf"]
    jobs, _, _ = lage.auftragsliste(run)
    last.pruefe(jobs is not None)
    if any(t["zustand"] == "dispatched" or t["besetzung"] for t in jobs):
        return False
    if not any(t["frei"] for t in jobs):
        return False if not any(t["zustand"] == "ready" for t in jobs) else None
    if lage.besetzungen(run, ruhe=True) is None:
        return None
    if local.get("lagebild"):
        model = lage.modellstand(path, local)
        questions = lage.fachfragen(path, local)
        if questions is None or (questions["offen"] and not model):
            return None
        lage.architektur.restrict(jobs, model, questions, lage.planstand(path, local), now,
                                 lage.auswirkung(path, local, model))
    return any(t["frei"] for t in jobs)


def mailbox(run, state, now, minutes):
    address = "run:" + run
    reply = last.orca("orchestration", "inbox", "--terminal", address, "--limit", "100", "--full")
    messages = reply["messages"]
    last.pruefe(isinstance(messages, list))
    partial = len(messages) >= 100 or reply.get("truncated") or reply.get("hasMore") or reply.get("nextCursor")
    result = dict(mail=None if partial else False, status=None if partial else False)
    start = max(state.get("statusStart", now), state.get("statusThrough", 0))
    for m in messages:
        last.pruefe(m["run_id"] == run and m["to_handle"] == address)
        stamp = datetime.fromisoformat(m["created_at"].replace("Z", "+00:00"))
        last.pruefe(stamp.tzinfo is not None)
        at = int(stamp.timestamp() * 1000)
        last.pruefe(0 < at <= now)
        if m["type"] == "status" and at > start:
            result["status"] = True
        last.pruefe(m["read"] in (0, 1))
        if not m["read"] and m["type"] != "status" and now - at >= minutes * 60000:
            result["mail"] = True
    if not partial:
        state["statusThrough"] = now
    return result


def quota(local, now, threshold):
    values = last.messpunkt(local["budgets"])["werte"]
    known = True
    for name, row in values.items():
        limit = threshold.get(name, 85)
        last.pruefe(type(limit) is int and 0 < limit <= 100)
        for key in ("woche", "kurz"):
            metric = row[key]
            if not row["ok"] or not metric or not metric["ende"] or metric["ende"] * 1000 <= now:
                known = False
                continue
            used = metric["genutzt"]
            if key == "kurz":
                if used >= local["kurzstopp"]:
                    return True
            else:
                remaining = (metric["ende"] - now / 1000) / 86400
                reserve = local["je_tag"] * remaining if name == local["leitung"] else 0
                if name == local["vertretung"]:
                    reserve += min(local["max_vertretung"], local["je_tag"] * remaining)
                if used >= limit or 100 - used <= reserve or (used >= 50 and used > 120 * (1 - remaining / 7)):
                    return True
    return False if known and values else None


def updates(path, local, now):
    # A local inventory, written by the authorized tool owner. Never execute it.
    info = lage.privat_lesen(path, local, "updates.json")
    if not info or not 0 <= now - info["time"] <= 86400000:
        return None
    def version(text):
        last.pruefe(re.fullmatch(r"[0-9]{1,6}(?:\.[0-9]{1,6}){2}", text))
        return tuple(map(int, text.split(".")))
    tools = info["tools"]
    last.pruefe(1 <= len(tools) <= 32)
    return any(version(t["available"]) > version(t["installed"]) for t in tools)


def evaluate(directory, local, state, now, language):
    watch = view(state)
    if not watch["selected"]:
        return ""
    options = local.get("wecker", {})
    results = {}
    for key in watch["selected"]:
        try:
            if key == "idle":
                results[key] = idle(directory, local, now)
            elif key in ("mail", "status"):
                if "mail" not in results:
                    cutoff = options.get("mailMinutes", 15)
                    last.pruefe(type(cutoff) is int and 0 <= cutoff <= 1440)
                    results.update(mailbox(local["lauf"], state, now, cutoff))
            elif key == "quota":
                results[key] = quota(local, now, options.get("weekly", {}))
            elif key == "updates":
                results[key] = updates(directory, local, now)
        except lage.FEHLER:
            results[key] = None
    alerts = [k for k in watch["selected"] if results.get(k)]
    unknown = [k for k in watch["selected"] if results.get(k) is None]
    watch.update(alerts=alerts, unknown=unknown, time=now)
    lines = [ACTIONS[language][CODES.index(k)] for k in alerts]
    if unknown:
        names = [LABELS[language][CODES.index(k)] for k in unknown]
        lines.append(("Daten unvollständig, vor Ort prüfen · " if language == "de" else
                      "Incomplete data, check locally · ") + ", ".join(names))
    if not lines:
        return ""
    stamp = datetime.fromtimestamp(now / 1000, timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    return stamp + " · " + " ".join(lines) + "\n"
