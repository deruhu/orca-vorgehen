import { clearReplies, editingReply, questionDetail, questionList } from './antworten'
import { compactSection, type CompactState } from './compactbereich'
import { compactResult, type CompactPreview, type Provider } from './compactdaten'
import { contactTab } from './kontakttab'
import { contactResult, type Channel, type ContactResult } from './kontaktdaten'
import { processTab } from './prozesstab'
import { processResult, type ProcessHealth, type ProcessResult } from './prozessdaten'
import { architectureState } from './architektur'
import { architectureTab, showParts, workOverview } from './architekturtab'
import { roadmapTab } from './roadmaptab'
import { stundendialog, stundentitel } from './stunden'
import { versionsdialog, versionstext } from './versionsdialog'
import type { Selbst, Runde, Wechsel, Weiter, Weckanlass } from './protokoll'
import {
  Tabs, Tab, atom, read, set, on, env, host, plugin, Badge, Box, Button, Callout, Collapsible,
  EmptyState, Heading, IconButton, RelativeTime, Row, Select, Separator,
  Switch, Spinner, Stack, Text, Textarea, type PanelContext
} from 'orca'
import { grundsaetze, type Regelbild, absichtsfehler, leitungen, maxAbsicht, type Antwort, type Auftrag, type Budget, type Lage, type Pruefung, type Sprache, type Start, type Weg } from './protokoll'
import { de, en } from './texte'

function sprache(): Sprache {
  return /^de(?:-|$)/i.test(env.locale) ? 'de' : 'en'
}

function texte() {
  return sprache() === 'de' ? de : en
}

function format() {
  // Regionale Formate erhalten. Für andere Oberflächensprachen gilt Englisch.
  if (/^(de|en)(-|$)/i.test(env.locale)) {
    try { return Intl.getCanonicalLocales(env.locale)[0] } catch { /* ungültiges Sprachkürzel */ }
  }
  return sprache() === 'de' ? 'de-DE' : 'en-US'
}

const stand = atom<Antwort | null>(null)
const wahl = atom('-')
const tab = atom('overview')
const abgelaufen = atom(false)
const zukunft = atom(false)
let folge = 0
let frist: ReturnType<typeof setTimeout> | undefined
const dauer = 15 * 60 * 1000

type Schritt = { status: 'runde'; fokus: string; antwort: Runde; code?: Weckanlass } | { status: 'wechsel'; fokus: string; antwort: Wechsel } | { status: 'probe' | 'pruefen' | 'startet' | 'beispiel' } | Pruefung | Start |
  { status: 'kopie'; text: string | null; ort: string }
const schritt = atom<Schritt | null>(null)
const agent = atom('-')
const absicht = atom('')
const modus = atom('chat')
type Bereit = Extract<Pruefung, { status: 'bereit' }>
const entwurf = atom<{ s: Bereit; text: string; sprache: Sprache } | null>(null)
const chatMoeglich = () => ['codex', 'claude'].includes(read(agent))
let startFokus: string | undefined

function zurueck() {
  set(wahl, '-')
  set(agent, '-')
  set(entwurf, null)
  set(modus, 'chat')
  set(absicht, '')
  set(schritt, null)
  startFokus = undefined
}

// Keep the receipt across snapshot refreshes, never across workspace changes.
const anfrage = atom<{ fokus: string; antwort: Weiter | { status: 'pending' } } | null>(null)

const selbstwahl = atom<{ fokus: string; wert: Selbst | { status: 'pending' } } | null>(null)

const kontrolle = atom<{ fokus: string; wert: ProcessResult | null } | null>(null)
const hooks = atom<CompactState | null>(null)
const kontakte = atom<{ fokus: string; wert: ContactResult | null; preview: Channel | null } | null>(null)

async function kontaktstand(fokus: string, kanal?: Channel) {
  const alt = read(kontakte)
  const a = read(stand)
  if (read(schritt) || read(tab) !== 'contact' || (a?.status !== 'ok' && a?.status !== 'unterlagen') ||
      a.fokus !== fokus || alt?.wert === null) return
  if (kanal && (alt?.fokus !== fokus || alt.wert?.status !== 'ok' || !alt.wert.channels.includes(kanal) ||
      !kanal.token || alt.preview !== (kanal.enabled ? null : kanal))) return
  const eintrag = { fokus, wert: null, preview: null }
  const nr = folge
  set(kontakte, eintrag)
  try {
    const wert = contactResult(kanal
      ? await plugin.request('kontakt.setzen', { fokus, token: kanal.token, aktiv: !kanal.enabled }, { timeoutMs: 55000 })
      : await plugin.request('kontakt.stand', { fokus }, { timeoutMs: 55000 }))
    if ((await host.call('workspace.readContext'))?.workspaceId !== fokus) throw Error()
    if (nr === folge && read(kontakte) === eintrag) set(kontakte, { ...eintrag, wert })
  } catch {
    if (nr === folge && read(kontakte) === eintrag) set(kontakte, { ...eintrag, wert: { status: 'unknown' } })
  }
}

function reiter(fokus: string, ziel: string) {
  if (ziel === 'architecture' && read(tab) !== ziel) showParts()
  if (ziel !== 'process') set(hooks, null)
  set(wahl, '-')
  set(tab, ziel)
  if (read(kontakte)?.wert !== null) set(kontakte, null)
  if (ziel === 'contact') return kontaktstand(fokus)
}

function kontaktknopf(fokus: string) {
  return <Button variant="outline" onPress={() => reiter(fokus, 'contact')}>Signal &amp; GitLab</Button>
}

function kontaktReiter(fokus: string) {
  const k = read(kontakte)
  return <Tab value="contact" label={sprache() === 'de' ? 'Kontakt' : 'Contact'}>
    {read(tab) === 'contact' && k?.fokus === fokus && contactTab(sprache(), k.wert, k.preview, {
      check: () => kontaktstand(fokus),
      version: () => version(fokus),
      review: preview => {
        if (read(kontakte) === k && read(tab) === 'contact') set(kontakte, { ...k, preview })
      },
      choose: kanal => kontaktstand(fokus, kanal)
    }, zeitpunkt, dauer)}
  </Tab>
}

async function pruefeProzess(fokus: string, wahl?: ProcessHealth) {
  const alt = read(kontrolle)
  const a = read(stand)
  if (read(schritt) || (a?.status !== 'ok' && a?.status !== 'unterlagen') || a.fokus !== fokus ||
      alt?.wert === null || (wahl && (alt?.fokus !== fokus || alt.wert !== wahl || read(tab) !== 'process'))) return
  const eintrag = { fokus, wert: null }
  const nr = folge
  set(kontrolle, eintrag)
  try {
    const wert = processResult(wahl
      ? await plugin.request('prozess.setzen', { fokus, token: wahl.token, aktiv: !wahl.enabled }, { timeoutMs: 55000 })
      : await plugin.request('prozess.stand', { fokus }, { timeoutMs: 55000 }))
    if (nr !== folge || read(kontrolle) !== eintrag) return
    if ((await host.call('workspace.readContext'))?.workspaceId !== fokus) throw Error()
    if (nr === folge && read(kontrolle) === eintrag) set(kontrolle, { fokus, wert })
  } catch {
    if (nr === folge && read(kontrolle) === eintrag) set(kontrolle, { fokus, wert: { status: 'unknown' } })
  }
}

async function compactAnfrage(fokus: string, provider: Provider, plan?: CompactPreview) {
  const a = read(stand)
  const alt = read(hooks)
  if (read(schritt) || read(tab) !== 'process' || (a?.status !== 'ok' && a?.status !== 'unterlagen') ||
      a.fokus !== fokus || alt?.result === null || (plan && (alt?.fokus !== fokus ||
      alt.result !== plan || plan.provider !== provider))) return
  const nr = folge
  const pending = { fokus, provider, applying: !!plan, result: null }
  set(hooks, pending)
  try {
    const result = compactResult(plan
      ? await plugin.request('compact.anwenden', { fokus, provider, mode: plan.mode, token: plan.token }, { timeoutMs: 55000 })
      : await plugin.request('compact.plan', { fokus, provider }, { timeoutMs: 55000 }), provider, plan?.mode)
    if ((await host.call('workspace.readContext'))?.workspaceId !== fokus) throw Error()
    if (nr === folge && read(hooks) === pending) set(hooks, { ...pending, result })
  } catch {
    if (nr === folge && read(hooks) === pending) set(hooks, { ...pending, result: { status: 'unknown' } })
  }
}

function prozessReiter(fokus: string, hasView: boolean) {
  const stand = read(kontrolle)
  const h = read(hooks)
  return <Tab value="process" label="Process Health">
    {read(tab) === 'process' && <Stack gap="md">
      {processTab(sprache(), stand?.fokus === fokus ? stand.wert : null, {
        check: () => pruefeProzess(fokus),
        choose: wahl => pruefeProzess(fokus, wahl),
        version: () => version(fokus),
        review: () => stunde(fokus),
        open: ziel => reiter(fokus, ziel),
        hasView
      }, zeitpunkt)}
      {compactSection(sprache(), h?.fokus === fokus ? h : null, {
        preview: provider => compactAnfrage(fokus, provider),
        apply: plan => compactAnfrage(fokus, plan.provider, plan),
        cancel: () => { if (read(hooks) === h) set(hooks, null) }
      }, zeitpunkt)}
    </Stack>}
  </Tab>
}

async function selbststand(fokus: string, setzen?: { token: string; aktiv: boolean }) {
  const alt = read(selbstwahl)
  if (setzen && (read(schritt) || alt?.fokus !== fokus || alt.wert.status !== 'ok' ||
      alt.wert.token !== setzen.token || alt.wert.aktiv === setzen.aktiv)) return
  const eintrag = { fokus, wert: { status: 'pending' as const } }
  set(selbstwahl, eintrag)
  if (setzen) set(anfrage, null)
  try {
    const wert = setzen
      ? await plugin.request('selbst.setzen', { fokus, ...setzen }, { timeoutMs: 55000 })
      : await plugin.request('selbst.stand', { fokus }, { timeoutMs: 55000 })
    if (read(selbstwahl) !== eintrag || (await host.call('workspace.readContext'))?.workspaceId !== fokus) return
    if (read(selbstwahl) !== eintrag) return
    set(selbstwahl, { fokus, wert })
    if (setzen && wert.status === 'ok' && wert.aktiv === setzen.aktiv)
      await weiterarbeiten(fokus, undefined, wert.token)
  } catch {
    if (read(selbstwahl) === eintrag) set(selbstwahl, { fokus, wert: { status: 'unknown' } })
  }
}

function selbstknopf(fokus: string) {
  const t = texte().selbst
  const eintrag = read(selbstwahl)
  const r = eintrag?.fokus === fokus ? eintrag.wert : null
  if (!r || r.status === 'pending') return <Text muted size="sm">{t.pruefen}</Text>
  if (r.status !== 'ok') return <Text muted size="sm">{r.status === 'version' ? t.version : t.fehler}</Text>
  return <Box border padding="sm">
    <Stack gap="sm">
      <Switch label={t.titel} checked={r.aktiv}
        onChange={aktiv => selbststand(fokus, { token: r.token, aktiv })} />
      <Text size="sm">{r.aktiv ? t.ein : t.aus}</Text>
      <Text muted size="sm">{t.info}</Text>
    </Stack>
  </Box>
}

async function weiterarbeiten(fokus: string, ref?: string, meldung?: string) {
  const alt = read(anfrage)
  if (!meldung && (read(schritt) || read(selbstwahl)?.wert.status === 'pending' ||
      (alt?.fokus === fokus && alt.antwort.status === 'pending'))) return
  const eintrag = { fokus, antwort: { status: 'pending' as const } }
  set(anfrage, eintrag)
  try {
    let antwort: Weiter
    if (ref) {
      const beleg = await plugin.request('weiter.beleg', { fokus, ref }, { timeoutMs: 55000 })
      antwort = { status: beleg.status, ref }
    } else antwort = await plugin.request('weiter.stand', meldung ? { fokus, meldung } : { fokus }, { timeoutMs: 55000 })
    if ((await host.call('workspace.readContext'))?.workspaceId !== fokus) throw Error()
    if (read(anfrage) === eintrag) {
      set(anfrage, { fokus, antwort })
      if (!ref && !meldung && (antwort.status === 'delivered' || antwort.status === 'queued'))
        void pruefeProzess(fokus)
    }
  } catch {
    if (read(anfrage) === eintrag) set(anfrage, { fokus, antwort: { status: 'unknown', ref } })
  }
}

function weiterwahl(fokus: string) {
  const t = texte()
  const eintrag = read(anfrage)
  const r = eintrag?.fokus === fokus ? eintrag.antwort : null
  const wartet = r?.status === 'pending' || read(selbstwahl)?.wert.status === 'pending'
  const manuell = r?.status === 'failed' || r?.status === 'runtime' || r?.status === 'unknown'
  return <Stack gap="sm">
    {selbstknopf(fokus)}
    <Text muted size="sm">{t.weiterInfo}</Text>
    <Button icon="next" disabled={wartet} onPress={() => weiterarbeiten(fokus)}>{t.stand}</Button>
    {r && <Text tone={manuell ? 'warning' : undefined}>{t.weiter[r.status]}</Text>}
    {(r?.status === 'queued' || r?.status === 'unknown') && r.ref &&
      <Button variant="outline" onPress={() => weiterarbeiten(fokus, r.ref)}>{t.beleg}</Button>}
    {manuell && <Textarea label={t.kopierenStand} rows={5}
      value={t.standBitte + (r.ref ? ' [' + r.ref + ']' : '')} />}
    {r && !wartet && r.status !== 'delivered' && <Text muted size="sm">{t.ersatz}</Text>}
    <Button variant="outline" disabled={wartet} onPress={() => vorbereiten('stand')}>{t.alternativ}</Button>
  </Stack>
}

async function version(fokus: string, karte?: string) {
  const nr = folge
  const alt = read(schritt)
  if (karte ? alt?.status !== 'wechsel' || alt.antwort.status !== 'preview' || alt.antwort.karte !== karte : !!alt) return
  set(schritt, { status: 'pruefen' })
  try {
    const antwort = karte
      ? await plugin.request('wechsel.anwenden', { fokus, karte }, { timeoutMs: 55000 })
      : await plugin.request('wechsel.plan', { fokus }, { timeoutMs: 55000 })
    if (nr !== folge) return
    if ((await host.call('workspace.readContext'))?.workspaceId !== fokus) throw Error()
    if (nr === folge) set(schritt, { status: 'wechsel', fokus, antwort })
  } catch {
    if (nr === folge) set(schritt, { status: 'wechsel', fokus, antwort: { status: 'unknown' } })
  }
}

function versionsknopf(fokus: string) {
  return <Button variant="outline" onPress={() => version(fokus)}>{versionstext(sprache()).title}</Button>
}

async function stunde(fokus: string, karte?: string, code?: Weckanlass) {
  const nr = folge
  const alt = read(schritt)
  if (karte ? alt?.status !== 'runde' || alt.fokus !== fokus || alt.antwort.status !== 'preview' ||
      alt.antwort.karte !== karte || alt.code !== code : !!alt || code !== undefined) return
  set(schritt, { status: 'pruefen' })
  try {
    const antwort = !karte
      ? await plugin.request('runde.plan', { fokus }, { timeoutMs: 55000 })
      : code ? await plugin.request('runde.wecker', { fokus, karte, code }, { timeoutMs: 55000 })
        : await plugin.request('runde.anwenden', { fokus, karte }, { timeoutMs: 55000 })
    if (nr !== folge) return
    if ((await host.call('workspace.readContext'))?.workspaceId !== fokus) throw Error()
    if (nr === folge) set(schritt, { status: 'runde', fokus, antwort, code })
  } catch {
    if (nr === folge) set(schritt, { status: 'runde', fokus, antwort: { status: 'unknown' } })
  }
}

function stundenknopf(fokus: string) {
  return <Button variant="outline" onPress={() => stunde(fokus)}>{stundentitel(sprache())}</Button>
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
    if (!id || ((a?.status === 'ok' || a?.status === 'unterlagen') && id !== a.fokus)) throw Error()
    startFokus = id
    const antwort = await plugin.request('start.vorschau', { weg })
    if (antwort.status === 'bereit' && (antwort.fokus !== id || antwort.weg !== weg)) throw Error()
    if ((await host.call('workspace.readContext'))?.workspaceId !== id) throw Error()
    if (nr === folge) set(schritt, antwort)
  } catch { if (nr === folge) set(schritt, { status: 'ort' }) }
}

async function zeigen() {
  const nr = folge
  const aktuell = read(schritt)
  const quelle = aktuell?.status === 'bereit'
    ? { s: aktuell, text: read(absicht), sprache: sprache() } : read(entwurf)
  if (!quelle || absichtsfehler(quelle.text)) return
  const { s, text, sprache: code } = quelle
  set(schritt, { status: 'pruefen' })
  set(entwurf, null)
  set(absicht, '')
  try {
    const r = await plugin.request('start.kopie', {
      karte: s.karte, sprache: code, ...(text.trim() ? { absicht: text } : {})
    })
    if (nr !== folge) return
    if ((await host.call('workspace.readContext'))?.workspaceId !== s.fokus) throw Error()
    if (nr !== folge) return
    set(schritt, { status: 'kopie', text: r.text, ort: s.ort })
    if (!r.text) set(absicht, text)
  } catch { if (nr === folge) set(schritt, { status: 'ort' }) }
}

async function starten() {
  const s = read(schritt)
  const auswahl = read(agent)
  const text = read(absicht)
  if (s?.status !== 'bereit' || auswahl === '-' || absichtsfehler(text)) return
  const nr = folge
  const code = sprache()
  set(schritt, { status: 'startet' })
  set(absicht, '')
  let antwort: Start
  try {
    antwort = await plugin.request('start.leitung', {
      karte: s.karte, agent: auswahl, sprache: code, ...(text.trim() ? { absicht: text } : {}),
      ...(chatMoeglich() && read(modus) === 'chat' ? { modus: 'chat' as const } : {})
    }, { timeoutMs: 30000 })
  } catch { antwort = { status: 'unklar' } }
  if (nr !== folge) return
  if (['unklar', 'geaendert', 'unlesbar', 'gestartet', 'keinChat', 'keinZiel', 'chat'].includes(antwort.status)) {
    // Bei unklarer Rückmeldung nur im selben Projekt zum Kopieren anbieten.
    try {
      const fokus = (await host.call('workspace.readContext'))?.workspaceId
      if (nr === folge && fokus === s.fokus) {
        if (['unklar', 'geaendert', 'unlesbar'].includes(antwort.status)) set(absicht, text)
        if (!['geaendert', 'unlesbar'].includes(antwort.status)) set(entwurf, { s, text, sprache: code })
      }
    } catch { /* Ohne bestätigten Fokus bleibt das Feld leer. */ }
  }
  if (nr === folge) set(schritt, antwort)
}

function vorpruefung(bild: Regelbild | null) {
  const t = texte()
  if (bild === null) return <Text muted size="sm">{t.fehlt}</Text>
  const fehlt = grundsaetze.filter(thema => !bild.some(b => b.thema === thema))
  const rubriken = { konflikt: t.konflikt, offen: t.offenRegel, passt: t.passt }
  return (
    <Box border radius="md" padding="md" gap="sm">
      <Heading level={3}>{t.regeln}</Heading>
      {(['konflikt', 'offen', 'passt'] as const).map(art =>
        bild.filter(b => b.art === art).map(b => (
          <Stack key={art + b.thema} gap="xs">
            <Text weight="semibold" tone={art === 'konflikt' ? 'warning' : undefined}>
              {rubriken[art] + ' · ' + t.zeile + ' ' + b.zeilen.join(', ') +
                (b.anzahl > b.zeilen.length ? ' … (+' + (b.anzahl - b.zeilen.length) + ')' : '')}
            </Text>
            <Text size="sm">{t.regel[b.thema]}</Text>
          </Stack>
        )))}
      {fehlt.length > 0 && <Text weight="semibold">{t.ergaenzen}</Text>}
      {fehlt.slice(0, 3).map(thema => <Text key={thema} size="sm">{t.regel[thema]}</Text>)}
      {fehlt.length > 3 && <Collapsible title={t.weitere + ' · ' + (fehlt.length - 3)}>
        {fehlt.slice(3).map(thema => <Text key={thema} size="sm">{t.regel[thema]}</Text>)}
      </Collapsible>}
      <Text muted size="sm">{t.regelInfo}</Text>
    </Box>
  )
}

function dialog(s: Schritt) {
  const t = texte()
  if (s.status === 'runde') return stundendialog(sprache(), s.antwort, () => laden(), k => stunde(s.fokus, k, s.code), () => {
    if (read(schritt) !== s || s.antwort.status !== 'version') return
    zurueck()
    return version(s.fokus)
  }, s.code, code => {
    if (read(schritt) !== s) return
    if (s.antwort.status === 'preview') set(schritt, { ...s, code })
    else if (s.antwort.status === 'done') {
      set(schritt, null)
      return stunde(s.fokus)
    }
  })
  if (s.status === 'wechsel') return versionsdialog(sprache(), s.antwort, () => laden(), k => version(s.fokus, k))
  if (s.status === 'kopie') return (
    <Stack gap="md">
      <Heading>{t.uebergabeTitel}</Heading>
      <Text>{s.ort}</Text>
      <Text>{s.text ? t.einfuegen : t.abgelaufenText}</Text>
      {s.text ? <Textarea label={t.auftragText} rows={8} value={s.text} /> :
        !!read(absicht) && <Textarea label={t.kopieren} value={read(absicht)} />}
      <Button onPress={() => laden()}>{t.beenden}</Button>
    </Stack>
  )
  if (s.status === 'probe' || s.status === 'pruefen' || s.status === 'startet') {
    return <Spinner label={s.status === 'startet' ? t.startet : t.pruefen} />
  }
  if (s.status === 'beispiel') {
    const demo: Lage = {
      projekt: t.demoTitel, zeit: Date.now(), erledigte: 0, entscheidungen: [],
      auftraege: [{ titel: t.demoAufgabe, zustand: 'ready', besetzung: null, auswahl: true }],
      budgets: [{ name: t.demoName, aktiv: 0, woche: 30, kurz: 0, reserve: 10, frei: 60, tragfaehig: 2, sperre: null }],
      empfehlung: t.demoEmpfehlung, hinweise: []
    }
    return (
      <Stack gap="md">
        <Row justify="between" align="center" wrap>
          <Badge tone="accent">{t.demo}</Badge>
          <Button size="sm" variant="ghost" onPress={zurueck}>{t.beenden}</Button>
        </Row>
        <Heading>{t.demoTitel}</Heading>
        <Text tone="success">{t.geprueft}</Text>
        {abgleich('passt', false)}
        <Text>{t.anleitung}</Text>
        {vergabe(demo, kandidaten(demo.auftraege!), '', true)}
        {kapazitaet(demo.budgets![0], 0)}
        <Text muted size="sm">{t.demoEnde}</Text>
      </Stack>
    )
  }
  if (s.status === 'bereit') {
    const name = leitungen.find(([id]) => id === read(agent))?.[1]
    const text = read(absicht)
    const fehler = absichtsfehler(text)
    return (
      <Stack gap="md">
        <Heading>{s.weg === 'einrichten' ? t.einrichten : t.stand}</Heading>
        <Box border background="card" radius="md" padding="md" gap="sm">
          <Text weight="semibold">{t.lokal}</Text>
          <Text size="sm">{s.ort}</Text>
        </Box>
        {vorpruefung(s.regeln)}
        <Textarea key={s.karte} label={t.absicht} value={text} rows={text.length > 500 ? 7 : 3}
          placeholder={t.platzhalter}
          invalid={!!fehler} onChange={v => { if (read(schritt) === s) set(absicht, v) }} />
        {!!text && <Text muted size="sm">{[...text].length.toLocaleString(format()) + ' / ' + maxAbsicht.toLocaleString(format())}</Text>}
        {fehler === 'laenge' && <Text size="sm">{t.langtext}</Text>}
        {fehler && <Text tone="warning">{fehler === 'laenge' ? t.laenge(maxAbsicht.toLocaleString(format())) : t.steuerzeichen}</Text>}
        <Text size="sm">{s.weg === 'einrichten'
          ? t.vorschau
          : text.trim()
            ? t.aenderung
            : t.ohneEingabe}</Text>
        <Text muted size="sm">{t.rollen}</Text>
        <Select label={t.leitung} value={read(agent)} onChange={v => set(agent, v)}
          options={[{ value: '-', label: t.agent }, ...leitungen.map(([value, label]) => ({ value, label }))]} />
        {chatMoeglich() && <Select label={t.ansicht} value={read(modus)} onChange={v => set(modus, v)}
          options={[{ value: 'chat', label: 'Chat' }, { value: 'terminal', label: 'Terminal' }]} />}
        <Text size="sm">{chatMoeglich() && read(modus) === 'chat' ? t.cliHinweis : t.terminalHinweis}</Text>
        <Text size="sm">{t.zugriff}</Text>
        <Button icon="bot" variant="solid" tone="accent" disabled={!name || !!fehler} onPress={starten}>
          {name ? t.mitAgent(name) : t.start}
        </Button>
        <Button variant="outline" disabled={!!fehler} onPress={zeigen}>{t.manuell}</Button>
        <Button variant="ghost" onPress={zurueck}>{t.abbrechen}</Button>
      </Stack>
    )
  }
  const titel = t[s.status]
  const text = t[`${s.status}Info`]
  return (
    <Stack gap="md">
      <Callout title={titel} tone={s.status === 'chat' ? 'success' : 'warning'}><Text>{text}</Text></Callout>
      {read(entwurf) && <Button variant="outline" onPress={zeigen}>{t.manuell}</Button>}
      {['unklar', 'geaendert', 'unlesbar'].includes(s.status) && !!read(absicht) && (
        <Textarea label={t.kopieren} rows={3} value={read(absicht)} />
      )}
      <Button icon="refresh" onPress={() => laden()}>{t.laden}</Button>
    </Stack>
  )
}

function willkommen() {
  const t = texte()
  return (
    <Stack gap="md">
      <Row justify="between" align="center" wrap>
        <Heading>{t.titel}</Heading>
        <IconButton label={t.laden} icon="refresh" variant="ghost" onPress={() => laden()} />
      </Row>
      <Box background="card" border radius="md" padding="md" gap="sm">
        <Text weight="semibold">{t.willkommen}</Text>
        <Text>{t.ausprobierenInfo}</Text>
        <Button icon="play" variant="solid" tone="accent" onPress={ausprobieren}>{t.ausprobieren}</Button>
      </Box>
      <Button icon="rocket" variant="outline" onPress={() => vorbereiten('einrichten')}>{t.einrichten}</Button>
      <Text muted size="sm">{t.einrichtenInfo}</Text>
      <Button icon="next" variant="outline" onPress={() => vorbereiten('stand')}>{t.stand}</Button>
      <Text muted size="sm">{t.standInfo}</Text>
    </Stack>
  )
}

// Sofort leeren. Auch bei A → B → A zählt nur die jüngste Anfrage.
function leeren() {
  clearReplies()
  folge++
  clearTimeout(frist)
  set(stand, null)
  set(selbstwahl, null)
  set(kontrolle, null)
  set(hooks, null)
  set(kontakte, null)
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
    if (antwort.status === 'ok' || antwort.status === 'unterlagen') {
      const aktuell = (await host.call('workspace.readContext'))?.workspaceId
      if (nummer !== folge) return
      if (!aktuell || aktuell !== antwort.fokus || (erwartet && erwartet !== aktuell)) {
        set(stand, { status: 'fokus' })
        return
      }
    }
    if (antwort.status === 'ok') {
      const alter = Date.now() - antwort.lage.zeit
      set(zukunft, alter < 0)
      if (alter >= 0 && alter <= dauer) {
        frist = setTimeout(() => {
          if (nummer === folge) set(abgelaufen, true)
        }, dauer - alter + 1)
      }
    }
    set(stand, antwort)
    if (antwort.status === 'ok' || antwort.status === 'unterlagen') {
      if (antwort.status === 'unterlagen' && !['process', 'contact'].includes(read(tab))) set(tab, 'overview')
      void selbststand(antwort.fokus)
      void pruefeProzess(antwort.fokus)
      if (read(tab) === 'contact') void kontaktstand(antwort.fokus)
    }
  } catch {
    if (nummer === folge) set(stand, { status: 'fehler' })
  }
}

export function setup(ctx: PanelContext) {
  ctx.subscriptions.push(on('workspace.changed', ({ context }) => {
    const vorher = read(stand)
    if (read(anfrage)?.fokus !== context?.workspaceId) set(anfrage, null)
    if ((vorher?.status !== 'ok' && vorher?.status !== 'unterlagen') || context?.workspaceId !== vorher.fokus) {
      set(tab, 'overview')
      showParts()
    }
    // Orca meldet auch umbenannte Terminals im unveränderten Projekt.
    if (context?.workspaceId && (startFokus === context.workspaceId ||
        ((vorher?.status === 'ok' || vorher?.status === 'unterlagen') && vorher.fokus === context.workspaceId))) return
    if (context?.workspaceId) return laden(context.workspaceId)
    leeren()
    set(stand, { status: 'fokus' })
  }))
  void laden()
  // The existing snapshot refresh also detects a return from a hidden or suspended panel.
  let sichtbar = read(ctx.visible)
  let zuletzt = Date.now()
  let wiederaufnahme = false
  const refresh = setInterval(async () => {
    const nr = folge
    const a = read(stand)
    const jetzt = Date.now()
    const sichtbarJetzt = read(ctx.visible)
    if (sichtbarJetzt && (!sichtbar || jetzt - zuletzt > 60000)) wiederaufnahme = true
    sichtbar = sichtbarJetzt
    zuletzt = jetzt
    if (read(hooks)?.result === null || read(kontakte)?.wert === null || read(kontrolle)?.wert === null || read(selbstwahl)?.wert.status === 'pending' || !a || read(schritt) || editingReply() || read(wahl) !== '-' || !['ok', 'unterlagen'].includes(a.status)) return
    try {
      const neu = await plugin.request('lage.lesen', undefined, { timeoutMs: 10000 })
      if (nr !== folge || read(schritt) || editingReply() || read(wahl) !== '-' || read(hooks)?.result === null || read(kontrolle)?.wert === null || read(kontakte)?.wert === null) return
      if (JSON.stringify(neu) !== JSON.stringify(a)) {
        wiederaufnahme = false
        await laden()
      } else if (wiederaufnahme && sichtbar && (a.status === 'ok' || a.status === 'unterlagen')) {
        wiederaufnahme = false
        if (read(tab) === 'contact') void kontaktstand(a.fokus)
        await pruefeProzess(a.fokus)
      }
    } catch { /* The age indicator still expires independently. */ }
  }, 30000)
  return () => { folge++; clearTimeout(frist); clearInterval(refresh) }
}

function zeitpunkt(ms: number) {
  return new Date(ms).toLocaleString(format(), {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
  })
}

function wert(n: number | null, einheit: string) {
  if (n === null) return texte().offen
  const abstand = einheit === '%' && sprache() === 'en' ? '' : ' '
  return n.toLocaleString(format(), { maximumFractionDigits: 2 }) + abstand + einheit
}

function kapazitaet(b: Budget, i: number) {
  const t = texte()
  const sperre = sprache() === 'en' ? b.sperre_en ?? b.sperre : b.sperre
  const fehlt = [
    b.aktiv === null && t.zaehlen,
    (b.woche === null || b.reserve === null || b.frei === null) && t.kontingent,
    b.kurz === null && t.kurzfenster,
    b.tragfaehig === null && t.messreihe
  ].filter(Boolean).join(' ')
  return (
    <Stack key={String(i)} gap="xs">
      <Row justify="between" align="center" wrap>
        <Text weight="semibold">{b.name} <Text muted>· {b.aktiv === null ? t.lastOffen : b.aktiv.toLocaleString(format()) + ' ' + t.aktivZahl}</Text></Text>
        <Badge tone={sperre ? 'danger' : (b.frei ?? 0) > 0 ? 'success' : 'neutral'}>
          {b.frei === null ? t.restOffen : wert(b.frei, t.punkte) + ' ' + t.frei}
        </Badge>
      </Row>
      {sperre && <Text tone="danger">{t.gesperrt} · {sperre}</Text>}
      <Text muted size="xs">
        {[t.woche + ' ' + wert(b.woche, '%'), t.kurz + ' ' + wert(b.kurz, '%'), t.reserve + ' ' + wert(b.reserve, t.punkte)].join(' · ')}
      </Text>
      <Text size="sm">{t.tragfaehig} · {wert(b.tragfaehig, b.tragfaehig === 1 ? t.sitzung : t.sitzungen)}</Text>
      {fehlt && <Text muted size="xs">{fehlt}</Text>}
    </Stack>
  )
}

function auftrag(a: Auftrag, i: number) {
  const t = texte()
  const status: Record<string, string> = {
    ready: t.ready, dispatched: t.dispatched, pending: t.pending,
    blocked: t.blocked, failed: t.failed, completed: t.completed
  }
  const kritisch = a.zustand === 'blocked' || a.zustand === 'failed'
  return (
    <Stack key={String(i)} gap="xs">
      <Text weight="medium">{a.titel}</Text>
      <Text size="sm" tone={kritisch ? 'warning' : 'neutral'} muted={!kritisch}>
        {Object.hasOwn(status, a.zustand) ? status[a.zustand] : t.statusOffen}
        {a.frei === false && a.zustand === 'ready' ? ' · ' + t.nichtFrei : ''}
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
  const titel = kurz ? kurztitel(a) : texte().zitat(a.titel)
  return a.bezug ? '[' + a.bezug + '] ' + titel : titel
}

function fachfragen(d: Lage, alt: boolean, zugeordnet: boolean) {
  const f = d.fachfragen
  const t = texte()
  if (!f || alt && !f.offen.length) return <Text muted size="sm">{t.fragenUnbekannt}</Text>
  const n = f.offen.length
  if (!n) return (
    <Stack gap="xs">
      <Text>{t.beantwortet}</Text>
      <Text size="sm">{t.plan} · {f.danach || t.offen}</Text>
    </Stack>
  )
  return (
    <Callout tone="warning" title={alt ? t.letzteFragen : d.architektur ? t.fragen : t.wartet} icon="flag">
      <Text weight="semibold">{n + ' ' + (n === 1 ? t.eineFrage : t.vieleFragen)}</Text>
      {questionList(f.offen, sprache())}
      <Text weight="semibold">{alt ? t.erneuern : zugeordnet ? t.antwort : t.du}</Text>
      <Text size="sm">{t.danach} · {f.danach || t.offen}</Text>
    </Callout>
  )
}

function abgleich(status: Lage['abgleich'], veraltet: boolean) {
  const t = texte()
  const [titel, text] = t.fachstand[status ?? 'unbekannt']
  return (
    <Stack gap="xs">
      <Row justify="between" align="center" wrap>
        <Text weight="semibold">{t.abgleich}</Text>
        <Badge tone={veraltet ? 'neutral' : status === 'passt' ? 'success' : 'warning'}>
          {veraltet ? t.erneuern : titel}
        </Badge>
      </Row>
      <Text size="sm" muted>{veraltet ? t.veraltet : text}</Text>
    </Stack>
  )
}

function vergabe(d: Lage, auswahl: ReturnType<typeof kandidaten>, warnung: string, demo = false) {
  const t = texte()
  if (warnung) return (
    <Callout tone="warning" title={warnung} icon="warning">
      <Text>{t.warnung}</Text>
    </Callout>
  )
  const { wahlbar, mehrdeutig, mitBezug } = auswahl
  const wert = read(wahl)
  const ziel = wahlbar[Number(wert)]
  const markiert = d.auftraege?.filter(a => a.auswahl) ?? []
  const empfohlen = markiert.length === 1 && wahlbar.includes(markiert[0]) ? markiert[0] : undefined
  const englisch = sprache() === 'en' && d.empfehlung_en !== undefined
  const rat = empfohlen && (!ziel || ziel === empfohlen)
    ? (englisch ? d.empfehlung_en : d.empfehlung) || t.leer
    : t.eignung
  // Der kopierbare Vorschlag nennt die Aufgabe bereits mit ihrem eindeutigen Bezug.
  const anfang = ziel?.bezug
    ? (englisch ? 'For ' + en.zitat(ziel.titel) : 'Für ' + de.zitat(ziel.titel)) + ' (' + ziel.bezug + ') '
    : ''
  const hinweis = anfang && rat.startsWith(anfang) ? rat.slice(anfang.length) : rat
  const kurz = hinweis && hinweis.length <= 200 ? hinweis : t.vollstaendig
  const vorschlag = ziel && [
    t.vorschlag + ' ' + bezeichnung(ziel) + ' (' + t.zeitKopie + ' ' + zeitpunkt(d.zeit) + ').',
    kurz, t.startPruefen, t.nachweis
  ].join(' ')
  return (
    <Box background="card" border radius="md" padding="md" gap="sm">
      <Heading level={2}>{t.vergabe}</Heading>
      {mitBezug && <Text size="sm">{t.mitBezug}</Text>}
      {mehrdeutig && <Text tone="warning">{t.mehrdeutig}</Text>}
      {wahlbar.length ? (
        <Stack gap="sm">
          <Select label={t.aufgabe} value={wert} onChange={v => set(wahl, v)}
            options={[{ value: '-', label: t.wahl }, ...wahlbar.map((a, i) => ({
              value: String(i), label: (i + 1) + '. ' + bezeichnung(a, true)
            }))]} />
          {!ziel && empfohlen && <Text muted size="sm">{t.empfehlung} {bezeichnung(empfohlen)}</Text>}
          <Text weight="medium">{ziel || empfohlen ? rat : t.auswaehlen}</Text>
          {!demo && vorschlag && <Textarea key={wert} label={t.entwurf} value={vorschlag} rows={6} />}
          <Text muted size="sm">{demo ? (ziel ? t.erfolg : t.demoWahl) : vorschlag
            ? t.kopie
            : t.startPruefen}</Text>
        </Stack>
      ) : !mehrdeutig && <Text muted>{t.keineAufgabe}</Text>}
    </Box>
  )
}

export default function Panel() {
  const t = texte()
  const s = read(schritt)
  if (s) return dialog(s)
  const a = read(stand)
  if (!a) return <Spinner label={t.lesen} />
  if (a.status === 'fehlt') return willkommen()
  if (a.status === 'unterlagen') return (
    <Stack gap="md">
      <Heading>{t.titel}</Heading>
      <Tabs label={t.titel} value={read(tab)} onChange={v => reiter(a.fokus, v)}>
        <Tab value="overview" label={sprache() === 'de' ? 'Übersicht' : 'Overview'}>
          {read(tab) === 'overview' && <Stack gap="md">
            <Box background="card" border radius="md" padding="md" gap="sm">
              <Text weight="semibold">{t.unterlagen}</Text>
              <Text>{t.unterlagenInfo}</Text>
              {weiterwahl(a.fokus)}
              <Button icon="refresh" onPress={() => laden()}>{t.laden}</Button>
            </Box>
            {stundenknopf(a.fokus)}
            {kontaktknopf(a.fokus)}
            {versionsknopf(a.fokus)}
          </Stack>}
        </Tab>
        {prozessReiter(a.fokus, false)}
        {kontaktReiter(a.fokus)}
      </Tabs>
    </Stack>
  )
  if (a.status !== 'ok') {
    const titel = t[a.status]
    const info = t[`${a.status}Info`]
    return (
      <EmptyState title={titel} description={info} icon={a.status === 'fehler' ? 'warning' : 'layers'}>
        <Button icon="play" onPress={ausprobieren}>{t.ausprobieren}</Button>
        <Button icon="refresh" onPress={() => laden()}>{t.laden}</Button>
      </EmptyState>
    )
  }
  const d = a.lage
  const alter = Date.now() - d.zeit
  const warnung = read(zukunft) || alter < 0 ? t.zukunft
    : read(abgelaufen) || alter > dauer ? t.alt
    : d.auftraege === null ? t.auftraegeFehlen
    : d.entscheidungen === null ? t.entscheidungenFehlen : ''
  const alt = read(zukunft) || alter < 0 || read(abgelaufen) || alter > dauer
  const architecture = architectureState(d, alt)
  const detail = questionDetail(d, architecture, alt, sprache(), a.fokus, id => {
    showParts(id)
    set(wahl, '-')
    set(tab, 'architecture')
  })
  if (detail) return detail
  const alle = d.auftraege ?? []
  const auswahl = kandidaten(alle)
  if (architecture.questions.length || d.architektur && !d.fachfragen) {
    const eligible = new Set(architecture.work.filter(w => w.status === 'independent').map(w => w.task))
    auswahl.wahlbar = auswahl.wahlbar.filter(a => eligible.has(a))
  }
  const { wahlbar } = auswahl
  const aktiv = alle.filter(x => x.zustand === 'dispatched')
  const rest = alle.filter(x => (warnung || !wahlbar.includes(x)) && !aktiv.includes(x))
  const fragen = d.entscheidungen
  const hinweise = sprache() === 'en' ? d.hinweise_en ?? d.hinweise : d.hinweise
  return (
    <Stack gap="md">
      <Stack gap="xs">
        <Row align="center" justify="between">
          <Box shrink minWidth={0}>
            <Text muted size="sm">{t.titel}</Text>
            <Heading>{d.projekt}</Heading>
          </Box>
          <IconButton label={t.laden} icon="refresh" variant="ghost" onPress={() => laden()} />
        </Row>
        <Text muted size="sm">
          {t.zeit} {zeitpunkt(d.zeit)}
          {/^(de|en)(-|$)/i.test(env.locale) && <Text muted size="sm"> · <RelativeTime at={d.zeit} /></Text>}
        </Text>
        {d.auftraege !== null && <Row gap="xs" wrap>
          <Badge tone="accent">{aktiv.length.toLocaleString(format())} {t.laufend}</Badge>
          {!warnung && <Badge>{wahlbar.length.toLocaleString(format())} {t.waehlbar}</Badge>}
          {d.erledigte !== null && <Badge>{d.erledigte.toLocaleString(format())} {t.erledigt}</Badge>}
        </Row>}
      </Stack>
      <Tabs label={t.titel} value={read(tab)} onChange={v => reiter(a.fokus, v)}>
        <Tab value="overview" label={sprache() === 'de' ? 'Übersicht' : 'Overview'}>
          {read(tab) === 'overview' && <Stack gap="md">
            {weiterwahl(a.fokus)}
            {fachfragen(d, alt, !architecture.historical && !architecture.unclear)}
            {workOverview(sprache(), architecture)}
            {abgleich(d.abgleich, alt)}
            {stundenknopf(a.fokus)}
            {kontaktknopf(a.fokus)}
            {versionsknopf(a.fokus)}
            {fragen === null ? <Text tone="warning">{t.entscheidungenFehlen}.</Text>
              : fragen.length ? <Callout tone="warning" icon="flag" title={t.entscheidungen + ' · ' + fragen.length.toLocaleString(format())}>
                {fragen.map((f, i) => <Text key={String(i)}>{fragen.length > 1 ? (i + 1) + '. ' : ''}{f}</Text>)}
              </Callout> : null}
            {hinweise.map((h, i) => <Text key={'h' + i} tone="warning">{h}</Text>)}
            {vergabe(d, auswahl, warnung)}
            <Stack gap="sm">
              <Heading level={2}>{t.kapazitaet}</Heading>
              {d.budgets === null ? <Text tone="warning">{t.budgetsFehlen}</Text>
                : d.budgets.length ? d.budgets.map(kapazitaet) : <Text muted>{t.keineBudgets}</Text>}
            </Stack>
            <Separator />
            <Stack gap="sm">
              <Heading level={2}>{t.auftraege}</Heading>
              {d.auftraege === null ? <Text tone="warning">{t.auftraegeFehlen}.</Text>
                : aktiv.length ? aktiv.map(auftrag) : <Text muted>{t.keineAuftraege}</Text>}
              {rest.length > 0 && <Collapsible title={t.weitere + ' · ' + rest.length.toLocaleString(format())}>
                {rest.map(auftrag)}
              </Collapsible>}
            </Stack>
          </Stack>}
        </Tab>
        <Tab value="roadmap" label="Roadmap">
          {read(tab) === 'roadmap' && roadmapTab(sprache(), d.roadmap, alt, zeitpunkt)}
        </Tab>
        <Tab value="architecture" label={t.architektur}>
          {read(tab) === 'architecture' && architectureTab(sprache(), d, architecture, zeitpunkt)}
        </Tab>
        {prozessReiter(a.fokus, true)}
        {kontaktReiter(a.fokus)}
      </Tabs>
    </Stack>
  )
}
