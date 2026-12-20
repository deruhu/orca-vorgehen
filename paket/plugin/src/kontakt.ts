import type { OrcaWorkerApi } from 'orca/worker'
import { lokalerOrt, paketprobe } from './start'
import { helfer, type Ort } from './wechsel'
import { validToken } from './prozessdaten'
import { contactResult, type ContactResult, type Contacts } from './kontaktdaten'

function lokal(ort: Ort, token?: string, aktiv?: boolean): Promise<unknown> {
  return token ? helfer(ort, 'kontakt', token, false, aktiv ? '--ein' : '--aus') : helfer(ort, 'kontakt')
}

export function kontakt(orca: OrcaWorkerApi, probe = lokal, paket = paketprobe) {
  const laufend = new Set<string>()
  const vorschau = new Map<string, { pfad: string; stand: Contacts }>()
  async function pruefen(id: string, signal: AbortSignal, wahl?: { token: string; aktiv: boolean }): Promise<ContactResult> {
    if (typeof id !== 'string' || !id.trim()) return { status: 'binding' }
    if (laufend.has(id)) return { status: 'busy' }
    const alt = vorschau.get(id)
    const kanal = alt?.stand.channels.find(c => c.token === wahl?.token)
    if (wahl && (!kanal || kanal.enabled === wahl.aktiv)) return { status: 'changed' }
    vorschau.delete(id)
    laufend.add(id)
    try {
      if (!await paket()) return { status: 'package' }
      const ort = await lokalerOrt(orca)
      if (!ort || ort.id !== id || signal.aborted || (wahl && alt?.pfad !== ort.pfad)) return { status: 'binding' }
      const antwort = await probe(ort, wahl?.token, wahl?.aktiv)
      const jetzt = await lokalerOrt(orca)
      if (signal.aborted || jetzt?.id !== id || jetzt.pfad !== ort.pfad) return { status: 'unknown' }
      const r = contactResult(antwort)
      if (r.status === 'ok') {
        if (wahl && kanal) {
          const neu = r.channels.find(c => c.kind === kanal.kind)
          if (r.project !== alt?.stand.project || r.run !== alt.stand.run || !neu ||
              neu.enabled !== wahl.aktiv || neu.token === kanal.token ||
              (wahl.aktiv && (neu.target !== kanal.target || neu.details !== kanal.details))) return { status: 'unknown' }
        }
        vorschau.set(id, { pfad: ort.pfad, stand: r })
      }
      return r
    } catch { return { status: 'unknown' } }
    finally { laufend.delete(id) }
  }
  orca.panels.handle('kontakt.stand', (d, ctx) => pruefen(d?.fokus, ctx.signal))
  orca.panels.handle('kontakt.setzen', async (d, ctx): Promise<ContactResult> => {
    if (!validToken(d?.token) || typeof d.aktiv !== 'boolean') return { status: 'changed' }
    return pruefen(d.fokus, ctx.signal, d)
  })
}
