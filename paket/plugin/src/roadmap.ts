type Check = { build: string; ok: boolean; ref: string }
export type Build = {
  id: string; test?: Check; review?: Check; validation?: Check
  blocker?: string; note?: string; fix?: string; saved?: string; accepted?: string
}
export type MVP = { n: number; title: string; gate: boolean; builds: Build[] }
type Goal = { id: string; title: string; parts: { mvp: number; result: string }[]; gap?: string }
export type Roadmap = {
  proofs?: Record<string, string[]>
  reported: number
  plan: { revision: number; goals: Goal[]; mvps: MVP[]; now: string | null; next: string | null }
}

function ensure(ok: unknown): asserts ok {
  if (!ok) throw Error()
}
function line(v: unknown) {
  ensure(typeof v === 'string' && v.trim() && [...v].length <= 300 &&
    !/[\u0000-\u001f\u007f-\u009f\u061c\u200e\u200f\u2028-\u202e\u2066-\u2069\ud800-\udfff]/u.test(v))
  return v
}
function list(v: unknown): Record<string, unknown>[] {
  ensure(Array.isArray(v) && v.length <= 300)
  return v
}

export function complete(m: MVP) {
  const b = m.builds.at(-1)
  return !!(b?.saved && !b.blocker && b.test?.ok && b.review?.ok && b.validation?.ok && (!m.gate || b.accepted))
}

function attempt(row: Record<string, unknown>, i: number): Build {
  const b: Build = { id: line(row.id) }
  for (const key of ['blocker', 'note', 'fix', 'saved', 'accepted'] as const) {
    if (row[key] !== undefined) b[key] = line(row[key])
  }
  ensure(!!b.fix === (i > 0))
  let passed = true
  for (const key of ['test', 'review', 'validation'] as const) {
    if (row[key] === undefined) { passed = false; continue }
    const { build, ok, ref } = row[key] as Check
    ensure(build === b.id && passed && typeof ok === 'boolean' && (ok || b.blocker))
    b[key] = { build, ok, ref: line(ref) }
    passed = ok
  }
  ensure((!b.saved || (passed && !b.blocker)) && (!b.accepted || b.saved))
  return b
}

// Validate and project only the documented fields. Never trust a supplied completion count.
export function readRoadmap(input: unknown): Roadmap | null {
  if (input === null) return null
  const { reported, plan } = input as Roadmap
  const { revision, now, next } = plan
  ensure(Number.isSafeInteger(reported) && reported > 0 && reported < 8640000000000000)
  ensure(Number.isSafeInteger(revision) && revision > 0)
  const versions = new Set<string>(), ids = new Set<string>(), numbers = new Set<number>()
  let last = 0, active = false
  const mvps = list(plan.mvps).map(row => {
    const { n, gate } = row
    ensure(typeof n === 'number' && Number.isInteger(n) && last < n && n <= 999999 && typeof gate === 'boolean')
    last = n
    numbers.add(n)
    const builds = list(row.builds).map(attempt)
    ensure(!active || !builds.length)
    for (const [i, b] of builds.entries()) {
      ensure(!versions.has(b.id) && (!b.saved || i === builds.length - 1))
      versions.add(b.id)
    }
    const m = { n, gate, title: line(row.title), builds }
    active ||= !complete(m)
    return m
  })
  const mapped = new Set<number>()
  const goals = list(plan.goals).map(row => {
    const id = line(row.id)
    ensure(/^[a-zA-Z][a-zA-Z0-9_-]{0,31}$/.test(id) && !ids.has(id))
    ids.add(id)
    let prev = 0
    const parts = list(row.parts).map(({ mvp, result }) => {
      ensure(typeof mvp === 'number' && numbers.has(mvp) && prev < mvp)
      prev = mvp
      mapped.add(mvp)
      return { mvp, result: line(result) }
    })
    return { id, title: line(row.title), parts, ...(row.gap === undefined ? {} : { gap: line(row.gap) }) }
  })
  ensure(mapped.size === numbers.size)
  const { proofs } = input as Roadmap
  if (proofs !== undefined) {
    ensure(proofs && typeof proofs === 'object' && !Array.isArray(proofs))
    const builds = new Map(mvps.flatMap(m => m.builds.map(b => [b.id, b] as const)))
    for (const [id, evidence] of Object.entries(proofs)) {
      const b = builds.get(id)
      ensure(b && Array.isArray(evidence) && evidence.length && evidence.length <= 5)
      const steps = ['test', 'review', 'validation', 'saved', 'accepted'] as const
      const refs = new Set<string>()
      for (const [i, k] of evidence.entries()) {
        const key = steps[i], entry = b[key]
        ensure(key === k && entry)
        if (key !== 'saved') {
          const ref = (typeof entry === 'string' ? entry : entry.ref).trim().toLowerCase()
          ensure(!refs.has(ref))
          refs.add(ref)
        }
      }
    }
  }
  return { ...(proofs ? { proofs } : {}), reported, plan: { revision, mvps, goals, now: now === null ? null : line(now), next: next === null ? null : line(next) } }
}

export function verified(r: Roadmap | null | undefined, b: Build | undefined, step: string) {
  return !!(b && r?.proofs && Object.hasOwn(r.proofs, b.id) && r.proofs[b.id].includes(step))
}

export function progress(r: Roadmap) {
  const { plan } = r
  const done = new Map(plan.mvps.filter(m => complete(m) &&
    verified(r, m.builds.at(-1), m.gate ? 'accepted' : 'saved')).map(m => [m.n, m.builds.at(-1)!.id]))
  const [current, next] = plan.mvps.filter(m => !done.has(m.n))
  const goals = plan.goals.map(g => {
    const count = g.parts.filter(p => done.has(p.mvp)).length
    return { ...g, state: !count ? 'open' as const : g.gap || count < g.parts.length ? 'partial' as const : 'met' as const }
  })
  return { current, next, goals, done, met: goals.filter(g => g.state === 'met').length }
}
