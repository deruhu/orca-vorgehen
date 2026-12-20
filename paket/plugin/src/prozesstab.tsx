import { Box, Button, Heading, RelativeTime, Row, Spinner, Stack, Text } from 'orca'
import type { ProcessHealth, ProcessResult } from './prozessdaten'
import type { Sprache } from './protokoll'
import { de as deutsch, en as english } from './texte'
import { versionstext } from './versionsdialog'
import { stundentitel } from './stunden'

const de = {
  checked: 'Letzte Prüfung', checking: 'Lokale Prüfung läuft', check: 'Erneut prüfen',
  reason: { setup: 'Einrichtung', switch: 'Versionswechsel', resume: 'Wiederaufnahme', change: 'Änderung', hourly: 'Stundenrunde', check: 'Kontrolle' },
  evidence: 'Lokale Belege', limit: 'Geprüft sind die lokalen Meldungen. Inhalt, unabhängige Produktprüfung und Abnahme bleiben gesondert zu prüfen.',
  report: { missing: 'fehlt', stale: 'veraltet', invalid: 'widersprüchlich oder ungültig', reported: 'gemeldet' },
  quality: { pending: 'Prüfung offen', blocked: 'gesperrt', reported: 'gemeldet', unknown: 'unbekannt' },
  review: { off: 'aus', paused: 'pausiert', active: 'aktiv', unknown: 'unbekannt' },
  questions: 'Offene Fragen', tasks: 'Wartende Aufgaben', qualityLabel: 'Qualität', round: 'Stundenrunde',
  handoff: 'Auftrag an die Leitung', since: 'Seit',
  delivery: {
    off: 'Automatische Folgeaufträge aus', ready: 'Bereit für den Abgleich', pending: 'Übergabe offen',
    queued: 'Im Laufpostfach · Zustellung offen', sent: 'Zugestellt · Bearbeitung unbelegt',
    unknown: 'Zustellung unklar', verified: 'Nachprüfung bestätigt die lokalen Belege',
    partial: 'Nachprüfung · teilweise belegt', overdue: 'Nachweis überfällig'
  },
  next: 'Nächster Schritt', clear: 'Keine Lücke erkannt. Die Leitung prüft den Inhalt am Arbeitsstand.',
  contact: 'Bitte die bestehende Leitung im Gespräch um den Abgleich.',
  follow: 'Prüfe mit der Leitung im selben Gespräch, was noch fehlt.',
  wait: 'Die Leitung ist am Zug. Prüfe nach ihrer Rückmeldung erneut.',
  action: {
    requirements: 'Die Leitung lässt die Fachsitzung die Anforderungen ergänzen.',
    alignment: 'Die Leitung lässt eine andere Rolle Absicht und Anforderungen abgleichen.',
    questions: 'Die Leitung meldet den fehlenden Fragenstand. Unabhängige Arbeit kann weitergehen.',
    roadmap: 'Die Leitung aktualisiert Ziele und nächste Schritte in der Roadmap.',
    architecture: 'Die Leitung ordnet Anforderungen, Bausteine und Aufgaben in der Architektur zu.',
    quality: 'Die Leitung klärt Sperren und fordert ausstehende unabhängige Prüfbelege an.',
    tasks: 'Die Leitung ordnet Aufgaben den Bausteinen zu und prüft Abhängigkeiten.',
    review: 'Prüfe mit der Leitung den letzten Nachweis der Stundenrunde.'
  },
  auto: 'Automatische Folgeaufträge', on: 'Ein', off: 'Aus',
  scope: 'Bei Lücken sendet der Bot über ein kurzes Terminal einen Auftrag an die bestehende Leitung dieses Laufs. Das kann KI-Kontingent verbrauchen. Hier jederzeit wieder ausschaltbar. Keine neuen Freigaben oder Zeitpläne.',
  events: 'Der Bot prüft lokal beim Öffnen, bei Aktualisierung und bei aktiven Folgeaufträgen auch in der freigegebenen Stundenrunde. Änderungen ohne Ereignismeldung erscheinen erst bei der nächsten Prüfung.',
  enable: 'Folgeaufträge einschalten', disable: 'Folgeaufträge ausschalten',
  version: 'Prüfe zuerst die Projektversion.', disabled: 'Lagebild nicht freigegeben. Kläre die Freigabe mit der Leitung.',
  changed: 'Die Auswahl ist abgelaufen. Prüfe den Stand erneut.', busy: 'Prüfung läuft bereits. Versuche es gleich erneut.',
  unknown: 'Stand unbestätigt. Prüfe erneut und kläre die Übergabe mit der Leitung.'
}
const en: typeof de = {
  checked: 'Last checked', checking: 'Checking locally', check: 'Check again',
  reason: { setup: 'Setup', switch: 'Version switch', resume: 'Resume', change: 'Change', hourly: 'Hourly review', check: 'Check' },
  evidence: 'Local evidence', limit: 'The bot checks local reports. Content, independent product verification and acceptance require separate checks.',
  report: { missing: 'missing', stale: 'outdated', invalid: 'inconsistent or invalid', reported: 'reported' },
  quality: { pending: 'review pending', blocked: 'blocked', reported: 'reported', unknown: 'unknown' },
  review: { off: 'off', paused: 'paused', active: 'active', unknown: 'unknown' },
  questions: 'Open questions', tasks: 'Waiting tasks', qualityLabel: 'Quality', round: 'Hourly review',
  handoff: 'Request to lead', since: 'Since',
  delivery: {
    off: 'Automatic follow-ups off', ready: 'Ready for reconciliation', pending: 'Handoff pending',
    queued: 'In run inbox · delivery pending', sent: 'Delivered · action unconfirmed',
    unknown: 'Delivery unclear', verified: 'Recheck confirms local evidence',
    partial: 'Recheck · partial evidence', overdue: 'Evidence overdue'
  },
  next: 'Next step', clear: 'No gap detected. The lead checks the content against the current work.',
  contact: 'Ask the current lead to reconcile the evidence in your conversation.',
  follow: 'Check outstanding items with the lead in the same conversation.',
  wait: 'The lead acts next. Check again after their reply.',
  action: {
    requirements: 'The lead asks the requirements session to complete the requirements.',
    alignment: 'The lead assigns a separate reviewer to compare intent and requirements.',
    questions: 'The lead reports the missing question status. Independent work can continue.',
    roadmap: 'The lead updates goals and next steps in the roadmap.',
    architecture: 'The lead links requirements, components and tasks in the architecture.',
    quality: 'The lead checks blockers and requests missing independent verification records.',
    tasks: 'The lead maps tasks to components and checks dependencies.',
    review: 'Check the last hourly review record with the lead.'
  },
  auto: 'Automatic follow-ups', on: 'On', off: 'Off',
  scope: 'For gaps, the bot opens a temporary terminal to send a request to the current lead of this run. This may use AI quota. Turn it off here at any time. No new permissions or schedules.',
  events: 'The bot checks locally on opening and refresh. With follow-ups on, it also checks during authorized hourly reviews. Changes without an event appear at the next check.',
  enable: 'Enable follow-ups', disable: 'Disable follow-ups',
  version: 'Check the project version first.', disabled: 'Project overview not authorized. Discuss access with your lead.',
  changed: 'Selection expired. Check again.', busy: 'A check is in progress. Try again shortly.',
  unknown: 'Status unconfirmed. Check again and review the handoff with your lead.'
}

type Actions = {
  check: () => void
  version: () => void
  choose: (current: ProcessHealth) => void
  open: (tab: 'overview' | 'roadmap' | 'architecture') => void
  review: () => void
  hasView: boolean
}

export function processTab(lang: Sprache, r: ProcessResult | null, actions: Actions, date: (ms: number) => string) {
  const t = lang === 'de' ? de : en
  const labels = lang === 'de' ? deutsch : english
  if (!r) return <Spinner label={t.checking} />
  const retry = <Button icon="refresh" variant="outline" onPress={actions.check}>{t.check}</Button>
  if (r.status !== 'ok') {
    const v = versionstext(lang)
    return <Stack gap="sm">
      <Text tone="warning">{({ ...v, ...t })[r.status]}</Text>
      {r.status === 'version' && <Button onPress={actions.version}>{v.title}</Button>}
      {retry}
    </Stack>
  }
  const next = r.delivery === 'unknown' || r.delivery === 'overdue' ? t.follow
    : !r.issues.length ? t.clear
    : ['sent', 'queued', 'pending'].includes(r.delivery) ? t.wait
    : r.delivery === 'partial' ? t.follow : t.contact
  const report = (name: string, state: ProcessHealth['roadmap'], at: number | null) =>
    <Text size="sm" tone={state === 'reported' ? undefined : 'warning'}>
      {name} · {t.report[state]}{at !== null ? ' · ' + date(at) : ''}
    </Text>
  return <Stack gap="md">
    <Box background="card" border radius="md" padding="sm" gap="sm">
      <Heading level={2}>{t.next}{r.issues.length ? ' · ' + r.issues.length : ''}</Heading>
      <Text weight="semibold">{next}</Text>
      <Text size="sm">{t.handoff} · {t.delivery[r.delivery]}</Text>
      {(r.ref || r.since !== null) && <Text muted size="xs">
        {[r.cause && t.reason[r.cause], r.ref, r.since === null ? '' : t.since + ' ' + date(r.since)].filter(Boolean).join(' · ')}
      </Text>}
      {r.receipt && r.receipt !== r.delivery && <Text size="sm">{t.delivery[r.receipt]}</Text>}
      <Text size="sm" muted>{t.checked} · {t.reason[r.reason]} · {date(r.time)} · <RelativeTime at={r.time} /></Text>
      {retry}
    </Box>
    <Stack gap="xs">
      <Heading level={2}>{t.evidence}</Heading>
      {report('Roadmap', r.roadmap, r.planTime)}
      {report(labels.architektur, r.architecture, r.modelTime)}
      <Text size="sm">{labels.abgleich} · {labels.fachstand[r.requirements][0]}</Text>
      <Text size="sm">{t.qualityLabel} · {t.quality[r.quality]}</Text>
      <Text size="sm">{t.questions} · {r.questions ?? '—'}</Text>
      <Text size="sm">{t.tasks} · {r.waiting ?? '—'} / {r.total ?? '—'}</Text>
      <Text size="sm">{t.round} · {t.review[r.review]}</Text>
      <Text size="sm" muted>{t.limit}</Text>
    </Stack>
    {!!r.issues.length && <Stack gap="sm">
      {r.issues.map(i => <Text key={i} size="sm">• {t.action[i]}</Text>)}
      <Row wrap gap="xs">
        {actions.hasView && r.issues.includes('roadmap') && <Button size="sm" onPress={() => actions.open('roadmap')}>Roadmap</Button>}
        {actions.hasView && r.issues.includes('architecture') && <Button size="sm" onPress={() => actions.open('architecture')}>{labels.architektur}</Button>}
        {r.issues.some(i => !['roadmap', 'architecture', 'review'].includes(i)) &&
          <Button size="sm" onPress={() => actions.open('overview')}>{lang === 'de' ? 'Übersicht' : 'Overview'}</Button>}
        {r.issues.includes('review') && <Button size="sm" onPress={actions.review}>{stundentitel(lang)}</Button>}
      </Row>
    </Stack>}
    <Box border radius="md" padding="sm" gap="sm">
      <Text weight="semibold">{t.auto} · {r.enabled ? t.on : t.off}</Text>
      <Text size="sm">{r.project} · {lang === 'de' ? 'Lauf' : 'Run'} {r.run}</Text>
      <Text size="sm">{t.scope}</Text>
      <Text size="sm" muted>{t.events}</Text>
      <Button variant="outline" onPress={() => actions.choose(r)}>{r.enabled ? t.disable : t.enable}</Button>
    </Box>
  </Stack>
}
