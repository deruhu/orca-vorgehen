import { timestamp, validToken } from './prozessdaten'

export const providers = ['claude', 'codex'] as const
const errors = ['binding', 'version', 'changed', 'conflict', 'busy', 'runtime', 'unknown', 'package'] as const
export type Provider = typeof providers[number]
type Mode = 'enable' | 'remove'
export type CompactChoice = { provider: Provider; mode: Mode; token: string }
export type CompactPreview = CompactChoice & {
  status: 'preview'
  project: string
  existing: boolean
  stale: boolean
  last: null | { time: number; trigger: 'manual' | 'auto'; phase: 'saved' | 'resumed' | 'missing' }
}
export type CompactResult = CompactPreview | { status: 'done'; provider: Provider; mode: Mode } |
  { status: typeof errors[number] }

declare module 'orca' {
  interface PluginRequests {
    'compact.plan': { input: { fokus: string; provider: Provider }; output: CompactResult }
    'compact.anwenden': { input: CompactChoice & { fokus: string }; output: CompactResult }
  }
}

// Match the request as well as the schema. Never display arbitrary helper output.
export function compactResult(value: unknown, provider: Provider, confirmed?: Mode): CompactResult {
  const unknown = { status: 'unknown' } as const
  if (!value || typeof value !== 'object' || Array.isArray(value)) return unknown
  const r = value as CompactResult
  const size = Object.keys(r).length
  if (r.status !== 'preview' && r.status !== 'done')
    return size === 1 && errors.includes(r.status) ? { status: r.status } : unknown
  if (r.provider !== provider || !providers.includes(provider) || (r.mode !== 'enable' && r.mode !== 'remove')) return unknown
  const { status, mode } = r
  if (status === 'done') return size === 3 && mode === confirmed ? { status, provider, mode } : unknown
  const { project, token, existing, stale, last } = r
  if (confirmed !== undefined || size !== 8 || typeof project !== 'string' || !/^[a-z][a-z0-9-]{0,47}$/.test(project) ||
      !validToken(token) || typeof existing !== 'boolean' || typeof stale !== 'boolean' || (stale && mode !== 'remove'))
    return unknown
  if (last !== null && (!last || typeof last !== 'object' || Array.isArray(last) || Object.keys(last).length !== 3 ||
      !timestamp(last.time) || (last.trigger !== 'manual' && last.trigger !== 'auto') ||
      (last.phase !== 'saved' && last.phase !== 'resumed' && last.phase !== 'missing'))) return unknown
  return { status, provider, mode, project, token, existing, stale, last }
}
