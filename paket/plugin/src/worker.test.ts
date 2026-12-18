import { createHash } from 'node:crypto'
import { lstat, mkdir, mkdtemp, readdir, rmdir, symlink, unlink, writeFile } from 'node:fs/promises'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { assert, mockHost, mount, mountWorker, test } from 'orca/testing'
import { beispiel, fokus, gleich, kontext, results } from './panel.check.ts'
import * as main from './worker'
import * as panel from './panel'

test('Nur die eigene reguläre Datei, Fokus zweimal prüfen, Zusatzdaten verwerfen', async () => {
  const zuhause = await mkdtemp(join(tmpdir(), 'lage-'))
  const zuvor = process.env.HOME
  const basis = join(zuhause, '.orca-vorgehen')
  const ordner = join(basis, 'ansichten')
  const hash = createHash('sha256').update(fokus, 'utf8').digest('hex')
  const datei = join(ordner, hash + '.json')
  const daten = { schema: 1, arbeitsbereich: hash, ...beispiel, zusatz: 'ausblenden' }
  const projekt = join(zuhause, 'koordination')
  const marker = join(projekt, 'projekt.json')
  const ort = { id: fokus, name: 'Atelier', path: zuhause, kind: 'worktree', hostId: 'local', branch: 'papier' }
  const liste = { workspaces: [ort], truncated: false }
  const host = mockHost({ results: { ...results, 'workspace.list': liste } })
  const worker = await mountWorker(main, { host })
  const lesen = () => worker.request('lage.lesen')
  try {
    process.env.HOME = zuhause
    assert.equal(homedir(), zuhause)
    await mkdir(ordner, { recursive: true })
    assert.deepEqual(await lesen(), { status: 'fehlt' })
    await symlink(basis, projekt, 'dir')
    assert.deepEqual(await lesen(), { status: 'fehler' })
    await unlink(projekt)
    await mkdir(projekt)
    assert.deepEqual(await lesen(), { status: 'fehlt' })
    await symlink('fremd', marker)
    assert.deepEqual(await lesen(), { status: 'fehler' })
    await unlink(marker)
    await writeFile(marker, 'Kein JSON. Kein Inhalt darf im Panel erscheinen.')
    assert.deepEqual(await lesen(), { status: 'unterlagen', fokus })
    for (const fremd of [{ ...liste, truncated: true }, { ...liste, workspaces: [ort, ort] },
      { ...liste, workspaces: [{ ...ort, hostId: 'remote' }] }]) {
      host.respond('workspace.list', fremd)
      assert.deepEqual(await lesen(), { status: 'fokus' })
    }
    host.respond('workspace.list', liste)
    await writeFile(datei, JSON.stringify(daten))
    assert.deepEqual(await lesen(), { status: 'ok', fokus, lage: beispiel })
    const f = { id: 'E1', frage: 'Frist?' }
    const fachfragen = { offen: [f], danach: 'Abgleich' }
    await writeFile(datei, JSON.stringify({ ...daten, fachfragen: { ...fachfragen, offen: [{ ...f, privat: 'x' }] } }))
    assert.deepEqual(await lesen(), { status: 'ok', fokus, lage: { ...beispiel, fachfragen } })
    for (const offen of [[f, f], [{ ...f, id: '1' }], [{ ...f, frage: 'x'.repeat(501) }]]) {
      await writeFile(datei, JSON.stringify({ ...daten, fachfragen: { offen, danach: '' } }))
      assert.deepEqual(await lesen(), { status: 'fehler' })
    }
    await writeFile(datei, JSON.stringify(daten))
    const erweitert = {
      empfehlung_en: 'Prefer Blau.', hinweise_en: ['Missing measurement.'],
      budgets: [{ ...beispiel.budgets![0], sperre_en: null }, { ...beispiel.budgets![1], sperre_en: 'Awaiting approval' }]
    }
    await writeFile(datei, JSON.stringify({ ...daten, ...erweitert, empfehlung_en: 'Prefer\tBlau.', zusatz_en: 'hidden' }))
    assert.deepEqual(await lesen(), { status: 'ok', fokus, lage: { ...beispiel, ...erweitert } })
    for (const falsch of [
      { empfehlung_en: null }, { empfehlung_en: 7 }, { empfehlung_en: 'x'.repeat(4097) },
      { hinweise_en: null }, { hinweise_en: 'Text' }, { hinweise_en: [false] }, { hinweise_en: Array(41).fill('x') },
      { hinweise_en: ['x'.repeat(1025)] },
      ...[7, '', 'x'.repeat(1025)].map(sperre_en => ({ budgets: [{ ...beispiel.budgets![0], sperre_en }] }))
    ]) {
      await writeFile(datei, JSON.stringify({ ...daten, ...falsch }))
      assert.deepEqual(await lesen(), { status: 'fehler' })
    }
    await writeFile(datei, JSON.stringify(daten))
    const ansicht = await mount(panel, { locale: 'de', host })
    try {
      assert.ok(ansicht.find({ text: 'Atelier' }))
      await ansicht.select({ label: 'Offene Aufgabe' }, '1')
      assert.ok(String(ansicht.valueOf({ label: 'Vorschlag für die Leitung' })).includes('Papier wählen'))
      assert.deepEqual(ansicht.errors, [])
      assert.deepEqual(ansicht.warnings, [])
      assert.deepEqual(ansicht.refusals, [])
    } finally { await ansicht.unmount() }
    assert.deepEqual(await worker.request('lage.lesen', { pfad: 'fremd', id: 'fremd' } as never), { status: 'fehler' })
    await writeFile(datei, JSON.stringify({ ...daten, abgleich: undefined }))
    const vorher = await lesen()
    assert.ok(vorher.status === 'ok' && !Object.hasOwn(vorher.lage, 'abgleich'))
    for (const abgleich of ['__proto__', 'constructor', ['passt'], 'grün', null]) {
      await writeFile(datei, JSON.stringify({ ...daten, abgleich }))
      assert.deepEqual(await lesen(), { status: 'ok', fokus, lage: { ...beispiel, abgleich: 'unbekannt' } })
    }
    const paar = gleich.map(a => ({ ...a, intern: 'ausblenden' }))
    await writeFile(datei, JSON.stringify({ ...daten, auftraege: paar }))
    assert.deepEqual(await lesen(), { status: 'ok', fokus, lage: { ...beispiel, auftraege: gleich } })
    for (const falsch of [
      { frei: 0 }, { frei: 'false' }, { frei: null }, { bezug: 'abcd' }, { bezug: 'abcD123456' },
      { bezug: '123456789ab' }, { bezug: 'abc123456g' }, { bezug: 1234567890 }, { bezug: null }
    ]) {
      await writeFile(datei, JSON.stringify({ ...daten, auftraege: [{ ...gleich[0], ...falsch }] }))
      assert.deepEqual(await lesen(), { status: 'fehler' })
    }
    for (const auftraege of [
      Array(301).fill(gleich[0]),
      Array(300).fill({ ...gleich[0], titel: 'ä'.repeat(250) })
    ]) {
      await writeFile(datei, JSON.stringify({ ...daten, auftraege }))
      assert.deepEqual(await lesen(), { status: 'fehler' })
    }
    await writeFile(datei, JSON.stringify({ ...daten, auftraege: undefined, entscheidungen: undefined }))
    assert.deepEqual(await lesen(), { status: 'ok', fokus, lage: { ...beispiel, auftraege: null, entscheidungen: null } })
    await writeFile(datei, JSON.stringify(daten))
    let wechsel = false
    host.respond('workspace.readContext', () => {
      if (wechsel) return { ...kontext, workspaceId: 'identity:stift' }
      wechsel = true
      return kontext
    })
    assert.deepEqual(await lesen(), { status: 'fokus' })
    host.respond('workspace.readContext', { branch: 'papier', displayName: 'Atelier', terminals: [] })
    assert.deepEqual(await lesen(), { status: 'fokus' })
    host.respond('workspace.readContext', kontext)
    await writeFile(datei, JSON.stringify({ ...daten, arbeitsbereich: 'fremd' }))
    assert.deepEqual(await lesen(), { status: 'fremd' })
    for (const inhalt of ['{', JSON.stringify({ ...daten, schema: 2 }), JSON.stringify({ ...daten, zeit: null })]) {
      await writeFile(datei, inhalt)
      assert.deepEqual(await lesen(), { status: 'fehler' })
    }
    assert.ok((await lstat(datei)).isFile())
    await unlink(datei)
    await symlink('fremd.json', datei)
    assert.deepEqual(await lesen(), { status: 'fehler' })
    assert.deepEqual(worker.logs, [])
    assert.deepEqual(worker.posts, [])
    assert.deepEqual(worker.refusals, [])
    assert.ok(host.calls.every(c => ['workspace.readContext', 'workspace.list', 'events.subscribe', 'plugin.request'].includes(c.method)))
  } finally {
    if (zuvor === undefined) delete process.env.HOME
    else process.env.HOME = zuvor
    await worker.deactivate()
    if ((await readdir(ordner)).includes(hash + '.json')) await unlink(datei)
    if ((await readdir(zuhause)).includes('koordination')) {
      if ((await lstat(projekt)).isSymbolicLink()) await unlink(projekt)
      else {
        if ((await readdir(projekt)).includes('projekt.json')) await unlink(marker)
        await rmdir(projekt)
      }
    }
    for (const dir of [ordner, basis, zuhause]) {
      assert.deepEqual(await readdir(dir), [])
      await rmdir(dir)
    }
  }
})
