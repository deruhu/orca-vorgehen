export type Auftrag = { frei?: boolean; bezug?: string; auswahl?: boolean; titel: string; zustand: string; besetzung: string | null }
export type Budget = {
  name: string
  aktiv: number | null
  woche: number | null
  kurz: number | null
  reserve: number | null
  frei: number | null
  tragfaehig: number | null
  sperre: string | null
}
export const fachstand = {
  syseng: ['SysEng offen', 'Die Fachsitzung leitet aus deiner Absicht prüfbare Anforderungen ab.'],
  offen: ['Abgleich offen', 'Eine andere Rolle prüft, ob etwas fehlt oder über dein Ziel hinausgeht.'],
  klaeren: ['Klärung nötig', 'Die Leitung prüft den Befund mit SysEng. Der betroffene Bau wartet.'],
  passt: ['Unabhängig abgeglichen', 'Anschließend prüft eine unbeteiligte Sitzung das Produkt. Die Leitung erprobt deinen Nutzerfall.'],
  unbekannt: ['Abgleich nicht belegt', 'Die Leitung prüft die Unterlagen und die Meldungen im Lauf.']
} as const
export type Lage = {
  abgleich?: keyof typeof fachstand
  projekt: string
  zeit: number
  auftraege: Auftrag[] | null
  erledigte: number | null
  entscheidungen: string[] | null
  budgets: Budget[] | null
  empfehlung: string
  hinweise: string[]
}
export type Antwort =
  | { status: 'fokus' | 'fehlt' | 'fremd' | 'fehler' }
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
export type Pruefung = { status: 'bereit'; weg: Weg; karte: string; ort: string; fokus: string } |
  { status: 'ort' | 'paket' | 'aktiv' | 'unklar' }
export type Start = { status: 'gestartet' | 'ort' | 'paket' | 'aktiv' | 'unklar' }

// Das Panel und der Worker prüfen dieselbe Eingabe. Niemals einen Text abschneiden.
export function absichtsfehler(wert: unknown) {
  if (wert === undefined) return ''
  if (typeof wert !== 'string' || /[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u061c\u200e\u200f\u2028-\u202e\u2066-\u2069\ud800-\udfff]/u.test(wert))
    return 'Bitte entferne Steuerzeichen und Tabulatoren aus dem Text.'
  return [...wert].length > 1000 ? 'Bitte beschränke die Absicht auf 1.000 Zeichen.' : ''
}

declare module 'orca' {
  interface PluginRequests {
    'start.probe': { output: { ok: boolean } }
    'start.vorschau': { input: { weg: Weg }; output: Pruefung }
    'start.leitung': { input: { karte: string; agent: string; absicht?: string }; output: Start }
  }
}
