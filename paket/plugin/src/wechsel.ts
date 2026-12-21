import { execFile } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { stat } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import type { OrcaWorkerApi } from 'orca/worker'
import { desktop } from './chat'
import { lokalerOrt, paketprobe } from './start'
import type { Fachantwort, Wechsel, Weckanlass } from './protokoll'

export type Ort = { id: string; pfad: string }
type Plan = Omit<Extract<Wechsel, { status: 'preview' }>, 'karte'> & { token: string }
type Antwort = Plan | Exclude<Wechsel, { status: 'preview' }>
const hash = (s: string) => createHash('sha256').update(s).digest('hex')

export async function helfer(ort: Ort, name: 'compact' | 'wechsel' | 'runde' | 'weiter' | 'prozess' | 'kontakt', token?: string, lesen = false,
  option?: '--claude' | '--codex' | '--modus' | '--ein' | '--aus' | '--meldung' | `--wecker-${Weckanlass}`, antwort?: Fachantwort) {
  const app = await desktop().catch(() => null)
  if (!app) return { status: 'runtime' }
  const helper = fileURLToPath(new URL('../../werkzeug/' + name + '.py', import.meta.url))
  const args = ['-I', '-B', '-X', 'utf8', helper, '--cli', app.cli, '--fokus', hash(ort.id)]
  if (antwort) args.push('--antwort')
  if (option) args.push(option, ...(token ? [token] : []))
  else if (token) args.push(lesen ? '--beleg' : '--freigabe', token)
  // Never run an interpreter, helper or shell selected by the workspace.
  for (const py of ['/opt/homebrew/bin/python3', '/usr/local/bin/python3', '/usr/bin/python3']) {
    if (!(await stat(py).catch(() => null))?.isFile()) continue
    const options = { cwd: ort.pfad, env: app.umgebung, shell: false, timeout: 50000, maxBuffer: 8192 } as const
    try {
      const child = promisify(execFile)(py, args, options)
      if (antwort && !token) {
        // Never put a reply in a shell command, argument vector or environment.
        child.child.stdin?.on('error', () => {}).end(JSON.stringify(antwort))
      }
      const { stdout } = await child
      return JSON.parse(stdout)
    } catch (e) {
      const err = e as { code?: number; stdout?: string }
      if (err.code === 2 && err.stdout) return JSON.parse(err.stdout)
      return { status: token ? 'unknown' : 'runtime' }
    }
  }
  return { status: 'runtime' }
}

function lokal(ort: Ort, token?: string): Promise<Antwort> {
  return helfer(ort, 'wechsel', token)
}

export function wechsel(orca: OrcaWorkerApi, probe = lokal) {
  const karten = new Map<string, { ort: Ort; plan: Plan; bis: number }>()
  const aktiv = new Set<string>()
  const version = /^\d+\.\d+\.\d+$/
  async function ausfuehren(id: string, signal: AbortSignal, karte?: string): Promise<Wechsel> {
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
      const r = await probe(ort, alt ? alt.plan.token : undefined)
      if (signal.aborted || (await lokalerOrt(orca))?.id !== id) return { status: 'unknown' }
      if (r.status === 'preview' && !alt) {
        const { mode, project, run, previous, target, download, token } = r
        if (!['upgrade', 'pin', 'recover', 'rollback'].includes(mode) || !version.test(previous) ||
          !version.test(target) || !/^[a-z][a-z0-9-]{0,47}$/.test(project) || !run ||
          typeof download !== 'boolean' || !/^[a-f0-9]{64}$/.test(token)) throw Error()
        const key = randomUUID()
        for (const [k, v] of karten) if (v.ort.id === id || v.bis < Date.now()) karten.delete(k)
        karten.set(key, { ort, plan: r, bis: Date.now() + 300000 })
        return { status: 'preview', mode, project, run: hash(run).slice(0, 10), previous, target, download, karte: key }
      }
      if (r.status === 'done' && alt && r.target === alt.plan.target) return { status: 'done', target: r.target }
      if (r.status !== 'preview' && r.status !== 'done') return { status: r.status }
      return { status: 'unknown' }
    } catch { return { status: alt ? 'unknown' : 'binding' } }
    finally { aktiv.delete(id) }
  }
  orca.panels.handle('wechsel.plan', (d, ctx) => ausfuehren(d.fokus, ctx.signal))
  orca.panels.handle('wechsel.anwenden', (d, ctx) => ausfuehren(d.fokus, ctx.signal, d.karte || ''))
}
