import {
  atom, read, set, on, host, plugin, Badge, Box, Button, Callout, Collapsible,
  EmptyState, Heading, IconButton, RelativeTime, Row, Select, Separator,
  Spinner, Stack, Text, Textarea, type PanelContext
} from 'orca'
import { absichtsfehler, fachstand, leitungen, type Antwort, type Auftrag, type Budget, type Lage, type Pruefung, type Start, type Weg } from './protokoll'

const stand = atom<Antwort | null>(null)
const wahl = atom('-')
const abgelaufen = atom(false)
const zukunft = atom(false)
let folge = 0
let frist: ReturnType<typeof setTimeout> | undefined
const dauer = 15 * 60 * 1000

type Schritt = { status: 'probe' | 'pruefen' | 'startet' | 'beispiel' } | Pruefung | Start
const schritt = atom<Schritt | null>(null)
const agent = atom('-')
const absicht = atom('')
let startFokus: string | undefined

function zurueck() {
  set(wahl, '-')
  set(agent, '-')
  set(absicht, '')
  set(schritt, null)
  startFokus = undefined
}

async function ausprobieren() {
  const nr = folge
  set(schritt, { status: 'probe' })
  set(wahl, '-')
  try {
    const ergebnis = await plugin.request('start.probe')
    if (nr === folge) set(schritt, { status: ergebnis.ok ? 'beispiel' : 'paket' })
  } catch { if (nr === folge) set(schritt, { status: 'paket' }) }
}

async function vorbereiten(weg: Weg) {
  const nr = folge
  set(schritt, { status: 'pruefen' })
  set(agent, '-')
  try {
    const id = (await host.call('workspace.readContext'))?.workspaceId
    if (nr !== folge) return
    const a = read(stand)
    if (!id || (a?.status === 'ok' && id !== a.fokus)) throw Error()
    startFokus = id
    const antwort = await plugin.request('start.vorschau', { weg })
    if (antwort.status === 'bereit' && (antwort.fokus !== id || antwort.weg !== weg)) throw Error()
    if ((await host.call('workspace.readContext'))?.workspaceId !== id) throw Error()
    if (nr === folge) set(schritt, antwort)
  } catch { if (nr === folge) set(schritt, { status: 'ort' }) }
}

async function starten() {
  const s = read(schritt)
  const auswahl = read(agent)
  const text = read(absicht)
  if (s?.status !== 'bereit' || auswahl === '-' || absichtsfehler(text)) return
  const nr = folge
  set(schritt, { status: 'startet' })
  set(absicht, '')
  let antwort: Start
  try {
    antwort = await plugin.request('start.leitung', {
      karte: s.karte, agent: auswahl, ...(text.trim() ? { absicht: text } : {})
    }, { timeoutMs: 30000 })
  } catch { antwort = { status: 'unklar' } }
  if (nr !== folge) return
  if (antwort.status === 'unklar' && text.trim()) {
    // Bei unklarer Rückmeldung nur im selben Projekt zum Kopieren anbieten.
    try {
      const fokus = (await host.call('workspace.readContext'))?.workspaceId
      if (nr === folge && fokus === s.fokus) set(absicht, text)
    } catch { /* Ohne bestätigten Fokus bleibt das Feld leer. */ }
  }
  if (nr === folge) set(schritt, antwort)
}

const hinweis = {
  paket: ['Paket unvollständig', 'Installiere den vollständigen entpackten Ordner. Die Anleitung und die Werkzeuge müssen zur gleichen Fassung gehören.'],
  ort: ['Projekt erneut wählen', 'Öffne das gewünschte Projekt lokal und wähle den Einstieg erneut. Die Auswahl gilt fünf Minuten.'],
  aktiv: ['Leitung schon gestartet', 'Sieh im Projekt nach dem offenen Agenten-Terminal. Es wurde keine zweite Sitzung gestartet.'],
  unklar: ['Start nicht bestätigt', 'Prüfe zuerst die offenen Terminals und den gewählten Agenten. Es erfolgt kein automatischer zweiter Versuch.'],
  gestartet: ['Sitzung geöffnet', 'Wechsle ins neue Agenten-Terminal im Projekt. Sobald die Leitung das Lagebild erstellt hat, lade es hier neu.']
}

function dialog(s: Schritt) {
  if (s.status === 'probe' || s.status === 'pruefen' || s.status === 'startet') {
    return <Spinner label={s.status === 'startet' ? 'Leitung startet …' : 'Paket wird geprüft …'} />
  }
  if (s.status === 'beispiel') {
    const demo: Lage = {
      projekt: 'Kleiner Zähler', zeit: Date.now(), erledigte: 0, entscheidungen: [],
      auftraege: [{ titel: 'Zähler bauen', zustand: 'ready', besetzung: null, auswahl: true }],
      budgets: [{ name: 'Blau', aktiv: 0, woche: 30, kurz: 0, reserve: 10, frei: 60, tragfaehig: 2, sperre: null }],
      empfehlung: 'Blau kann den Zähler bauen. Die Prüfung bleibt unabhängig.', hinweise: []
    }
    return (
      <Stack gap="md">
        <Row justify="between" align="center" wrap>
          <Badge tone="accent">Beispiel</Badge>
          <Button size="sm" variant="ghost" onPress={zurueck}>Beenden</Button>
        </Row>
        <Heading>Kleiner Zähler</Heading>
        <Text tone="success">13 Paketdateien geprüft</Text>
        {abgleich('passt', false)}
        <Text>Wähle „Zähler bauen“. Du siehst, wer den Auftrag übernehmen könnte. Alle Projektdaten sind erfunden.</Text>
        {vergabe(demo, kandidaten(demo.auftraege!), '', true)}
        {kapazitaet(demo.budgets![0], 0)}
        <Text muted size="sm">Kein Agent gestartet. Dein Projekt bleibt unverändert.</Text>
      </Stack>
    )
  }
  if (s.status === 'bereit') {
    const name = leitungen.find(([id]) => id === read(agent))?.[1]
    const text = read(absicht)
    const fehler = absichtsfehler(text)
    return (
      <Stack gap="md">
        <Heading>{s.weg === 'einrichten' ? 'Projekt einrichten' : 'Weiterarbeiten'}</Heading>
        <Box border background="card" radius="md" padding="md" gap="sm">
          <Text weight="semibold">Lokales Projekt</Text>
          <Text size="sm">{s.ort}</Text>
        </Box>
        <Textarea key={s.karte} label="Meine Absicht (optional)" value={text} rows={3}
          placeholder="Was soll bleiben, was möchtest du als Nächstes können?"
          invalid={!!fehler} onChange={v => { if (read(schritt) === s) set(absicht, v) }} />
        {fehler && <Text tone="warning">{fehler}</Text>}
        <Text size="sm">{s.weg === 'einrichten'
          ? 'Die Leitung empfiehlt einen ersten Schritt. Vor der Einrichtung siehst du die Vorschau.'
          : text.trim()
            ? 'Die Leitung prüft, was schon da ist, und schlägt eine passende Änderung vor. Bis zu deiner Zustimmung liest sie nur.'
            : 'Ohne Eingabe zeigt die Leitung den Stand und aktualisiert freigegebene Messungen und Ansichten.'}</Text>
        <Text muted size="sm">SysEng formuliert die Anforderungen. Eine zweite Rolle prüft sie gegen deine Absicht. Hier startest du nur die Leitung.</Text>
        <Select label="Leitung" value={read(agent)} onChange={v => set(agent, v)}
          options={[{ value: '-', label: 'Agent wählen …' }, ...leitungen.map(([value, label]) => ({ value, label }))]} />
        <Text size="sm">Leitung schon aktiv? Nutze deren Sitzung. Wähle sonst einen eingerichteten, erlaubten Agenten. Beim Start erhält er deine Eingabe und Projektzugriff. Dabei können Daten an den Anbieter gehen und Kosten entstehen.</Text>
        <Button icon="bot" variant="solid" tone="accent" disabled={!name || !!fehler} onPress={starten}>
          {name ? 'Mit ' + name + ' starten' : 'Sitzung starten'}
        </Button>
        <Button variant="ghost" onPress={zurueck}>Abbrechen</Button>
      </Stack>
    )
  }
  const [titel, text] = hinweis[s.status]
  return (
    <Stack gap="md">
      <Callout title={titel} tone={s.status === 'gestartet' ? 'success' : 'warning'}><Text>{text}</Text></Callout>
      {s.status === 'unklar' && !!read(absicht) && (
        <Textarea label="Meine Absicht vor dem Neuladen kopieren" rows={3} value={read(absicht)} />
      )}
      <Button icon="refresh" onPress={() => laden()}>Neu laden</Button>
    </Stack>
  )
}

function willkommen() {
  return (
    <Stack gap="md">
      <Row justify="between" align="center" wrap>
        <Heading>Dein Projekt</Heading>
        <IconButton label="Neu laden" icon="refresh" variant="ghost" onPress={() => laden()} />
      </Row>
      <Box background="card" border radius="md" padding="md" gap="sm">
        <Text weight="semibold">Zum ersten Mal hier?</Text>
        <Text>Teste die Verteilung mit einem Beispiel. Ohne KI, ohne Änderungen am Projekt.</Text>
        <Button icon="play" variant="solid" tone="accent" onPress={ausprobieren}>Ausprobieren</Button>
      </Box>
      <Button icon="rocket" variant="outline" onPress={() => vorbereiten('einrichten')}>Projekt einrichten</Button>
      <Text muted size="sm">Die Leitung empfiehlt dir einen ersten Schritt und erklärt kurz, warum er sich lohnt.</Text>
      <Button icon="next" variant="outline" onPress={() => vorbereiten('stand')}>Weiterarbeiten</Button>
      <Text muted size="sm">Auch für Projekte, die andere begonnen haben. Gib deine Absicht mit oder rufe den Stand ab.</Text>
    </Stack>
  )
}

// Sofort leeren. Auch bei A → B → A zählt nur die jüngste Anfrage.
function leeren() {
  folge++
  clearTimeout(frist)
  set(stand, null)
  zurueck()
  set(abgelaufen, false)
  set(zukunft, false)
}

async function laden(erwartet?: string) {
  leeren()
  const nummer = folge
  try {
    const antwort = await plugin.request('lage.lesen', undefined, { timeoutMs: 10000 })
    if (nummer !== folge) return
    if (antwort.status === 'ok') {
      const aktuell = (await host.call('workspace.readContext'))?.workspaceId
      if (nummer !== folge) return
      if (!aktuell || aktuell !== antwort.fokus || (erwartet && erwartet !== aktuell)) {
        set(stand, { status: 'fokus' })
        return
      }
      const alter = Date.now() - antwort.lage.zeit
      set(zukunft, alter < 0)
      if (alter >= 0 && alter <= dauer) {
        frist = setTimeout(() => {
          if (nummer === folge) set(abgelaufen, true)
        }, dauer - alter + 1)
      }
    }
    set(stand, antwort)
  } catch {
    if (nummer === folge) set(stand, { status: 'fehler' })
  }
}

export function setup(ctx: PanelContext) {
  ctx.subscriptions.push(on('workspace.changed', ({ context }) => {
    const vorher = read(stand)
    // Orca meldet auch umbenannte Terminals im unveränderten Projekt.
    if (context?.workspaceId && (startFokus === context.workspaceId ||
        (vorher?.status === 'ok' && vorher.fokus === context.workspaceId))) return
    if (context?.workspaceId) return laden(context.workspaceId)
    leeren()
    set(stand, { status: 'fokus' })
  }))
  void laden()
  return () => { folge++; clearTimeout(frist) }
}

const meldung = {
  fokus: ['Arbeitsbereich auswählen', 'Öffne das lokale Projekt in Orca. Ohne eindeutige Kennung bleibt die Übersicht leer.'],
  fehlt: ['Noch kein Lagebild', 'Lass die Leitung im aktiven Arbeitsbereich nach „stand“ das Paketwerkzeug lage.py ausführen. Lade die Ansicht danach neu.'],
  fremd: ['Zuordnung stimmt nicht', 'Die Datei gehört zu einem anderen Arbeitsbereich. Lass die Leitung lage.py im aktiven Projekt erneut ausführen.'],
  fehler: ['Lagebild nicht lesbar', 'Prüfe, ob der Worker verfügbar ist. Lass die Leitung mit lage.py eine gültige Datei für dieses Projekt erzeugen.']
}

function zeitpunkt(ms: number) {
  return new Date(ms).toLocaleString('de-DE', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
  })
}

function wert(n: number | null, einheit: string) {
  return n === null ? 'offen' : n.toLocaleString('de-DE', { maximumFractionDigits: 2 }) + ' ' + einheit
}

function kapazitaet(b: Budget, i: number) {
  const fehlt = [
    b.aktiv === null && 'Aktive Sitzungen zählen.',
    (b.woche === null || b.reserve === null || b.frei === null) && 'Wochenkontingent und Laufzeit prüfen.',
    b.kurz === null && 'Kurzfenster prüfen.',
    b.tragfaehig === null && 'Für die Tragfähigkeit Messreihe prüfen.'
  ].filter(Boolean).join(' ')
  return (
    <Stack key={String(i)} gap="xs">
      <Row justify="between" align="center" wrap>
        <Text weight="semibold">{b.name} <Text muted>· {b.aktiv === null ? 'Last offen' : b.aktiv + ' aktiv'}</Text></Text>
        <Badge tone={b.sperre ? 'danger' : (b.frei ?? 0) > 0 ? 'success' : 'neutral'}>
          {b.frei === null ? 'Rest offen' : wert(b.frei, 'Pkt.') + ' frei'}
        </Badge>
      </Row>
      {b.sperre && <Text tone="danger">Gesperrt · {b.sperre}</Text>}
      <Text muted size="xs">
        {['Woche ' + wert(b.woche, '%'), 'Kurz ' + wert(b.kurz, '%'), 'Reserve ' + wert(b.reserve, 'Pkt.')].join(' · ')}
      </Text>
      <Text size="sm">Tragfähigkeit · {wert(b.tragfaehig, b.tragfaehig === 1 ? 'Sitzung' : 'Sitzungen')}</Text>
      {fehlt && <Text muted size="xs">{fehlt}</Text>}
    </Stack>
  )
}

const status: Record<string, string> = {
  ready: 'Bereit', dispatched: 'Vergeben', pending: 'Wartet', blocked: 'Blockiert',
  failed: 'Fehlgeschlagen', completed: 'Erledigt'
}
function auftrag(a: Auftrag, i: number) {
  const kritisch = a.zustand === 'blocked' || a.zustand === 'failed'
  return (
    <Stack key={String(i)} gap="xs">
      <Text weight="medium">{a.titel}</Text>
      <Text size="sm" tone={kritisch ? 'warning' : 'neutral'} muted={!kritisch}>
        {Object.hasOwn(status, a.zustand) ? status[a.zustand] : 'Status offen'}
        {a.frei === false && a.zustand === 'ready' ? ' · nicht frei' : ''}
        {a.besetzung ? ' · ' + a.besetzung : ''}
      </Text>
    </Stack>
  )
}

function kurztitel(a: Auftrag) {
  const titel = a.titel.replace(/\s+/g, ' ').trim()
  return titel.length > 200 ? titel.slice(0, 199) + '…' : titel
}

// Auch besetzte und gesperrte bereite Aufgaben können denselben Titel tragen.
function kandidaten(alle: Auftrag[]) {
  const frei = alle.filter(a => a.zustand === 'ready' && a.besetzung === null && a.frei !== false)
  const titel = new Map<string, Auftrag[]>()
  const bezuege = new Map<string, number>()
  for (const a of alle) {
    if (a.bezug) bezuege.set(a.bezug, (bezuege.get(a.bezug) ?? 0) + 1)
    if (a.zustand !== 'ready') continue
    const name = kurztitel(a).normalize('NFKC').toLowerCase()
    const gruppe = titel.get(name) ?? []
    gruppe.push(a)
    titel.set(name, gruppe)
  }
  const unklar = new Set<Auftrag>()
  const doppelt = new Set<Auftrag>()
  for (const gruppe of titel.values()) {
    if (gruppe.length === 1) continue
    const ohneBezug = gruppe.some(a => !a.bezug || bezuege.get(a.bezug) !== 1)
    for (const a of gruppe) (ohneBezug ? unklar : doppelt).add(a)
  }
  const wahlbar = frei.filter(a => !unklar.has(a))
  return { wahlbar, mehrdeutig: wahlbar.length < frei.length, mitBezug: wahlbar.some(a => doppelt.has(a)) }
}

function bezeichnung(a: Auftrag, kurz = false) {
  const titel = kurz ? kurztitel(a) : '„' + a.titel + '“'
  return a.bezug ? '[' + a.bezug + '] ' + titel : titel
}

function abgleich(status: Lage['abgleich'], veraltet: boolean) {
  const [titel, text] = fachstand[status ?? 'unbekannt']
  return (
    <Stack gap="xs">
      <Row justify="between" align="center" wrap>
        <Text weight="semibold">Absicht und Anforderungen</Text>
        <Badge tone={veraltet ? 'neutral' : status === 'passt' ? 'success' : 'warning'}>
          {veraltet ? 'Stand erneuern' : titel}
        </Badge>
      </Row>
      <Text size="sm" muted>{veraltet ? 'Das Lagebild ist nicht aktuell.' : text}</Text>
    </Stack>
  )
}

function vergabe(d: Lage, auswahl: ReturnType<typeof kandidaten>, warnung: string, demo = false) {
  if (warnung) return (
    <Callout tone="warning" title={warnung} icon="warning">
      <Text>Lagebild erneuern und neu laden. Bis dahin bleiben Empfehlung und Vorschlag aus.</Text>
    </Callout>
  )
  const { wahlbar, mehrdeutig, mitBezug } = auswahl
  const wert = read(wahl)
  const ziel = wahlbar[Number(wert)]
  const markiert = d.auftraege?.filter(a => a.auswahl) ?? []
  const empfohlen = markiert.length === 1 && wahlbar.includes(markiert[0]) ? markiert[0] : undefined
  const rat = empfohlen && (!ziel || ziel === empfohlen)
    ? d.empfehlung || 'Keine Empfehlung hinterlegt.'
    : 'Für diese Aufgabe zuerst geeignete Rollen und Reserven prüfen.'
  // Der kopierbare Vorschlag nennt die Aufgabe bereits mit ihrem eindeutigen Bezug.
  const anfang = ziel?.bezug ? 'Für „' + ziel.titel + '“ (' + ziel.bezug + ') ' : ''
  const hinweis = anfang && rat.startsWith(anfang) ? rat.slice(anfang.length) : rat
  const kurz = hinweis && hinweis.length <= 200 ? hinweis : 'Bitte die vollständige Empfehlung im Lagebild prüfen.'
  const vorschlag = ziel && [
    'Vorschlag für ' + bezeichnung(ziel) + ' (Stand ' + zeitpunkt(d.zeit) + ').',
    kurz, 'Vor dem Start Eignung und Sperren neu prüfen. Vor dem betroffenen Bau den aktuellen unabhängigen Abgleich belegen.'
  ].join(' ')
  return (
    <Box background="card" border radius="md" padding="md" gap="sm">
      <Heading level={2}>Nächste Vergabe</Heading>
      {mitBezug && <Text size="sm">Gleiche Titel anhand des Bezugs in Klammern unterscheiden.</Text>}
      {mehrdeutig && <Text tone="warning">Gleiche Titel ohne eindeutigen Bezug. Diese Aufgaben umbenennen oder Lagebild mit Bezug erneuern.</Text>}
      {wahlbar.length ? (
        <Stack gap="sm">
          <Select label="Offene Aufgabe" value={wert} onChange={v => set(wahl, v)}
            options={[{ value: '-', label: 'Aufgabe wählen …' }, ...wahlbar.map((a, i) => ({
              value: String(i), label: (i + 1) + '. ' + bezeichnung(a, true)
            }))]} />
          {!ziel && empfohlen && <Text muted size="sm">Empfehlung für {bezeichnung(empfohlen)}</Text>}
          <Text weight="medium">{ziel || empfohlen ? rat : 'Aufgabe wählen und Eignung prüfen.'}</Text>
          {!demo && vorschlag && <Textarea key={wert} label="Vorschlag für die Leitung" value={vorschlag} rows={6} />}
          <Text muted size="sm">{demo ? (ziel ? 'Beispiel erfolgreich. Es wird kein Auftrag vergeben.' : 'Wähle die offene Aufgabe aus.') : vorschlag
            ? 'Text markieren und kopieren. Es wird nichts gesendet.'
            : 'Vor dem Start Eignung und Sperren neu prüfen.'}</Text>
        </Stack>
      ) : !mehrdeutig && <Text muted>Keine freie Aufgabe ist bereit. Auftragsstand prüfen.</Text>}
    </Box>
  )
}

export default function Panel() {
  const s = read(schritt)
  if (s) return dialog(s)
  const a = read(stand)
  if (!a) return <Spinner label="Lagebild wird gelesen …" />
  if (a.status === 'fehlt') return willkommen()
  if (a.status !== 'ok') {
    const [titel, info] = meldung[a.status]
    return (
      <EmptyState title={titel} description={info} icon={a.status === 'fehler' ? 'warning' : 'layers'}>
        <Button icon="play" onPress={ausprobieren}>Ausprobieren</Button>
        <Button icon="refresh" onPress={() => laden()}>Neu laden</Button>
      </EmptyState>
    )
  }
  const d = a.lage
  const alter = Date.now() - d.zeit
  const warnung = read(zukunft) || alter < 0 ? 'Stand liegt in der Zukunft'
    : read(abgelaufen) || alter > dauer ? 'Stand älter als 15 Minuten'
    : d.auftraege === null ? 'Auftragsdaten fehlen'
    : d.entscheidungen === null ? 'Entscheidungsdaten fehlen' : ''
  const alle = d.auftraege ?? []
  const auswahl = kandidaten(alle)
  const { wahlbar } = auswahl
  const aktiv = alle.filter(x => x.zustand === 'dispatched')
  const rest = alle.filter(x => (warnung || !wahlbar.includes(x)) && !aktiv.includes(x))
  const fragen = d.entscheidungen
  return (
    <Stack gap="md">
      <Stack gap="xs">
        <Row align="center" justify="between">
          <Box shrink minWidth={0}><Heading>{d.projekt}</Heading></Box>
          <IconButton label="Neu laden" icon="refresh" variant="ghost" onPress={() => laden()} />
        </Row>
        <Text muted size="sm">Stand {zeitpunkt(d.zeit)} · <RelativeTime at={d.zeit} /></Text>
        {d.auftraege !== null && <Row gap="xs" wrap>
          <Badge tone="accent">{aktiv.length} laufend</Badge>
          {!warnung && <Badge>{wahlbar.length} wählbar</Badge>}
          {d.erledigte !== null && <Badge>{d.erledigte} erledigt</Badge>}
        </Row>}
      </Stack>
      {abgleich(d.abgleich, read(zukunft) || alter < 0 || read(abgelaufen) || alter > dauer)}
      <Button icon="next" variant="outline" onPress={() => vorbereiten('stand')}>Weiterarbeiten</Button>
      {fragen === null ? <Text tone="warning">Entscheidungsdaten fehlen.</Text>
        : fragen.length ? <Callout tone="warning" icon="flag" title={'Zu entscheiden · ' + fragen.length}>
          {fragen.map((f, i) => <Text key={String(i)}>{fragen.length > 1 ? (i + 1) + '. ' : ''}{f}</Text>)}
        </Callout> : <Text muted>Keine offenen Entscheidungen.</Text>}
      {d.hinweise.map((h, i) => <Text key={'h' + i} tone="warning">{h}</Text>)}
      {vergabe(d, auswahl, warnung)}
      <Stack gap="sm">
        <Heading level={2}>Kapazität</Heading>
        {d.budgets === null ? <Text tone="warning">Budgetdaten fehlen. Kontingente neu abfragen.</Text>
          : d.budgets.length ? d.budgets.map(kapazitaet) : <Text muted>Keine Budgets hinterlegt.</Text>}
      </Stack>
      <Separator />
      <Stack gap="sm">
        <Heading level={2}>Laufende Aufträge</Heading>
        {d.auftraege === null ? <Text tone="warning">Auftragsdaten fehlen.</Text>
          : aktiv.length ? aktiv.map(auftrag) : <Text muted>Keine laufenden Aufträge.</Text>}
        {rest.length > 0 && <Collapsible title={'Weitere Aufgaben · ' + rest.length}>
          {rest.map(auftrag)}
        </Collapsible>}
      </Stack>
    </Stack>
  )
}
