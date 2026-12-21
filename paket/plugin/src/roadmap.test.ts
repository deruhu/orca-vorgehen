import { assert, mockHost, mount, test } from 'orca/testing'
import * as panel from './panel'
import { beispiel, fokus, results } from './panel.check.ts'
import { progress, readRoadmap, type Roadmap } from './roadmap'

function fixture(): Roadmap {
  const test = { build: 'A', ok: true, ref: 'A-self' }
  return { proofs: { A: ['test', 'review', 'validation', 'saved'] }, reported: Date.now(), plan: {
    revision: 1, now: 'Recheck filter', next: 'Lead tests next',
    goals: [
      { id: 'Z1', title: 'Books', parts: [{ mvp: 1, result: 'List' }] },
      { id: 'Z2', title: 'Loans', parts: [{ mvp: 1, result: 'Mark' }] },
      { id: 'Z3', title: 'Filter', parts: [{ mvp: 2, result: 'Open only' }] }
    ],
    mvps: [
      { n: 1, title: 'Show books', gate: false, builds: [{ id: 'A', test, review: { build: 'A', ok: true, ref: 'A-review' },
        validation: { build: 'A', ok: true, ref: 'A-validation' }, saved: 'mvp-1' }] },
      { n: 2, title: 'Only loans', gate: false, builds: [
        { id: 'B', test: { build: 'B', ok: true, ref: 'B-test' }, review: { build: 'B', ok: false, ref: 'B-review' }, blocker: 'Returned book' },
        { id: 'C', fix: 'Hide returns', test: { build: 'C', ok: true, ref: 'C-test' } }
      ] }
    ]
  } }
}

for (const locale of ['de-DE', 'en', 'fr']) {
  test(locale + ' · Roadmap and quality', async () => {
    const de = locale === 'de-DE'
    const roadmap = readRoadmap(fixture())
    const lage = { ...beispiel, roadmap }
    const host = mockHost({ results, requests: { 'lage.lesen': { status: 'ok', fokus, lage } } })
    const v = await mount(panel, { locale, host })
    try {
      const tabs = { label: de ? 'Projektlage' : 'Project Overview' }
      await v.select(tabs, 'roadmap')
      const bar = v.find({ type: 'Progress' })
      assert.equal(bar?.label, de ? '2 / 3 Ziele erfüllt' : '2 / 3 goals met')
      assert.equal(bar?.props.value, 200 / 3)
      const overview = JSON.stringify(v.tree())
      for (const word of ['Z3', 'Show books', 'Only loans', 'Recheck filter', 'Lead tests next',
        de ? 'Nächster Schritt' : 'Next step', de ? 'Aktuelles MVP' : 'Current MVP', de ? 'Nächstes MVP' : 'Next MVP']) {
        assert.ok(overview.includes(word), word)
      }
      for (const word of ['C-test', 'Returned book', 'A-review', 'Open only']) assert.ok(!overview.includes(word), word)
      await v.toggle({ testId: 'mvp-2' })
      const detail = JSON.stringify(v.tree())
      for (const word of ['Returned book', 'Hide returns', 'C-test', 'Open only',
        de ? 'Nachprüfung' : 'Recheck', de ? 'Nur gemeldet' : 'Reported only']) assert.ok(detail.includes(word), word)
      assert.ok(!v.find({ type: 'Text', text: /B-review/ }))
      await v.toggle({ testId: 'history' })
      assert.ok(v.find({ type: 'Text', text: /B-review/ }))
      await v.toggle({ testId: 'mvp-1' })
      assert.ok(!v.find({ type: 'Text', text: /C-test/ }))
      const first = JSON.stringify(v.tree())
      for (const word of ['A-self', 'A-review', 'A-validation', 'mvp-1', de ? 'Abnahme ausstehend' : 'Acceptance pending']) {
        assert.ok(first.includes(word), word)
      }
      await v.toggle({ testId: 'mvp-1' })
      await v.toggle({ label: 'Z3 · Filter' })
      assert.ok(v.find({ type: 'Text', text: /Open only/ }))
      await v.toggle({ label: 'Z1 · Books' })
      assert.ok(v.find({ type: 'Text', text: 'MVP 1 · A · List' }))
      assert.ok(!v.find({ type: 'Text', text: /Open only/ }))
      await v.toggle({ label: 'Z1 · Books' })
      await v.select(tabs, 'overview')
      assert.deepEqual(v.warnings, [])
      assert.deepEqual(v.errors, [])
    } finally { await v.unmount() }
  })
}

test('Compute goal coverage and the next MVP from sealed, checked builds', () => {
  const r = fixture()
  assert.equal(progress(readRoadmap(r)!).met, 2)
  const [a, b] = r.plan.mvps
  assert.equal(progress(r).current.n, 2)
  const draft = b.builds
  b.builds = []
  a.gate = true
  const p = progress(readRoadmap(r)!)
  assert.equal(p.met, 0)
  assert.equal(p.current.n, 1)
  assert.equal(p.next.n, 2)
  a.builds[0].accepted = 'Owner decision 1'
  assert.equal(progress(readRoadmap(r)!).met, 0)
  r.proofs!.A.push('accepted')
  r.plan.goals[2].parts.unshift({ mvp: 1, result: 'Open loans' })
  r.plan.goals.push({ id: 'Z4', title: 'Print', parts: [] })
  b.builds = draft
  assert.deepEqual(progress(readRoadmap(r)!).goals.map(g => g.state), ['met', 'met', 'partial', 'open'])
  Object.assign(b.builds[1], { review: { build: 'C', ok: true, ref: 'C-review' }, validation: { build: 'C', ok: true, ref: 'C-validation' }, saved: 'archive C' })
  assert.equal(progress(readRoadmap(r)!).met, 2)
  r.proofs!.C = ['test', 'review', 'validation', 'saved']
  assert.equal(progress(readRoadmap(r)!).met, 3)
  delete r.proofs
  assert.equal(progress(readRoadmap(r)!).met, 0)
})

test('Reject mixed evidence, omit extra information', () => {
  const r = fixture()
  assert.deepEqual(readRoadmap({ ...r, extra: 'private' }), r)
  const builds = r.plan.mvps[1].builds
  for (const change of [{ id: 'B' }, { saved: 'mvp-2' }, { validation: { build: 'B', ok: true, ref: 'report' } }, { fix: '' }]) {
    const saved = builds[1]
    builds[1] = { ...saved, ...change }
    let refused = false
    try { readRoadmap(r) } catch { refused = true }
    assert.ok(refused)
    builds[1] = saved
  }
})

test('Unassigned goal keeps the next MVP open. Report time stays distinct from snapshot age.', async () => {
  const roadmap = fixture()
  roadmap.reported -= 7200000
  roadmap.plan.goals.push({ id: 'Z4', title: 'Print', parts: [] })
  const lage = { ...beispiel, roadmap }
  const host = mockHost({ results, requests: { 'lage.lesen': { status: 'ok', fokus, lage } } })
  const v = await mount(panel, { locale: 'de', host })
  try {
    await v.select({ label: 'Projektlage' }, 'roadmap')
    const text = JSON.stringify(v.tree())
    assert.ok(text.includes('Noch keinem MVP zugeordnet'))
    assert.ok(!text.includes('Keines geplant'))
    assert.ok(!text.includes('Älterer oder unklarer Stand'))
  } finally { await v.unmount() }
})

test('Open gaps and unmapped goals without counting partial coverage', async () => {
  const roadmap = fixture()
  roadmap.plan.goals[0].gap = 'Missing author'
  roadmap.plan.goals.push({ id: 'Z4', title: 'Print', parts: [], gap: 'Add print preview' })
  const lage = { ...beispiel, roadmap }
  const host = mockHost({ results, requests: { 'lage.lesen': { status: 'ok', fokus, lage } } })
  const v = await mount(panel, { locale: 'en', host })
  try {
    await v.select({ label: 'Project Overview' }, 'roadmap')
    assert.equal(v.find({ type: 'Progress' })?.props.value, 25)
    assert.ok(v.find({ type: 'Collapsible', text: /Z1 · Books Partial · Gap/ }))
    assert.ok(v.find({ type: 'Collapsible', text: /Z4 · Print Open · No MVP assigned yet/ }))
    await v.toggle({ label: 'Z1 · Books' })
    assert.ok(v.find({ type: 'Text', text: /Missing author/ }))
    await v.toggle({ label: 'Z4 · Print' })
    assert.ok(v.find({ type: 'Text', text: /Add print preview/ }))
    assert.deepEqual(v.errors, [])
  } finally { await v.unmount() }
})

test('Unverified acceptance blocks completion. Future reports have no current progress bar.', async () => {
  for (const future of [false, true]) {
    const roadmap = fixture()
    if (future) roadmap.reported += 3600000
    const [first, second] = roadmap.plan.mvps
    first.gate = true
    first.builds[0].accepted = 'Owner decision'
    second.builds = []
    const lage = { ...beispiel, roadmap: readRoadmap(roadmap) }
    const host = mockHost({ results, requests: { 'lage.lesen': { status: 'ok', fokus, lage } } })
    const v = await mount(panel, { locale: 'de', host })
    try {
      await v.select({ label: 'Projektlage' }, 'roadmap')
      if (future) {
        assert.ok(!v.find({ type: 'Progress' }))
        assert.ok(!v.find({ type: 'Text', text: /Aktuelles MVP|Nächstes MVP|Jetzt ·/ }))
        assert.ok(v.find({ type: 'Text', text: /Älterer oder unklarer Stand/ }))
      } else {
        assert.equal(v.find({ type: 'Progress' })?.props.value, 0)
        assert.ok(v.find({ type: 'Text', text: 'Nächstes MVP · 2 · Only loans' }))
      }
      await v.toggle({ label: 'MVP 1 · Show books' })
      assert.ok(v.find({ type: 'Text', text: /Abnahme für Abschluss erforderlich/ }))
      assert.ok(v.find({ type: 'Text', text: /Nur gemeldet · Owner decision/ }))
      assert.deepEqual(v.errors, [])
    } finally { await v.unmount() }
  }
})
