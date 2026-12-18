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
