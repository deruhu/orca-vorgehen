import type { OrcaWorkerApi } from 'orca/worker'
import { absichtsfehler, type Fachantwort, type Selbst, type Weiter } from './protokoll'
import { lokalerOrt, paketprobe } from './start'
import { helfer, type Ort } from './wechsel'

type Antwort = Weiter | { status: 'ready'; ref: string }
function lokal(ort: Ort, ref?: string, lesen = false, meldung?: string, antwort?: Fachantwort): Promise<Antwort> {
  if (meldung) return helfer(ort, 'weiter', meldung, false, '--meldung')
  return helfer(ort, 'weiter', ref, lesen, undefined, antwort)
}

export function weiter(orca: OrcaWorkerApi, probe = lokal) {
  const aktiv = new Map<string, Promise<void>>()
  orca.panels.handle('weiter.beleg', async ({ fokus, ref }, { signal }): Promise<Weiter> => {
    try {
      if (!/^[a-f0-9]{24}$/.test(ref) || !await paketprobe()) throw Error()
      const ort = await lokalerOrt(orca)
      if (!ort || ort.id !== fokus || signal.aborted) throw Error()
      const r = await probe(ort, ref, true)
      if (r.ref !== ref || signal.aborted || (await lokalerOrt(orca))?.id !== fokus ||
          (r.status !== 'queued' && r.status !== 'delivered')) throw Error()
      return { status: r.status, ref }
    } catch { return { status: 'unknown' } }
  })
  orca.panels.handle('weiter.stand', async ({ fokus, meldung, antwort }, { signal }): Promise<Weiter> => {
    if (antwort !== undefined && (!antwort || meldung !== undefined ||
        !gueltig(antwort.bezug) || typeof antwort.id !== 'string' || !/^[a-zA-Z][a-zA-Z0-9_-]{0,31}$/.test(antwort.id) ||
        typeof antwort.frage !== 'string' || !antwort.frage.trim() || [...antwort.frage].length > 500 ||
        typeof antwort.text !== 'string' || !antwort.text.trim() || absichtsfehler(antwort.text))) return { status: 'binding' }
    if (meldung !== undefined && !gueltig(meldung)) return { status: 'binding' }
    if (!fokus || typeof fokus !== 'string') return { status: 'binding' }
    // A saved choice needs its own notification even during a status request.
    // Wait for that sender to finish before opening the next receipt. The helper
    // verifies the choice again, so a superseded setting cannot start work.
    const vorher = aktiv.get(fokus)
    if (vorher && !meldung) return { status: 'busy' }
    let fertig!: () => void
    const endeVersand = new Promise<void>(resolve => { fertig = resolve })
    aktiv.set(fokus, endeVersand)
    let ref: string | undefined
    try {
      if (vorher) await vorher
      if (signal.aborted) return { status: 'unknown' }
      if (!await paketprobe()) return { status: 'package' }
      const ort = await lokalerOrt(orca)
      if (!ort || ort.id !== fokus || signal.aborted) return { status: 'binding' }
      let r = await probe(ort, undefined, false, meldung, antwort)
      if (r.status === 'ready') {
        if (!/^[a-f0-9]{24}$/.test(r.ref)) throw Error()
        const jetzt = await lokalerOrt(orca)
        if (jetzt?.id !== fokus || jetzt.pfad !== ort.pfad || signal.aborted) return { status: 'binding' }
        ref = r.ref
        r = await probe(ort, ref, false, undefined, antwort)
      }
      const ende = await lokalerOrt(orca)
      if (ende?.id !== fokus || ende.pfad !== ort.pfad || signal.aborted) return { status: 'unknown' }
      if (r.status === 'ready' || !['binding', 'version', 'package', 'busy', 'runtime', 'failed',
        'unknown', 'queued', 'delivered'].includes(r.status)) throw Error()
      if (r.ref !== undefined && (!/^[a-f0-9]{24}$/.test(r.ref) || (ref && r.ref !== ref))) throw Error()
      if (['delivered', 'queued'].includes(r.status) && !r.ref) throw Error()
      return { status: r.status, ...((ref || r.ref) ? { ref: ref || r.ref } : {}) }
    } catch { return ref ? { status: 'unknown', ref } : { status: 'binding' } }
    finally {
      if (aktiv.get(fokus) === endeVersand) aktiv.delete(fokus)
      fertig()
    }
  })
}

function gueltig(token: unknown): token is string {
  return typeof token === 'string' && /^[a-f0-9]{64}$/.test(token)
}

function schalter(ort: Ort, token?: string, aktiv?: boolean): Promise<Selbst> {
  return helfer(ort, 'weiter', token, false, token ? (aktiv ? '--ein' : '--aus') : '--modus')
}

export function selbst(orca: OrcaWorkerApi, probe = schalter) {
  async function pruefen(fokus: string, signal: AbortSignal, token?: string, aktiv?: boolean): Promise<Selbst> {
    try {
      if (!await paketprobe()) return { status: 'package' }
      const ort = await lokalerOrt(orca)
      if (!ort || ort.id !== fokus || signal.aborted) return { status: 'binding' }
      const r = await probe(ort, token, aktiv)
      const jetzt = await lokalerOrt(orca)
      if (signal.aborted || jetzt?.id !== fokus || jetzt.pfad !== ort.pfad) return { status: 'unknown' }
      if (r.status === 'ok') {
        if (typeof r.aktiv !== 'boolean' || !gueltig(r.token) ||
            (token && (r.aktiv !== aktiv || r.token === token))) throw Error()
        return { status: 'ok', aktiv: r.aktiv, token: r.token }
      }
      if (['busy', 'version', 'binding', 'changed', 'package', 'runtime'].includes(r.status))
        return { status: r.status }
    } catch { /* Storage or binding may have changed. Never infer the choice. */ }
    return { status: 'unknown' }
  }
  orca.panels.handle('selbst.stand', (d, ctx) => pruefen(d.fokus, ctx.signal))
  orca.panels.handle('selbst.setzen', async (d, ctx): Promise<Selbst> => {
    if (!gueltig(d.token) || typeof d.aktiv !== 'boolean') return { status: 'changed' }
    return pruefen(d.fokus, ctx.signal, d.token, d.aktiv)
  })
}
