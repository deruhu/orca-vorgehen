import { assert, mockHost, mount, test } from 'orca/testing'
import * as panel from './panel'
import { architectureState, componentMap, readArchitecture } from './architektur'
import { beispiel, fokus, library, results } from './panel.check.ts'
import type { Lage } from './protokoll'

test('Architecture · strict model, unique references and acyclic dependencies', () => {
  const a = library.architektur
  assert.deepEqual(readArchitecture(a), a)
  assert.equal(readArchitecture(null), null)
  const { nodes, decisions } = a.model
  const invalid = [
    { revision: 0 }, { roadmapRevision: -1 }, { revision: Number.MAX_SAFE_INTEGER },
    { nodes: [] }, { nodes: [...nodes, nodes[0]] }, { decisions: [...decisions, decisions[0]] },
    ...[{ needs: ['Date'] }, { needs: ['Missing'] }, { goals: ['G1', 'G1'] }, { tasks: ['ab12000001'] },
      { tasks: ['ABC'] }, { extra: 'unexpected' }, { logic: 'x'.repeat(301) }, { interface: 'a\nb' }]
      .map(change => ({ nodes: [{ ...nodes[0], ...change }, ...nodes.slice(1)] })),
    ...[{ blocks: [] }, { blocks: ['Other'] }, { owner: '' }, { question: 'x'.repeat(501) }]
      .map(change => ({ decisions: [{ ...decisions[0], ...change }] }))
  ]
  for (const input of [{ ...a, extra: true }, { ...a, reported: 0 },
    ...invalid.map(change => ({ ...a, model: { ...a.model, ...change } }))]) {
    let refused = false
    try { readArchitecture(input) } catch { refused = true }
    assert.ok(refused, JSON.stringify(input))
  }
})

test('Architecture · partial answers, changed dependency, duplicate goals and unknown mappings', () => {
  const lage: Lage = structuredClone(library)
  const state = () => architectureState(lage, false)
  const waits = () => state().work.map(w => w.part?.waiting.map(d => d.id))
  assert.deepEqual(waits(), [['Q1'], ['Q1', 'Q2'], [], []])
  assert.equal(state().covered.length, 1)
  assert.deepEqual(state().work.map(w => w.status), ['waiting', 'waiting', 'independent', 'independent'])
  lage.fachfragen!.offen.shift()
  assert.deepEqual(waits(), [[], ['Q2'], [], []])
  lage.architektur!.model.nodes[2].needs = ['Date']
  assert.deepEqual(waits(), [[], ['Q2'], ['Q2'], ['Q2']])
  assert.deepEqual(state().parts.map(p => p.depth), [0, 1, 2, 3])
  lage.fachfragen!.offen[0].frage = 'Changed?'
  assert.deepEqual(waits(), [[], ['Q2'], ['Q2'], ['Q2']])
  assert.equal(state().work[0].status, 'independent')
  lage.auftraege![0].recheck = true
  assert.equal(state().work[0].status, 'unknown')
  lage.fachfragen!.offen[0].id = 'Q9'
  assert.ok(state().work.every(w => w.status === 'unknown'))
  lage.fachfragen = null
  assert.ok(state().unclear)
  lage.fachfragen = library.fachfragen
  lage.auftraege!.push({ ...lage.auftraege![0], bezug: 'aaaaaaaaaa' })
  assert.equal(state().work.at(-1)?.status, 'unknown')
  lage.architektur!.model.nodes[2].goals.push('Missing')
  assert.equal(state().parts[2].state, 'unknown')
  lage.architektur!.model.roadmapRevision++
  assert.ok(state().historical && state().work.every(w => w.status === 'unknown'))
})

for (const locale of ['de', 'en']) {
  test('Architecture · question → dependency → detail → views · ' + locale, async () => {
    const de = locale === 'de'
    const host = mockHost({ results, requests: { 'lage.lesen': { status: 'ok', fokus, lage: library } } })
    const v = await mount(panel, { host, locale })
    try {
      const tree = () => JSON.stringify(v.tree())
      for (const word of [de ? 'Unabhängig und bereit' : 'Independent and ready',
        de ? 'Läuft unabhängig' : 'Running independently']) assert.ok(tree().includes(word), word)
      assert.ok(!tree().includes('Librarian'))
      await v.press({ testId: 'question-Q1' })
      for (const word of ['Librarian', '14 days', 'Set period']) assert.ok(tree().includes(word), word)
      await v.press({ text: (de ? 'Betroffene Teile' : 'Affected parts') + ' · Q1' })
      assert.ok(tree().includes('Display due date'))
      await v.press({ text: 'Date' })
      await v.press({ text: 'Date → Term' })
      assert.ok(tree().includes('Use loan period'))
      await v.select({ label: 'Details' }, 'Filter')
      for (const [button, word] of [[de ? 'Logik' : 'Logic', 'Exclude returns'],
        [de ? 'Technik' : 'Technology', 'Local query'], [de ? 'Funktion' : 'Function', 'Show open loans']]) {
        await v.press({ text: button })
        assert.equal(v.valueOf({ label: 'Details' }), 'Filter')
        for (const expected of [word, 'Actual return date', 'Only outstanding books', 'B-test', 'Check → Filter',
          de ? 'Unabhängige Prüfung' : 'Independent review', de ? 'Ausstehend' : 'Pending']) {
          assert.ok(tree().includes(expected), expected)
        }
      }
      assert.equal(host.callsOf('agent.launch').length, 0)
      assert.deepEqual(v.errors, [])
      assert.deepEqual(v.warnings, [])
      assert.deepEqual(v.refusals, [])
    } finally { await v.unmount() }
  })
}

test('Architecture · absent model, stale snapshot, future report and roadmap revision mismatch', async () => {
  for (const lage of [beispiel, { ...library, zeit: Date.now() - 1000000 },
    { ...library, architektur: { ...library.architektur, reported: Date.now() + 100000 } },
    { ...library, roadmap: null }]) {
    const host = mockHost({ results, requests: { 'lage.lesen': { status: 'ok', fokus, lage } } })
    const v = await mount(panel, { host, locale: 'de' })
    try {
      await v.select({ label: 'Projektlage' }, 'architecture')
      const text = JSON.stringify(v.tree())
      assert.ok(text.includes(lage.architektur ? 'Nur früherer Stand' : 'Noch kein Architekturmodell'))
      assert.ok(!text.includes('Von offenen Fragen unabhängig') && !text.includes('zugeordnete Ziele erfüllt'))
      assert.deepEqual(v.errors, [])
    } finally { await v.unmount() }
  }
})

test('Architecture · do not promise selective holds until decision mapping is current', async () => {
  for (const reason of ['current', 'roadmap', 'question']) {
    const lage: Lage = structuredClone(library)
    if (reason === 'roadmap') lage.architektur!.model.roadmapRevision++
    if (reason === 'question') lage.fachfragen!.offen[0].id = 'Q9'
    const host = mockHost({ results, requests: { 'lage.lesen': { status: 'ok', fokus, lage } } })
    const v = await mount(panel, { host, locale: 'de' })
    try {
      const text = JSON.stringify(v.tree())
      assert.equal(text.includes('Nur betroffene Schritte'), reason === 'current')
      assert.equal(text.includes('Auftragsauswahl wartet auf die Zuordnung'), reason !== 'current')
    } finally { await v.unmount() }
  }
})

test('Architecture · all 60 parts remain accessible in a dense graph', async () => {
  const lage: Lage = structuredClone(library)
  const model = lage.architektur!.model
  model.decisions = []
  lage.fachfragen!.offen = []
  model.nodes = Array.from({ length: 60 }, (_, i) => ({
    ...model.nodes[2], id: 'N' + i, tasks: [], needs: Array.from({ length: i }, (_, j) => 'N' + j)
  }))
  readArchitecture(lage.architektur)
  const host = mockHost({ results, requests: { 'lage.lesen': { status: 'ok', fokus, lage } } })
  const v = await mount(panel, { host, locale: 'en' })
  try {
    await v.select({ label: 'Project Overview' }, 'architecture')
    await v.select({ label: 'Details' }, 'N59')
    assert.ok(JSON.stringify(v.tree()).includes('N59 → N0'))
    assert.deepEqual(v.errors, [])
    assert.deepEqual(v.warnings, [])
  } finally { await v.unmount() }
})

test('Architecture · self-check leaves a shared goal open until review, validation and save', async () => {
  const lage: Lage = structuredClone(library)
  const state = () => architectureState(lage, false)
  const shared = () => state().parts.filter(p => p.node.goals.includes('G1'))
  assert.deepEqual(shared().map(p => p.state), ['open', 'open'])
  assert.ok(shared().every(p => p.build?.test?.ok && !p.build.review))
  const m = lage.roadmap!.plan.mvps[0]
  Object.assign(m.builds[1], { review: { build: 'B', ok: true, ref: 'review' },
    validation: { build: 'B', ok: true, ref: 'validation' }, saved: 'saved' })
  assert.deepEqual(shared().map(p => p.state), ['open', 'open'])
  lage.roadmap!.proofs = { B: ['test', 'review', 'validation', 'saved'] }
  assert.deepEqual(shared().map(p => p.state), ['met', 'met'])
  assert.equal(state().covered.filter(g => g.state === 'met').length, 1)
  lage.architektur!.model.roadmapRevision++
  assert.deepEqual(shared().map(p => p.state), ['unknown', 'unknown'])
})

const components = [
  { id: 'Loans', name: 'Loan service', members: ['Filter', 'Check', 'Date'] },
  { id: 'Catalog', name: 'Book catalog', members: ['Term'] }
]
test('Boundaries aggregate actual dependencies, not internal edges or duplicate goals', () => {
  const s = architectureState(library, false)
  const { blocks } = componentMap(components, s)
  assert.deepEqual(blocks.map(b => [...b.needs]), [['Catalog'], []])
  assert.equal(blocks[0].goals.size, 1)
  assert.equal(blocks[0].parts.length, 3)
  for (const change of [{ id: 'Date' }, { name: '' }, { members: [] }, { members: ['Missing'] },
    { members: ['Term'] }, { id: 'Catalog' }, { members: ['Check', 'Check'] }]) {
    const model = { ...library.architektur.model, components: [{ ...components[0], ...change }, components[1]] }
    let rejected = false
    try { readArchitecture({ model, reported: 123 }) } catch { rejected = true }
    assert.ok(rejected, JSON.stringify(change))
  }
})

for (const locale of ['de', 'en']) {
  test('Component overview → service → filter → technology → parent → overview · ' + locale, async () => {
    const de = locale === 'de'
    const lage: Lage = structuredClone(library)
    lage.architektur!.model.components = components
    readArchitecture(lage.architektur)
    const host = mockHost({ results, requests: { 'lage.lesen': { status: 'ok', fokus, lage } } })
    const v = await mount(panel, { host, locale })
    try {
      await v.select({ label: de ? 'Projektlage' : 'Project Overview' }, 'architecture')
      assert.ok(v.find({ type: 'Text', text: 'Loan service' }))
      assert.ok(v.find({ type: 'Text', text: '→' }))
      assert.ok(v.find({ type: 'ListItem' }))
      await v.press({ testId: 'edge-Loans-Catalog' })
      assert.equal(v.valueOf({ label: 'Details' }), 'Catalog')
      await v.press({ text: de ? '← Alle Teile' : '← All parts' })
      await v.press({ testId: 'open-Loans' })
      assert.ok(v.find({ type: 'Text', text: 'Exclude returns' }))
      await v.press({ text: 'Filter' })
      await v.press({ text: de ? 'Technik' : 'Technology' })
      assert.equal(v.valueOf({ label: 'Details' }), 'Filter')
      assert.ok(JSON.stringify(v.tree()).includes('Actual return date'))
      await v.press({ text: 'Loan service' })
      await v.press({ text: de ? '← Alle Teile' : '← All parts' })
      assert.equal(v.valueOf({ label: 'Details' }), '-')
      await v.press({ testId: 'open-Loans' })
      for (const tab of ['overview', 'architecture'])
        await v.select({ label: de ? 'Projektlage' : 'Project Overview' }, tab)
      assert.equal(v.valueOf({ label: 'Details' }), '-')
      assert.ok(v.find({ type: 'Text', text: 'Loan service' }))
      assert.deepEqual(v.errors, [])
      assert.deepEqual(v.warnings, [])
    } finally { await v.unmount() }
  })
}
