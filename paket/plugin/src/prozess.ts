import type { OrcaWorkerApi } from 'orca/worker'
import { lokalerOrt, paketprobe } from './start'
import { helfer, type Ort } from './wechsel'
import { processResult, validToken, type ProcessResult } from './prozessdaten'

function lokal(ort: Ort, token?: string, aktiv?: boolean): Promise<unknown> {
  return helfer(ort, 'prozess', token, false, aktiv === undefined ? undefined : aktiv ? '--ein' : '--aus')
}

export function prozess(orca: OrcaWorkerApi, probe = lokal, paket = paketprobe) {
  const laufend = new Set<string>()
  const vorschau = new Map<string, { pfad: string; token: string; aktiv: boolean }>()
  async function pruefen(id: string, signal: AbortSignal, wahl?: { token: string; aktiv: boolean }): Promise<ProcessResult> {
    if (typeof id !== 'string' || !id.trim()) return { status: 'binding' }
    if (laufend.has(id)) return { status: 'busy' }
    const alt = vorschau.get(id)
    if (wahl && (!alt || alt.token !== wahl.token || alt.aktiv === wahl.aktiv)) return { status: 'changed' }
    vorschau.delete(id)
    laufend.add(id)
    try {
      if (!await paket()) return { status: 'package' }
      const ort = await lokalerOrt(orca)
      if (!ort || ort.id !== id || signal.aborted || (wahl && alt?.pfad !== ort.pfad)) return { status: 'binding' }
      const antwort = await probe(ort, wahl?.token, wahl?.aktiv)
      const jetzt = await lokalerOrt(orca)
      if (signal.aborted || jetzt?.id !== id || jetzt.pfad !== ort.pfad) return { status: 'unknown' }
      const r = processResult(antwort)
      if (r.status === 'ok') {
        if (wahl && (r.enabled !== wahl.aktiv || r.token === wahl.token)) return { status: 'unknown' }
        vorschau.set(id, { pfad: ort.pfad, token: r.token, aktiv: r.enabled })
      }
      return r
    } catch { return { status: 'unknown' } }
    finally { laufend.delete(id) }
  }
  orca.panels.handle('prozess.stand', (d, ctx) => pruefen(d?.fokus, ctx.signal))
  orca.panels.handle('prozess.setzen', async (d, ctx): Promise<ProcessResult> => {
    if (!validToken(d?.token) || typeof d.aktiv !== 'boolean') return { status: 'changed' }
    return pruefen(d.fokus, ctx.signal, d)
  })
}
