"""Lokales Lagebild für die Leitung. Nur nach Freigabe am eingerichteten Ziel ausführen."""
import argparse
import datetime
import hashlib
import html
import json
import os
from pathlib import Path
import string
import sys
import tempfile
import time

sys.path.insert(0, str(Path(__file__).resolve().parent))
import last
import abgleich

FEHLER = (OSError, ValueError, TypeError, KeyError, AttributeError, OverflowError)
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


def liste(kommando, feld, lauf, *args):
    r = last.orca("orchestration", kommando, "--run", lauf, *args)
    if r.get("runId") != lauf or r.get("truncated") or r.get("nextCursor") or r.get("hasMore"):
        return None
    daten = r.get(feld)
    if (isinstance(daten, list) and r.get("total", len(daten)) == len(daten)
            and all(isinstance(d, dict) and d.get("run_id", lauf) == lauf for d in daten)):
        return daten


def besetzungen(lauf):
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
                entscheidungen=fragen, budgets=budgets, empfehlung=rat(False), hinweise=hinweise,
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
                   entscheidungen=zeilen(fragen, t("Keine offenen Entscheidungen in Orca", "No pending decisions in Orca"),
                                           lambda f: '<li>' + esc(f) + '</li>'),
                   budgets=zeilen(d["budgets"], t("Keine Budgets zugeordnet", "No budgets assigned"), budget))
    kontext.update(
        lang=t("de", "en"),
        uebersicht=t("Projektübersicht", "Project Overview"),
        stand=t("Datenstand", "Updated"),
        absicht=t("Absicht und Anforderungen", "Intent and requirements"),
        vergabe=t("Nächste Vergabe", "Next assignment"),
        skript=t("Für die Empfehlung den aktuellen Stand in Orca prüfen.", "Check the current recommendation in Orca."),
        warnung=t("Älter als 15 Minuten oder abweichende Uhrzeit. Vor der Vergabe das Lagebild aktualisieren.", "This snapshot is over 15 minutes old or the clock differs. Refresh before assigning work."),
        jobs=t("Aufträge", "Tasks"),
        ausstehend=t("offen", "open"),
        erledigt=t("erledigt", "completed"),
        fragen=t("Entscheidungen", "Decisions"),
        kontingente=t("Kontingente", "Quotas"),
        woche=t("Woche · genutzt, reserviert und frei", "Week · used, reserved and available"),
        lokal=t("Lokale Momentaufnahme · vor der Vergabe Eignung und Sperren prüfen", "Local snapshot · check eligibility and blocks before assigning work"),
        gemeinsam=t("Verbrauch und aktive Sitzungen je gemeinsamem Budget", "Usage and active sessions per shared budget"),
    )
    return string.Template(Path(__file__).with_name("lage.html").read_text(encoding="utf-8")).substitute(kontext)


def ersetzen(pfad, text):
    last.dateipruefung(pfad)
    temp = tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=str(pfad.parent), delete=False)
    try:
        with temp:
            temp.write(text)
        os.replace(temp.name, pfad)
    finally:
        if os.path.exists(temp.name):
            os.unlink(temp.name)


def schreiben(ordner, daten):
    ziel = ordner.parent / "ansichten"
    last.pruefe(ziel.resolve() == ziel and Path.cwd().resolve() not in ziel.parents
                and ziel != Path.cwd().resolve() and ziel != ordner)
    wurzel = ziel / daten["arbeitsbereich"]
    js, seite = wurzel.with_suffix(".json"), wurzel.with_suffix(".html")
    for datei in (js, seite):
        last.dateipruefung(datei)
    text = json.dumps(daten, ensure_ascii=False, allow_nan=False)
    htmltext = anzeige(daten)
    ziel.mkdir(mode=0o700, exist_ok=True)
    ersetzen(js, text)
    ersetzen(seite, htmltext)
    return seite


def main():
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    parser.add_argument("--aufloesen", help="Nur lesen. Eine aktuell freie Aufgabe anhand des Bezugs finden")
    parser.add_argument("--aufgabe", help="Aktuelle Kennung der konkret geprüften bereiten Aufgabe")
    parser.add_argument("--geeignet", nargs="+")
    parser.add_argument("--weiter")
    parser.add_argument("--bau")
    parser.add_argument("--pflicht", action="store_true")
    args = parser.parse_args()
    try:
        ordner, lokal = last.zuordnung(ohne_absender=args.aufloesen is None, mit_sprache=True)
        if lokal.get("lagebild") is not True:
            print("Lagebild aus. Erst die lokale Ansicht im Projekt freigeben.")
            return 2
        last.konfiguration(lokal)
        if args.aufloesen is not None:
            last.pruefe(not any((args.aufgabe, args.geeignet, args.weiter, args.bau, args.pflicht)))
            _, _, frei = auftragsliste(lokal["lauf"])
            kennung = frei[args.aufloesen]
            print("Nur gelesen. Freie Aufgabe", kennung)
            return 0
        d = sammeln(args, ordner, lokal)
        seite = schreiben(ordner, d)
        print("Lagebild aktualisiert:", seite)
        return 0
    except FEHLER:
        if args.aufloesen is not None:
            print("Keine eindeutige freie Aufgabe bestätigt. Stand und Zuteilungen neu prüfen.")
            return 2
        print("Kein bestätigter neuer Stand. Zuordnung, Daten und lokalen Ordner prüfen.")
        return 2


if __name__ == "__main__":
    sys.exit(main())
