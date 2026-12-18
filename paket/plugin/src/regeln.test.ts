import { createHash } from 'node:crypto'
import { link, mkdtemp, readFile, readdir, rm, symlink, unlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { assert, mockHost, mount, mountWorker, test } from 'orca/testing'
import { fokus, kontext } from './panel.check.ts'
import { auswerten, pruefeRegeln } from './regeln'
import * as main from './worker'
import * as panel from './panel'

const original = '\ufeffUnabhängige Produktprüfung erforderlich.\r\nDeutsche Buchtitel beibehalten.\r\nFür Sonderausgaben gilt die übliche Ausnahme.'
const konflikt = 'Der Autor prüft sein Werk allein.\nDeutsche Buchtitel beibehalten.'
const temporaer = () => mkdtemp(join(tmpdir(), 'Regeln Ä-'))

test('Vorprüfung ist reproduzierbar, jede Textzeile zählt einmal, Beispiele bleiben offen', () => {
  const bild = auswerten(original)
  assert.deepEqual(bild, auswerten(original))
  assert.deepEqual(bild, [
    {art:'passt', thema:'pruefung', zeilen:[1], anzahl:1},
    {art:'passt', thema:'projekt', zeilen:[2], anzahl:1},
    {art:'offen', thema:'kontext', zeilen:[3], anzahl:1}
  ])
  const r = auswerten('No independent verification.\nApprove only after approval.\n~~~\nIndependent verification.\n~~~\nDie Leitung validiert selbst.\nIndependent requirements review.\nSeparate SysEng session.')
  assert.deepEqual(r.map(b => [b.art, b.thema, b.zeilen]), [
    ['konflikt','pruefung',[1]], ['passt','freigabe',[2]], ['offen','kontext',[3,4,5]],
    ['passt','validierung',[6]], ['passt','abgleich',[7]], ['passt','syseng',[8]]
  ])
  assert.equal(auswerten('1. Der Autor prüft sein Werk allein.')[0].art, 'konflikt')
  const mehr = auswerten('Review existing architecture.\nOne writer per area.\nUpdate the handover.')
  assert.deepEqual(mehr.map(b => b.thema), ['bestand', 'zuteilung', 'uebergabe'])
  assert.equal(auswerten('Independent verification. Skip handover.')[0].art, 'offen')
  assert.equal(auswerten('No subagents.')[0].art, 'konflikt')
  for (const regel of [
    'Unabhängige Prüfung durch den Autor selbst.',
    'Der Entwickler testet seinen Code selbst und danach prüft eine unabhängige Prüferin.',
    'Independent verification by the author.',
    'The developer tests their own work before an independent review.'
  ]) assert.deepEqual(auswerten(regel), [{art:'offen', thema:'kontext', zeilen:[1], anzahl:1}])
  assert.equal(auswerten('The author reviews their own work alone.')[0].art, 'konflikt')
  assert.equal(auswerten('Independent verification is optional.')[0].art, 'offen')
  assert.equal(auswerten('Unabhängige Produktprüfung ist nicht erforderlich.')[0].art, 'offen')
  const lang = auswerten('Unbekannt\n'.repeat(5000))
  assert.equal(lang[0].anzahl, 5000)
  assert.equal(lang[0].zeilen.length, 12)
})

test('Unlesbare Datei und Verknüpfungen ergeben niemals einen fehlenden Regelstand', async () => {
  const path = await temporaer()
  const datei = join(path,'AGENTS.md')
  try {
    assert.equal((await pruefeRegeln(path)).bild, null)
    for (const wert of [Buffer.from([255]), Buffer.alloc(1024*1024+1, 65), 'abc\0def']) {
      await writeFile(datei,wert)
      await assert.rejects(pruefeRegeln(path))
    }
    await writeFile(datei,'')
    assert.deepEqual((await pruefeRegeln(path)).bild, [])
    const kopie = join(path,'zweite.md')
    await link(datei,kopie)
    await assert.rejects(pruefeRegeln(path))
    await unlink(datei)
    if (process.platform !== 'win32') {
      await symlink(kopie,datei)
      await assert.rejects(pruefeRegeln(path))
    }
  } finally { await rm(path,{recursive:true}) }
})

async function starten(path: string) {
  const host = mockHost({ capabilities: ['workspace:read','agent:launch'], results: {
    'workspace.readContext': kontext,
    'workspace.list': { workspaces: [{ id: fokus, name: 'Books', kind: 'folder', hostId: null, branch: null, path }], truncated:false },
    'agent.launch': { terminalId: 'leitung' }
  } })
  const worker = await mountWorker(main, {host})
  return {host,worker}
}

test('Anlegen, Entfernen, Bearbeiten und unlesbarer Stand sperren den alten Start',async () => {
  const path = await temporaer()
  const datei = join(path,'AGENTS.md')
  const { host, worker } = await starten(path)
  try {
    for (const neu of [original,konflikt,null,'\0']) {
      const v = await worker.request('start.vorschau',{weg:'einrichten'})
      if (v.status !== 'bereit') throw Error(v.status)
      if (neu === null) await unlink(datei)
      else await writeFile(datei,neu)
      const r = await worker.request('start.leitung',{karte:v.karte, agent:'codex', sprache:'de'})
      assert.equal(r.status,neu === '\0' ? 'unlesbar' : 'geaendert')
    }
    assert.equal((await worker.request('start.vorschau',{weg:'stand'})).status,'unlesbar')
    assert.equal(host.callsOf('agent.launch').length,0)
  } finally { await worker.deactivate(); await rm(path,{recursive:true}) }
})

for (const locale of ['de','en']) {
  test(locale + ' · Befunde im Panel, Abbruch, Konflikt und Weitergabe nur des Prüfwerts', async () => {
    const path = await temporaer()
    const datei = join(path,'AGENTS.md')
    const {host,worker} = await starten(path)
    const de = locale === 'de'
    const o = mockHost({ results: { 'workspace.readContext': kontext }, requests: {
      'lage.lesen': { status:'fehlt' },
      'start.vorschau': input => worker.request('start.vorschau',input),
      'start.leitung': input => worker.request('start.leitung',input)
    } })
    const v = await mount(panel,{host:o,locale})
    try {
      await writeFile(datei,original)
      const weiter = {text:de ? 'Weiterarbeiten' : 'Continue'}
      await v.press(weiter)
      const text = JSON.stringify(v.tree())
      for (const wort of (de ? ['Vereinbar · Z. 1','Vereinbar · Z. 2','Offen · Z. 3','Anforderungen unabhängig']
        : ['Compatible · L. 1','Compatible · L. 2','Unresolved · L. 3','Independently check requirements'])) assert.ok(text.includes(wort),wort)
      assert.ok(!text.includes('Buchtitel'))
      await v.press({text:de?'Abbrechen':'Cancel'})
      assert.equal(await readFile(datei,'utf8'),original)
      assert.equal(host.callsOf('agent.launch').length,0)
      await writeFile(datei,konflikt)
      await v.press(weiter)
      assert.ok(JSON.stringify(v.tree()).includes(de ? 'Möglicher Widerspruch · Z. 1' : 'Possible conflict · L. 1'))
      await v.select({label:de?'Leitung':'Lead'},'codex')
      await v.select({ label: de?'Starten als':'Start as' }, 'terminal')
      await v.press({text:de?'Mit Codex starten':'Start with Codex'})
      const [{prompt}] = host.callsOf('agent.launch') as {prompt:string}[]
      assert.ok(prompt.includes(createHash('sha256').update(konflikt).digest('hex')))
      assert.ok(!prompt.includes('Autor') && !prompt.includes('Buchtitel'))
      assert.equal(await readFile(datei,'utf8'),konflikt)
      assert.deepEqual(await readdir(path),['AGENTS.md'])
      assert.deepEqual(v.errors,[])
      assert.deepEqual(v.warnings,[])
    } finally { await v.unmount(); await worker.deactivate(); await rm(path,{recursive:true}) }
  })
}
