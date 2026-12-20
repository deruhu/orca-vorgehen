import { randomUUID } from 'node:crypto'
import type { OrcaWorkerApi } from 'orca/worker'
import { lokalerOrt, paketprobe } from './start'
import { helfer, type Ort } from './wechsel'
import { timestamp, validToken } from './prozessdaten'
import { weckanlaesse, weckerGueltig, type Runde, type Stundenstand, type Weckanlass } from './protokoll'

type Vorschau = Pick<Stundenstand, 'project' | 'run' | 'mode'> & { token: string; selected?: Weckanlass[] }
type Antwort = Exclude<Runde, { status: 'preview' }> | (Stundenstand & { status: 'preview'; token: string })
function lokal(ort: Ort, token?: string, option?: `--wecker-${Weckanlass}`): Promise<Antwort> {
  return helfer(ort, 'runde', token, false, option)
}

function bestaetigt(alt: Vorschau, neu: Stundenstand, code: Weckanlass) {
  const vorher = alt.selected
  const nachher = neu.watch?.selected
  return neu.project === alt.project && neu.run === alt.run && neu.mode === 'pause' && vorher && nachher &&
    weckanlaesse.every(c => nachher.includes(c) === (c === code ? !vorher.includes(c) : vorher.includes(c)))
}

export function runde(orca: OrcaWorkerApi, probe = lokal, paket = paketprobe) {
  const karten = new Map<string, { ort: Ort; plan: Vorschau; bis: number }>()
  const aktiv = new Set<string>()
  async function plan(id: string, signal: AbortSignal, karte?: string, code?: Weckanlass): Promise<Runde> {
    const alt = karte && karten.get(karte)
    if (karte) karten.delete(karte)
    if (typeof id !== 'string' || !id.trim() || (karte !== undefined && (!alt || alt.bis <= Date.now())) ||
        (code !== undefined && (!alt || alt.plan.mode !== 'pause' || !alt.plan.selected)))
      return { status: 'changed' }
    if (aktiv.has(id)) return { status: 'busy' }
    for (const [k, v] of karten) if (v.ort.id === id || v.bis <= Date.now()) karten.delete(k)
    aktiv.add(id)
    try {
      if (!await paket()) return { status: 'package' }
      const ort = await lokalerOrt(orca)
      if (!ort || ort.id !== id || signal.aborted || (alt && (alt.ort.id !== id || alt.ort.pfad !== ort.pfad)))
        return { status: 'binding' }
      const r = await probe(ort, alt ? alt.plan.token : undefined, code ? `--wecker-${code}` : undefined)
      const aktuell = await lokalerOrt(orca)
      if (signal.aborted || aktuell?.id !== id || aktuell.pfad !== ort.pfad) return { status: 'unknown' }
      if (r.status !== 'preview' && r.status !== 'done') {
        if (!['binding', 'version', 'busy', 'schedule', 'failed', 'changed', 'download', 'package',
          'unknown', 'current', 'runtime', 'overlap', 'foreign'].includes(r.status)) throw Error()
        return { status: r.status }
      }
      const { project, run, mode, time, next, sent, report, attempt, watch } = r
      if (!['enable', 'resume', 'pause'].includes(mode) || typeof project !== 'string' || !/^[a-z][a-z0-9-]{0,47}$/.test(project) ||
          typeof run !== 'string' || !/^[a-f0-9]{10}$/.test(run) || !timestamp(time) ||
          ![next, sent].every(n => n === null || timestamp(n)) ||
          (attempt !== null && (!timestamp(attempt.time) || typeof attempt.ref !== 'string' ||
            !['sent', 'queued', 'unknown'].includes(attempt.status))) ||
          (report !== null && (!timestamp(report.time) || typeof report.ref !== 'string' ||
            typeof report.text !== 'string' || [...report.text].length > 500)) ||
          (watch !== undefined && !weckerGueltig(watch))) throw Error()
      const fields = { project, run, mode, time, next, sent, report, attempt, ...(watch && { watch }) }
      if (r.status === 'done' && alt) {
        if (code && !bestaetigt(alt.plan, r, code)) return { status: 'unknown' }
        return { ...fields, status: 'done' }
      }
      if (r.status !== 'preview' || alt || !validToken(r.token)) throw Error()
      const key = randomUUID()
      const plan = { project, run, mode, token: r.token, selected: watch?.selected.slice() }
      karten.set(key, { ort, plan, bis: Date.now() + 300000 })
      return { ...fields, status: 'preview', karte: key }
    } catch { return { status: alt ? 'unknown' : 'binding' } }
    finally { aktiv.delete(id) }
  }
  orca.panels.handle('runde.plan', (d, ctx) => plan(d?.fokus, ctx.signal))
  orca.panels.handle('runde.anwenden', async (d, ctx): Promise<Runde> => {
    if (typeof d?.karte !== 'string' || Object.keys(d).length !== 2) return { status: 'changed' }
    return plan(d.fokus, ctx.signal, d.karte)
  })
  orca.panels.handle('runde.wecker', async (d, ctx): Promise<Runde> => {
    if (typeof d?.karte !== 'string' || Object.keys(d).length !== 3 || !weckanlaesse.includes(d.code))
      return { status: 'changed' }
    return plan(d.fokus, ctx.signal, d.karte, d.code)
  })
}
