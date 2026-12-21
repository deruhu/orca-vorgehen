import { compact } from './compact'
import { kontakt } from './kontakt'
import { prozess } from './prozess'
import { selbst, weiter } from './weiter'
import { readRoadmap } from './roadmap'
import { readArchitecture } from './architektur'
import { runde } from './runde'
import { wechsel } from './wechsel'
import { einstieg, lokalerOrt } from './start'
import { createHash } from 'node:crypto'
import { constants } from 'node:fs'
import { lstat, open, realpath } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import type { OrcaWorkerApi } from 'orca/worker'
import { fachstand, type Antwort, type Lage } from './protokoll'

function pruefe(ok: unknown): asserts ok {
  if (!ok) throw Error()
}

function text(wert: unknown, max = 1024) {
  pruefe(typeof wert === 'string' && wert.trim() && wert.length <= max)
  const rein = wert.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').trim()
  pruefe(rein)
  return rein
}

function zahl(wert: unknown) {
  pruefe(typeof wert === 'number' && Number.isFinite(wert))
  return wert
}

function anzahl(wert: unknown) {
  const n = zahl(wert)
  pruefe(Number.isSafeInteger(n) && n >= 0)
  return n
}

function messwert(wert: unknown) {
  return wert === null ? null : zahl(wert)
}

function hinweisliste(wert: unknown) {
  pruefe(Array.isArray(wert) && wert.length <= 40)
  return wert.map(h => text(h))
}

function empfehlung(wert: unknown) {
  return wert === '' ? '' : text(wert, 4096)
}

function sperre(wert: unknown) {
  return wert === null ? null : text(wert)
}

function fragen(wert: unknown) {
  if (wert === null) return null
  const { offen, danach } = wert as Record<string, unknown>
  pruefe(Array.isArray(offen) && offen.length <= 40)
  const ids = new Set<string>()
  function aussage(v: unknown) {
    pruefe(typeof v === 'string' && v.trim() && [...v].length <= 500 &&
      !/[\u0000-\u001f\u007f-\u009f\u2028-\u202e\u2066-\u2069\ud800-\udfff]/u.test(v))
    return v
  }
  return {
    danach: danach === '' ? '' : aussage(danach),
    offen: offen.map(({ id, frage }) => {
      pruefe(typeof id === 'string' && /^[a-zA-Z][a-zA-Z0-9_-]{0,31}$/.test(id) && !ids.has(id))
      ids.add(id)
      return { id, frage: aussage(frage) }
    })
  }
}

// Nur die Felder des Lagebildes dürfen an die Oberfläche gelangen.
function auszug(d: Record<string, unknown>): Lage {
  const { auftraege = null, entscheidungen = null, budgets, hinweise } = d
  pruefe(d.schema === 1)
  pruefe(auftraege === null || (Array.isArray(auftraege) && auftraege.length <= 300))
  pruefe(entscheidungen === null || (Array.isArray(entscheidungen) && entscheidungen.length <= 100))
  pruefe(budgets === null || (Array.isArray(budgets) && budgets.length <= 40))
  for (const a of auftraege ?? []) {
    pruefe(a.recheck === undefined || typeof a.recheck === 'boolean')
    pruefe(a.frei === undefined || typeof a.frei === 'boolean')
    pruefe(a.bezug === undefined || (typeof a.bezug === 'string' && /^[0-9a-f]{10}$/.test(a.bezug)))
  }
  const zeit = anzahl(d.zeit)
  pruefe(Number.isFinite(new Date(zeit).getTime()))
  const lage: Lage = {
    ...(typeof d.antwortbezug === 'string' && /^[a-f0-9]{64}$/.test(d.antwortbezug) ? { antwortbezug: d.antwortbezug } : {}),
    ...(d.architektur === undefined ? {} : { architektur: readArchitecture(d.architektur) }),
    ...(d.roadmap === undefined ? {} : { roadmap: readRoadmap(d.roadmap) }),
    ...(d.abgleich === undefined ? {} : {
      abgleich: fachstand.find(code => code === d.abgleich) ?? 'unbekannt'
    }),
    ...(d.fachfragen === undefined ? {} : { fachfragen: fragen(d.fachfragen) }),
    projekt: text(d.projekt, 200), zeit,
    auftraege: auftraege?.map(a => ({
      ...(a.recheck ? { recheck: true, frei: false } : a.frei === undefined ? {} : { frei: a.frei }),
      ...(a.bezug === undefined ? {} : { bezug: a.bezug }),
      ...(a.auswahl === true ? { auswahl: true } : {}),
      titel: text(a.titel, 500), zustand: text(a.zustand, 50),
      besetzung: a.besetzung === null ? null : text(a.besetzung, 100)
    })) ?? null,
    erledigte: d.erledigte === null ? null : anzahl(d.erledigte),
    entscheidungen: entscheidungen?.map(e => text(e)) ?? null,
    budgets: budgets?.map(b => ({
      name: text(b.name, 100), aktiv: b.aktiv === null ? null : anzahl(b.aktiv),
      woche: messwert(b.woche), kurz: messwert(b.kurz), reserve: messwert(b.reserve),
      frei: messwert(b.frei), tragfaehig: messwert(b.tragfaehig),
      sperre: sperre(b.sperre),
      ...(b.sperre_en === undefined ? {} : { sperre_en: sperre(b.sperre_en) })
    })) ?? null,
    empfehlung: empfehlung(d.empfehlung),
    ...(d.empfehlung_en === undefined ? {} : { empfehlung_en: empfehlung(d.empfehlung_en) }),
    hinweise: hinweisliste(hinweise),
    ...(d.hinweise_en === undefined ? {} : { hinweise_en: hinweisliste(d.hinweise_en) })
  }
  pruefe(Buffer.byteLength(JSON.stringify(lage)) <= 128 * 1024)
  return lage
}

async function lesen(fokus: string): Promise<Antwort> {
  const hash = createHash('sha256').update(fokus, 'utf8').digest('hex')
  const basis = join(homedir(), '.orca-vorgehen')
  const ordner = join(basis, 'ansichten')
  for (const pfad of [basis, ordner]) pruefe((await lstat(pfad)).isDirectory())
  const pfad = join(ordner, hash + '.json')
  pruefe((await lstat(pfad)).isFile())
  const datei = await open(pfad, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
  try {
    const info = await datei.stat()
    pruefe(info.isFile() && info.nlink === 1 && info.size <= 1024 * 1024)
    const bytes = Buffer.alloc(info.size + 1)
    let n = 0
    while (n < bytes.length) {
      const { bytesRead } = await datei.read(bytes, n, bytes.length - n)
      if (!bytesRead) break
      n += bytesRead
    }
    pruefe(n === info.size)
    const daten = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, n)))
    if (daten.arbeitsbereich !== hash) return { status: 'fremd' }
    return { status: 'ok', fokus, lage: auszug(daten) }
  } finally {
    await datei.close()
  }
}

// Only inspect metadata. Project files alone do not prove a run or a binding.
async function ohneLage(orca: OrcaWorkerApi, fokus: string): Promise<Antwort> {
  const ort = await lokalerOrt(orca)
  if (!ort || ort.id !== fokus) return { status: 'fokus' }
  pruefe((await lstat(ort.pfad)).isDirectory())
  const ordner = join(await realpath(ort.pfad), 'koordination')
  try {
    pruefe((await lstat(ordner)).isDirectory())
    const info = await lstat(join(ordner, 'projekt.json'))
    pruefe(info.isFile() && info.nlink === 1)
    return { status: 'unterlagen', fokus }
  } catch (e) {
    if ((e as NodeJS.ErrnoException)?.code === 'ENOENT') return { status: 'fehlt' }
    throw e
  }
}

export default function activate(orca: OrcaWorkerApi) {
  einstieg(orca)
  wechsel(orca)
  runde(orca)
  prozess(orca)
  compact(orca)
  kontakt(orca)
  weiter(orca)
  selbst(orca)
  const fokus = async () => (await orca.host.call('workspace.readContext'))?.workspaceId
  orca.panels.handle('lage.lesen', async (eingabe, { signal }): Promise<Antwort> => {
    if (eingabe != null) return { status: 'fehler' }
    try {
      const id = await fokus()
      if (!id?.trim() || id === 'identity:' || signal.aborted) return { status: 'fokus' }
      const antwort = await lesen(id).catch(e => {
        if (e?.code === 'ENOENT' && !signal.aborted) return ohneLage(orca, id)
        throw e
      })
      if (signal.aborted || await fokus() !== id) return { status: 'fokus' }
      return antwort
    } catch { return { status: 'fehler' } }
  })
}
