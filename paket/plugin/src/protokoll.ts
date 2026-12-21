export type Auftrag = { recheck?: boolean; frei?: boolean; bezug?: string; auswahl?: boolean; titel: string; zustand: string; besetzung: string | null }
export type Budget = {
  name: string
  aktiv: number | null
  woche: number | null
  kurz: number | null
  reserve: number | null
  frei: number | null
  tragfaehig: number | null
  sperre: string | null
  sperre_en?: string | null
}
export const fachstand = ['syseng', 'offen', 'klaeren', 'passt', 'unbekannt'] as const
export type Fachstand = typeof fachstand[number]
export type Sprache = 'de' | 'en'
export type Fachantwort = { id: string; frage: string; text: string; bezug: string }
export type Lage = {
  antwortbezug?: string
  architektur?: import('./architektur').Architecture | null
  roadmap?: import('./roadmap').Roadmap | null
  fachfragen?: { offen: { id: string; frage: string }[]; danach: string } | null
  abgleich?: Fachstand
  projekt: string
  zeit: number
  auftraege: Auftrag[] | null
  erledigte: number | null
  entscheidungen: string[] | null
  budgets: Budget[] | null
  empfehlung: string
  empfehlung_en?: string
  hinweise: string[]
  hinweise_en?: string[]
}
export type Antwort =
  | { status: 'fokus' | 'fehlt' | 'fremd' | 'fehler' }
  | { status: 'unterlagen'; fokus: string }
  | { status: 'ok'; fokus: string; lage: Lage }

declare module 'orca' {
  interface PluginRequests {
    'lage.lesen': { output: Antwort }
  }
}

export const leitungen = [
  ['codex', 'Codex'], ['claude', 'Claude Code'], ['gemini', 'Gemini'],
  ['opencode', 'OpenCode'], ['copilot', 'Copilot'], ['cursor', 'Cursor'],
  ['pi', 'Pi'], ['droid', 'Droid'], ['qwen-code', 'Qwen Code'],
  ['antigravity', 'Antigravity'], ['grok', 'Grok'], ['kiro', 'Kiro'], ['hermes', 'Hermes']
] as const
export type Weg = 'einrichten' | 'stand'
export const grundsaetze = ['freigabe', 'syseng', 'abgleich', 'pruefung', 'validierung', 'bestand', 'zuteilung', 'uebergabe'] as const
export type Thema = typeof grundsaetze[number] | 'projekt' | 'kontext'
export type Befund = 'passt' | 'konflikt' | 'offen'
export type Regelbild = { art: Befund; thema: Thema; zeilen: number[]; anzahl: number }[]
export type Pruefung = { status: 'bereit'; weg: Weg; karte: string; ort: string; fokus: string; regeln: Regelbild | null } |
  { status: 'ort' | 'paket' | 'aktiv' | 'unklar' | 'unlesbar' | 'geaendert' }
export type Start = { status: 'chat' | 'keinChat' | 'keinZiel' | 'gestartet' | 'ort' | 'paket' | 'aktiv' | 'unklar' | 'unlesbar' | 'geaendert' }
export type Vorlage = { karte: string; sprache: Sprache; absicht?: string }

export const maxAbsicht = 10_000

// Das Panel und der Worker prüfen dieselbe Eingabe. Niemals einen Text abschneiden.
export function absichtsfehler(wert: unknown) {
  if (wert === undefined) return ''
  if (typeof wert !== 'string' || /[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u061c\u200e\u200f\u2028-\u202e\u2066-\u2069\ud800-\udfff]/u.test(wert))
    return 'steuerzeichen'
  return [...wert].length > maxAbsicht ? 'laenge' : ''
}

declare module 'orca' {
  interface PluginRequests {
    'start.probe': { output: { ok: boolean } }
    'start.vorschau': { input: { weg: Weg }; output: Pruefung }
    'start.leitung': { input: Vorlage & { agent: string; modus?: 'chat' | 'terminal' }; output: Start }
    'start.kopie': { input: Vorlage; output: { text: string | null } }
  }
}

export type WechselFehler = 'binding' | 'version' | 'busy' | 'schedule' | 'failed' | 'changed' |
  'download' | 'package' | 'unknown' | 'current' | 'runtime'
export type Wechsel = { status: WechselFehler } | { status: 'done'; target: string } |
  { status: 'preview'; mode: 'upgrade' | 'rollback' | 'recover' | 'pin'; project: string; run: string;
    previous: string; target: string; download: boolean; karte: string }
declare module 'orca' {
  interface PluginRequests {
    'wechsel.plan': { input: { fokus: string }; output: Wechsel }
    'wechsel.anwenden': { input: { fokus: string; karte: string }; output: Wechsel }
  }
}

export const weckanlaesse = ['idle', 'mail', 'status', 'quota', 'updates'] as const
export type Weckanlass = typeof weckanlaesse[number]
export type Wecker = { selected: Weckanlass[]; alerts: Weckanlass[]; unknown: Weckanlass[]; time: number | null }

export function weckerGueltig(value: unknown): value is Wecker {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).length !== 4) return false
  const w = value as Wecker
  const codes = (a: unknown) => Array.isArray(a) && a.length <= weckanlaesse.length &&
    new Set(a).size === a.length && [...a].every(code => weckanlaesse.includes(code))
  return codes(w.selected) && codes(w.alerts) && codes(w.unknown) &&
    w.alerts.every(c => w.selected.includes(c) && !w.unknown.includes(c)) &&
    w.unknown.every(c => w.selected.includes(c)) &&
    (w.time === null || (Number.isSafeInteger(w.time) && w.time >= 0 && Number.isFinite(new Date(w.time).getTime())))
}

export type Stundenstand = {
  watch?: Wecker
  mode: 'enable' | 'resume' | 'pause'
  project: string
  run: string
  time: number
  next: number | null
  sent: number | null
  attempt: { time: number; status: 'queued' | 'sent' | 'unknown'; ref: string } | null
  report: { time: number; text: string; ref: string } | null
}
export type Runde = { status: WechselFehler | 'overlap' | 'foreign' } |
  (Stundenstand & ({ status: 'preview'; karte: string } | { status: 'done' }))
declare module 'orca' {
  interface PluginRequests {
    'runde.plan': { input: { fokus: string }; output: Runde }
    'runde.anwenden': { input: { fokus: string; karte: string }; output: Runde }
    'runde.wecker': { input: { fokus: string; karte: string; code: Weckanlass }; output: Runde }
  }
}

export type Weiter = {
  status: 'binding' | 'version' | 'package' | 'busy' | 'runtime' | 'failed' | 'unknown' | 'queued' | 'delivered'
  ref?: string
}
declare module 'orca' {
  interface PluginRequests {
    'weiter.beleg': { input: { fokus: string; ref: string }; output: Weiter }
    'weiter.stand': { input: { fokus: string; meldung?: string; antwort?: Fachantwort }; output: Weiter }
  }
}

export type Selbst = { status: 'ok'; aktiv: boolean; token: string } |
  { status: 'binding' | 'version' | 'package' | 'busy' | 'runtime' | 'changed' | 'unknown' }
declare module 'orca' {
  interface PluginRequests {
    'selbst.stand': { input: { fokus: string }; output: Selbst }
    'selbst.setzen': { input: { fokus: string; token: string; aktiv: boolean }; output: Selbst }
  }
}
