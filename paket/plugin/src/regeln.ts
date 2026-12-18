import { createHash } from 'node:crypto'
import { constants } from 'node:fs'
import { lstat, open, realpath } from 'node:fs/promises'
import { join } from 'node:path'
import type { Befund, Thema, Regelbild } from './protokoll'

type Muster = { thema: Thema; passend: RegExp; widerspruch: RegExp }

// Only recognise explicit statements. A keyword alone cannot establish compliance.
const muster: Muster[] = [
  {
    thema: 'freigabe',
    passend: /(?:nur nach|erst nach|bedarf|benötig\w*|requires?|only (?:with|after)) (?:der |einer |explicit |ausdrücklicher? )?(?:freigabe|zustimmung|approval|consent)|vor (?:dem schreiben|änderungen) .{0,30}(?:freigabe|zustimmung)|approval before (?:writing|changes)/,
    widerspruch: /(?:keine|ohne) (?:freigabe|zustimmung|rückfrage) (?:nötig|erforderlich|schreiben|ändern|loslegen)|no (?:approval|consent) (?:needed|required)|(?:write|modify|change files) without (?:approval|consent)|(?:schreiben|ändern|änderungen) ohne (?:freigabe|zustimmung)/
  },
  {
    thema: 'syseng',
    passend: /(?:eigene|separate|getrennte|dedicated) (?:syseng|systems engineering)|syseng .{0,30}(?:eigene[rn]?|getrennte[rn]?|separate[rn]?) (?:sitzung|session)/,
    widerspruch: /(?:kein\w*|ohne|no|without) (?:weitere |separate |zusätzliche |additional )?(?:syseng|subagents?|unteragenten|agents?\b|agenten\b)|(?:syseng|subagents?|unteragenten) (?:sind |ist |are )?(?:verboten|disabled|forbidden|prohibited)/
  },
  {
    thema: 'abgleich',
    passend: /(?:unabhängig\w*|unbeteiligt\w*|andere rolle|independent\w*).{0,45}(?:anforderung|requirement|alignment review|abgleich)|(?:anforderung|requirement|abgleich).{0,55}(?:unabhängig|unbeteiligt|andere rolle|independent)/,
    widerspruch: /(?:kein\w*|ohne|no|without) (?:unabhängig\w* |independent )?(?:abgleich|anforderungsprüfung|requirements? review|alignment review)|(?:syseng|autor\w*|author).{0,35}(?:eigene anforderungen|own requirements)/
  },
  {
    thema: 'pruefung',
    passend: /(?:unabhängig\w*|unbeteiligt\w*|independent\w*) (?:produktprüfung|prüfung|verifikation|prüfer\w*|product (?:review|verification)|review(?:er)?|verification)|(?:produktprüfung|verifikation|product review|verification).{0,35}(?:unabhängig|unbeteiligt|independent)/,
    widerspruch: /(?:autor\w*|entwickler\w*|implementer|author|developer).{0,42}(?:prüft|testet|verifiziert|reviews?|verifies|tests?).{0,42}(?:selbst|allein|eigen\w*|own work|alone)|(?:kein\w*|ohne|no|without) (?:unabhängig\w* |independent )?(?:produktprüfung|prüfung|verifikation|product review|verification|review\b)|(?:selbstprüfung|self.review) (?:genügt|reicht|only|is sufficient)/
  },
  {
    thema: 'validierung',
    passend: /(?:leitung|lead)\b.{0,30}(?:validiert|validates?|prüft selbst|tests? the user)|(?:nutzerfall|user scenario).{0,25}(?:leitung|lead)\b/,
    widerspruch: /(?:keine|ohne|no|without) (?:validierung|validation)\b/
  },
  {
    thema: 'bestand',
    passend: /(?:vorhanden\w* |bestehend\w* )?(?:architektur|datenfluss|schnittstellen).{0,35}(?:prüfen|analysieren|verstehen)|(?:inspect|review|understand) (?:existing |the )?(?:design|architecture|interfaces|data flow)/,
    widerspruch: /(?:ignore|skip) (?:existing |the )?(?:architecture|design review)|(?:architektur|bestand) ignorieren/
  },
  {
    thema: 'zuteilung',
    passend: /(?:nur )?eine (?:schreibende )?sitzung (?:je|pro) (?:bereich|datei)|(?:one|single) (?:writing session|writer) per (?:area|file)/,
    widerspruch: /(?:parallel|gleichzeitig) (?:in )?dieselbe datei schreiben|edit the same file (?:concurrently|in parallel)/
  },
  {
    thema: 'uebergabe',
    passend: /übergabe.{0,30}(?:pflegen|aktualisieren|dokumentieren|fortschreiben)|(?:update|maintain|write) (?:a |the )?handover/,
    widerspruch: /(?:keine|ohne) übergabe|(?:no|skip) handover/
  }
]

function einordnen(zeile: string): [Befund, Thema] {
  const s = zeile.replace(/^\d+[.)]\s+/, '').toLowerCase().replace(/[*_]/g, '').replace(/\s+/g, ' ')
  if (s.length > 800 || /[.!;]\s+\S/.test(s) || /\b(?:ausnahme\w*|wenn|falls|sofern|außer|beispiel|unless|except\w*|if|example|not|never|nicht|nie)\b|[?]|`/.test(s))
    return ['offen', 'kontext']
  // A line can describe self-testing followed by a separate review, or
  // attribute an "independent" review to the author. Resolve roles in context.
  if (/\b(?:unabhängig\w*|unbeteiligt\w*|independent\w*)\b/.test(s) &&
      /\b(?:autor(?:in|en|innen)?|entwickler(?:in|n|innen)?|authors?|developers?|implementers?|selbstprüfung|self[- ]review)\b/.test(s))
    return ['offen', 'kontext']
  const negativ = muster.filter(m => m.widerspruch.test(s))
  if (negativ.length === 1) return ['konflikt', negativ[0].thema]
  if (negativ.length || /\b(?:kein\w*|ohne|no|without|optional|verboten|forbidden|überspringen|skip)\b/.test(s))
    return ['offen', 'kontext']
  const positiv = muster.filter(m => m.passend.test(s))
  if (positiv.length === 1) return ['passt', positiv[0].thema]
  if (!positiv.length && /\b(?:deutsch\w*|englisch\w*|german|english|sprache|language|formatierung|formatting|naming|namenskonvention\w*|einrückung|indentation|prettier|eslint|pytest|vitest)\b/.test(s))
    return ['passt', 'projekt']
  return ['offen', 'kontext']
}

export function auswerten(inhalt: string): Regelbild {
  const gruppen = new Map<string, Regelbild[number]>()
  let block = ''
  let kommentar = false
  let nr = 0
  for (const zeile of inhalt.split(/\r\n?|\n/)) {
    nr++
    const text = zeile.trim()
    if (!text) continue
    const zaun = /^(`{3,}|~{3,})/.exec(text)?.[1]
    const sonderfall = block || zaun || kommentar || text.includes('<!--') || /^(?: {4}|\t)/.test(zeile) || /^[>#|]/.test(text)
    if (!block && zaun) block = zaun
    else if (block && zaun?.startsWith(block) && zaun === text) block = ''
    if (text.includes('<!--')) kommentar = true
    if (text.includes('-->')) kommentar = false
    const [art, thema] = sonderfall ? ['offen', 'kontext'] as const : einordnen(text)
    const key = art + thema
    const gruppe: Regelbild[number] = gruppen.get(key) ?? { art, thema, zeilen: [], anzahl: 0 }
    gruppe.anzahl++
    // Bound the panel payload even for files with thousands of separate lines.
    if (gruppe.zeilen.length < 12) gruppe.zeilen.push(nr)
    gruppen.set(key, gruppe)
  }
  return [...gruppen.values()]
}

export async function pruefeRegeln(wurzel: string) {
  const basis = await realpath(wurzel)
  if (!(await lstat(basis)).isDirectory()) throw Error()
  const datei = join(basis, 'AGENTS.md')
  const vorher = await lstat(datei).catch(e => {
    if (e.code === 'ENOENT') return null
    throw e
  })
  if (!vorher) return { hash: null, bild: null }
  if (!vorher.isFile() || vorher.nlink !== 1 || vorher.size > 1024 * 1024) throw Error()
  const f = await open(datei, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
  try {
    const stat = await f.stat()
    if (!stat.isFile() || stat.nlink !== 1 || stat.dev !== vorher.dev || stat.ino !== vorher.ino ||
        stat.size !== vorher.size) throw Error()
    const bytes = Buffer.alloc(stat.size + 1)
    let n = 0
    while (n < bytes.length) {
      const { bytesRead } = await f.read(bytes, n, bytes.length - n)
      if (!bytesRead) break
      n += bytesRead
    }
    const nachher = await lstat(datei)
    if (n !== stat.size || !nachher.isFile() || nachher.nlink !== 1 || nachher.size !== n ||
        nachher.ino !== stat.ino || nachher.dev !== stat.dev || nachher.ctimeMs !== stat.ctimeMs) throw Error()
    const roh = bytes.subarray(0, n)
    const text = new TextDecoder('utf-8', { fatal: true }).decode(roh)
    if (text.includes('\0')) throw Error()
    return { hash: createHash('sha256').update(roh).digest('hex'), bild: auswerten(text) }
  } finally { await f.close() }
}
