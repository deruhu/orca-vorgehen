import { defineCheck } from 'orca/testing'
import type { Antwort, Lage } from './protokoll'

export const fokus = 'identity:papier-ä'
export const kontext = { workspaceId: fokus, displayName: 'Atelier', branch: 'papier', terminals: [] }
export const beispiel: Lage = {
  projekt: 'Atelier', abgleich: 'passt', zeit: Date.now() - 3 * 60000,
  entscheidungen: ['Druckformat festlegen'], erledigte: 3,
  auftraege: [
    { titel: 'Farben prüfen', zustand: 'dispatched', besetzung: 'Rot' },
    { titel: 'Vorschau testen', zustand: 'ready', besetzung: null },
    { auswahl: true, titel: 'Papier wählen', zustand: 'ready', besetzung: null },
    { frei: false, titel: 'Muster falten', zustand: 'ready', besetzung: null },
    { frei: true, titel: 'Satz prüfen', zustand: 'ready', besetzung: 'Rot' },
    { titel: 'Auflage drucken', zustand: 'blocked', besetzung: null }
  ],
  budgets: [
    { name: 'Blau', aktiv: 0, woche: 30, kurz: null, reserve: 0, frei: 70, tragfaehig: null, sperre: null },
    { name: 'Rot', aktiv: 1, woche: 62, kurz: 30, reserve: 8, frei: 30, tragfaehig: 0.83, sperre: 'Wartet auf Freigabe' }
  ],
  empfehlung: 'Blau bevorzugen.', hinweise: []
}
export const buecher: Lage = {
  projekt: 'Book list', abgleich: 'offen', zeit: Date.now(), erledigte: 0,
  entscheidungen: ['Which loans should the filter show?'],
  auftraege: [{ titel: 'Filter outstanding loans', zustand: 'ready', besetzung: null, auswahl: true, bezug: 'ab12000003' }],
  budgets: [{ name: 'Blue', aktiv: 1, woche: 45, kurz: 12, reserve: 10, frei: 45, tragfaehig: 1, sperre: null, sperre_en: null }],
  empfehlung: 'Für „Filter outstanding loans“ (ab12000003) Blue bevorzugen.',
  empfehlung_en: 'For “Filter outstanding loans” (ab12000003) Prefer Blue.',
  hinweise: [], hinweise_en: []
}
export const library = {
  ...buecher, entscheidungen: [],
  fachfragen: { offen: [{ id: 'Q1', frage: 'Loan period?' }, { id: 'Q2', frage: 'Date format?' }], danach: 'Review' },
  auftraege: [
    { titel: 'Compute due date', zustand: 'ready', besetzung: null, frei: false, bezug: 'ab12000001' },
    { titel: 'Display due date', zustand: 'pending', besetzung: null, frei: false, bezug: 'ab12000002' },
    ...buecher.auftraege!,
    { titel: 'Check returns', zustand: 'dispatched', besetzung: 'Blue', bezug: 'ab12000004' }
  ],
  roadmap: { reported: Date.now(), plan: {
    revision: 3, now: 'Check returns', next: 'Review',
    goals: [{ id: 'G1', title: 'Find loans', parts: [{ mvp: 1, result: 'Exclude returns' }] }],
    mvps: [{ n: 1, title: 'Open loans', gate: false, builds: [
      { id: 'A', test: { build: 'A', ok: true, ref: 'A-test' }, blocker: 'Missing return date' },
      { id: 'B', fix: 'Handle empty field', test: { build: 'B', ok: true, ref: 'B-test' } }
    ] }]
  } },
  architektur: { reported: Date.now(), model: {
    revision: 2, roadmapRevision: 3,
    nodes: [
      { id: 'Date', function: 'Show due date', logic: 'Format date', technology: 'Date field',
        requirement: 'Show a calendar date', interface: 'Date value', needs: ['Term'], goals: [], tasks: ['ab12000002'] },
      { id: 'Term', function: 'Calculate due date', logic: 'Add period', technology: 'Calendar',
        requirement: 'Use loan period', interface: 'Loan date', needs: [], goals: [], tasks: ['ab12000001'] },
      { id: 'Filter', function: 'Show open loans', logic: 'Exclude returns', technology: 'Local query',
        requirement: 'Only outstanding books', interface: 'Actual return date', needs: [], goals: ['G1'], tasks: ['ab12000003'] },
      { id: 'Check', function: 'Check list', logic: 'Compare results', technology: 'Local test',
        requirement: 'Check empty values', interface: 'Result set', needs: ['Filter'], goals: ['G1'], tasks: ['ab12000004'] }
    ],
    decisions: [
      { id: 'Q1', question: 'Loan period?', reason: 'Calculate date', recommendation: '14 days',
        owner: 'Librarian', next: 'Set period', blocks: ['Term'] },
      { id: 'Q2', question: 'Date format?', reason: 'Display date', recommendation: 'Use locale',
        owner: 'Editor', next: 'Format dates', blocks: ['Date'] }
    ]
  } }
} satisfies Lage
export const bisher = { ...beispiel }
delete bisher.abgleich
export const gleich = [
  { titel: 'Druck prüfen', zustand: 'ready', besetzung: null, frei: true, bezug: 'ab12000001' },
  { titel: 'Druck prüfen', zustand: 'ready', besetzung: null, bezug: 'ab12000002', auswahl: true }
]
export const ohneBezug = gleich.map(({ bezug, ...rest }) => rest)
export const results = { 'workspace.readContext': kontext }
function probe(lage: Lage, theme: 'light' | 'dark' = 'dark') {
  const antwort: Antwort = { status: 'ok', fokus, lage }
  return { theme, results, requests: { 'lage.lesen': antwort } }
}

export default defineCheck({
  architecture: probe(library),
  hell: probe(beispiel, 'light'),
  dunkel: probe(beispiel),
  buecher: probe(buecher),
  entscheidung: probe({ ...buecher, entscheidungen: [], fachfragen: {
    offen: [{ id: 'E1', frage: 'Loan period?' }, { id: 'E3', frage: 'Reminder?' }], danach: 'Independent review by Codex'
  } }),
  fachauftrag: probe({ ...beispiel, abgleich: 'syseng' }),
  unabhaengig: probe({ ...beispiel, abgleich: 'offen' }),
  befund: probe({ ...beispiel, abgleich: 'klaeren' }),
  bisher: probe(bisher),
  bezug: probe({ ...beispiel, auftraege: gleich }),
  uneindeutig: probe({ ...beispiel, auftraege: ohneBezug }),
  ohneEntscheidungen: probe({ ...beispiel, entscheidungen: null }),
  ohneAuftraege: probe({ ...beispiel, auftraege: null }),
  veraltet: probe({ ...beispiel, zeit: Date.now() - 16 * 60000 }),
  zukunft: probe({ ...beispiel, zeit: Date.now() + 60000 }),
  leer: probe({ ...beispiel, auftraege: [], entscheidungen: [], budgets: [], empfehlung: '' }),
  luecken: probe({ ...beispiel, auftraege: null, entscheidungen: null, budgets: null, empfehlung: '' }),
  einstieg: { requests: { 'lage.lesen': { status: 'fehlt' } } },
  unterlagen: { results, requests: { 'lage.lesen': { status: 'unterlagen', fokus } } },
  defekt: { requests: { 'lage.lesen': { status: 'fehler' } } },
  ohneFokus: { results: { 'workspace.readContext': null } }
})
