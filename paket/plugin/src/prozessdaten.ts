import { fachstand } from './protokoll'

export const errors = ['version', 'binding', 'disabled', 'busy', 'unknown', 'runtime', 'package', 'changed'] as const
const reports = ['missing', 'stale', 'invalid', 'reported'] as const
const issues = ['requirements', 'alignment', 'questions', 'roadmap', 'architecture', 'quality', 'tasks', 'review'] as const
const reasons = ['setup', 'switch', 'resume', 'change', 'hourly', 'check'] as const
const quality = ['pending', 'blocked', 'reported', 'unknown'] as const
const review = ['off', 'paused', 'active', 'unknown'] as const
const delivery = ['off', 'ready', 'pending', 'queued', 'sent', 'unknown', 'verified', 'partial', 'overdue'] as const

export type ProcessHealth = {
  status: 'ok'
  project: string
  run: string
  cause: typeof reasons[number] | null
  receipt: 'pending' | 'queued' | 'sent' | 'unknown' | null
  enabled: boolean
  token: string
  time: number
  reason: typeof reasons[number]
  requirements: typeof fachstand[number]
  roadmap: typeof reports[number]
  architecture: typeof reports[number]
  quality: typeof quality[number]
  questions: number | null
  waiting: number | null
  total: number | null
  review: typeof review[number]
  delivery: typeof delivery[number]
  ref: string | null
  since: number | null
  planTime: number | null
  modelTime: number | null
  issues: (typeof issues[number])[]
}
export type ProcessResult = ProcessHealth | { status: typeof errors[number] }

declare module 'orca' {
  interface PluginRequests {
    'prozess.stand': { input: { fokus: string }; output: ProcessResult }
    'prozess.setzen': { input: { fokus: string; token: string; aktiv: boolean }; output: ProcessResult }
  }
}

export function validToken(value: unknown): value is string {
  return typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
}

export function count(n: unknown): n is number {
  return typeof n === 'number' && Number.isSafeInteger(n) && n >= 0
}

export function timestamp(n: unknown) {
  return count(n) && Number.isFinite(new Date(n).getTime())
}

// The helper may return only the agreed codes, timestamps, counts and opaque identifiers.
export function processResult(value: unknown): ProcessResult {
  const unknown = { status: 'unknown' } as const
  if (!value || typeof value !== 'object' || Array.isArray(value)) return unknown
  const r = value as ProcessResult
  if (r.status !== 'ok') return errors.includes(r.status) && Object.keys(r).length === 1 ? { status: r.status } : unknown
  if (typeof r.project !== 'string' || !/^[a-z][a-z0-9-]{0,47}$/.test(r.project) ||
      typeof r.run !== 'string' || !/^[a-f0-9]{10}$/.test(r.run) ||
      !(r.cause === null || reasons.includes(r.cause)) ||
      !(r.receipt === null || typeof r.receipt === 'string' && ['pending', 'queued', 'sent', 'unknown'].includes(r.receipt)) ||
      typeof r.enabled !== 'boolean' || !validToken(r.token) || !timestamp(r.time) ||
      !reasons.includes(r.reason) || !fachstand.includes(r.requirements) ||
      !reports.includes(r.roadmap) || !reports.includes(r.architecture) || !quality.includes(r.quality) ||
      !review.includes(r.review) || !delivery.includes(r.delivery) ||
      ![r.questions, r.waiting, r.total].every(n => n === null || count(n)) ||
      (r.waiting !== null && r.total !== null && r.waiting > r.total) ||
      ![r.since, r.planTime, r.modelTime].every(n => n === null || timestamp(n)) ||
      !(r.ref === null || typeof r.ref === 'string' && /^[a-f0-9]{24}$/.test(r.ref)) ||
      !Array.isArray(r.issues) || r.issues.length > issues.length ||
      new Set(r.issues).size !== r.issues.length || !r.issues.every(i => issues.includes(i))) return unknown
  const { status, project, run, cause, receipt, enabled, token, time, reason, requirements, roadmap, architecture, quality: q,
    questions, waiting, total, review: round, delivery: handoff, ref, since, planTime, modelTime } = r
  const data = { status, project, run, cause, receipt, enabled, token, time, reason, requirements, roadmap, architecture, quality: q,
    questions, waiting, total, review: round, delivery: handoff, ref, since, planTime, modelTime, issues: r.issues }
  return Object.keys(data).length === Object.keys(r).length ? data : unknown
}
