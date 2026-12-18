import { execFile } from 'node:child_process'
import { lstat } from 'node:fs/promises'
import { delimiter, dirname, join, resolve } from 'node:path'
import { promisify } from 'node:util'

// The plugin host's agent.launch always requests a terminal. Use the
// desktop CLI for chat and for terminal prompts over the host limit.
type Ziel = { id: string; pfad: string }
type Antwort = {
  ok: boolean
  error?: { code?: string }
  result?: {
    worktree?: { id: string; identity?: { key?: string }; path: string; hostId: string }
    worktreeId?: string
    outcome?: { kind?: string; sessionId?: string; handle?: string }
    prompt?: { outcome?: string }
  }
}

export async function desktop() {
  const profil = process.env.ORCA_USER_DATA_PATH
  // A named environment "local" can be unresolved. An empty selector uses this Orca profile.
  if (process.env.ORCA_PAIRING_CODE || (process.env.ORCA_ENVIRONMENT?.trim() || 'local') !== 'local')
    throw Error()
  // Never look up a program via the project or a login shell.
  const app = dirname(process.execPath)
  const orte = process.platform === 'darwin'
    ? [...(app.endsWith('.app/Contents/MacOS') ? [resolve(app, '../Resources/bin')] : []),
        '/Applications/Orca.app/Contents/Resources/bin']
    : process.platform === 'linux' ? ['/opt/Orca/resources/bin'] : []
  const namen = process.platform === 'darwin' ? ['orca', 'orca-ide'] : ['orca-ide']
  const umgebung = { HOME: process.env.HOME, PATH: ['/usr/bin', '/bin', '/usr/sbin', '/sbin'].join(delimiter), LANG: process.env.LANG,
    XDG_CONFIG_HOME: process.env.XDG_CONFIG_HOME, ORCA_USER_DATA_PATH: profil, ORCA_ENVIRONMENT: '' }
  for (const ort of orte) for (const name of namen) {
    const cli = join(ort, name)
    if (!(await lstat(cli).catch(() => null))?.isFile()) continue
    return { cli, ort, umgebung }
  }
  throw Error()
}

async function befehl(args: string[], ms: number): Promise<Antwort> {
  const { cli, ort, umgebung } = await desktop()
  const optionen = { cwd: ort, env: umgebung, shell: false, timeout: ms, maxBuffer: 512 * 1024 } as const
  try {
    const { stdout } = await promisify(execFile)(cli, [...args, '--json'], optionen)
    return JSON.parse(stdout)
  } catch (e) {
    // Only a definite refusal means that no chat was created.
    const r = JSON.parse(String((e as { stdout?: string }).stdout || '{}'))
    if (r.ok === false && r.error?.code === 'agent_launch_surface_unavailable') return r
    throw Error()
  }
}

export async function chatVorbereiten(ort: Ziel, aufruf = befehl) {
  const selector = /^(identity:|folder:)/.test(ort.id) ? ort.id : 'id:' + ort.id
  const ziel = ['--worktree', selector]
  const probe = await aufruf(['worktree', 'show', ...ziel], 6000)
  const w = probe.result?.worktree
  const id = w?.identity?.key ? 'identity:' + w.identity.key : w?.id
  if (!probe.ok || !w?.id || w.hostId !== 'local' || id !== ort.id || w.path !== ort.pfad) throw Error()
  return async (agent: string, text: string, surface: 'chat' | 'terminal' = 'chat') => {
    const r = await aufruf(['agent', 'launch', ...ziel, '--agent', agent, '--surface', surface,
      '--focus', '--prompt', text], 16500)
    if (r.ok === false && r.error?.code === 'agent_launch_surface_unavailable')
      return { status: surface === 'chat' ? 'keinChat' as const : 'keinZiel' as const }
    const a = r.result
    if (!r.ok || a?.worktreeId !== w.id) throw Error()
    if (surface === 'chat' && a.outcome?.kind === 'structured' && a.outcome.sessionId?.trim() && a.prompt?.outcome === 'journaled')
      return { status: 'chat' as const }
    // A runtime can fall back to a terminal after the preflight.
    if (a.outcome?.kind === 'terminal' && a.outcome.handle?.trim())
      return { status: 'gestartet' as const, terminal: a.outcome.handle }
    throw Error()
  }
}
