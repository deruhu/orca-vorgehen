import { assert, mockHost, mount, mountWorker, test } from 'orca/testing'
import type { OrcaWorkerApi } from 'orca/worker'
import * as panel from './panel'
import { fokus, kontext, library, results } from './panel.check.ts'
import { compact } from './compact'
import { compactResult, providers, type CompactPreview } from './compactdaten'

const token = 'a'.repeat(64)
const preview: CompactPreview = {
  status: 'preview', provider: 'claude', mode: 'enable', project: 'books', token, existing: false, stale: false, last: null
}
const last = { time: 1700000000000, trigger: 'manual', phase: 'saved' } as const
const choice = { fokus, provider: 'claude', mode: 'enable', token } as const

test('Compact Hooks · validate helper messages and expected operation', () => {
  const unknown = { status: 'unknown' }
  const done = { status: 'done', provider: 'claude', mode: 'enable' }
  assert.deepEqual(compactResult(preview, 'claude'), preview)
  assert.deepEqual(compactResult(preview, 'claude', 'enable'), unknown)
  assert.deepEqual(compactResult(done, 'claude'), unknown)
  assert.deepEqual(compactResult(done, 'codex', 'enable'), unknown)
  assert.deepEqual(compactResult(done, 'claude', 'remove'), unknown)
  assert.deepEqual(compactResult({ ...done, extra: true }, 'claude', 'enable'), unknown)
  for (const change of [
    { mode: 'other' }, { provider: 'codex' }, { project: '../test' }, { project: ['books'] }, { token: [token] },
    { token: 'A'.repeat(64) }, { existing: 0 }, { stale: true }, { stale: 1 }, { extra: 'text' }, { last: [] },
    { last: { ...last, time: -1 } }, { last: { ...last, time: Number.MAX_SAFE_INTEGER } },
    { last: { ...last, trigger: 'other' } }, { last: { ...last, phase: 'other' } }, { last: { ...last, extra: true } }
  ]) assert.deepEqual(compactResult({ ...preview, ...change }, 'claude'), unknown)
  for (const status of ['binding', 'version', 'changed', 'conflict', 'busy', 'runtime', 'unknown', 'package']) {
    assert.deepEqual(compactResult({ status }, 'claude'), { status })
    assert.deepEqual(compactResult({ status, message: 'text' }, 'claude'), unknown)
  }
})

test('Compact Hooks · one preview per workspace, bound to path, package, provider, mode and token', async () => {
  const ort = { id: fokus, name: 'Books', kind: 'worktree', hostId: 'local', branch: 'books', path: '/test' }
  const host = mockHost({ results: { ...results, 'workspace.list': { workspaces: [ort], truncated: false } } })
  const move = (path: string) => host.respond('workspace.list', { workspaces: [{ ...ort, path }], truncated: false })
  let valid = false
  let moved = false
  const calls: unknown[] = []
  const worker = await mountWorker({ default: (api: OrcaWorkerApi) => compact(api, async (_, provider, key) => {
    calls.push([provider, key])
    if (moved) move('/other')
    const mode = provider === 'claude' ? 'enable' : 'remove'
    return key ? { status: 'done', provider, mode } : { ...preview, provider, mode }
  }, async () => valid) }, { host })
  const check = () => worker.request('compact.plan', { fokus, provider: 'claude' })
  const apply = () => worker.request('compact.anwenden', choice)
  try {
    assert.equal((await check()).status, 'package')
    valid = true
    assert.equal((await apply()).status, 'changed')
    assert.equal((await worker.request('compact.plan', { fokus: 'other', provider: 'codex' })).status, 'binding')
    assert.equal((await worker.request('compact.plan', { fokus, provider: 'other' as never })).status, 'changed')
    assert.equal((await worker.request('compact.plan', choice)).status, 'changed')
    assert.deepEqual(calls, [])
    assert.deepEqual(await check(), preview)
    for (const change of [{ provider: 'codex' }, { mode: 'remove' }, { token: 'b'.repeat(64) }, { token: [token] }])
      assert.equal((await worker.request('compact.anwenden', { ...choice, ...change } as typeof choice)).status, 'changed')
    assert.equal((await apply()).status, 'done')
    assert.equal((await apply()).status, 'changed')
    assert.deepEqual(calls, [['claude', undefined], ['claude', token]])
    await check()
    await worker.request('compact.plan', { fokus, provider: 'codex' })
    assert.equal((await apply()).status, 'changed')
    assert.equal((await worker.request('compact.anwenden', { ...choice, provider: 'codex', mode: 'remove' })).status, 'done')
    assert.deepEqual(calls.slice(-2), [['codex', undefined], ['codex', token]])
    await check()
    move('/other')
    assert.equal((await apply()).status, 'binding')
    move(ort.path)
    assert.equal((await apply()).status, 'changed')
    await check()
    valid = false
    assert.equal((await apply()).status, 'package')
    valid = true
    assert.equal((await apply()).status, 'changed')
    moved = true
    assert.equal((await check()).status, 'unknown')
    assert.equal((await apply()).status, 'changed')
    assert.equal(host.callsOf('agent.launch').length, 0)
  } finally { await worker.deactivate() }
})

test('Compact Hooks · a pending request also locks the other provider', async () => {
  const ort = { id: fokus, name: 'Books', kind: 'worktree', hostId: 'local', branch: 'books', path: '/test' }
  const host = mockHost({ results: { ...results, 'workspace.list': { workspaces: [ort], truncated: false } } })
  let start!: () => void
  let finish!: () => void
  const started = new Promise<void>(resolve => { start = resolve })
  const gate = new Promise<void>(resolve => { finish = resolve })
  const worker = await mountWorker({ default: (api: OrcaWorkerApi) => compact(api, async () => {
    start()
    await gate
    return preview
  }, async () => true) }, { host })
  try {
    const pending = worker.request('compact.plan', { fokus, provider: 'claude' })
    await started
    assert.equal((await worker.request('compact.plan', { fokus, provider: 'codex' })).status, 'busy')
    finish()
    assert.deepEqual(await pending, preview)
  } finally { finish(); await worker.deactivate() }
})

for (const locale of ['de', 'en']) {
  const de = locale === 'de'
  const tabs = { label: de ? 'Projektlage' : 'Project Overview' }
  test('Compact Hooks · preview, cancel, confirm setup and removal for each provider · ' + locale, async () => {
    let count = 0
    const changes: unknown[] = []
    let enabled = false
    const host = mockHost({ results, requests: {
      'lage.lesen': de ? { status: 'ok', fokus, lage: library } : { status: 'unterlagen', fokus },
      'prozess.stand': { status: 'disabled' },
      'compact.plan': input => {
        count++
        assert.deepEqual(input, { fokus, provider: input.provider })
        return { ...preview, provider: input.provider, mode: enabled ? 'remove' : 'enable', existing: enabled,
          stale: enabled, last: !enabled ? null : input.provider === 'claude' ? last :
            { ...last, trigger: 'auto', phase: 'resumed' } }
      },
      'compact.anwenden': input => {
        changes.push(input)
        enabled = input.mode === 'enable'
        return { status: 'done', provider: input.provider, mode: input.mode }
      }
    } })
    const v = await mount(panel, { host, locale })
    try {
      const tree = () => JSON.stringify(v.tree())
      await v.select(tabs, 'process')
      assert.equal(count, 0)
      for (const word of ['Compact Hooks', 'vorgehen stand', de ? 'Versionswechsel' : 'version switch',
        de ? 'Kennungen' : 'identifiers', de ? 'keine Ausführung' : 'does not prove execution']) assert.ok(tree().includes(word), word)
      for (const provider of providers) {
        const claude = provider === 'claude'
        const button = { text: (de ? 'Vorschau' : 'Preview') + ' · ' + (claude ? 'Claude Code' : 'Codex') }
        for (const mode of ['enable', 'remove'] as const) {
          const confirm = { text: mode === 'enable' ? de ? 'Einrichtung bestätigen' : 'Confirm setup'
            : de ? 'Rückbau bestätigen' : 'Confirm removal' }
          const before = changes.length
          assert.equal(v.find(confirm), null)
          await v.press(button)
          assert.ok(tree().includes(claude ? '.claude/settings.local.json' : '.codex/hooks.json'))
          assert.ok(!tree().includes(token))
          assert.ok(tree().includes('books'))
          if (mode === 'remove') {
            assert.ok(tree().includes(de ? 'Veraltete Bindung' : 'Outdated binding'))
            assert.ok(tree().includes(claude ? de ? 'Zwischenstand gesichert' : 'Checkpoint saved'
              : de ? 'Wiederaufnahme gemeldet' : 'Resume reported'))
          }
          await v.press({ text: de ? 'Abbrechen' : 'Cancel' })
          assert.equal(v.find(confirm), null)
          await v.press(button)
          assert.equal(changes.length, before)
          await v.press(confirm)
          assert.equal(v.find(confirm), null)
          assert.deepEqual(changes[before], { fokus, provider, mode, token })
        }
      }
      assert.equal(changes.length, 4)
      assert.equal(count, 8)
      assert.deepEqual(v.errors, [])
      assert.deepEqual(v.warnings, [])
      assert.deepEqual(v.persisted, { plugin: {}, workspace: {}, storage: {} })
      assert.equal(host.callsOf('agent.launch').length, 0)
    } finally { await v.unmount() }
  })
}

test('Compact Hooks · discard previews on provider, tab and workspace changes', async () => {
  const host = mockHost({ results, requests: {
    'lage.lesen': { status: 'unterlagen', fokus },
    'compact.plan': ({ provider }) => provider === 'claude' ? preview : { status: 'conflict' }
  } })
  const v = await mount(panel, { host, locale: 'en' })
  const tabs = { label: 'Project Overview' }
  const check = { text: 'Preview · Claude Code' }
  const apply = { text: 'Confirm setup' }
  try {
    await v.select(tabs, 'process')
    await v.press(check)
    await v.press({ text: 'Preview · Codex' })
    assert.equal(v.find(apply), null)
    assert.ok(JSON.stringify(v.tree()).includes('ambiguous'))
    await v.press(check)
    await v.select(tabs, 'overview')
    await v.select(tabs, 'process')
    assert.equal(v.find(apply), null)
    await v.press(check)
    await v.emit('workspace.changed', { context: null })
    await v.emit('workspace.changed', { context: kontext })
    await v.select(tabs, 'process')
    assert.equal(v.find(apply), null)
    assert.deepEqual(v.errors, [])
  } finally { await v.unmount() }
})
