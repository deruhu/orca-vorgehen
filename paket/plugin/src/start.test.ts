import { assert, mockHost, mountWorker, test } from 'orca/testing'
import { beispiel, kontext, fokus } from './panel.check.ts'
import * as main from './worker'
import { auftrag, paketprobe } from './start'

test('Die Dateien für den Einstieg sind Teil der Installation', async () => {
  assert.equal(await paketprobe(), true)
})

import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { mkdtempSync, rmdirSync } from 'node:fs'
import { mount } from 'orca/testing'
import * as panel from './panel'
import type { OrcaWorkerApi } from 'orca/worker'
import { einstieg } from './start'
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
    assert.ok(v.find({ text: 'Einstiegsdateien geprüft' }))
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
      await v.press({ text: mitLage ? 'Eigene Absicht oder neue Sitzung' : 'Weiterarbeiten' })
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
    await v.type(feld, 'a'.repeat(10_001))
    assert.ok(v.find({ text: /10\.000 Zeichen/ }))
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
    for (const wert of ['a'.repeat(10_001), 'ab\u001b', 'ab\u202e', 'ab\u200e', 'ab\u200f', 7]) {
      const anfrage = { ...await bereit(w, 'stand'), absicht: wert as string }
      assert.equal((await w.request('start.leitung', anfrage)).status, 'ort')
    }
    const karte = await bereit(w, 'stand')
    host.respond('workspace.readContext', { ...kontext, workspaceId: 'identity:neu' })
    assert.equal((await w.request('start.leitung', { ...karte, absicht })).status, 'ort')
    assert.equal(host.callsOf('agent.launch').length, 0)
    host.respond('workspace.readContext', kontext)
    const wortlaut = '🎟'.repeat(10_000)
    const v = { ...await bereit(w), absicht: wortlaut }
    const p = await w.request('start.kopie', v)
    assert.ok(p.text?.includes('vorgehen init'))
    assert.ok(p.text?.endsWith(JSON.stringify({ absicht: wortlaut })))
    assert.equal(host.callsOf('agent.launch').length, 0)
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
      assert.ok(v.find({ text: deutsch ? 'Einstiegsdateien geprüft' : 'Startup files verified' }))
      await v.select({ label: deutsch ? 'Offene Aufgabe' : 'Open task' }, '0')
      assert.ok(v.find({ text: deutsch ? /Blau kann den Zähler/ : /Blue can build the counter/ }))
      await v.press({ text: deutsch ? 'Beenden' : 'Exit' })
      await v.press({ text: deutsch ? 'Weiterarbeiten' : 'Continue' })
      const eingabe = { label: deutsch ? 'Meine Absicht (optional)' : 'My intent (optional)' }
      await v.select({ label: deutsch ? 'Leitung' : 'Lead' }, 'codex')
      const start = { text: deutsch ? 'Mit Codex starten' : 'Start with Codex' }
      await v.type(eingabe, 'a'.repeat(10_001))
      assert.ok(v.find({ text: deutsch ? /10’000 Zeichen/ : /10,000 characters/ }))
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

for (const weg of ['einrichten', 'stand'] as const) {
  test(weg + ' · vollständiger Wortlaut bis 10.000 Codepunkte und Korrektur bei Überschreitung', async () => {
    const host = umgebung()
    const prompts: string[] = []
    const worker = await mountWorker({ default: (api: OrcaWorkerApi) => einstieg(api, async () =>
      async (_agent, prompt, modus) => {
        assert.equal(modus, 'terminal')
        prompts.push(prompt)
        return { status: 'gestartet', terminal: 't' }
      }) }, { host })
    const o = mockHost({ results: { 'workspace.readContext': kontext }, requests: {
      'lage.lesen': { status: 'fehlt' },
      'start.vorschau': input => worker.request('start.vorschau', input),
      'start.leitung': input => worker.request('start.leitung', input)
    } })
    const v = await mount(panel, { locale: 'de', host: o })
    try {
      await v.press({ text: weg === 'einrichten' ? 'Projekt einrichten' : 'Weiterarbeiten' })
      await v.select({ label: 'Leitung' }, 'codex')
      await v.select({ label: 'Starten als' }, 'terminal')
      const start = { text: 'Mit Codex starten' }
      const lang = 'a'.repeat(9_999) + '📚'
      await v.type(feld, lang + 'b')
      assert.equal(v.valueOf(feld), lang + 'b')
      assert.equal(v.find(start)?.disabled, true)
      assert.equal(v.find({ text: 'Auftrag zum Kopieren anzeigen' })?.disabled, true)
      assert.equal(host.callsOf('agent.launch').length, 0)
      await v.type(feld, lang, { replace: true })
      await v.press(start)
      assert.deepEqual(prompts, [auftrag(weg, 'de', lang, null)])
      assert.equal(host.callsOf('agent.launch').length, 0)
      for (const sprache of ['de', 'en'] as const) {
        const text = auftrag(weg, sprache, lang)
        assert.ok(text.includes(sprache === 'de' ? 'Gesprächsleitung' : 'selected lead'))
        assert.ok(text.includes(sprache === 'de' ? 'anderer aktiver Leitung' : 'another lead is active'))
        assert.ok(!text.includes('take over as lead') && !text.includes('keine Übernahme einer Leitung'))
      }
    } finally { await v.unmount(); await worker.deactivate() }
  })
}

import { wechsel } from './wechsel'

for (const de of [true, false]) {
  test('Projektwechsel mit einer Zustimmung · ' + (de ? 'de' : 'en'), async () => {
    const host = umgebung()
    const token = 'b'.repeat(64)
    let writes = 0
    const worker = await mountWorker({ default: (api: OrcaWorkerApi) => wechsel(api, async (ort, freigabe) => {
      assert.equal(ort.id, fokus)
      if (!freigabe) return { status: 'preview', mode: 'upgrade', previous: '0.10.2', target: '0.11.0',
        download: true, run: 'private-run', project: 'buecher', token }
      assert.equal(freigabe, token)
      writes++
      return { status: 'done', target: '0.11.0' }
    }) }, { host })
    const oberflaeche = mockHost({ results: { 'workspace.readContext': kontext }, requests: {
      'lage.lesen': { status: 'unterlagen', fokus },
      'wechsel.plan': input => worker.request('wechsel.plan', input),
      'wechsel.anwenden': input => worker.request('wechsel.anwenden', input)
    } })
    const v = await mount(panel, { locale: de ? 'de-AT' : 'en', host: oberflaeche })
    try {
      const plan = { text: de ? 'Projektversion prüfen' : 'Check project version' }
      await v.press(plan)
      const text = JSON.stringify(v.tree())
      for (const wert of ['0.10.2 → 0.11.0', 'buecher', 'GitHub', 'ort.json', 'projekt.json']) assert.ok(text.includes(wert))
      assert.ok(!text.includes(token) && !text.includes('private-run'))
      await v.press({ text: de ? 'Abbrechen' : 'Cancel' })
      assert.equal(writes, 0)
      await v.press(plan)
      await v.press({ text: de ? 'Jetzt wechseln' : 'Switch now' })
      assert.equal(writes, 1)
      assert.ok(JSON.stringify(v.tree()).includes(de ? 'Projekt verwendet jetzt' : 'Project now uses'))
      assert.equal(host.callsOf('agent.launch').length, 0)
      assert.deepEqual(v.errors, [])
      assert.deepEqual(v.warnings, [])
      const p = await worker.request('wechsel.plan', { fokus })
      if (p.status !== 'preview') throw Error()
      const a = { fokus, karte: p.karte }
      host.respond('workspace.readContext', null)
      assert.equal((await worker.request('wechsel.anwenden', a)).status, 'binding')
      host.respond('workspace.readContext', kontext)
      assert.equal((await worker.request('wechsel.anwenden', a)).status, 'changed')
      assert.equal(writes, 1)
    } finally { await v.unmount(); await worker.deactivate() }
  })
}

import { runde } from './runde'
for (const de of [true, false]) {
  test('Stündliche Prüfrunde mit Projektbindung und einer Zustimmung · ' + (de ? 'de' : 'en'), async () => {
    const host = umgebung()
    const token = 'b'.repeat(64)
    let writes = 0
    const base = { project: 'buecher', run: 'abc1234567', time: Date.now(), next: null, sent: null,
      report: { ref: 'a', time: Date.now() - 3700000, text: 'E3 offen' },
      attempt: { ref: 'b', time: Date.now(), status: 'queued' as const } }
    const worker = await mountWorker({ default: (api: OrcaWorkerApi) => runde(api, async (ort, freigabe) => {
      assert.equal(ort.id, fokus)
      if (!freigabe) return { ...base, status: 'preview', mode: 'resume', token }
      assert.equal(freigabe, token)
      writes++
      return { ...base, status: 'done', mode: 'pause', next: Date.now() + 600000 }
    }) }, { host })
    const oberflaeche = mockHost({ results: { 'workspace.readContext': kontext }, requests: {
      'lage.lesen': { status: 'unterlagen', fokus },
      'runde.plan': input => worker.request('runde.plan', input),
      'runde.anwenden': input => worker.request('runde.anwenden', input)
    } })
    const v = await mount(panel, { locale: de ? 'de-CH' : 'fr', host: oberflaeche })
    try {
      const plan = { text: de ? 'Stündliche Prüfrunde' : 'Hourly review' }
      await v.press(plan)
      const text = JSON.stringify(v.tree())
      for (const wert of ['13', 'buecher', 'E3 offen', de ? 'Pausiert' : 'Paused', de ? 'Zustellung offen' : 'Delivery pending',
        de ? 'älter als eine Stunde' : 'over an hour old']) assert.ok(text.includes(wert))
      assert.ok(!text.includes(token))
      await v.press({ text: de ? 'Abbrechen' : 'Cancel' })
      assert.equal(writes, 0)
      await v.press(plan)
      await v.press({ text: de ? 'Fortsetzen' : 'Resume' })
      assert.equal(writes, 1)
      assert.ok(JSON.stringify(v.tree()).includes(de ? 'Zeitplan bestätigt' : 'Schedule confirmed'))
      assert.equal(host.callsOf('agent.launch').length, 0)
      assert.deepEqual(v.errors, [])
      assert.deepEqual(v.warnings, [])
      const p = await worker.request('runde.plan', { fokus })
      if (p.status !== 'preview') throw Error()
      const a = { fokus, karte: p.karte }
      host.respond('workspace.readContext', null)
      assert.equal((await worker.request('runde.anwenden', a)).status, 'binding')
      host.respond('workspace.readContext', kontext)
      assert.equal((await worker.request('runde.anwenden', a)).status, 'changed')
      assert.equal(writes, 1)
    } finally { await v.unmount(); await worker.deactivate() }
  })
}

import { weiter } from './weiter'
for (const de of [true, false]) {
  test('Weiterarbeiten erreicht nur die bisherige Leitung · ' + (de ? 'de' : 'en'), async () => {
    const host = umgebung()
    const ref = 'a'.repeat(24)
    let sends = 0
    const worker = await mountWorker({ default: (api: OrcaWorkerApi) => weiter(api, async (ort, token, lesen) => {
      if (lesen) return { status: "delivered", ref }
      assert.equal(ort.id, fokus)
      if (!token) return { status: 'ready', ref }
      assert.equal(token, ref)
      sends++
      return { status: 'queued', ref }
    }) }, { host })
    const oberflaeche = mockHost({ results: { 'workspace.readContext': kontext }, requests: {
      'lage.lesen': de ? { status: 'unterlagen', fokus } : { status: 'ok', fokus, lage: beispiel },
      'weiter.beleg': input => worker.request('weiter.beleg', input),
      'weiter.stand': input => worker.request('weiter.stand', input),
      'start.vorschau': ({ weg }) => ({ status: 'bereit', weg, fokus, karte: 'test', ort: leer, regeln: null })
    } })
    const v = await mount(panel, { locale: de ? 'de-CH' : 'fr', host: oberflaeche })
    try {
      assert.equal(sends, 0)
      await v.press({ text: de ? 'Weiterarbeiten' : 'Continue' })
      assert.equal(sends, 1)
      const wartet = de ? 'Im Laufpostfach' : 'In the run inbox'
      assert.ok(JSON.stringify(v.tree()).includes(wartet))
      await v.press(de ? { text: 'Neu laden' } : { label: 'Reload' })
      assert.ok(JSON.stringify(v.tree()).includes(wartet))
      await v.press({ text: de ? 'Zustellung prüfen' : 'Check delivery' })
      assert.ok(JSON.stringify(v.tree()).includes(de ? 'Zugestellt.' : 'Delivered.'))
      await v.press({ text: de ? 'Eigene Absicht oder neue Sitzung' : 'Your intent or a new session' })
      assert.ok(v.find({ label: de ? 'Meine Absicht (optional)' : 'My intent (optional)' }))
      assert.equal(sends, 1)
      assert.equal(host.callsOf('agent.launch').length, 0)
      assert.deepEqual(v.errors, [])
      assert.deepEqual(v.warnings, [])
    } finally { await v.unmount(); await worker.deactivate() }
  })
}

test('Wechsel zwischen Vorbereitung und Versand verhindert die Übergabe', async () => {
  const host = umgebung()
  let calls = 0
  const worker = await mountWorker({ default: (api: OrcaWorkerApi) => weiter(api, async () => {
    calls++
    host.respond('workspace.readContext', null)
    return { status: 'ready', ref: 'a'.repeat(24) }
  }) }, { host })
  try {
    assert.equal((await worker.request('weiter.stand', { fokus })).status, 'binding')
    assert.equal(calls, 1)
  } finally { await worker.deactivate() }
})

test('Parallelklick und fehlende Quittung lösen keinen zweiten Versand aus', async () => {
  const host = umgebung()
  let sends = 0
  const ref = 'b'.repeat(24)
  const worker = await mountWorker({ default: (api: OrcaWorkerApi) => weiter(api, async (_, token) => {
    if (!token) return { status: 'ready', ref }
    sends++
    throw Error()
  }) }, { host })
  try {
    const request = () => worker.request('weiter.stand', { fokus })
    const answers = await Promise.all([request(), request()])
    assert.deepEqual(answers.map(x => x.status).sort(), ['busy', 'unknown'])
    assert.equal(answers.find(x => x.status === 'unknown')?.ref, ref)
    assert.equal(sends, 1)
  } finally { await worker.deactivate() }
})

import { selbst } from './weiter'
for (const de of [true, false]) {
  test('Schalter speichert vor der Nachricht und startet keine Sitzung · ' + (de ? 'de' : 'en'), async () => {
    const host = umgebung()
    let aktiv = false
    let token = 'a'.repeat(64)
    const mail: boolean[] = []
    const worker = await mountWorker({ default: (api: OrcaWorkerApi) => {
      selbst(api, async (ort, vorher, neu) => {
        assert.equal(ort.id, fokus)
        if (vorher) {
          assert.equal(vorher, token)
          assert.equal(neu, !aktiv)
          aktiv = !aktiv
          token = (aktiv ? 'b' : 'c').repeat(64)
        }
        return { status: 'ok', aktiv, token }
      })
    } }, { host })
    const v = await mount(panel, { locale: de ? 'de-AT' : 'fr', host: mockHost({
      results: { 'workspace.readContext': kontext }, requests: {
        'lage.lesen': de ? { status: 'unterlagen', fokus } : { status: 'ok', fokus, lage: beispiel },
        'selbst.stand': input => worker.request('selbst.stand', input),
        'selbst.setzen': input => worker.request('selbst.setzen', input),
        'weiter.stand': input => {
          assert.deepEqual(input, { fokus, meldung: token })
          mail.push(aktiv)
          return { status: 'queued', ref: 'a'.repeat(24) }
        }
      }
    }) })
    try {
      const label = de ? 'Selbständig weiterarbeiten' : 'Work independently'
      assert.equal(mail.length, 0)
      await v.toggle({ label })
      assert.deepEqual(mail, [true])
      await v.press(de ? { text: 'Neu laden' } : { label: 'Reload' })
      assert.ok(JSON.stringify(v.tree()).includes(de ? 'Für diesen Lauf gespeichert' : 'Saved for this run'))
      await v.toggle({ label })
      assert.deepEqual(mail, [true, false])
      assert.equal(host.callsOf('agent.launch').length, 0)
      assert.deepEqual(v.errors, [])
      assert.deepEqual(v.warnings, [])
    } finally { await v.unmount(); await worker.deactivate() }
  })
}

test('Gespeicherte Wahl folgt einer laufenden Standanfrage ohne parallelen Versand', async () => {
  const host = umgebung()
  const ref = 'c'.repeat(24)
  const meldung = 'f'.repeat(64)
  const order: string[] = []
  const worker = await mountWorker({ default: (api: OrcaWorkerApi) => weiter(api, async (_, token, _lesen, wahl) => {
    order.push(token ? 'send' : wahl || 'status')
    return token ? { status: 'queued', ref } : { status: 'ready', ref }
  }) }, { host })
  try {
    const status = worker.request('weiter.stand', { fokus })
    const choice = worker.request('weiter.stand', { fokus, meldung })
    assert.deepEqual((await Promise.all([status, choice])).map(r => r.status), ['queued', 'queued'])
    assert.deepEqual(order, ['status', 'send', meldung, 'send'])
  } finally { await worker.deactivate() }
})

test('Fachantwort bleibt an beiden Versandstufen gleich und ist keine Schalterwahl', async () => {
  const ref = 'd'.repeat(24)
  const antwort = { id: 'Q1', frage: 'Frist?', text: '21 Tage 📚', bezug: 'a'.repeat(64) }
  const calls: unknown[] = []
  const worker = await mountWorker({ default: (api: OrcaWorkerApi) => weiter(api, async (_, token, _lesen, wahl, reply) => {
    calls.push({ token, wahl, reply })
    return token ? { status: 'queued', ref } : { status: 'ready', ref }
  }) }, { host: umgebung() })
  try {
    for (const input of [{ antwort, meldung: antwort.bezug }, { antwort: { ...antwort, text: ' ' } },
      { antwort: { ...antwort, bezug: '' } }])
      assert.equal((await worker.request('weiter.stand', { fokus, ...input })).status, 'binding')
    assert.equal((await worker.request('weiter.stand', { fokus, antwort })).status, 'queued')
    assert.deepEqual(calls, [undefined, ref].map(token => ({ token, wahl: undefined, reply: antwort })))
  } finally { await worker.deactivate() }
})
