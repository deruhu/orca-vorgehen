import { assert, mockHost, mountWorker, test } from 'orca/testing'
import { beispiel, kontext, fokus } from './panel.check.ts'
import * as main from './worker'
import { auftrag, paketprobe } from './start'

test('Die sechzehn Dateien für den Einstieg sind Teil der Installation', async () => {
  assert.equal(await paketprobe(), true)
})

import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { mkdtempSync, rmdirSync } from 'node:fs'
import { mount } from 'orca/testing'
import * as panel from './panel'
import type { Weg } from './protokoll'

const leer = mkdtempSync(join(tmpdir(), 'Papier & Stift-'))
process.once('exit', () => rmdirSync(leer))
const ort = { id: fokus, name: 'Atelier', path: leer, kind: 'worktree', hostId: 'local', branch: 'papier' }
const liste = { workspaces: [ort], truncated: false }
function umgebung() {
  return mockHost({ capabilities: ['workspace:read', 'agent:launch'], results: {
    'workspace.readContext': kontext, 'workspace.list': liste,
    'terminal.list': { terminals: [{ id: 'leitung' }], truncated: false },
    'agent.launch': { terminalId: 'leitung' }
  } })
}
async function bereit(worker: Awaited<ReturnType<typeof mountWorker>>, weg: Weg = 'einrichten') {
  const v = await worker.request('start.vorschau', { weg })
  if (v.status !== 'bereit') throw Error(v.status)
  assert.equal(v.ort, ort.path)
  assert.equal(v.weg, weg)
  return { karte: v.karte, agent: 'codex', sprache: 'de' as const }
}

for (const weg of ['einrichten', 'stand'] as const) {
  test(weg + ' startet nur einmal, im richtigen Projekt und mit dem installierten Skill', async () => {
    const host = umgebung()
    const worker = await mountWorker(main, { host })
    try {
      const anfrage = await bereit(worker, weg)
      assert.equal(host.callsOf('agent.launch').length, 0)
      const ergebnisse = await Promise.all([worker.request('start.leitung', anfrage), worker.request('start.leitung', anfrage)])
      assert.deepEqual(ergebnisse.map(r => r.status).sort(), ['gestartet', 'ort'])
      const aufrufe = host.callsOf('agent.launch')
      assert.equal(aufrufe.length, 1)
      const p = aufrufe[0] as { workspaceId: string; agent: string; prompt: string }
      assert.equal(p.workspaceId, fokus)
      assert.equal(p.agent, 'codex')
      assert.ok(p.prompt.includes(weg === 'stand' ? 'vorgehen stand' : 'vorgehen init'))
      assert.ok(p.prompt.includes(JSON.stringify(resolve('skills/entwicklung-mit-orca/SKILL.md'))))
      for (const regel of ['eigene SysEng-Sitzung', 'andere Rolle', 'beide Richtungen',
        'Vor betroffenem Bau', 'unbeteiligte Sitzung', 'Leitung validiert selbst']) assert.ok(p.prompt.includes(regel))
      assert.ok(!p.prompt.includes(ort.path))
      assert.equal((await worker.request('start.vorschau', { weg })).status, 'aktiv')
      assert.deepEqual(worker.refusals, [])
    } finally { await worker.deactivate() }
  })
}

test('Remote, Doppeldeutigkeit, abgeschnittene Liste, Wechsel und ungültige Auswahl sperren den Start', async () => {
  const host = umgebung()
  const w = await mountWorker(main, { host })
  try {
    for (const zeilen of [
      { ...liste, truncated: true }, { ...liste, workspaces: [ort, ort] }, { ...liste, workspaces: [] },
      { ...liste, workspaces: [{ ...ort, hostId: 'ssh:andere' }] }, { ...liste, workspaces: [{ ...ort, hostId: null }] }
    ]) {
      host.respond('workspace.list', zeilen)
      assert.deepEqual(await w.request('start.vorschau', { weg: 'stand' }), { status: 'ort' })
    }
    host.respond('workspace.list', liste)
    const eins = await bereit(w)
    host.respond('workspace.readContext', { ...kontext, workspaceId: 'identity:zweites' })
    assert.deepEqual(await w.request('start.leitung', eins), { status: 'ort' })
    host.respond('workspace.readContext', kontext)
    assert.deepEqual(await w.request('start.leitung', eins), { status: 'ort' })
    const zwei = await bereit(w)
    host.respond('workspace.list', { ...liste, workspaces: [{ ...ort, path: ort.path + '-neu' }] })
    assert.deepEqual(await w.request('start.leitung', zwei), { status: 'ort' })
    host.respond('workspace.list', liste)
    assert.deepEqual(await w.request('start.leitung', { ...await bereit(w), agent: 'fremd' }), { status: 'ort' })
    assert.equal(host.callsOf('agent.launch').length, 0)
  } finally { await w.deactivate() }
})

test('Unklare Rückmeldung startet nicht erneut und enthält keinen Fehlertext', async () => {
  const host = umgebung()
  host.respond('agent.launch', () => { throw Error('private Meldung') })
  const w = await mountWorker(main, { host })
  try {
    const wahl = await bereit(w)
    assert.deepEqual(await w.request('start.leitung', wahl), { status: 'unklar' })
    assert.deepEqual(await w.request('start.vorschau', { weg: 'stand' }), { status: 'unklar' })
    assert.equal(host.callsOf('agent.launch').length, 1)
  } finally { await w.deactivate() }
})

test('Ausprobieren prüft das Paket und zeigt die Beispielaufgabe auch ohne Projekt', async () => {
  const host = mockHost({ results: { 'workspace.readContext': null }, requests: {
    'lage.lesen': { status: 'fokus' }, 'start.probe': { ok: true }
  } })
  const v = await mount(panel, { locale: 'de', host })
  try {
    await v.press({ text: 'Ausprobieren' })
    assert.ok(v.find({ text: '16 Paketdateien geprüft' }))
    await v.select({ label: 'Offene Aufgabe' }, '0')
    assert.ok(v.find({ text: /Beispiel erfolgreich/ }))
    assert.equal(v.find({ label: 'Vorschlag für die Leitung' }), null)
    await v.press({ text: 'Beenden' })
    assert.ok(v.find({ label: 'Arbeitsbereich auswählen' }))
    assert.equal(host.callsOf('agent.launch').length, 0)
    assert.deepEqual(v.errors, [])
    assert.deepEqual(v.warnings, [])
  } finally { await v.unmount() }
})

test('Einrichten im Panel erfordert Wahl und Klick, Fokuswechsel verwirft die Auswahl', async () => {
  const host = umgebung()
  const w = await mountWorker(main, { host })
  const oberflaeche = mockHost({ results: { 'workspace.readContext': kontext }, requests: {
    'lage.lesen': { status: 'fehlt' },
    'start.vorschau': input => w.request('start.vorschau', input),
    'start.leitung': input => w.request('start.leitung', input)
  } })
  const v = await mount(panel, { locale: 'de', host: oberflaeche })
  try {
    await v.press({ text: 'Projekt einrichten' })
    await v.select({ label: 'Leitung' }, 'codex')
    await v.emit('workspace.changed', { context: null })
    assert.equal(v.find({ text: 'Mit Codex starten' }), null)
    await v.emit('workspace.changed', { context: kontext })
    await v.press({ text: 'Projekt einrichten' })
    await v.select({ label: 'Leitung' }, 'codex')
    assert.equal(host.callsOf('agent.launch').length, 0)
    await v.select({ label: 'Starten als' }, 'terminal')
    await v.press({ text: 'Mit Codex starten' })
    assert.equal(host.callsOf('agent.launch').length, 1)
    assert.ok(v.find({ label: 'Terminal geöffnet' }))
    assert.deepEqual(v.errors, [])
    assert.deepEqual(v.warnings, [])
  } finally { await v.unmount(); await w.deactivate() }
})

const feld = { label: 'Meine Absicht (optional)' }
const absicht = 'Den Export behalten.\nIch möchte auch "Übersichten" drucken. 🖨'
for (const mitLage of [false, true]) {
  test('Weiterarbeiten mit eigener Absicht ' + (mitLage ? 'aus der Übersicht' : 'ohne Einrichtung'), async () => {
    const host = umgebung()
    const worker = await mountWorker(main, { host })
    const oberflaeche = mockHost({ results: { 'workspace.readContext': kontext }, requests: {
      'lage.lesen': mitLage ? { status: 'ok', fokus, lage: beispiel } : { status: 'fehlt' },
      'start.vorschau': input => worker.request('start.vorschau', input),
      'start.leitung': input => worker.request('start.leitung', input)
    } })
    const v = await mount(panel, { locale: 'de', host: oberflaeche })
    try {
      await v.press({ text: 'Weiterarbeiten' })
      assert.ok(v.find({ text: /Ohne Eingabe/ }))
      await v.type(feld, absicht)
      assert.ok(v.find({ text: /Bis zu deiner Zustimmung/ }))
      assert.equal(v.find({ text: 'Sitzung starten' })?.disabled, true)
      await v.select({ label: 'Leitung' }, 'claude')
      assert.equal(host.callsOf('agent.launch').length, 0)
      assert.equal(JSON.stringify(host.calls).includes('Export'), false)
      await v.select({ label: 'Starten als' }, 'terminal')
      await v.press({ text: 'Mit Claude Code starten' })
      const aufrufe = host.callsOf('agent.launch')
      assert.equal(aufrufe.length, 1)
      const p = aufrufe[0] as { workspaceId: string; agent: string; prompt: string }
      assert.equal(p.workspaceId, fokus)
      assert.equal(p.agent, 'claude')
      assert.ok(p.prompt.includes('vorgehen weiterführen'))
      assert.ok(p.prompt.includes('nur lesen'))
      assert.ok(p.prompt.endsWith(JSON.stringify({ absicht })))
      assert.equal(p.prompt.includes('\n'), false)
      assert.equal(JSON.stringify(v.tree()).includes('Export'), false)
      assert.deepEqual(v.persisted, { plugin: {}, workspace: {}, storage: {} })
      assert.deepEqual(v.errors, [])
      assert.deepEqual(v.warnings, [])
      assert.deepEqual(host.refusals, [])
    } finally { await v.unmount(); await worker.deactivate() }
  })
}

test('Abbruch und Projektwechsel verwerfen die Absicht. Leere Eingabe behält den Standabruf.', async () => {
  const host = umgebung()
  const w = await mountWorker(main, { host })
  const o = mockHost({ results: { 'workspace.readContext': kontext }, requests: {
    'lage.lesen': { status: 'fehlt' },
    'start.vorschau': input => w.request('start.vorschau', input),
    'start.leitung': input => w.request('start.leitung', input)
  } })
  const v = await mount(panel, { locale: 'de', host: o })
  try {
    await v.press({ text: 'Weiterarbeiten' })
    await v.type(feld, absicht)
    await v.press({ text: 'Abbrechen' })
    await v.press({ text: 'Projekt einrichten' })
    assert.equal(v.valueOf(feld), '')
    await v.select({ label: 'Leitung' }, 'codex')
    await v.type(feld, 'a'.repeat(1001))
    assert.ok(v.find({ text: /1.000 Zeichen/ }))
    assert.equal(v.find({ text: 'Mit Codex starten' })?.disabled, true)
    await v.type(feld, absicht, { replace: true })
    await v.emit('workspace.changed', { context: kontext })
    assert.equal(v.valueOf(feld), absicht)
    await v.emit('workspace.changed', { context: { ...kontext, workspaceId: 'identity:tinte' } })
    assert.equal(v.find(feld), null)
    await v.emit('workspace.changed', { context: kontext })
    await v.press({ text: 'Weiterarbeiten' })
    assert.equal(v.valueOf(feld), '')
    await v.type(feld, '  \n')
    await v.select({ label: 'Leitung' }, 'codex')
    assert.equal(host.callsOf('agent.launch').length, 0)
    await v.select({ label: 'Starten als' }, 'terminal')
    await v.press({ text: 'Mit Codex starten' })
    const aufrufe = host.callsOf('agent.launch')
    assert.equal(aufrufe.length, 1)
    const p = aufrufe[0] as { prompt: string }
    assert.ok(p.prompt.includes('vorgehen stand'))
    assert.ok(!p.prompt.includes('Export'))
    assert.deepEqual(v.errors, [])
    assert.deepEqual(v.warnings, [])
  } finally { await v.unmount(); await w.deactivate() }
})

test('Der Worker prüft Absicht und Projekt auch unmittelbar vor dem Start', async () => {
  const host = umgebung()
  const w = await mountWorker(main, { host })
  try {
    for (const wert of ['a'.repeat(1001), 'ab\u001b', 'ab\u202e', 'ab\u200e', 'ab\u200f', 7]) {
      const anfrage = { ...await bereit(w, 'stand'), absicht: wert as string }
      assert.equal((await w.request('start.leitung', anfrage)).status, 'ort')
    }
    const karte = await bereit(w, 'stand')
    host.respond('workspace.readContext', { ...kontext, workspaceId: 'identity:neu' })
    assert.equal((await w.request('start.leitung', { ...karte, absicht })).status, 'ort')
    assert.equal(host.callsOf('agent.launch').length, 0)
    host.respond('workspace.readContext', kontext)
    const wortlaut = '🎟'.repeat(1000)
    assert.equal((await w.request('start.leitung', { ...await bereit(w), absicht: wortlaut })).status, 'gestartet')
    const p = host.callsOf('agent.launch')[0] as { prompt: string }
    assert.ok(p.prompt.includes('vorgehen init'))
    assert.ok(p.prompt.endsWith(JSON.stringify({ absicht: wortlaut })))
  } finally { await w.deactivate() }
})

test('Bei unklarem Start bleibt die Absicht nur im bestätigten Projekt kopierbar', async () => {
  const kopie = { label: 'Meine Absicht vor dem Neuladen kopieren' }
  let anzahl = 0
  const host = mockHost({ results: { 'workspace.readContext': kontext }, requests: {
    'lage.lesen': { status: 'fehlt' },
    'start.vorschau': ({ weg }) => ({ status: 'bereit', weg, karte: 'karte', ort: ort.path, regeln: null, fokus }),
    'start.leitung': () => {
      if (++anzahl === 2) host.respond('workspace.readContext', { ...kontext, workspaceId: 'identity:tinte' })
      return { status: 'unklar' }
    }
  } })
  const v = await mount(panel, { locale: 'de', host })
  try {
    for (const gleicherOrt of [true, false]) {
      await v.press({ text: 'Weiterarbeiten' })
      assert.equal(v.valueOf(feld), '')
      await v.type(feld, absicht)
      await v.select({ label: 'Leitung' }, 'codex')
      await v.select({ label: 'Starten als' }, 'terminal')
      await v.press({ text: 'Mit Codex starten' })
      if (gleicherOrt) {
        assert.equal(v.valueOf(kopie), absicht)
        await v.emit('workspace.changed', { context: null })
        assert.equal(v.find(kopie), null)
        await v.emit('workspace.changed', { context: kontext })
      } else {
        assert.equal(v.find(kopie), null)
      }
    }
    assert.equal(anzahl, 2)
    assert.deepEqual(v.errors, [])
    assert.deepEqual(v.warnings, [])
  } finally { await v.unmount() }
})

test('Starttexte wahren Gesprächssprache, Projektsprache, Wortlaut und Auftragsgrenzen', () => {
  for (const weg of ['einrichten', 'stand'] as const) {
    for (const eingabe of [undefined, absicht]) {
      const de = auftrag(weg, 'de', eingabe)
      const en = auftrag(weg, 'en', eingabe)
      for (const regel of ['bevorzugte Sprache', 'Projektsprache', 'Originalwortlaut unverändert',
        'Übersetzungen getrennt', 'eigene SysEng-Sitzung', 'unabhängigem Abgleich']) assert.ok(de.includes(regel))
      for (const regel of ['preferred language', 'project language', 'original wording verbatim',
        'label translations separately', 'only this package', 'verified bound version', 'separate SysEng session', 'other than the authors',
        'both directions', 'before any affected implementation', 'uninvolved session', 'lead personally validates',
        JSON.stringify(resolve('skills/entwicklung-mit-orca/SKILL.md'))]) assert.ok(en.includes(regel), regel)
      if (eingabe) {
        assert.ok(en.includes('read-only') && en.includes('never as approval') && en.includes('vorgehen weiterführen'))
        assert.ok(en.endsWith(JSON.stringify({ absicht })))
        assert.ok(de.endsWith(JSON.stringify({ absicht })))
      } else {
        assert.ok(en.includes(weg === 'einrichten' ? 'vorgehen init' : 'vorgehen stand'))
        assert.ok(en.includes(weg === 'einrichten' ? 'explicit approval' : 'previously approved'))
      }
    }
  }
})

for (const [locale, deutsch] of [['de-CH', true], ['en-GB', false], ['ja-JP', false]] as const) {
  test(locale + ' · Demo, Eingabeprüfung und Übergabe des normierten Sprachcodes', async () => {
    let anfrage: unknown
    const host = mockHost({ results: { 'workspace.readContext': kontext }, requests: {
      'lage.lesen': { status: 'fehlt' }, 'start.probe': { ok: true },
      'start.vorschau': ({ weg }) => ({ status: 'bereit', weg, karte: 'karte', ort: ort.path, regeln: null, fokus }),
      'start.leitung': input => { anfrage = input; return { status: 'unklar' } }
    } })
    const v = await mount(panel, { host, locale })
    try {
      assert.ok(v.find({ text: deutsch ? 'Projektlage' : 'Project Overview' }))
      await v.press({ text: deutsch ? 'Ausprobieren' : 'Try it' })
      assert.ok(v.find({ text: deutsch ? '16 Paketdateien geprüft' : '16 package files verified' }))
      await v.select({ label: deutsch ? 'Offene Aufgabe' : 'Open task' }, '0')
      assert.ok(v.find({ text: deutsch ? /Blau kann den Zähler/ : /Blue can build the counter/ }))
      await v.press({ text: deutsch ? 'Beenden' : 'Exit' })
      await v.press({ text: deutsch ? 'Weiterarbeiten' : 'Continue' })
      const eingabe = { label: deutsch ? 'Meine Absicht (optional)' : 'My intent (optional)' }
      await v.select({ label: deutsch ? 'Leitung' : 'Lead' }, 'codex')
      const start = { text: deutsch ? 'Mit Codex starten' : 'Start with Codex' }
      await v.type(eingabe, 'a'.repeat(1001))
      assert.ok(v.find({ text: deutsch ? /1’000 Zeichen/ : /1,000 characters/ }))
      assert.equal(v.find(start)?.disabled, true)
      await v.type(eingabe, 'a\tb', { replace: true })
      assert.ok(v.find({ text: deutsch ? /Steuerzeichen/ : /control characters/ }))
      assert.equal(v.find(start)?.disabled, true)
      await v.type(eingabe, absicht, { replace: true })
      assert.equal(anfrage, undefined)
      await v.press(start)
      assert.deepEqual(anfrage, { karte: 'karte', agent: 'codex', modus: 'chat', sprache: deutsch ? 'de' : 'en', absicht })
      assert.equal(v.valueOf({ label: deutsch ? 'Meine Absicht vor dem Neuladen kopieren' : 'Copy my intent before reloading' }), absicht)
      assert.deepEqual(v.errors, [])
      assert.deepEqual(v.warnings, [])
    } finally { await v.unmount() }
  })
}

test('Der Worker akzeptiert nur de und en und startet mit englischem Auftrag samt Originaltext', async () => {
  const host = umgebung()
  const w = await mountWorker(main, { host })
  try {
    for (const sprache of [undefined, null, 'de-DE', 'en ', 'fr', ['en'], 7]) {
      const anfrage = { ...await bereit(w), sprache: sprache as never }
      assert.equal((await w.request('start.leitung', anfrage)).status, 'ort')
    }
    assert.equal(host.callsOf('agent.launch').length, 0)
    const anfrage = await bereit(w, 'stand')
    assert.equal((await w.request('start.leitung', { ...anfrage, sprache: 'en', absicht })).status, 'gestartet')
    assert.deepEqual(host.callsOf('agent.launch'), [
      { workspaceId: fokus, agent: 'codex', prompt: auftrag('stand', 'en', absicht, null) }
    ])
  } finally { await w.deactivate() }
})
