import { randomUUID } from 'node:crypto'
import type { OrcaWorkerApi } from 'orca/worker'
import { lokalerOrt, paketprobe } from './start'
import { helfer, type Ort } from './wechsel'
import type { Runde, Stundenstand } from './protokoll'

type Antwort = Exclude<Runde, { status: 'preview' }> | (Stundenstand & { status: 'preview'; token: string })
function lokal(ort: Ort, token?: string): Promise<Antwort> {
  return helfer(ort, 'runde', token)
}

export function runde(orca: OrcaWorkerApi, probe = lokal) {
  const karten = new Map<string, { ort: Ort; token: string; bis: number }>()
  const aktiv = new Set<string>()
  async function plan(id: string, signal: AbortSignal, karte?: string): Promise<Runde> {
    const alt = karte && karten.get(karte)
    if (karte) karten.delete(karte)
    if (!id || typeof id !== 'string' || (karte !== undefined && (!alt || alt.bis < Date.now())))
      return { status: 'changed' }
    if (aktiv.has(id)) return { status: 'busy' }
    aktiv.add(id)
    try {
      if (!await paketprobe()) return { status: 'package' }
      const ort = await lokalerOrt(orca)
      if (!ort || ort.id !== id || signal.aborted || (alt && (alt.ort.id !== id || alt.ort.pfad !== ort.pfad)))
        return { status: 'binding' }
      const r = await probe(ort, alt ? alt.token : undefined)
      const aktuell = await lokalerOrt(orca)
      if (signal.aborted || aktuell?.id !== id || aktuell.pfad !== ort.pfad) return { status: 'unknown' }
      if (r.status !== 'preview' && r.status !== 'done') return { status: r.status }
      const { project, run, mode, time, next, sent, report, attempt } = r
      if (!['enable', 'resume', 'pause'].includes(mode) || !/^[a-z][a-z0-9-]{0,47}$/.test(project) ||
          !/^[a-f0-9]{10}$/.test(run) || !Number.isSafeInteger(time) ||
          (attempt && !['sent', 'queued', 'unknown'].includes(attempt.status)) ||
          (report && (typeof report.text !== 'string' || [...report.text].length > 500))) throw Error()
      const fields = { project, run, mode, time, next, sent, report, attempt }
      if (r.status === 'done' && alt) return { ...fields, status: 'done' }
      if (r.status !== 'preview' || alt || !/^[a-f0-9]{64}$/.test(r.token)) throw Error()
      const key = randomUUID()
      for (const [k, v] of karten) if (v.ort.id === id || v.bis < Date.now()) karten.delete(k)
      karten.set(key, { ort, token: r.token, bis: Date.now() + 300000 })
      return { ...fields, status: 'preview', karte: key }
    } catch { return { status: alt ? 'unknown' : 'binding' } }
    finally { aktiv.delete(id) }
  }
  orca.panels.handle('runde.plan', (d, ctx) => plan(d.fokus, ctx.signal))
  orca.panels.handle('runde.anwenden', (d, ctx) => plan(d.fokus, ctx.signal, d.karte || ''))
}
