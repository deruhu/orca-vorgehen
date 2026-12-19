import { assert, mockHost, mount, test } from 'orca/testing'
import * as panel from './panel'
import { beispiel, bisher, buecher, fokus, gleich, ohneBezug, kontext, results } from './panel.check.ts'
import type { Antwort } from './protokoll'

const daten: Antwort = { status: 'ok', fokus, lage: beispiel }
const feld = { label: 'Vorschlag für die Leitung' }
const auswahl = { label: 'Offene Aufgabe' }

for (const theme of ['light', 'dark'] as const) {
  test(theme + ' · nur freie, bereite Aufgaben zur Wahl', async () => {
    const host = mockHost({ results, requests: { 'lage.lesen': daten } })
    const v = await mount(panel, { locale: 'de', host, theme })
    try {
      assert.deepEqual(v.warnings, [])
      assert.ok(v.find({ text: 'Druckformat festlegen' }))
      assert.ok(v.find({ text: 'Farben prüfen' }))
      assert.ok(v.find({ text: '70 Pkt. frei' }))
      const sichtbar = JSON.stringify(v.tree())
      for (const wort of ['Wartet auf Freigabe', 'Woche 62 %', 'Kurz 30 %', 'Reserve 8 Pkt.',
        '0,83 Sitzungen', 'Kurzfenster prüfen', 'Messreihe prüfen']) assert.ok(sichtbar.includes(wort))
      assert.equal(v.find(feld), null)
      assert.deepEqual(v.find(auswahl)?.props.options, [
        { value: '-', label: 'Aufgabe wählen …' },
        { value: '0', label: '1. Vorschau testen' },
        { value: '1', label: '2. Papier wählen' }
      ])
      await v.select(auswahl, '1')
      const entwurf = String(v.valueOf(feld))
      for (const wort of ['Papier wählen', 'Stand', 'Blau bevorzugen.', 'Eignung und Sperren neu prüfen']) {
        assert.ok(entwurf.includes(wort))
      }
      await v.select(auswahl, '0')
      assert.ok(String(v.valueOf(feld)).includes('Vorschau testen'))
      assert.ok(!String(v.valueOf(feld)).includes('Blau bevorzugen.'))
      await v.press({ label: 'Neu laden' })
      assert.equal(v.find(feld), null)
      assert.deepEqual(v.errors, [])
      assert.deepEqual(v.warnings, [])
      assert.deepEqual(v.refusals, [])
      assert.deepEqual(v.persisted, { plugin: {}, workspace: {}, storage: {} })
    } finally { await v.unmount() }
  })
}

test('Wechsel und Fokusverlust löschen Auswahl und Daten, auch bei alter Antwort', async () => {
  const host = mockHost({ results, requests: { 'lage.lesen': daten } })
  const v = await mount(panel, { locale: 'de', host })
  try {
    await v.select(auswahl, '0')
    const neu = { ...kontext, workspaceId: 'identity:stift' }
    host.respond('workspace.readContext', neu)
    await v.emit('workspace.changed', { context: neu })
    assert.equal(v.find(feld), null)
    assert.ok(!JSON.stringify(v.tree()).includes('Atelier'))
    await v.emit('workspace.changed', { context: null })
    assert.ok(v.find({ label: 'Arbeitsbereich auswählen' }))
    assert.deepEqual(v.errors, [])
  } finally { await v.unmount() }
})

test('Keine Kennung, keine Ansicht', async () => {
  const host = mockHost({ results: { 'workspace.readContext': null }, requests: { 'lage.lesen': daten } })
  const v = await mount(panel, { locale: 'de', host })
  try {
    assert.ok(v.find({ label: 'Arbeitsbereich auswählen' }))
    assert.equal(v.find(auswahl), null)
  } finally { await v.unmount() }
})

test('Fachstand aus dem Lagebild, auch ohne Nachweis in älteren Ansichten', async () => {
  for (const [abgleich, titel] of [[undefined, 'Abgleich nicht belegt'], ['unbekannt', 'Abgleich nicht belegt'],
    ['syseng', 'SysEng offen'], ['offen', 'Abgleich offen'], ['klaeren', 'Klärung nötig'],
    ['passt', 'Unabhängig abgeglichen']] as const) {
    const lage = abgleich ? { ...beispiel, abgleich } : bisher
    const host = mockHost({ results, requests: { 'lage.lesen': { ...daten, lage } } })
    const v = await mount(panel, { locale: 'de', host })
    try {
      assert.ok(JSON.stringify(v.tree()).includes(titel), titel)
      assert.equal(JSON.stringify(v.tree()).includes('Unabhängig abgeglichen'), abgleich === 'passt')
      await v.select(auswahl, '1')
      assert.ok(String(v.valueOf(feld)).includes('Vor dem betroffenen Bau'))
      assert.equal(host.callsOf('agent.launch').length, 0)
    } finally { await v.unmount() }
  }
})

test('Der kopierbare Vorschlag erhält die Warnung auch bei langem Auftragsnamen', async () => {
  const titel = 'SysEng Fachklärung für die erste gemeinsame Arbeitsfassung'
  const bezug = '123ab45678'
  const text = 'Tragfähigkeit unbekannt. ' + 'Weitere Hinweise zur Kapazität. '.repeat(4)
  const empfehlung = 'Für „' + titel + '“ (' + bezug + ') ' + text
  assert.ok(empfehlung.length > 200 && text.length <= 200)
  const lage = { ...beispiel, empfehlung, auftraege: [{ ...beispiel.auftraege![2], titel, bezug }] }
  const host = mockHost({ results, requests: { 'lage.lesen': { ...daten, lage } } })
  const v = await mount(panel, { locale: 'de', host })
  try {
    await v.select(auswahl, '0')
    const entwurf = String(v.valueOf(feld))
    assert.ok(entwurf.includes(text.trim()) && entwurf.includes(bezug))
    assert.equal(entwurf.split(titel).length, 2)
  } finally { await v.unmount() }
})

for (const minuten of [-16, 5]) {
  test('Zeitabweichung ' + minuten + ' Minuten unterdrückt Empfehlung und Entwurf', async () => {
    const lage = { ...beispiel, zeit: Date.now() + minuten * 60000 }
    const host = mockHost({ results, requests: { 'lage.lesen': { ...daten, lage } } })
    const v = await mount(panel, { locale: 'de', host })
    try {
      assert.ok(v.find({ label: minuten < 0 ? /älter als 15/ : /Zukunft/ }))
      assert.equal(v.find(auswahl), null)
      assert.equal(v.find(feld), null)
      assert.ok(!JSON.stringify(v.tree()).includes(beispiel.empfehlung))
      assert.ok(JSON.stringify(v.tree()).includes('Lagebild erneuern'))
      assert.ok(JSON.stringify(v.tree()).includes('Stand erneuern'))
      assert.ok(!JSON.stringify(v.tree()).includes('Unabhängig abgeglichen'))
    } finally { await v.unmount() }
  })
}

test('Späte Antwort eines früheren Abrufs bleibt auch nach Rückkehr verworfen', async () => {
  let aufloesen!: (wert: Antwort) => void
  let gestartet!: () => void
  const pause = new Promise<Antwort>(fertig => { aufloesen = fertig })
  const start = new Promise<void>(fertig => { gestartet = fertig })
  let nr = 0
  const host = mockHost({ results, requests: { 'lage.lesen': () => {
    if (++nr === 2) {
      gestartet()
      return pause
    }
    return daten
  } } })
  const v = await mount(panel, { locale: 'de', host })
  try {
    const erster = v.press({ label: 'Neu laden' })
    await start
    const weg = v.emit('workspace.changed', { context: null })
    const zurueck = v.emit('workspace.changed', { context: kontext })
    aufloesen({ ...daten, lage: { ...beispiel, projekt: 'Alte Ansicht' } })
    await Promise.all([erster, weg, zurueck])
    assert.equal(nr, 3)
    assert.ok(v.find({ text: 'Atelier' }))
    assert.ok(!JSON.stringify(v.tree()).includes('Alte Ansicht'))
    assert.deepEqual(v.errors, [])
  } finally { await v.unmount() }
})

test('Bezug unterscheidet Titel und bindet die Empfehlung an genau eine Aufgabe', async () => {
  const lage = { ...beispiel, auftraege: gleich }
  const host = mockHost({ results, requests: { 'lage.lesen': { ...daten, lage } } })
  const v = await mount(panel, { locale: 'de', host })
  try {
    assert.deepEqual(v.find(auswahl)?.props.options, [
      { value: '-', label: 'Aufgabe wählen …' },
      { value: '0', label: '1. [ab12000001] Druck prüfen' },
      { value: '1', label: '2. [ab12000002] Druck prüfen' }
    ])
    await v.select(auswahl, '1')
    assert.ok(String(v.valueOf(feld)).includes('ab12000002'))
    assert.ok(String(v.valueOf(feld)).includes(beispiel.empfehlung))
    await v.select(auswahl, '0')
    assert.ok(String(v.valueOf(feld)).includes('ab12000001'))
    assert.ok(!String(v.valueOf(feld)).includes('ab12000002'))
    assert.ok(!JSON.stringify(v.tree()).includes(beispiel.empfehlung))
    assert.deepEqual(v.errors, [])
  } finally { await v.unmount() }
})

for (const [art, paar] of [
  ['fehlend', ohneBezug],
  ['teilweise', [gleich[0], ohneBezug[1]]],
  ['doppelt', [gleich[0], { ...gleich[1], bezug: gleich[0].bezug }]],
  ['nicht frei', [{ ...ohneBezug[0], frei: false }, gleich[1]]],
  ['gleich gekürzt', ohneBezug.map((a, i) => ({ ...a, titel: 'A'.repeat(210) + i }))]
] as const) {
  test('Gleiche Titel bleiben gesperrt, andere wählbar · ' + art, async () => {
    const lage = { ...beispiel, auftraege: [...paar, { titel: 'Binden', zustand: 'ready', besetzung: null }] }
    const host = mockHost({ results, requests: { 'lage.lesen': { ...daten, lage } } })
    const v = await mount(panel, { locale: 'de', host })
    try {
      assert.ok(JSON.stringify(v.tree()).includes('ohne eindeutigen Bezug'))
      assert.ok(!JSON.stringify(v.tree()).includes(beispiel.empfehlung))
      assert.deepEqual(v.find(auswahl)?.props.options, [
        { value: '-', label: 'Aufgabe wählen …' }, { value: '0', label: '1. Binden' }
      ])
      await v.select(auswahl, '0')
      assert.ok(String(v.valueOf(feld)).includes('Binden'))
      assert.ok(!String(v.valueOf(feld)).includes(beispiel.empfehlung))
    } finally { await v.unmount() }
  })
}

test('Wechsel zwischen Projekten und Neuladen verwerfen Auswahl, Bezug und Rat', async () => {
  let aktuell = { ...daten, lage: { ...beispiel, auftraege: gleich } } as Antwort
  const host = mockHost({ results, requests: { 'lage.lesen': () => aktuell } })
  const v = await mount(panel, { locale: 'de', host })
  try {
    await v.select(auswahl, '1')
    await v.emit('workspace.changed', { context: kontext })
    assert.ok(String(v.valueOf(feld)).includes('ab12000002'))
    const neu = { ...kontext, workspaceId: 'identity:tinte' }
    aktuell = { ...daten, fokus: neu.workspaceId, lage: { ...beispiel, projekt: 'Farbe', empfehlung: 'Gelb prüfen.' } }
    host.respond('workspace.readContext', neu)
    await v.emit('workspace.changed', { context: neu })
    assert.equal(v.find(feld), null)
    assert.ok(v.find({ text: 'Farbe' }))
    assert.ok(!JSON.stringify(v.tree()).includes('ab12000002'))
    assert.ok(!JSON.stringify(v.tree()).includes(beispiel.empfehlung))
    await v.select(auswahl, '1')
    assert.ok(String(v.valueOf(feld)).includes('Gelb prüfen.'))
    for (const luecke of [
      { entscheidungen: null }, { auftraege: null }, { auftraege: [] },
      { auftraege: [{ ...gleich[1], frei: false }] }, { zeit: Date.now() - 16 * 60000 },
      { zeit: Date.now() + 60000 }
    ]) {
      aktuell = { ...daten, fokus: neu.workspaceId, lage: { ...beispiel, ...luecke } }
      await v.press({ label: 'Neu laden' })
      assert.equal(v.find(feld), null)
      assert.equal(v.find(auswahl), null)
      assert.ok(!JSON.stringify(v.tree()).includes(beispiel.empfehlung))
      assert.ok(!JSON.stringify(v.tree()).includes('Gelb prüfen.'))
      assert.ok(/erneuern|Auftragsstand prüfen/.test(JSON.stringify(v.tree())))
    }
    aktuell = daten
    host.respond('workspace.readContext', kontext)
    await v.emit('workspace.changed', { context: kontext })
    assert.equal(v.find(feld), null)
    assert.ok(v.find({ text: 'Atelier' }))
    assert.deepEqual(v.errors, [])
    assert.deepEqual(v.refusals, [])
  } finally { await v.unmount() }
})

test('Nach genau 15 Minuten bleibt die Wahl gültig, eine Millisekunde später verschwindet sie', async () => {
  const host = mockHost({ results, requests: { 'lage.lesen': daten } })
  const v = await mount(panel, { locale: 'de', host })
  const jetzt = Date.now
  try {
    await v.select(auswahl, '1')
    Date.now = () => beispiel.zeit + 15 * 60000
    await v.rerender()
    assert.ok(String(v.valueOf(feld)).includes(beispiel.empfehlung))
    Date.now = () => beispiel.zeit + 15 * 60000 + 1
    await v.rerender()
    assert.equal(v.find(feld), null)
    assert.equal(v.find(auswahl), null)
    assert.ok(v.find({ label: /älter als 15/ }))
    assert.ok(!JSON.stringify(v.tree()).includes(beispiel.empfehlung))
  } finally {
    Date.now = jetzt
    await v.unmount()
  }
})

test('300 bereite Aufgaben mit Bezug passen in die Auswahl', async () => {
  const auftraege = Array.from({ length: 300 }, (_, i) => ({
    ...gleich[0], bezug: i.toString(16).padStart(10, '0'), titel: 'Farbe ' + 'ä'.repeat(160)
  }))
  const lage = { ...beispiel, auftraege }
  const host = mockHost({ results, requests: { 'lage.lesen': { ...daten, lage } } })
  const v = await mount(panel, { locale: 'de', host })
  try {
    await v.select(auswahl, '299')
    assert.ok(String(v.valueOf(feld)).includes(auftraege[299].bezug))
    assert.deepEqual(v.errors, [])
    assert.deepEqual(v.warnings, [])
  } finally { await v.unmount() }
})

for (const [locale, deutsch] of [['de-AT', true], ['DE-de', true], ['en-US', false], ['en-GB', false], ['fr-FR', false]] as const) {
  test(locale + ' · Oberfläche und Vorschlag folgen Orca, manuelle Projektdaten bleiben erhalten', async () => {
    const lage = {
      ...beispiel, abgleich: 'offen' as const, erledigte: 1234,
      empfehlung_en: 'Prefer Blau.', hinweise: ['Messung fehlt.'], hinweise_en: ['Missing measurement.'],
      budgets: [{ ...beispiel.budgets![1], sperre_en: 'Awaiting approval' }]
    }
    const host = mockHost({ results, requests: { 'lage.lesen': { ...daten, lage } } })
    const v = await mount(panel, { host, locale })
    try {
      const baum = JSON.stringify(v.tree())
      const format = locale === 'fr-FR' ? 'en-US' : locale
      const de = ['Projektlage', 'Abgleich offen', 'Blau bevorzugen.', 'Messung fehlt.', 'Wartet auf Freigabe',
        'Woche 62 %', '0,83 Sitzungen']
      const en = ['Project Overview', 'Alignment review pending', 'Prefer Blau.', 'Missing measurement.', 'Awaiting approval',
        'Weekly 62%', '0.83 sessions']
      assert.ok(baum.includes(lage.erledigte.toLocaleString(format)))
      for (const wort of deutsch ? de : en) assert.ok(baum.includes(wort), wort)
      for (const wort of deutsch ? en : de) assert.ok(!baum.includes(wort), wort)
      for (const wort of ['Atelier', 'Druckformat festlegen', 'Farben prüfen', 'Rot']) assert.ok(baum.includes(wort))
      await v.select({ label: deutsch ? 'Offene Aufgabe' : 'Open task' }, '1')
      const kopie = String(v.valueOf({ label: deutsch ? 'Vorschlag für die Leitung' : 'Proposal for the lead' }))
      const zeit = new Date(lage.zeit).toLocaleString(format, {
        day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
      })
      assert.ok(kopie.includes(zeit))
      assert.ok(kopie.includes(deutsch ? '„Papier wählen“' : '“Papier wählen”'))
      assert.ok(kopie.includes(deutsch ? lage.empfehlung : lage.empfehlung_en))
      assert.ok(kopie.includes(deutsch ? 'unabhängigen Abgleich' : 'independent alignment review'))
      assert.deepEqual(v.errors, [])
      assert.deepEqual(v.warnings, [])
    } finally { await v.unmount() }
  })
}

test('Englische Übersicht übernimmt bei altem Stand die bisherigen Texte unverändert', async () => {
  const lage = { ...bisher, hinweise: ['Unterlagen prüfen.'] }
  const host = mockHost({ results, requests: { 'lage.lesen': { ...daten, lage } } })
  const v = await mount(panel, { host })
  try {
    const baum = JSON.stringify(v.tree())
    for (const text of ['No review on record', 'Unterlagen prüfen.', 'Wartet auf Freigabe', beispiel.empfehlung])
      assert.ok(baum.includes(text))
    await v.select({ label: 'Open task' }, '1')
    assert.ok(String(v.valueOf({ label: 'Proposal for the lead' })).includes(beispiel.empfehlung))
  } finally { await v.unmount() }
})

test('Veraltete englische Übersicht sperrt die Empfehlung samt Kopie', async () => {
  const lage = { ...beispiel, zeit: Date.now() - 16 * 60000, empfehlung_en: 'Prefer Blau.' }
  const host = mockHost({ results, requests: { 'lage.lesen': { ...daten, lage } } })
  const v = await mount(panel, { host, locale: 'en' })
  try {
    assert.ok(v.find({ label: /over 15 minutes/ }))
    assert.ok(v.find({ text: 'Refresh required' }))
    assert.equal(v.find({ label: 'Open task' }), null)
    assert.equal(v.find({ label: 'Proposal for the lead' }), null)
    assert.ok(!JSON.stringify(v.tree()).includes(lage.empfehlung_en))
  } finally { await v.unmount() }
})

test('Bücherliste · gleicher offener Abgleich und englischer Auftrag in beiden Ansichten', async () => {
  for (const locale of ['en', 'de']) {
    const host = mockHost({ results, requests: { 'lage.lesen': { ...daten, lage: buecher } } })
    const v = await mount(panel, { host, locale })
    try {
      assert.ok(v.find({ text: locale === 'de' ? 'Abgleich offen' : 'Alignment review pending' }))
      assert.ok(v.find({ text: 'Which loans should the filter show?' }))
      await v.select({ label: locale === 'de' ? 'Offene Aufgabe' : 'Open task' }, '0')
      const text = String(v.valueOf(locale === 'de' ? feld : { label: 'Proposal for the lead' }))
      assert.equal(text.split('Filter outstanding loans').length, 2)
      assert.equal(text.split('ab12000003').length, 2)
      assert.ok(text.includes(locale === 'de' ? 'Blue bevorzugen.' : 'Prefer Blue.'))
      assert.equal(host.callsOf('agent.launch').length, 0)
    } finally { await v.unmount() }
  }
})

for (const locale of ['de', 'en'] as const) {
  test(locale + ' · Projektunterlagen ohne Lagebild, danach neu laden', async () => {
    let antwort: Antwort = { status: 'unterlagen', fokus }
    const host = mockHost({ results, requests: { 'lage.lesen': () => antwort } })
    const v = await mount(panel, { locale, host })
    try {
      const de = locale === 'de'
      const setup = { text: de ? 'Projekt einrichten' : 'Set up project' }
      assert.equal(v.find(setup), null)
      assert.equal(v.find({ text: de ? 'Ausprobieren' : 'Try it' }), null)
      assert.ok(v.find({ text: de ? 'Projektunterlagen gefunden' : 'Project files found' }))
      assert.ok(v.find({ text: de ? 'Weiterarbeiten' : 'Continue' }))
      assert.ok(!JSON.stringify(v.tree()).includes('vorgehen stand'))
      antwort = daten
      await v.press({ text: de ? 'Neu laden' : 'Reload' })
      assert.ok(v.find({ text: 'Atelier' }))
      assert.equal(v.find(setup), null)
      assert.deepEqual(v.errors, [])
      assert.deepEqual(v.warnings, [])
      assert.equal(host.callsOf('agent.launch').length, 0)
    } finally { await v.unmount() }
  })
}

for (const locale of ['de', 'en']) {
  test('Fachfragen, Zuständigkeit und Folgeschritt · ' + locale, async () => {
    const de = locale === 'de'
    const fragen = ['Leihfrist?', 'Verlängerung?', 'Mahnung?', 'Rückgabedatum?'].map((frage, n) => ({ id: 'E' + (n + 1), frage }))
    for (const offen of [fragen, [fragen[0], fragen[2]], [], null]) {
      const fachfragen = offen && { offen, danach: de ? 'Abgleich durch Codex' : 'Independent review by Codex' }
      const lage = { ...buecher, fachfragen, entscheidungen: offen?.length === 2 ? ['Limit?'] : [] }
      const host = mockHost({ results, requests: { 'lage.lesen': { status: 'ok', fokus, lage } } })
      const v = await mount(panel, { locale, host })
      try {
        const s = JSON.stringify(v.tree())
        assert.ok(!s.includes('No pending decisions') && !s.includes('Keine offenen Entscheidungen'))
        if (offen?.length) {
          assert.ok(s.includes(de ? 'Wartet auf deine Entscheidung' : 'Waiting for your decision'))
          assert.ok(s.includes(de ? 'Du bist am Zug' : 'The next step is yours'))
          assert.ok(s.includes(offen.length + (de ? ' offene fachliche' : ' open project')))
          for (const q of fragen) assert.equal(s.includes(q.frage), offen.includes(q))
          assert.equal(s.includes('Limit?'), offen.length === 2)
        } else if (offen) assert.ok(s.includes(de ? 'Keine offenen Fachfragen gemeldet' : 'No open project decisions reported'))
        else assert.ok(s.includes(de ? 'Stand der Fachfragen unbekannt' : 'Project decisions unknown'))
        assert.equal(s.includes('Codex'), !!offen)
        assert.deepEqual(v.errors, [])
      } finally { await v.unmount() }
    }
  })
}

test('Veraltete Nullmeldung bleibt unbekannt', async () => {
  const lage = { ...buecher, zeit: Date.now() - 1000000, fachfragen: { offen: [], danach: 'Codex' }, entscheidungen: [] }
  const host = mockHost({ results, requests: { 'lage.lesen': { status: 'ok', fokus, lage } } })
  const v = await mount(panel, { locale: 'de', host })
  try {
    assert.ok(!JSON.stringify(v.tree()).includes('Keine offenen Fachfragen'))
  } finally { await v.unmount() }
})
