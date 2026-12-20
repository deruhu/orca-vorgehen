import { count, errors, timestamp, validToken } from './prozessdaten'

const states = ['off', 'waiting', 'ok', 'error'] as const
export type Channel = {
  kind: 'signal' | 'gitlab'
  target: string
  enabled: boolean
  token: string
  checked: number | null
  health: typeof states[number]
  pending: number
  accepted: number
  replied: number
  uncertain: number
  details: boolean
}
export type Contacts = {
  status: 'ok'
  project: string
  run: string
  channels: Channel[]
}
export type ContactResult = Contacts | { status: typeof errors[number] }

declare module 'orca' {
  interface PluginRequests {
    'kontakt.stand': { input: { fokus: string }; output: ContactResult }
    'kontakt.setzen': { input: { fokus: string; token: string; aktiv: boolean }; output: ContactResult }
  }
}

function validChannel(c: Channel) {
  return c && typeof c === 'object' && !Array.isArray(c) && Object.keys(c).length === 11 &&
    (c.kind === 'signal' || c.kind === 'gitlab') &&
    typeof c.target === 'string' && c.target === c.target.trim() && Array.from(c.target).length <= 180 &&
    !/[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}]/u.test(c.target) &&
    typeof c.enabled === 'boolean' && typeof c.details === 'boolean' &&
    (c.target ? validToken(c.token) : c.token === '' && !c.enabled) &&
    (c.checked === null || timestamp(c.checked)) && states.includes(c.health) &&
    [c.pending, c.accepted, c.replied, c.uncertain].every(count)
}

// Reject the entire snapshot if either channel carries unexpected fields or ambiguous choices.
export function contactResult(value: unknown): ContactResult {
  const unknown = { status: 'unknown' } as const
  if (!value || typeof value !== 'object' || Array.isArray(value)) return unknown
  const r = value as ContactResult
  if (r.status !== 'ok') return errors.includes(r.status) && Object.keys(r).length === 1 ? { status: r.status } : unknown
  if (Object.keys(r).length !== 4 || typeof r.project !== 'string' || !/^[a-z][a-z0-9-]{0,47}$/.test(r.project) ||
      typeof r.run !== 'string' || !/^[a-f0-9]{10}$/.test(r.run) ||
      !Array.isArray(r.channels) || r.channels.length !== 2) return unknown
  const [a, b] = r.channels
  if (!validChannel(a) || !validChannel(b) || a.kind === b.kind || (a.token && a.token === b.token)) return unknown
  return r
}
