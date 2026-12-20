import { assert, mockHost, mount, mountWorker, test } from 'orca/testing'
import type { OrcaWorkerApi } from 'orca/worker'
import * as panel from './panel'
import { fokus, results } from './panel.check.ts'
import { weckanlaesse, weckerGueltig, type Stundenstand, type Wecker } from './protokoll'
import { runde } from './runde'

const token = 'b'.repeat(64)
const ort = { id: fokus, name: 'Books', kind: 'worktree', hostId: 'local', branch: 'books', path: '/test' }
const list = { workspaces: [ort], truncated: false }
const base: Stundenstand = {
  project: 'books', run: 'abc1234567', mode: 'pause', time: Date.now(), next: Date.now() + 600000,
  sent: null, report: null, attempt: null
}
const empty: Wecker = { selected: [], alerts: [], unknown: [], time: null }
const checked: Wecker = { selected: ['quota', 'mail'], alerts: ['mail'], unknown: ['quota'], time: base.time - 10000 }

test('Watch · only selected, unique codes and valid timestamps, no raw data', () => {
  for (const w of [empty, checked]) assert.ok(weckerGueltig(w))
  for (const bad of [null, [], {}, { ...checked, text: 'extra' }, { ...empty, alerts: ['idle'] },
    { ...checked, unknown: ['mail'] }, { ...checked, time: 'now' }, { ...checked, time: -1 },
    { ...checked, time: 0.1 }, { ...checked, time: Number.MAX_SAFE_INTEGER }])
    assert.ok(!weckerGueltig(bad))
  for (const key of ['selected', 'alerts', 'unknown']) {
    for (const value of [null, 'mail', ['mail', 'mail'], ['other'], [['mail']], [12], ['--freigabe']])
      assert.ok(!weckerGueltig({ ...checked, [key]: value }))
  }
})

test('Watch · one current active preview, one exact change in the same project and run', async () => {
  const host = mockHost({ results: { ...results, 'workspace.list': list } })
  let valid = true
  let before: Stundenstand = { ...base, watch: empty }
  const done: Stundenstand = { ...base, watch: { ...empty, selected: ['idle'] } }
  let after = done
  const calls: unknown[] = []
  const worker = await mountWorker({ default: (api: OrcaWorkerApi) => runde(api, async (_, key, option) => {
    if (!key) return { ...before, status: 'preview', token }
    calls.push([key, option])
    return { ...after, status: 'done' }
  }, async () => valid) }, { host })
  const plan = async () => {
    const p = await worker.request('runde.plan', { fokus })
    if (p.status !== 'preview') throw Error(p.status)
    assert.ok(!('token' in p))
    return { fokus, karte: p.karte, code: 'idle' as const }
  }
  const apply = (p: Awaited<ReturnType<typeof plan>>) => worker.request('runde.wecker', p)
  try {
    for (before of [base, { ...base, mode: 'enable', watch: empty }, { ...base, mode: 'resume', watch: empty }] satisfies Stundenstand[])
      assert.equal((await apply(await plan())).status, 'changed')
    before = { ...base, watch: empty }
    const old = await plan()
    const p = await plan()
    assert.equal((await apply(old)).status, 'changed')
    for (const code of [undefined, '', null, 'other', ['idle'], 'idle --freigabe'])
      assert.equal((await apply({ ...p, code: code as 'idle' })).status, 'changed')
    assert.equal((await worker.request('runde.anwenden', p)).status, 'changed')
    valid = false
    assert.equal((await apply(p)).status, 'package')
    valid = true
    const moved = await plan()
    host.respond('workspace.list', { ...list, workspaces: [{ ...ort, path: '/changed' }] })
    assert.equal((await apply(moved)).status, 'binding')
    host.respond('workspace.list', list)
    assert.deepEqual(calls, [])
    const current = await plan()
    assert.equal((await apply(current)).status, 'done')
    assert.equal((await apply(current)).status, 'changed')
    assert.deepEqual(calls, [[token, '--wecker-idle']])
    for (after of [base, before, { ...done, mode: 'resume' }, { ...done, run: 'ba01234567' },
      { ...done, project: 'other' }, { ...done, watch: { ...empty, selected: ['idle', 'mail'] } }] satisfies Stundenstand[])
      assert.equal((await apply(await plan())).status, 'unknown')
    before = { ...base, watch: { ...empty, selected: ['bad'] } as unknown as Wecker }
    assert.equal((await worker.request('runde.plan', { fokus })).status, 'binding')
    assert.equal(host.callsOf('agent.launch').length, 0)
  } finally { await worker.deactivate() }
})

for (const locale of ['de', 'en']) {
  const de = locale === 'de'
  const open = { text: de ? 'Stündliche Prüfrunde' : 'Hourly review' }
  const pause = { text: de ? 'Pausieren' : 'Pause' }
  const cancel = { text: de ? 'Abbrechen' : 'Cancel' }
  const again = { text: de ? 'Neue Vorschau laden' : 'Load new preview' }
  const labels = de ? ['Leerlauf', 'Post', 'Status', 'Kontingent', 'Updates'] :
    ['Idle time', 'Mail', 'Status', 'Quota', 'Updates']
  const preview = (i: number) => ({ text: (de ? 'Vorschau · ' : 'Preview · ') + labels[i] })

  test('Watch · preview, cancel, enable and disable each condition, then pause · ' + locale, async () => {
    let watch = checked
    const changes: string[] = []
    const local = mockHost({ results: { ...results, 'workspace.list': list } })
    const worker = await mountWorker({ default: (api: OrcaWorkerApi) => runde(api, async (_, key, option) => {
      if (!key) return { ...base, watch, status: 'preview', token }
      assert.equal(key, token)
      changes.push(option ?? 'pause')
      if (!option) return { ...base, status: 'done', mode: 'resume', watch }
      const c = weckanlaesse.find(c => option === '--wecker-' + c)!
      watch = { ...empty, selected: watch.selected.includes(c) ? watch.selected.filter(k => k !== c) : [...watch.selected, c] }
      return { ...base, status: 'done', watch }
    }, async () => true) }, { host: local })
    const host = mockHost({ results, requests: {
      'lage.lesen': { status: 'unterlagen', fokus },
      'runde.plan': d => worker.request('runde.plan', d),
      'runde.anwenden': d => worker.request('runde.anwenden', d),
      'runde.wecker': d => worker.request('runde.wecker', d)
    } })
    const v = await mount(panel, { host, locale })
    try {
      const tree = () => JSON.stringify(v.tree())
      await v.press(open)
      for (const word of [de ? 'Letzte Weckerprüfung' : 'Last watch check', de ? 'Offene Übergaben prüfen' : 'Review pending handoffs',
        de ? 'Unbekannt · Daten fehlen' : 'Unknown · missing data', new Date(checked.time!).toLocaleString(locale)])
        assert.ok(tree().includes(word), word)
      await v.press(preview(0))
      await v.press(cancel)
      assert.ok(v.find(pause))
      assert.deepEqual(changes, [])
      for (const [i, code] of weckanlaesse.entries()) {
        for (let j = 0; j < 2; j++) {
          const selected = watch.selected.includes(code)
          const confirm = { text: selected ? (de ? 'Ausschalten' : 'Disable') : (de ? 'Einschalten' : 'Enable') }
          assert.equal(v.find(confirm), null)
          await v.press(preview(i))
          assert.equal(v.find(pause), null)
          assert.ok(!tree().includes(token))
          for (const word of de ? [selected ? 'stündlichen Erinnerung' : 'stündliche Erinnerung', 'Keine zweite Automation', 'KI-Kontingent', 'keine externen Kontakte', 'Pausieren']
            : ['hourly reminder', 'No second automation', 'AI quota', 'external contacts', 'Pause'])
            assert.ok(tree().includes(word), word)
          assert.equal(changes.length, 2 * i + j)
          await v.press(confirm)
          assert.equal(changes.at(-1), '--wecker-' + code)
          assert.equal(watch.selected.includes(code), !selected)
          assert.ok(tree().includes(de ? 'Wecker geändert' : 'Watch updated'))
          assert.equal(v.find(preview(i)), null)
          await v.press(again)
        }
      }
      await v.press(pause)
      assert.equal(changes.at(-1), 'pause')
      assert.equal(changes.length, 11)
      assert.equal(v.find(again), null)
      assert.ok(tree().includes(de ? 'Pausiert' : 'Paused'))
      assert.deepEqual(v.errors, [])
      assert.deepEqual(v.warnings, [])
      assert.equal(local.callsOf('agent.launch').length, 0)
    } finally { await v.unmount(); await worker.deactivate() }
  })

  test('Watch · no changes offered for earlier helpers or inactive reviews · ' + locale, async () => {
    let current = base
    const host = mockHost({ results, requests: {
      'lage.lesen': { status: 'unterlagen', fokus },
      'runde.plan': () => ({ ...current, status: 'preview', karte: 'test' })
    } })
    const v = await mount(panel, { host, locale })
    try {
      for (current of [base, { ...base, mode: 'enable', watch: empty }, { ...base, mode: 'resume', watch: checked }] satisfies Stundenstand[]) {
        await v.press(open)
        assert.equal(!!v.find(pause), current.mode === 'pause')
        for (const i of labels.keys()) assert.equal(v.find(preview(i)), null)
        await v.press(cancel)
      }
      assert.deepEqual(v.errors, [])
    } finally { await v.unmount() }
  })
}
