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
      const text = JSON.stringify(v.tree())
      for (const word of ['Returned book', 'mvp-1', 'Hide returns', 'Z3', 'Only loans',
        de ? 'Nachprüfung' : 'Recheck', de ? 'Ziele erfüllt' : 'goals met',
        de ? 'Abnahme ausstehend' : 'Acceptance pending']) assert.ok(text.includes(word), word)
      assert.ok(v.find({ text: 'Recheck filter' }) || text.includes('Recheck filter'))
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
