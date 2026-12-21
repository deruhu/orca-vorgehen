import type { Auftrag, Lage } from './protokoll'
import { progress } from './roadmap'

export type Node = {
  id: string; function: string; logic: string; technology: string
  requirement: string; interface: string; needs: string[]; goals: string[]; tasks: string[]
}
export type Decision = {
  id: string; question: string; reason: string; recommendation: string
  owner: string; next: string; blocks: string[]
}
export type Component = { id: string; name: string; members: string[] }
export type Architecture = {
  reported: number
  model: { revision: number; roadmapRevision: number; nodes: Node[]; decisions: Decision[]; components?: Component[] }
}

function ensure(ok: unknown): asserts ok {
  if (!ok) throw Error()
}
function exact(value: object, fields: string[]) {
  ensure(value && !Array.isArray(value) && Object.keys(value).length === fields.length &&
    fields.every(k => Object.hasOwn(value, k)))
}
function line(v: string, question = false) {
  ensure(typeof v === 'string' && v.trim() && [...v].length <= (question ? 500 : 300) &&
    !/[\u0000-\u001f\u007f-\u009f\u2028-\u202e\u2066-\u2069\ud800-\udfff]/u.test(v) &&
    (question || !/[\u061c\u200e\u200f]/u.test(v)))
}
const id = /^[a-zA-Z][a-zA-Z0-9_-]{0,31}$/
function unique(values: string[], pattern = id) {
  ensure(Array.isArray(values) && values.length <= 60 && new Set(values).size === values.length)
  for (const v of values) ensure(typeof v === 'string' && pattern.test(v))
}

// Each layer depends only on earlier layers. A missing edge or cycle leaves no next layer.
function layers(nodes: Node[]) {
  const depths = new Map<string, number>()
  const parents = new Map<string, Set<string>>()
  let depth = 0
  while (depths.size < nodes.length) {
    const ready = nodes.filter(n => !depths.has(n.id) && n.needs.every(k => depths.has(k)))
    ensure(ready.length)
    for (const n of ready) {
      depths.set(n.id, depth)
      parents.set(n.id, new Set(n.needs.flatMap(k => [k, ...parents.get(k)!])))
    }
    depth++
  }
  return { depths, parents }
}

export function readArchitecture(input: unknown): Architecture | null {
  if (input === null) return null
  const a = input as Architecture
  exact(a, ['reported', 'model'])
  ensure(Number.isSafeInteger(a.reported) && a.reported > 0 && a.reported < 8640000000000000)
  exact(a.model, ['revision', 'roadmapRevision', 'nodes', 'decisions',
    ...(a.model.components === undefined ? [] : ['components'])])
  const { revision, roadmapRevision, nodes, decisions } = a.model
  ensure(Number.isSafeInteger(revision) && revision > 0 && revision < Number.MAX_SAFE_INTEGER)
  ensure(Number.isSafeInteger(roadmapRevision) && roadmapRevision >= 0 && roadmapRevision < Number.MAX_SAFE_INTEGER)
  ensure(Array.isArray(nodes) && nodes.length && nodes.length <= 60 && Array.isArray(decisions) && decisions.length <= 40)
  unique(nodes.map(n => n.id))
  unique(decisions.map(d => d.id))
  const tasks = new Set<string>()
  for (const n of nodes) {
    exact(n, ['id', 'function', 'logic', 'technology', 'requirement', 'interface', 'needs', 'goals', 'tasks'])
    for (const s of [n.function, n.logic, n.technology, n.requirement, n.interface]) line(s)
    unique(n.needs)
    unique(n.goals)
    unique(n.tasks, /^[a-f0-9]{10}$/)
    for (const task of n.tasks) {
      ensure(!tasks.has(task))
      tasks.add(task)
    }
  }
  const { depths } = layers(nodes)
  const { components = [] } = a.model
  ensure(Array.isArray(components))
  unique(components.map(c => c.id))
  const assigned = new Set<string>()
  for (const c of components) {
    exact(c, ['id', 'name', 'members'])
    line(c.name)
    unique(c.members)
    ensure(!depths.has(c.id) && c.members.length)
    for (const k of c.members) {
      ensure(depths.has(k) && !assigned.has(k))
      assigned.add(k)
    }
  }
  for (const d of decisions) {
    exact(d, ['id', 'question', 'reason', 'recommendation', 'owner', 'next', 'blocks'])
    line(d.question, true)
    for (const s of [d.reason, d.recommendation, d.owner, d.next]) line(s)
    unique(d.blocks)
    ensure(d.blocks.length && d.blocks.every(k => depths.has(k)))
  }
  return a
}

export function architectureState(lage: Lage, stale: boolean) {
  const { architektur, fachfragen, roadmap, auftraege } = lage
  const model = architektur?.model
  const nodes = model?.nodes ?? []
  const { depths, parents } = layers(nodes)
  const outdated = !!model && model.roadmapRevision !== (roadmap?.plan.revision ?? 0)
  const historical = stale || outdated || (architektur?.reported ?? 0) > Date.now() || (roadmap?.reported ?? 0) > Date.now()
  const questions = (fachfragen?.offen ?? []).map(q => {
    const decision = model?.decisions.find(d => d.id === q.id)
    return { ...q, decision, changed: !!decision && decision.question !== q.frage }
  })
  const unclear = !model || !fachfragen || questions.some(q => !q.decision)
  const coverage = roadmap ? progress(roadmap) : undefined
  const goals = coverage?.goals ?? []
  const goalMap = new Map(goals.map(g => [g.id, g]))
  const mapped = new Set(nodes.flatMap(n => n.goals))
  const covered = goals.filter(g => mapped.has(g.id))
  const tasks = new Map<string, Auftrag | null>()
  for (const a of auftraege ?? []) {
    if (a.bezug) tasks.set(a.bezug, tasks.has(a.bezug) ? null : a)
  }
  const parts = nodes.map(node => {
    const affects = nodes.filter(n => parents.get(n.id)!.has(node.id))
    const decisions = (model?.decisions ?? []).filter(d =>
      d.blocks.some(k => k === node.id || parents.get(node.id)!.has(k)))
    const waiting = decisions.filter(d => questions.some(q => q.decision === d))
    const linked = node.goals.map(k => goalMap.get(k))
    const met = linked.filter(g => g?.state === 'met').length
    const state = historical || !linked.length || linked.some(g => !g) ? 'unknown' as const
      : met === linked.length ? 'met' as const
      : linked.some(g => g?.state !== 'open') ? 'partial' as const : 'open' as const
    const current = coverage?.current
    const build = current && linked.some(g => g?.parts.some(p => p.mvp === current.n))
      ? current.builds.at(-1) : undefined
    return { node, depth: depths.get(node.id)!, affects, decisions, waiting, linked, met, state, build }
  }).sort((a, b) => a.depth - b.depth)
  const work = (auftraege ?? []).map(task => {
    const part = task.bezug && tasks.get(task.bezug) === task
      ? parts.find(p => p.node.tasks.includes(task.bezug!)) : undefined
    const status = historical || !part || task.recheck ? 'unknown' as const : part.waiting.length ? 'waiting' as const
      : unclear ? 'unknown' as const : 'independent' as const
    return { task, part, status }
  })
  return { historical, outdated, unclear, parts, questions, tasks, work, mapped, covered, done: coverage?.done }
}

export type ArchitectureState = ReturnType<typeof architectureState>

// Project direct dependencies onto the boundary of each component. A pair
// of groups may depend on one another even when the detail graph is a DAG.
export function componentMap(groups: Component[], s: ArchitectureState) {
  const owner = new Map(groups.flatMap(g => g.members.map(k => [k, g.id] as const)))
  const root = (k: string) => owner.get(k) ?? k
  const nodes = [...groups, ...s.parts.filter(p => !owner.has(p.node.id)).map(({ node }) =>
    ({ id: node.id, name: node.logic, members: [node.id] }))]
  const blocks = nodes.map(c => {
    const parts = s.parts.filter(p => root(p.node.id) === c.id)
    const needs = new Set(parts.flatMap(p => p.node.needs.map(root)))
    needs.delete(c.id)
    const goals = new Set(parts.flatMap(p => p.node.goals))
    const matched = s.covered.filter(g => goals.has(g.id))
    const met = matched.filter(g => g.state === 'met').length
    const credit = !s.historical && matched.length === goals.size && goals.size > 0
    const waiting = new Set(parts.flatMap(p => p.waiting.map(d => d.id)))
    return { ...c, parts, needs, goals, met, credit, waiting }
  })
  return { owner, blocks }
}
