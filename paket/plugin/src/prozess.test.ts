import { assert, mockHost, mount, mountWorker, test } from 'orca/testing'
import type { OrcaWorkerApi } from 'orca/worker'
import * as panel from './panel'
import { fokus, kontext, library, results } from './panel.check.ts'
import { prozess } from './prozess'
import { processResult, type ProcessHealth } from './prozessdaten'

const token = 'a'.repeat(64)
const ref = 'f'.repeat(24)
const health: ProcessHealth = {
  status: 'ok', project: 'books', run: 'abcdef0123', cause: null, receipt: null, enabled: false, token, reason: 'resume', time: Date.now(),
  requirements: 'passt', roadmap: 'missing', architecture: 'stale', quality: 'pending',
  questions: 1, total: 4, waiting: 2, review: 'paused', delivery: 'off', ref: null,
  since: null, planTime: null, modelTime: Date.now() - 86400000, issues: ['roadmap', 'architecture']
}
const view = { status: 'ok', fokus, lage: library } as const
const files = { status: 'unterlagen', fokus } as const

test('Process Health · reject untrusted fields, invalid codes, duplicates and unsafe numbers', () => {
  assert.deepEqual(processResult(health), health)
  for (const change of [
    { run: 'foreign' }, { project: '../test' }, { cause: 'other' }, { receipt: 'other' }, { status: 'unexpected' }, { reason: 'unexpected' }, { token: [token] }, { ref: 'a' }, { ref: [ref] },
    { extra: 'unexpected' }, { enabled: 1 }, { time: Number.MAX_SAFE_INTEGER }, { since: -1 }, { planTime: '1' },
    { questions: 0.1 }, { total: 1 }, { waiting: -1 }, { quality: 'unexpected' }, { architecture: 'unexpected' },
    { roadmap: 'unexpected' }, { requirements: 'unexpected' }, { delivery: 'unexpected' }, { review: 'unexpected' },
    { issues: ['review', 'review'] }, { issues: ['unexpected'] }, { issues: null }
  ]) assert.deepEqual(processResult({ ...health, ...change }), { status: 'unknown' })
  for (const status of ['version', 'binding', 'disabled', 'busy', 'unknown', 'runtime', 'package', 'changed'])
    assert.deepEqual(processResult({ status }), { status })
})

test('Process Health · worker checks package, binding, single-use choice and focus after return', async () => {
  const ort = { id: fokus, name: 'Books', kind: 'worktree', hostId: 'local', branch: 'books', path: '/test' }
  const host = mockHost({ results: { ...results, 'workspace.list': { workspaces: [ort], truncated: false } } })
  let valid = false
  let moved = false
  const calls: unknown[] = []
  const worker = await mountWorker({ default: (api: OrcaWorkerApi) => prozess(api, async (_, key, enabled) => {
    calls.push([key, enabled])
    if (moved) host.respond('workspace.list', { workspaces: [{ ...ort, path: '/other' }], truncated: false })
    return key ? { ...health, enabled, token: 'b'.repeat(64) } : health
  }, async () => valid) }, { host })
  const check = () => worker.request('prozess.stand', { fokus })
  const choose = () => worker.request('prozess.setzen', { fokus, token, aktiv: true })
  try {
    assert.equal((await check()).status, 'package')
    valid = true
    assert.equal((await choose()).status, 'changed')
    assert.equal((await worker.request('prozess.stand', { fokus: 'other' })).status, 'binding')
    assert.equal(calls.length, 0)
    assert.deepEqual(await check(), health)
    assert.equal((await worker.request('prozess.setzen', { fokus, token, aktiv: false })).status, 'changed')
    assert.equal((await choose()).status, 'ok')
    assert.equal((await choose()).status, 'changed')
    assert.deepEqual(calls, [[undefined, undefined], [token, true]])
    moved = true
    assert.equal((await check()).status, 'unknown')
    assert.equal((await choose()).status, 'changed')
    assert.equal(host.callsOf('agent.launch').length, 0)
  } finally { await worker.deactivate() }
})

for (const locale of ['de', 'en']) {
  const de = locale === 'de'
  const tabs = { label: de ? 'Projektlage' : 'Project Overview' }
  test('Process Health · explicit choice, partial evidence and recheck · ' + locale, async () => {
    let current = health
    let checks = 0
    const choices: boolean[] = []
    const host = mockHost({ results, requests: {
      'lage.lesen': view,
      'prozess.stand': input => { assert.deepEqual(input, { fokus }); checks++; return current },
      'prozess.setzen': input => {
        assert.deepEqual(input, { fokus, token: current.token, aktiv: !current.enabled })
        choices.push(input.aktiv)
        return current = { ...current, token: input.aktiv ? 'b'.repeat(64) : token,
          enabled: input.aktiv, delivery: input.aktiv ? 'sent' : 'off', ref, since: Date.now() }
      }
    } })
    const v = await mount(panel, { host, locale })
    try {
      const tree = () => JSON.stringify(v.tree())
      assert.equal(checks, 1)
      await v.select(tabs, 'process')
      assert.deepEqual(choices, [])
      for (const word of ['Process Health', de ? 'KI-Kontingent' : 'AI quota', de ? 'veraltet' : 'outdated',
        de ? 'Wiederaufnahme' : 'Resume', de ? 'pausiert' : 'paused', 'RelativeTime'])
        assert.ok(tree().includes(word), word)
      assert.ok(!tree().includes(token))
      await v.press({ text: de ? 'Folgeaufträge einschalten' : 'Enable follow-ups' })
      assert.ok(tree().includes(de ? 'Bearbeitung unbelegt' : 'action unconfirmed'))
      assert.ok(tree().includes(ref))
      current = { ...current, delivery: 'partial', roadmap: 'reported', planTime: Date.now(), issues: ['architecture'] }
      await v.press({ text: de ? 'Erneut prüfen' : 'Check again' })
      assert.ok(tree().includes(de ? 'teilweise belegt' : 'partial evidence'))
      assert.ok(!tree().includes(de ? 'aktualisiert Ziele' : 'updates goals'))
      current = { ...current, delivery: 'verified', architecture: 'reported', issues: [] }
      await v.press({ label: de ? 'Neu laden' : 'Reload' })
      assert.ok(tree().includes(de ? 'Keine Lücke erkannt' : 'No gap detected'))
      assert.equal(checks, 3)
      await v.press({ text: de ? 'Folgeaufträge ausschalten' : 'Disable follow-ups' })
      assert.deepEqual(choices, [true, false])
      assert.deepEqual(v.errors, [])
      assert.deepEqual(v.warnings, [])
      assert.equal(host.callsOf('agent.launch').length, 0)
    } finally { await v.unmount() }
  })

  test('Process Health · version preview from hourly review and tab without snapshot · ' + locale, async () => {
    let checks = 0
    const host = mockHost({ results, requests: {
      'lage.lesen': files,
      'prozess.stand': () => { checks++; return { status: 'version' } },
      'runde.plan': { status: 'version' },
      'wechsel.plan': { status: 'preview', mode: 'upgrade', previous: '0.16.0', target: '0.20.0',
        download: false, run: 'abc', project: 'books', karte: 'test' }
    } })
    const v = await mount(panel, { host, locale })
    try {
      assert.equal(checks, 1)
      for (const hourly of [true, false]) {
        if (hourly) await v.press({ text: de ? 'Stündliche Prüfrunde' : 'Hourly review' })
        else await v.select(tabs, 'process')
        await v.press({ text: de ? 'Projektversion prüfen' : 'Check project version' })
        const text = JSON.stringify(v.tree())
        for (const word of ['0.20.0', 'Process Health', de ? 'einmalig' : 'one-time', de ? 'KI-Kontingent' : 'AI quota'])
          assert.ok(text.includes(word), word)
        await v.press({ text: de ? 'Abbrechen' : 'Cancel' })
      }
      assert.equal(checks, 3)
      assert.deepEqual(v.errors, [])
    } finally { await v.unmount() }
  })
}

test('Process Health · no checks in demo, no controls without permission', async () => {
  let checks = 0
  let loaded = false
  const host = mockHost({ results, requests: {
    'lage.lesen': () => loaded ? files : { status: 'fehlt' },
    'start.probe': { ok: true },
    'prozess.stand': () => { checks++; return { status: 'disabled' } }
  } })
  const v = await mount(panel, { host, locale: 'de' })
  try {
    await v.press({ text: 'Ausprobieren' })
    assert.equal(checks, 0)
    loaded = true
    await v.emit('workspace.changed', { context: kontext })
    await v.select({ label: 'Projektlage' }, 'process')
    assert.equal(checks, 1)
    assert.ok(JSON.stringify(v.tree()).includes('Lagebild nicht freigegeben'))
    assert.equal(v.find({ text: 'Folgeaufträge einschalten' }), null)
  } finally { await v.unmount() }
})

test('Process Health · resume and project change recheck, terminal renames do not', async () => {
  const calls: string[] = []
  let current = fokus
  const host = mockHost({ results, requests: {
    'lage.lesen': () => ({ ...files, fokus: current }),
    'selbst.stand': { status: 'ok', aktiv: false, token },
    'weiter.stand': { status: 'queued', ref },
    'prozess.stand': ({ fokus: id }) => {
      calls.push(id)
      return id === fokus ? { ...health, ref, delivery: 'queued' } : { status: 'binding' }
    }
  } })
  const v = await mount(panel, { host, locale: 'en' })
  try {
    await v.press({ text: 'Continue' })
    await v.select({ label: 'Project Overview' }, 'process')
    assert.ok(JSON.stringify(v.tree()).includes(ref))
    await v.emit('workspace.changed', { context: kontext })
    assert.deepEqual(calls, [fokus, fokus])
    current = 'identity:other'
    const context = { ...kontext, workspaceId: current }
    host.respond('workspace.readContext', context)
    await v.emit('workspace.changed', { context })
    await v.select({ label: 'Project Overview' }, 'process')
    assert.deepEqual(calls, [fokus, fokus, current])
    assert.ok(!JSON.stringify(v.tree()).includes(ref))
    assert.equal(v.find({ text: 'Enable follow-ups' }), null)
    assert.deepEqual(v.errors, [])
  } finally { await v.unmount() }
})
