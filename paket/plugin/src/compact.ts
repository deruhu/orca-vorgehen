import type { OrcaWorkerApi } from 'orca/worker'
import { compactResult, providers, type CompactChoice, type CompactResult, type Provider } from './compactdaten'
import { validToken } from './prozessdaten'
import { lokalerOrt, paketprobe } from './start'
import { helfer, type Ort } from './wechsel'

function lokal(ort: Ort, provider: Provider, token?: string): Promise<unknown> {
  return helfer(ort, 'compact', token, false, provider === 'claude' ? '--claude' : '--codex')
}

export function compact(orca: OrcaWorkerApi, probe = lokal, paket = paketprobe) {
  const laufend = new Set<string>()
  const vorschau = new Map<string, CompactChoice & { pfad: string }>()
  async function pruefen(id: string, provider: Provider, signal: AbortSignal, wahl?: CompactChoice): Promise<CompactResult> {
    if (typeof id !== 'string' || !id.trim()) return { status: 'binding' }
    if (!providers.includes(provider)) return { status: 'changed' }
    if (laufend.has(id)) return { status: 'busy' }
    const alt = vorschau.get(id)
    if (wahl && (!alt || alt.provider !== provider || alt.mode !== wahl.mode || alt.token !== wahl.token))
      return { status: 'changed' }
    vorschau.delete(id)
    laufend.add(id)
    try {
      if (!await paket()) return { status: 'package' }
      const ort = await lokalerOrt(orca)
      if (!ort || ort.id !== id || signal.aborted || (wahl && alt?.pfad !== ort.pfad)) return { status: 'binding' }
      const antwort = await probe(ort, provider, wahl?.token)
      const jetzt = await lokalerOrt(orca)
      if (signal.aborted || jetzt?.id !== id || jetzt.pfad !== ort.pfad) return { status: 'unknown' }
      const r = compactResult(antwort, provider, wahl?.mode)
      if (r.status === 'preview') vorschau.set(id, { pfad: ort.pfad, provider, token: r.token, mode: r.mode })
      return r
    } catch { return { status: 'unknown' } }
    finally { laufend.delete(id) }
  }
  orca.panels.handle('compact.plan', async (d, ctx): Promise<CompactResult> => {
    if (!d || Array.isArray(d) || Object.keys(d).length !== 2) return { status: 'changed' }
    return pruefen(d.fokus, d.provider, ctx.signal)
  })
  orca.panels.handle('compact.anwenden', async (d, ctx): Promise<CompactResult> => {
    if (!validToken(d?.token) || Array.isArray(d) || Object.keys(d).length !== 4 ||
        (d.mode !== 'enable' && d.mode !== 'remove')) return { status: 'changed' }
    const { fokus, provider, mode, token } = d
    return pruefen(fokus, provider, ctx.signal, { provider, mode, token })
  })
}
