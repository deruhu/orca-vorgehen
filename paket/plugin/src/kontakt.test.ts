import { assert, mockHost, mount, mountWorker, test } from 'orca/testing'
import type { OrcaWorkerApi } from 'orca/worker'
import { kontakt } from './kontakt'
import { contactResult, type Channel, type ContactResult, type Contacts } from './kontaktdaten'
import * as panel from './panel'
import { fokus, kontext, library, results } from './panel.check.ts'

const token = 'a'.repeat(64)
const signal: Channel = {
  kind: 'signal', target: 'Test A', token, enabled: false, details: false, health: 'off', checked: null,
  pending: 0, accepted: 0, replied: 0, uncertain: 0
}
const gitlab: Channel = { ...signal, kind: 'gitlab', target: 'books.invalid · 4 #12', token: 'b'.repeat(64), details: true }
const status = (a = signal, b = gitlab): Contacts => ({ status: 'ok', project: 'books', run: 'abcdef0123', channels: [a, b] })
const active: Channel = { ...signal, token: 'c'.repeat(64), enabled: true, health: 'waiting' }
const view = { status: 'ok', fokus, lage: library } as const
const files = { status: 'unterlagen', fokus } as const

test('Contact · only the agreed metadata, both services and distinct choices', () => {
  const unknown = { status: 'unknown' }
  const empty = status({ ...signal, token: '', target: '' }, { ...gitlab, token: '', target: '' })
  for (const r of [empty, status(), status(gitlab, active), status({ ...signal, target: 'A'.repeat(180) })])
    assert.deepEqual(contactResult(r), r)
  for (const change of [
    { channels: null }, { channels: [null, gitlab] }, { channels: [signal] }, { channels: [signal, gitlab, signal] },
    { channels: [signal, signal] }, { project: '../test' }, { run: 'xyz' }, { message: 'unexpected' }
  ]) assert.deepEqual(contactResult({ ...status(), ...change }), unknown)
  for (const change of [
    { kind: 'other' }, { target: 'x'.repeat(181) }, { target: 'A\nB' }, { target: 'a\u202eb' },
    { target: ' ' }, { target: '' }, { token: '' }, { token: [token] }, { token: gitlab.token },
    { target: '', token: '', enabled: true }, { enabled: 1 }, { details: 'false' }, { checked: Number.MAX_SAFE_INTEGER },
    { health: 'sent' }, { pending: -1 }, { accepted: 0.1 }, { replied: null }, { uncertain: '1' }, { account: 'unexpected' }
  ]) assert.deepEqual(contactResult({ ...status(), channels: [{ ...signal, ...change }, gitlab] }), unknown)
  for (const status of ['version', 'binding', 'disabled', 'busy', 'unknown', 'runtime', 'package', 'changed']) {
    assert.deepEqual(contactResult({ status }), { status })
    assert.deepEqual(contactResult({ status, message: 'unexpected' }), unknown)
  }
})

test('Contact · worker binds one choice to the checked package, focus, path, channel and scope', async () => {
  const ort = { id: fokus, name: 'Books', kind: 'worktree', hostId: 'local', branch: 'books', path: '/test' }
  const host = mockHost({ results: { ...results, 'workspace.list': { workspaces: [ort], truncated: false } } })
  let valid = false
  let moved = false
  let response = status(active)
  const calls: unknown[] = []
  const worker = await mountWorker({ default: (api: OrcaWorkerApi) => kontakt(api, async (_, key, enabled) => {
    calls.push([key, enabled])
    if (moved) host.respond('workspace.list', { workspaces: [{ ...ort, path: '/changed' }], truncated: false })
    return key && enabled ? response : status()
  }, async () => valid) }, { host })
  const check = () => worker.request('kontakt.stand', { fokus })
  const choose = (key = token, aktiv = true) => worker.request('kontakt.setzen', { fokus, token: key, aktiv })
  try {
    assert.equal((await check()).status, 'package')
    valid = true
    assert.equal((await choose()).status, 'changed')
    assert.equal((await worker.request('kontakt.stand', { fokus: 'other' })).status, 'binding')
    assert.equal(calls.length, 0)
    assert.deepEqual(await check(), status())
    assert.equal((await choose('', true)).status, 'changed')
    assert.equal((await choose(token, false)).status, 'changed')
    assert.deepEqual(await choose(), status(active))
    assert.equal((await choose()).status, 'changed')
    assert.deepEqual(await choose(active.token, false), status())
    assert.deepEqual(calls, [[undefined, undefined], [token, true], [active.token, false]])
    for (response of [status(), status({ ...active, token }), status({ ...active, details: true }),
      status({ ...active, target: 'Other' }), { ...status(active), run: '0123456789' }]) {
      await check()
      assert.equal((await choose()).status, 'unknown')
      assert.equal((await choose()).status, 'changed')
    }
    moved = true
    assert.equal((await check()).status, 'unknown')
    assert.equal((await choose()).status, 'changed')
    assert.equal(host.callsOf('agent.launch').length, 0)
  } finally { await worker.deactivate() }
})

for (const locale of ['de', 'en']) {
  const de = locale === 'de'
  const tabs = { label: de ? 'Projektlage' : 'Project Overview' }
  const review = de ? 'Freigabe prüfen' : 'Review access'
  const refresh = de ? 'Stand neu laden' : 'Reload status'
  test('Contact · review, cancel, enable, inspect and revoke each service · ' + locale, async () => {
    let current = status()
    let checks = 0
    const changes: boolean[] = []
    const host = mockHost({ results, requests: {
      'lage.lesen': de ? view : files,
      'kontakt.stand': input => { assert.deepEqual(input, { fokus }); checks++; return current },
      'kontakt.setzen': input => {
        const channel = current.channels.find(c => c.token === input.token)!
        assert.deepEqual(input, { fokus, token: channel.token, aktiv: !channel.enabled })
        changes.push(input.aktiv)
        return current = input.aktiv ? { ...current, channels: current.channels.map(c => c !== channel ? c : {
          ...c, enabled: true, token: active.token, health: 'error', checked: Date.now() - 3600000,
          pending: 2, accepted: 3, replied: 4, uncertain: 5
        }) } : status()
      }
    } })
    const v = await mount(panel, { host, locale })
    try {
      const tree = () => JSON.stringify(v.tree())
      assert.equal(checks, 0)
      await v.press({ text: 'Signal & GitLab' })
      assert.equal(checks, 1)
      for (const word of [de ? 'KONTAKT.md' : 'CONTACT.md', '--configure signal', '--configure gitlab', '--serve'])
        assert.ok(tree().includes(word), word)
      for (const name of ['Signal', 'GitLab']) {
        const c = name === 'Signal' ? signal : gitlab
        const enable = de ? name + ' einschalten' : 'Enable ' + name
        const enter = { text: review + ' · ' + name }
        assert.equal(v.find({ text: enable }), null)
        await v.press(enter)
        for (const word of ['books', current.run, c.target, de ? 'Fragenkennungen und Zähler' : 'Question IDs and counts',
          de ? 'Prüfzeit' : 'check time', de ? 'Eingangsstatus' : 'receipt status', de ? 'KI-Kosten' : 'AI costs',
          de ? 'Modellkontingent' : 'model quota', de ? 'aktuelle Leitung' : 'current lead',
          de ? 'im lokalen Gespräch' : 'local conversation', de ? 'dasselbe Gespräch' : 'same conversation']) assert.ok(tree().includes(word), word)
        assert.equal(tree().includes(de ? 'Kurztexte' : 'short summaries'), c.details)
        assert.ok(!tree().includes(c.token))
        await v.press({ text: de ? 'Abbrechen' : 'Cancel' })
        assert.equal(v.find({ text: enable }), null)
        await v.press(enter)
        await v.press({ text: enable })
        for (const word of de ? ['Störung', 'veraltet', 'Angefragt', 'Zustellung unklar', 'angenommen', 'Antwort belegt']
          : ['Service error', 'outdated', 'Requested', 'Delivery unclear', 'Accepted', 'Reply confirmed'])
          assert.ok(tree().includes(word), word)
        assert.ok(!tree().includes(active.token))
        await v.press({ text: de ? name + ' widerrufen' : 'Revoke ' + name })
      }
      assert.deepEqual(changes, [true, false, true, false])
      await v.press({ text: refresh })
      assert.equal(checks, 2)
      assert.deepEqual(v.errors, [])
      assert.deepEqual(v.warnings, [])
      assert.equal(host.callsOf('agent.launch').length, 0)
    } finally { await v.unmount() }
  })

  test('Contact · no controls without setup, on malformed data or across project changes · ' + locale, async () => {
    let current = status({ ...signal, target: '', token: '', health: 'error' }, { ...gitlab, target: '', token: '' })
    const host = mockHost({ results, requests: {
      'lage.lesen': files, 'kontakt.stand': () => current
    } })
    const v = await mount(panel, { host, locale })
    try {
      const tree = () => JSON.stringify(v.tree())
      await v.select(tabs, 'contact')
      assert.ok(tree().includes(de ? 'Nicht eingerichtet' : 'Not configured'))
      assert.ok(tree().includes(de ? 'Störung' : 'Service error'))
      assert.ok(!tree().includes(review))
      current = status({ ...signal, health: 'error' })
      await v.press({ text: refresh })
      assert.ok(tree().includes(de ? 'ruht der Kontakt' : 'Contact paused'))
      current = status({ ...active, target: 'unexpected\nmessage' })
      await v.press({ text: refresh })
      assert.ok(!tree().includes('unexpected'))
      assert.ok(!tree().includes(review))
      current = status(active)
      await v.press({ text: refresh })
      assert.ok(tree().includes(de ? 'Prüfzeit unbekannt' : 'Check time unknown'))
      const enter = { text: review + ' · GitLab' }
      await v.press(enter)
      await v.select(tabs, 'overview')
      await v.select(tabs, 'contact')
      assert.ok(v.find(enter))
      await v.press(enter)
      const context = { ...kontext, workspaceId: 'identity:other' }
      host.respond('workspace.readContext', context)
      await v.emit('workspace.changed', { context })
      assert.ok(!tree().includes(gitlab.target))
      assert.deepEqual(v.errors, [])
    } finally { await v.unmount() }
  })
}

test('Contact · version, denied access and independent status when both are on', async () => {
  let current: ContactResult = { status: 'version' }
  const host = mockHost({ results, requests: {
    'lage.lesen': files,
    'kontakt.stand': () => current
  } })
  const v = await mount(panel, { host, locale: 'en' })
  try {
    await v.select({ label: 'Project Overview' }, 'contact')
    assert.ok(v.find({ text: 'Check project version' }))
    const reload = { text: 'Reload status' }
    current = { status: 'disabled' }
    await v.press(reload)
    assert.ok(JSON.stringify(v.tree()).includes('Project overview not authorized'))
    assert.equal(v.find({ text: 'Review access · Signal' }), null)
    current = status(active, { ...gitlab, enabled: true, health: 'ok', checked: Date.now() })
    await v.press(reload)
    assert.ok(v.find({ text: 'Revoke Signal' }))
    assert.ok(v.find({ text: 'Revoke GitLab' }))
    assert.ok(v.find({ text: 'Check passed' }))
    assert.deepEqual(v.errors, [])
  } finally { await v.unmount() }
})
