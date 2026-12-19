import type { OrcaWorkerApi } from 'orca/worker'
import type { Weiter } from './protokoll'
import { lokalerOrt, paketprobe } from './start'
import { helfer, type Ort } from './wechsel'

type Antwort = Weiter | { status: 'ready'; ref: string }
function lokal(ort: Ort, ref?: string, lesen = false): Promise<Antwort> {
  return helfer(ort, 'weiter', ref, lesen)
}

export function weiter(orca: OrcaWorkerApi, probe = lokal) {
  const aktiv = new Set<string>()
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
  orca.panels.handle('weiter.stand', async ({ fokus }, { signal }): Promise<Weiter> => {
    if (!fokus || typeof fokus !== 'string') return { status: 'binding' }
    if (aktiv.has(fokus)) return { status: 'busy' }
    aktiv.add(fokus)
    let ref: string | undefined
    try {
      if (!await paketprobe()) return { status: 'package' }
      const ort = await lokalerOrt(orca)
      if (!ort || ort.id !== fokus || signal.aborted) return { status: 'binding' }
      let r = await probe(ort)
      if (r.status === 'ready') {
        if (!/^[a-f0-9]{24}$/.test(r.ref)) throw Error()
        const jetzt = await lokalerOrt(orca)
        if (jetzt?.id !== fokus || jetzt.pfad !== ort.pfad || signal.aborted) return { status: 'binding' }
        ref = r.ref
        r = await probe(ort, ref)
      }
      const ende = await lokalerOrt(orca)
      if (ende?.id !== fokus || ende.pfad !== ort.pfad || signal.aborted) return { status: 'unknown' }
      if (r.status === 'ready' || !['binding', 'version', 'package', 'busy', 'runtime', 'failed',
        'unknown', 'queued', 'delivered'].includes(r.status)) throw Error()
      if (r.ref !== undefined && (!/^[a-f0-9]{24}$/.test(r.ref) || (ref && r.ref !== ref))) throw Error()
      if (['delivered', 'queued'].includes(r.status) && !r.ref) throw Error()
      return { status: r.status, ...((ref || r.ref) ? { ref: ref || r.ref } : {}) }
    } catch { return ref ? { status: 'unknown', ref } : { status: 'binding' } }
    finally { aktiv.delete(fokus) }
  })
}
