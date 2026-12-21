"""Lokales Lagebild für die Leitung. Nur nach Freigabe am eingerichteten Ziel ausführen."""
import argparse
from contextlib import contextmanager, ExitStack
import datetime
import hashlib
import html
import json
import os
from pathlib import Path
import re
import stat
import string
import sys
import tempfile
import time

sys.path.insert(0, str(Path(__file__).resolve().parent))
import last
import abgleich
import roadmap
import architektur

FEHLER = (OSError, ValueError, TypeError, KeyError, AttributeError, OverflowError, RuntimeError)
EINGABE = 256 * 1024
ANSICHT = 128 * 1024
STATUS = {"pending": "Vorgemerkt", "ready": "Bereit", "dispatched": "Vergeben",
          "blocked": "Blockiert", "failed": "Fehlgeschlagen"}


STATUS_EN = {"pending": "Pending", "ready": "Ready", "dispatched": "Assigned",
             "blocked": "Blocked", "failed": "Failed"}
ABGLEICH_EN = {
    "syseng": "Systems engineering pending. The separate session needs to review the current scope.",
    "offen": "Independent check pending. Another role checks coverage in both directions.",
    "klaeren": "Check unresolved. Review the report and open issues with the systems engineer.",
    "passt": "Independently checked. Assignment and product verification are separate steps.",
    "unbekannt": "No confirmed check. Review the sources, project binding and completion reports.",
}
SPERRE_EN = {"Anbieterstatus prüfen": "Check provider status", "Kurzfenster voll": "Short-term limit reached",
             "Woche voll": "Weekly limit reached", "Wochenrest zu klein": "Too little weekly quota left"}
HINWEIS_EN = {
    "Besetzung unvollständig. Aktive Zuteilungen in Orca prüfen.":
        "Incomplete assignment data. Check active assignments in Orca.",
    "Orca liefert nur einen Teil des Stands. Vor einer Vergabe erneut abfragen.":
        "Orca returned partial data. Refresh before assigning work.",
    "Messreihe unlesbar. Tragfähigkeit bleibt unbekannt.":
        "Cannot read usage history. Capacity is unknown.",
    "Mindestens eine Verbrauchsanzeige ist unvollständig. Kontingent neu prüfen.":
        "Some usage data is missing. Check quotas again.",
    "Kurzfenster teilweise unbekannt. Vor dem Start erneut prüfen.":
        "Some short-term limits are unknown. Check again before starting.",
}


def schluessel(arbeit):
    key = (arbeit.get("identity") or {}).get("key")
    adresse = "identity:" + key if key else arbeit["id"]
    last.pruefe(isinstance(adresse, str) and adresse.strip())
    return hashlib.sha256(adresse.encode("utf-8")).hexdigest()


def objekt(quelle):
    """Ein UTF-8-Objekt, auch in den Fragen keine doppelten Schlüssel."""
    def eindeutig(paare):
        daten = dict(paare)
        last.pruefe(len(daten) == len(paare))
        return daten

    roh = quelle.read(EINGABE + 1)
    last.pruefe(len(roh) <= EINGABE)
    daten = json.loads(roh.decode("utf-8"), object_pairs_hook=eindeutig)
    last.pruefe(isinstance(daten, dict))
    return daten


def kennungen(ids):
    last.pruefe(isinstance(ids, list) and len(ids) <= 40)
    for k in ids:
        last.pruefe(isinstance(k, str) and re.fullmatch(r"[A-Za-z][A-Za-z0-9_-]{0,31}", k))
    last.pruefe(len(set(ids)) == len(ids))


def fragensatz(daten):
    def zeile(text):
        last.pruefe(isinstance(text, str) and len(text) <= 500 and text.replace("\ufeff", "").strip())
        last.pruefe(not re.search(r"[\x00-\x1f\x7f-\x9f\ud800-\udfff\u2028-\u202e\u2066-\u2069]", text))

    last.pruefe(daten.keys() == {"offen", "danach"})
    if daten["danach"] != "":
        zeile(daten["danach"])
    offen = daten["offen"]
    last.pruefe(isinstance(offen, list) and len(offen) <= 40)
    for f in offen:
        last.pruefe(isinstance(f, dict) and f.keys() == {"id", "frage"})
        zeile(f["frage"])
    kennungen([f["id"] for f in offen])
    return daten


def fortschreiben(alt, meldung):
    fragen = {f["id"]: f for f in alt["offen"]} if alt else {}
    if meldung.keys() == {"erledigt"}:
        ids = meldung["erledigt"]
        kennungen(ids)
        last.pruefe(ids and set(ids) <= fragen.keys())
        for k in ids:
            del fragen[k]
        danach = alt["danach"]
    else:
        # Auch eine unvollständige Wiederholung darf keinen anderen Punkt schließen.
        neu = fragensatz(meldung)
        fragen.update((f["id"], f) for f in neu["offen"])
        danach = neu["danach"]
    return fragensatz(dict(offen=list(fragen.values()), danach=danach))


def bindung(lokal):
    return dict(projekt=lokal["kurzname"], arbeitsbereich=lokal["arbeitsbereich"], lauf=lokal["lauf"])


def privat_lesen(ort, lokal, name):
    pfad = ort / name
    last.dateipruefung(pfad)
    if not pfad.exists():
        return None
    with pfad.open("rb") as quelle:
        info = os.fstat(quelle.fileno())
        last.pruefe(stat.S_ISREG(info.st_mode) and info.st_nlink == 1
                    and os.path.samestat(info, pfad.lstat()) and info.st_size <= EINGABE)
        if os.name == "posix":
            last.pruefe(info.st_uid == os.getuid() and not info.st_mode & 0o077)
        daten = objekt(quelle)
    for feld, wert in bindung(lokal).items():
        last.pruefe(daten.pop(feld) == wert)
    return daten


def antwortbezug(lokal, d):
    # Expose only an opaque reference to the owner, run and exact displayed state.
    basis = [bindung(lokal), lokal["generation"], d["zeit"], d["fachfragen"],
             d.get("architektur"), d.get("roadmap"), d.get("auftraege")]
    return hashlib.sha256(json.dumps(basis, sort_keys=True).encode()).hexdigest()


def fachfragen(ort, lokal):
    d = privat_lesen(ort, lokal, "fachfragen.json")
    return None if d is None else fragensatz(d)


class RoadmapError(ValueError):
    pass


def planstand(ort, lokal):
    try:
        return bericht_lesen(ort, lokal)
    except FEHLER as error:
        raise RoadmapError() from error


def bericht_lesen(ort, lokal):
    d = privat_lesen(ort, lokal, "roadmap.json")
    if d is not None:
        last.pruefe(d.keys() == {"plan", "reported"} and type(d["reported"]) is int
                    and 0 < d["reported"] < 8640000000000000)
        roadmap.validate(d["plan"])
        last.pruefe(d["plan"]["revision"] > 0)
        d["proofs"] = roadmap.proofs(d["plan"], lokal)
    return d


def modellstand(ort, lokal):
    d = privat_lesen(ort, lokal, "architektur.json")
    if d is not None:
        last.pruefe(d.keys() == {"model", "reported"} and type(d["reported"]) is int
                    and 0 < d["reported"] < 8640000000000000)
        # Keep the original file readable on rollback. Reattach the hierarchy
        # only to the exact same report, never by a matching revision alone.
        import prozess
        mark = privat_lesen(ort, lokal, "architektur-basis.json")
        if mark and "components" in mark and mark.get("flat") == prozess.digest(d):
            d["model"]["components"] = mark["components"]
            last.pruefe(mark["digest"] == prozess.digest(d))
        architektur.validate(d["model"])
        last.pruefe(d["model"]["revision"] > 0)
    return d


def liste(kommando, feld, lauf, *args):
    r = last.orca("orchestration", kommando, "--run", lauf, *args)
    if r.get("runId") != lauf or r.get("truncated") or r.get("nextCursor") or r.get("hasMore"):
        return None
    daten = r.get(feld)
    if (isinstance(daten, list) and r.get("total", len(daten)) == len(daten)
            and all(isinstance(d, dict) and d.get("run_id", lauf) == lauf for d in daten)):
        return daten


def besetzungen(lauf, *, ruhe=False):
    """Orca kürzt die Standardansicht. Die Vollansicht liefert Seite und Anbieter."""
    cursor, seiten, leute, anzahl = None, set(), {}, None
    besetzt = set()
    while True:
        optionen = ("--cursor", cursor) if cursor else ()
        r = last.orca("orchestration", "worker-list", "--run", lauf, "--full", *optionen)
        if (r.get("scope") or {}).get("run") != lauf or r.get("truncated"):
            return None
        seite = r.get("page")
        if not isinstance(seite, dict) or not isinstance(r.get("workers"), list):
            return None
        if ruhe:
            last.pruefe(type(seite.get("total")) is int)
        if anzahl is None:
            anzahl = seite.get("total")
        if seite.get("total") != anzahl:
            return None
        for w in r["workers"]:
            kennung = w.get("dispatchId")
            if not kennung or kennung in leute or w.get("runId") != lauf:
                return None
            p = w.get("projection") or {}
            agent = (p.get("provider") or {}).get("id")
            aktiv = (p.get("liveness") or {}).get("verdict") == "live"
            if ruhe:
                # A finished worker can retain its open chat. Never infer idle from
                # dispatch completion alone. The process may still be writing.
                stage = p.get("stage") or {}
                fertig = (aktiv and w.get("dispatchStatus") == "completed"
                          and w.get("workerState") == "succeeded"
                          and stage.get("detail") == "settled" and stage.get("activity") == "done"
                          and (p.get("attention") or {}).get("requiresAction") is False)
                beendet = ((p.get("liveness") or {}).get("verdict") == "exited" and
                            w.get("dispatchStatus") in ("completed", "cancelled", "canceled", "failed"))
                if not (fertig or beendet):
                    return None
            if aktiv and w.get("taskId"):
                besetzt.add(w["taskId"])
            leute[kennung] = kurz(agent, 32) if aktiv and agent else None
        cursor = seite.get("nextCursor")
        if not cursor:
            if seite.get("hasMore") or (anzahl is not None and len(leute) != anzahl):
                return None
            return leute, besetzt
        if (not isinstance(cursor, str) or cursor in seiten or len(seiten) >= 100
                or not r["workers"] or seite.get("hasMore") is False):
            return None
        seiten.add(cursor)


def kurz(text, limit=160):
    if not isinstance(text, str) or not text.strip():
        return "Ohne Titel"
    text = " ".join(text.split())
    return text if len(text) <= limit else text[:limit - 1] + "…"


def auftragsbezug(lauf, kennung):
    return hashlib.sha256((lauf + "\0" + kennung).encode("utf-8")).hexdigest()[:10]


def auftragsliste(lauf, ziel=None, hinweise=None):
    tasks = liste("task-list", "tasks", lauf)
    if tasks is None:
        return None, None, {}
    gruppe = besetzungen(lauf) if tasks else ({}, set())
    rolle, aktiv = gruppe or ({}, set())
    if gruppe is None and hinweise is not None:
        hinweise.append("Besetzung unvollständig. Aktive Zuteilungen in Orca prüfen.")
    offen, gesehen, bezuege = [], set(), {}
    for t in tasks:
        kennung = t.get("id")
        if not isinstance(kennung, str) or not kennung.strip() or kennung in gesehen:
            return None, None, {}
        gesehen.add(kennung)
        bezug = auftragsbezug(lauf, kennung)
        if bezug in bezuege:
            return None, None, {}
        bezuege[bezug] = kennung
        s = t.get("status")
        if s == "completed":
            continue
        frei = (s == "ready" and not t.get("dispatchId") and not t.get("assignee")
                and gruppe is not None and kennung not in aktiv)
        offen.append(dict(titel=kurz(t.get("title")), zustand=s if s in STATUS else "unbekannt",
                          besetzung=rolle.get(t.get("dispatchId")), frei=frei, bezug=bezug,
                          auswahl=frei and kennung == ziel))
    offen.sort(key=lambda t: ["failed", "blocked", "dispatched", "ready", "pending", "unbekannt"]
               .index(t["zustand"] if t["zustand"] in STATUS else "unbekannt"))
    return offen, len(tasks) - len(offen), {t["bezug"]: bezuege[t["bezug"]] for t in offen if t["frei"]}


def auftraege(lauf, ziel=None, hinweise=None):
    # Vollständige Kennungen bleiben aus den Ansichtsdateien.
    offen, fertig, _ = auftragsliste(lauf, ziel, hinweise)
    return offen, fertig


def sammeln(args, ort, lokal):
    arbeit = last.orca("worktree", "current")["worktree"]
    last.pruefe(arbeit["hostId"] == "local" and Path(arbeit["path"]).resolve() == Path.cwd().resolve()
                and last.bereich(arbeit) == lokal["arbeitsbereich"])
    lauf = lokal["lauf"]
    hinweise = []
    tasks, fertig = auftraege(lauf, args.aufgabe, hinweise)
    gates = liste("gate-list", "gates", lauf, "--status", "pending")
    fragen = None if gates is None else [kurz(g.get("question")) for g in gates]
    if tasks is None or fragen is None:
        hinweise.append("Orca liefert nur einen Teil des Stands. Vor einer Vergabe erneut abfragen.")
    datei = ort / ("messung-" + lokal["reihe"] + ".jsonl")
    last.dateipruefung(datei)
    punkt = last.messpunkt(lokal["budgets"])
    try:
        werte = last.verteilung(lokal, last.verlauf(datei, punkt))
    except FEHLER:
        werte = last.verteilung(lokal, [punkt])
        hinweise.append("Messreihe unlesbar. Tragfähigkeit bleibt unbekannt.")
    budgets = [dict(name=n, aktiv=w["aktiv"], woche=(w["woche"] or {}).get("genutzt"),
                    kurz=(w["kurz"] or {}).get("genutzt"), reserve=w["reserve"], frei=w["frei"],
                    tragfaehig=w["tragfaehig"], sperre=w["sperre"], sperre_en=SPERRE_EN.get(w["sperre"], w["sperre"]))
               for n, w in werte.items()]
    bezug = [t for t in tasks or [] if t["auswahl"]]

    def rat(englisch):
        if tasks is None or fragen is None:
            return ("Check tasks and decisions before assigning work." if englisch else
                    "Aufträge und Entscheidungen prüfen, bevor Arbeit verteilt wird.")
        if not args.geeignet:
            return ("Select eligible roles for the next task first." if englisch else
                    "Für den nächsten Auftrag zuerst geeignete Rollen auswählen.")
        if len(bezug) != 1:
            return ("Select a ready task and verify role eligibility." if englisch else
                    "Einen bereiten Auftrag auswählen und die Eignung dafür prüfen.")
        titel = bezug[0]["titel"]
        kopf = (f'For “{titel}”' if englisch else f'Für „{titel}“') + f' ({bezug[0]["bezug"]}) '
        return kopf + last.empfehlung(lokal, werte, args.geeignet, args.weiter, args.bau,
                                       args.pflicht, englisch=englisch)

    if not all(w["ok"] and w["woche"] for w in werte.values()):
        hinweise.append("Mindestens eine Verbrauchsanzeige ist unvollständig. Kontingent neu prüfen.")
    elif any(not w["kurz_aktuell"] for w in werte.values()):
        hinweise.append("Kurzfenster teilweise unbekannt. Vor dem Start erneut prüfen.")
    fachstand, _ = abgleich.stand(lokal)
    return dict(schema=1, arbeitsbereich=schluessel(arbeit), projekt=lokal["kurzname"], abgleich=fachstand,
                zeit=int(punkt["zeit"] * 1000), auftraege=tasks, erledigte=fertig,
                architektur=modellstand(ort, lokal),
                entscheidungen=fragen, fachfragen=fachfragen(ort, lokal), roadmap=planstand(ort, lokal),
                budgets=budgets, empfehlung=rat(False), hinweise=hinweise,
                empfehlung_en=rat(True), hinweise_en=[HINWEIS_EN[h] for h in hinweise],
                sprache=lokal.get("sprache", "de"))


def anzeige(d):
    esc = html.escape
    en = d.get("sprache") == "en"
    def t(de, englisch):
        return englisch if en else de

    def feld(objekt, name):
        return objekt.get(name + "_en", objekt[name]) if en else objekt[name]

    def zahl(wert, einheit=""):
        if wert is None:
            return t("unbekannt", "unknown")
        return f"{wert:.2f}".rstrip("0").rstrip(".").replace(".", t(",", ".")) + einheit

    def zeilen(rows, leer, funktion):
        if rows is None:
            return '<p class="leer">' + t("Abfrage nicht verfügbar", "Data unavailable") + '</p>'
        return "".join(map(funktion, rows)) if rows else '<p class="leer">' + leer + '</p>'

    def job(t):
        s = t["zustand"]
        stil = s if s in STATUS else "pending"
        ref = '<small> · ' + esc(t["bezug"]) + '</small>' if t.get("bezug") else ''
        label = (STATUS_EN if en else STATUS).get(s, "Unknown" if en else "Unbekannt")
        if s == "ready" and t.get("frei") is False:
            label = "Check assignment" if en else "Zuteilung prüfen"
        return ('<li><div><span class="punkt ' + stil + '"></span><strong>' + esc(t["titel"])
                + ref + '</strong></div><div class="status"><span>' + esc(t["besetzung"] or "–")
                + '</span><b class="' + stil + '">' + label + '</b></div></li>')

    def budget(b):
        rest = b["frei"]
        genutzt = b["woche"]
        gebunden = b["reserve"]
        meter = '<div class="balken unbekannt"></div>'
        if genutzt is not None and rest is not None:
            meter = ('<div class="balken"><i style="width:' + str(min(100, genutzt)) +
                     '%"></i><i style="width:' + str(max(0, min(100 - genutzt, gebunden))) + '%"></i></div>')
        stopp = ('<p class="warn">' + esc(feld(b, "sperre")) + '</p>') if b["sperre"] else ""
        punkte = t(" Pkt.", " pts")
        paare = [(t("Woche genutzt", "Weekly usage"), genutzt, " %"),
                 (t("Reserviert", "Reserved"), gebunden, punkte),
                 (t("Frei", "Available"), rest, punkte),
                 (t("Kurzfenster genutzt", "Short-term usage"), b["kurz"], " %"),
                 (t("Tragbare Sitzungen", "Sustainable sessions"), b["tragfaehig"], "")]
        zeilen = "".join(f'<div class="paar"><span>{label}</span><strong>{zahl(wert, einheit)}</strong></div>'
                         for label, wert, einheit in paare)
        return ('<article><div class="paar"><strong>' + esc(b["name"]) + '</strong><span>'
                + zahl(b["aktiv"]) + t(" aktiv", " active") + '</span></div>' + meter +
                zeilen + stopp + '</article>')

    jobs = d["auftraege"]
    fragen = d["entscheidungen"]
    zeit = datetime.datetime.fromtimestamp(d["zeit"] / 1000, datetime.timezone.utc).astimezone()
    kontext = dict(projekt=esc(d["projekt"]), zeit=zeit.strftime(t("%d.%m.%Y · %H:%M %Z", "%Y-%m-%d · %H:%M %Z")),
                   abgleich=esc((ABGLEICH_EN if en else abgleich.MELDUNG)[d.get("abgleich", "unbekannt")]),
                   epoch=d["zeit"], empfehlung=esc(feld(d, "empfehlung")),
                   offen=zahl(len(jobs) if jobs is not None else None), fertig=zahl(d["erledigte"]),
                   anzahl=zahl(len(fragen) if fragen is not None else None),
                   hinweis="".join('<p class="warn">' + esc(h) + '</p>' for h in feld(d, "hinweise")),
                   auftraege=zeilen(jobs, t("Keine offenen Aufträge", "No open tasks"), job),
                   entscheidungen=zeilen(fragen, t("Keine Sperren gemeldet", "No gates reported"),
                                           lambda f: '<li>' + esc(f) + '</li>'),
                   budgets=zeilen(d["budgets"], t("Keine Budgets zugeordnet", "No budgets assigned"), budget))
    fach = d.get("fachfragen")
    if fach is None:
        kontext["hinweis"] += '<p class="warn">' + t(
            "Fachfragen im Gespräch · Stand unbekannt. Bei der Leitung nachsehen.",
            "Decisions in the conversation · status unknown. Check with the lead.") + '</p>'
    else:
        danach = esc(fach["danach"]) or t("noch ungeklärt", "unknown")
        n = len(fach["offen"])
        if n:
            titel = t("Wartet auf deine Entscheidung", "Waiting for your decision")
            anzahl = t("1 offene fachliche Entscheidung", "1 open project decision") if n == 1 else t(
                f"{n} offene fachliche Entscheidungen", f"{n} open project decisions")
            punkte = "".join('<li><div><strong>' + esc(f["id"]) + '</strong> '
                             + esc(f["frage"]) + '</div></li>' for f in fach["offen"])
            mapped = d.get("architektur") and architektur.impact(
                d["architektur"], fach, d.get("roadmap"), d["zeit"])[0]
            note = (t("Nur abhängige Arbeit wartet.", "Only dependent work waits.") if mapped else
                    t("Betroffene Aufgaben sind unklar. Zuordnung prüfen.",
                      "Affected tasks are unknown. Check the mapping."))
            kontext["hinweis"] = (
                '<section class="warn"><div class="titel"><h2>' + titel + '</h2><strong>' + anzahl
                + '</strong></div><ul>' + punkte + '</ul><p>' + note + ' ' + t(
                    "Antworte der Leitung im Gespräch. Danach geplant",
                    "Reply to the lead in the conversation. Planned afterwards") + ' · ' + danach + '</p></section>'
                + kontext["hinweis"])
        else:
            # Die Vorlage blendet den Fachstand bei veraltetem Lagebild aus.
            kontext["abgleich"] += '<br><strong>' + t(
                "0 offene Fachfragen gemeldet. Als Nächstes geplant",
                "0 open project decisions reported. Planned next") + '</strong> · ' + danach
    if d.get("architektur"):
        kontext["hinweis"] += architektur.html(d, t)
    if d.get("roadmap"):
        r = d["roadmap"]
        stamp = datetime.datetime.fromtimestamp(r["reported"] / 1000, datetime.timezone.utc)
        kontext["hinweis"] += '<p>Roadmap · ' + stamp.isoformat(timespec="minutes") + '</p>'
        kontext["hinweis"] += roadmap.html(r["plan"], t, r.get("proofs", {}))
    kontext.update(
        lang=t("de", "en"),
        uebersicht=t("Projektübersicht", "Project Overview"),
        stand=t("Datenstand", "Updated"),
        absicht=t("Absicht und Anforderungen", "Intent and requirements"),
        vergabe=t("Nächste Vergabe", "Next assignment"),
        skript=t("Für die Empfehlung den aktuellen Stand in Orca prüfen.", "Check the current recommendation in Orca."),
        warnung=t("Älter als 15 Minuten oder abweichende Uhrzeit. Offene Entscheidungen ungewiss. Lagebild aktualisieren.",
                  "This snapshot is over 15 minutes old or the clock differs. Decisions may have changed. Refresh the snapshot."),
        jobs=t("Aufträge", "Tasks"),
        ausstehend=t("offen", "open"),
        erledigt=t("erledigt", "completed"),
        fragen=t("Orca-Sperren", "Orca gates"),
        kontingente=t("Kontingente", "Quotas"),
        woche=t("Woche · genutzt, reserviert und frei", "Week · used, reserved and available"),
        lokal=t("Lokale Momentaufnahme · vor der Vergabe Eignung und Sperren prüfen", "Local snapshot · check eligibility and blocks before assigning work"),
        gemeinsam=t("Verbrauch und aktive Sitzungen je gemeinsamem Budget", "Usage and active sessions per shared budget"),
    )
    return string.Template(Path(__file__).with_name("lage.html").read_text(encoding="utf-8")).substitute(kontext)


@contextmanager
def wechselsperre(directory, *, warten=False, frist=5):
    """Snapshot and switch writers share an OS lock released even on process death."""
    last.dateipruefung(directory / "ort.json")
    if os.name == "nt":
        import msvcrt
        lock = directory / "wechsel.lock"
        last.dateipruefung(lock)
        fd = os.open(lock, os.O_CREAT | os.O_RDWR, 0o600)
    else:
        import fcntl
        # The directory stays stable when ort.json is replaced atomically.
        fd = os.open(directory, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
    try:
        ende = time.monotonic() + frist
        while True:
            try:
                if os.name == "nt":
                    msvcrt.locking(fd, msvcrt.LK_NBLCK, 1)
                else:
                    fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
                break
            except (BlockingIOError, PermissionError):
                if not warten or time.monotonic() >= ende:
                    raise BlockingIOError()
                time.sleep(0.05)

        def eigene_sperre():
            if os.name != "nt":
                info = os.fstat(fd)
                last.pruefe(os.path.samestat(info, directory.lstat()))
                last.pruefe(info.st_uid == os.getuid() and not info.st_mode & 0o022)
            last.pruefe(not (directory / "lage.lock").exists())

        eigene_sperre()
        yield eigene_sperre
    finally:
        os.close(fd)


def ersetzen(dateien):
    """Alle Inhalte und Rückwege vor dem ersten Austausch bereitstellen."""
    with ExitStack() as aufraeumen:
        def vorbereiten(pfad, inhalt):
            with tempfile.NamedTemporaryFile(dir=str(pfad.parent), delete=False) as temp:
                name = Path(temp.name)
                aufraeumen.callback(name.unlink, missing_ok=True)
                temp.write(inhalt)
                temp.flush()
                os.fsync(temp.fileno())
            return name

        plan = []
        for pfad, inhalt in dateien.items():
            last.dateipruefung(pfad)
            alt = None
            if pfad.exists():
                with pfad.open("rb") as quelle:
                    roh = quelle.read(4 * 1024 * 1024 + 1)
                last.pruefe(len(roh) <= 4 * 1024 * 1024)
                alt = vorbereiten(pfad, roh)
            plan.append((pfad, vorbereiten(pfad, inhalt), alt))
        with ExitStack() as rueckweg:
            for pfad, neu, alt in plan:
                last.dateipruefung(pfad)
                os.replace(neu, pfad)
                if alt is None:
                    rueckweg.callback(pfad.unlink)
                else:
                    rueckweg.callback(os.replace, alt, pfad)
            rueckweg.pop_all()


class SourceError(ValueError):
    pass


def source_revision():
    try:
        return abgleich.grundlage()
    except abgleich.FEHLER as error:
        raise SourceError() from error


def auswirkung(ordner, lokal, model, mark=None):
    if not model:
        return set()
    nodes = model["model"]["nodes"]
    all_nodes = {n["id"] for n in nodes}
    try:
        import prozess
        if mark is None:
            mark = privat_lesen(ordner, lokal, "architektur-basis.json")
        if not mark or mark["digest"] != prozess.digest(model):
            return all_nodes
        previous = mark.get("scope")
        current = abgleich.bereiche(nodes)
        if previous is None:
            return set() if mark["basis"] == source_revision() and not current["parts"] else all_nodes
        if previous["common"] != current["common"] or previous["parts"].keys() != current["parts"].keys():
            return all_nodes
        changed = {n for k, (value, targets) in current["parts"].items()
                   if previous["parts"][k][0] != value for n in targets}
        return architektur.downstream(nodes, changed.union(mark.get("pending", [])))
    except FEHLER:
        return all_nodes


def architekturstand(ordner, lokal, old, new, revision, aligned):
    """A fresh diagram cannot certify new requirements or release changed tasks."""
    import prozess
    nodes = new["model"]["nodes"]
    stamp = dict(basis=revision, digest=prozess.digest(new), scope=abgleich.bereiche(nodes))
    if old and not aligned:
        held = auswirkung(ordner, lokal, old)
        if held:
            past = privat_lesen(ordner, lokal, "architektur-basis.json")
            last.pruefe(past and past["digest"] == prozess.digest(old))
            before = {n["id"]: n for n in old["model"]["nodes"]}
            held.update(n["id"] for n in nodes if before.get(n["id"]) != n)
            stamp.update(basis=past["basis"], scope=past.get("scope"), pending=sorted(held))
    return stamp


def teilgrundlage(ordner, lokal, teil):
    model = modellstand(ordner, lokal)
    last.pruefe(model and any(teil in n["tasks"] for n in model["model"]["nodes"]))
    jobs, _, _ = auftragsliste(lokal["lauf"])
    plan = planstand(ordner, lokal)
    fragen = fachfragen(ordner, lokal)
    now = int(time.time() * 1000)
    last.pruefe(architektur.impact(model, fragen, plan, now)[0])
    architektur.restrict(jobs, model, fragen, plan, now, auswirkung(ordner, lokal, model))
    last.pruefe(any(a["frei"] and a["bezug"] == teil for a in jobs or []))
    return privat_lesen(ordner, lokal, "architektur-basis.json")["basis"]


def schreiben(ordner, daten, meldung_fuer=None, feld="fachfragen", revision=None, stamp=None):
    ziel = ordner.parent / "ansichten"
    last.pruefe(ziel.resolve() == ziel and Path.cwd().resolve() not in ziel.parents
                and ziel != Path.cwd().resolve() and ziel != ordner)
    wurzel = ziel / daten["arbeitsbereich"]
    js, seite = wurzel.with_suffix(".json"), wurzel.with_suffix(".html")
    for datei in (js, seite):
        last.dateipruefung(datei)
    text = json.dumps(daten, ensure_ascii=False, allow_nan=False, separators=(",", ":")).encode("utf-8")
    last.pruefe(len(text) <= ANSICHT)
    dateien = {}
    if meldung_fuer is not None:
        report = {k: v for k, v in daten[feld].items() if k != "proofs"}
        if feld == "architektur" and "components" in report["model"]:
            import prozess
            report["model"] = dict(report["model"])
            components = report["model"].pop("components")
            stamp = dict(stamp, components=components, flat=prozess.digest(report))
        privat = dict(bindung(meldung_fuer), **report)
        inhalt = json.dumps(privat, ensure_ascii=False).encode("utf-8")
        last.pruefe(len(inhalt) <= EINGABE)
        dateien[ordner / (feld + ".json")] = inhalt
        if feld in ("roadmap", "architektur"):
            # Bind the report to the exact sources. Older packages can ignore the sidecar.
            import prozess
            if revision != source_revision():
                raise SourceError()
            if feld == "roadmap":
                stamp = dict(basis=revision, digest=prozess.digest(report))
            dateien[ordner / (feld + "-basis.json")] = json.dumps(dict(bindung(meldung_fuer), **stamp)).encode()
    dateien[seite] = anzeige(daten).encode("utf-8")
    dateien[js] = text
    ziel.mkdir(mode=0o700, exist_ok=True)
    ersetzen(dateien)
    return seite


def aktualisieren(args, ordner, lokal, meldung):
    with wechselsperre(ordner, warten=True, frist=30) as eigene_sperre:
        report = getattr(args, "architektur", False) or getattr(args, "roadmap", False)
        revision = source_revision() if report else None
        d = sammeln(args, ordner, lokal)
        bestand = d["fachfragen"]
        alt = d["roadmap"]
        grundlage = d["architektur"]
        feld = "fachfragen"
        if getattr(args, "architektur", False):
            feld = "architektur"
            d[feld] = architektur.update(grundlage, meldung, d)
        elif getattr(args, "roadmap", False):
            feld = "roadmap"
            plan = roadmap.update(alt["plan"] if alt else None, meldung)
            checked = roadmap.proofs(plan, lokal)
            previous = {b["id"] for m in (alt or {"plan":{"mvps":[]}})["plan"]["mvps"] for b in m["builds"]}
            ready = True
            for m in plan["mvps"]:
                # Preserve earlier reports on upgrade. New increments require actual evidence.
                last.pruefe(ready or all(b["id"] in previous for b in m["builds"]))
                ready = ready and roadmap.complete(m, checked)
            d["roadmap"] = dict(plan=plan, reported=d["zeit"], proofs=checked)
        elif meldung is not None:
            d["fachfragen"] = fortschreiben(bestand, meldung)
        last.pruefe(last.zuordnung(ohne_absender=meldung is None, mit_sprache=True) == (ordner, lokal))
        last.pruefe(fachfragen(ordner, lokal) == bestand)
        last.pruefe(planstand(ordner, lokal) == alt)
        last.pruefe(modellstand(ordner, lokal) == grundlage)
        jobs = d["auftraege"]
        chosen = any(a["auswahl"] for a in jobs or [])
        stamp = None
        if feld == "architektur":
            stamp = architekturstand(ordner, lokal, grundlage, d[feld], revision, d["abgleich"] == "passt")
        changes = auswirkung(ordner, lokal, d["architektur"], stamp)
        architektur.restrict(jobs, d["architektur"], d["fachfragen"], d["roadmap"], d["zeit"], changes)
        if chosen and not any(a["auswahl"] for a in jobs):
            d["empfehlung"] = "Entscheidung und Abhängigkeiten vor der Zuteilung prüfen."
            d["empfehlung_en"] = "Check decisions and dependencies before assigning."
        if d["fachfragen"] and d["fachfragen"]["offen"]:
            d["antwortbezug"] = antwortbezug(lokal, d)
        eigene_sperre()
        return schreiben(ordner, d, lokal if meldung is not None else None, feld, revision, stamp)


def main():
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--architektur", action="store_true", help="Architekturbericht als UTF-8-JSON auf stdin melden")
    mode.add_argument("--architektur-lesen", action="store_true", help="Zugeordneten Architekturbericht lesen")
    mode.add_argument("--sysml", action="store_true", help="Logische Struktur als SysML v2 ausgeben")
    mode.add_argument("--roadmap", action="store_true", help="Vollständigen MVP-Bericht als UTF-8-JSON auf stdin melden")
    mode.add_argument("--roadmap-lesen", action="store_true", help="Nur den letzten gebundenen Bericht lesen")
    mode.add_argument("--fragen", action="store_true",
                        help="Fachfragen über UTF-8-JSON auf stdin melden oder abschließen")
    parser.add_argument("--aufloesen", help="Nur lesen. Eine aktuell freie Aufgabe anhand des Bezugs finden")
    parser.add_argument("--aufgabe", help="Aktuelle Kennung der konkret geprüften bereiten Aufgabe")
    parser.add_argument("--geeignet", nargs="+")
    parser.add_argument("--weiter")
    parser.add_argument("--bau")
    parser.add_argument("--pflicht", action="store_true")
    args = parser.parse_args()
    try:
        ohne_absender = args.aufloesen is None and not (args.fragen or args.roadmap or args.architektur)
        ordner, lokal = last.zuordnung(ohne_absender=ohne_absender, mit_sprache=True)
        if lokal.get("lagebild") is not True:
            print("Lagebild aus. Erst die lokale Ansicht im Projekt freigeben.")
            return 2
        last.konfiguration(lokal)
        if args.aufloesen is not None:
            last.pruefe(not any((args.architektur, args.architektur_lesen, args.sysml, args.roadmap, args.roadmap_lesen, args.fragen, args.aufgabe, args.geeignet, args.weiter, args.bau, args.pflicht)))
            with wechselsperre(ordner, warten=True) as pruefen:
                jobs, _, frei = auftragsliste(lokal["lauf"])
                model = modellstand(ordner, lokal)
                architektur.restrict(jobs, model, fachfragen(ordner, lokal),
                                     planstand(ordner, lokal), int(time.time() * 1000),
                                     auswirkung(ordner, lokal, model))
                last.pruefe(any(a["bezug"] == args.aufloesen and a["frei"] for a in jobs or []))
                kennung = frei[args.aufloesen]
                pruefen()
            print("Nur gelesen. Freie Aufgabe", kennung)
            return 0
        if args.architektur_lesen or args.sysml:
            a = modellstand(ordner, lokal)
            print(architektur.sysml(a["model"]) if args.sysml else json.dumps(a, ensure_ascii=False))
            return 0
        if args.roadmap_lesen:
            print(json.dumps(planstand(ordner, lokal), ensure_ascii=False))
            return 0
        meldung = objekt(sys.stdin.buffer) if args.fragen or args.roadmap or args.architektur else None
        seite = aktualisieren(args, ordner, lokal, meldung)
        print("Lagebild aktualisiert:", seite)
        # A plain refresh may come from an older scheduled snapshot job. Only
        # report events may request work here. Panel and review check separately.
        if meldung is not None and (ordner / "prozess.json").exists():
            import prozess
            result = prozess.after("change")
            print("Process Health", result.get("issues", result["status"]))
        return 0
    except architektur.ViewError as error:
        if error.args:
            print(str(error))
        print("SysML-Sicht unvollständig oder abweichend. Teile, Kennungen und Abhängigkeiten prüfen.")
        return 2
    except SourceError:
        print("Bericht unverändert. Absicht, Umfang oder Fachquellen unlesbar oder geändert. "
              "Quellen prüfen und Bericht erneut abgleichen.")
        return 2
    except RoadmapError:
        print("Kein bestätigter neuer Stand. Private roadmap.json und Laufbindung prüfen.")
        return 2
    except FEHLER:
        if args.aufloesen is not None:
            print("Keine eindeutige freie Aufgabe bestätigt. Stand und Zuteilungen neu prüfen.")
            return 2
        print("Kein bestätigter neuer Stand. Zuordnung, Daten und lokalen Ordner prüfen.")
        return 2


if __name__ == "__main__":
    sys.exit(main())
