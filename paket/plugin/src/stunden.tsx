import { Box, Button, Heading, Stack, Text } from 'orca'
import { weckanlaesse, weckerGueltig, type Runde, type Sprache, type Weckanlass } from './protokoll'
import { versionstext } from './versionsdialog'

const de = {
  title: 'Stündliche Prüfrunde', run: 'Lauf', asOf: 'Stand', off: 'Aus', active: 'Aktiv', paused: 'Pausiert',
  enable: 'Stündlich aktivieren', resume: 'Fortsetzen', pause: 'Pausieren',
  when: 'Empfohlen · Jede Stunde zur Minute 13 erinnert Orca die aktuelle Leitung dieses Laufs.',
  task: 'Die Leitung prüft Eingänge, Ressourcen, Freigaben, Kontingente mit Verbrauch und Reserven sowie die Warteschlange.',
  cost: 'Der Versand öffnet kurz ein Terminal. Die Leitung kann KI-Kontingent verbrauchen. Keine zusätzlichen Aufträge oder Freigaben. Hier jederzeit pausierbar.',
  stop: 'Die Erinnerungen bleiben bis zur ausdrücklichen Fortsetzung ausgeschaltet. Der Verlauf bleibt erhalten.',
  watch: 'Wecker', on: 'An', preview: 'Vorschau', enableWatch: 'Einschalten', disableWatch: 'Ausschalten',
  idle: 'Leerlauf trotz freier Arbeit', mail: 'Ungelesene Post', status: 'Stille Statusmeldungen',
  quota: 'Kontingententwicklung', updates: 'Lokale Hinweise auf Werkzeugupdates',
  short: { idle: 'Leerlauf', mail: 'Post', status: 'Status', quota: 'Kontingent', updates: 'Updates' },
  action: { idle: 'Voraussetzungen und Vorarbeiten prüfen.', mail: 'Offene Übergaben prüfen.',
    status: 'Handlungsbedarf im Postfach prüfen.', quota: 'Verbrauch und Reserve prüfen.',
    updates: 'Version und Verträglichkeit prüfen.' },
  last: 'Letzte Weckerprüfung', alert: 'Hinweis', unavailable: 'Unbekannt · Daten fehlen',
  include: 'Ab dem nächsten Termin prüft der Wecker diesen Anlass lokal und ergänzt bei Bedarf die stündliche Erinnerung an die bisherige Leitung.',
  exclude: 'Ab dem nächsten Termin entfällt dieser Anlass in der stündlichen Erinnerung an die bisherige Leitung.',
  scope: 'Nur dieser Anlass ändert sich. Keine zweite Automation, keine neuen Aufträge oder Sitzungen, keine externen Kontakte oder Updates.',
  price: 'Die Leitung kann für die Prüfung KI-Kontingent verbrauchen. „Pausieren“ stoppt weiterhin die gesamte Runde samt Wecker.',
  savedWatch: 'Wecker geändert', again: 'Neue Vorschau laden',
  next: 'Nächster Termin', sent: 'Letzte Meldung an Orca', queued: 'Zustellung offen. Orca hat die Meldung angenommen.',
  uncertain: 'Letzter Sendeversuch unbestätigt', checked: 'Letzte belegte Prüfung', missing: 'Kein Nachweis',
  due: 'Aktuelle Prüfung noch unbelegt.', stale: 'Letzter Nachweis älter als eine Stunde.',
  late: 'Termin überfällig. Prüfe den Zeitplan in Orca.', saved: 'Zeitplan bestätigt',
  overlap: 'Mögliche Überschneidung mit einem anderen stündlichen Plan. Prüfe die Automationen in Orca.',
  foreign: 'Andere Prüfrunde erkannt. Verwalte sie am bisherigen Ort. Kein zweiter Plan.',
  binding: 'Zuordnung unklar. Lass die Leitung Projekt, Lauf und Übergabe prüfen.',
  version: 'Prüfe zuerst die Projektversion. Eine bestehende Runde lässt sich mit der zugeordneten Fassung pausieren.',
  changed: 'Zeitplan oder Vorschau geändert. Gleiche die Automationen in Orca mit der Leitung ab.',
  runtime: 'Lokales Python und Orca unter macOS oder Linux erforderlich.',
  unknown: 'Änderung unbestätigt. Prüfe die Automationen in Orca vor einem neuen Versuch.'
}
const en: typeof de = {
  title: 'Hourly review', run: 'Run', asOf: 'As of', off: 'Off', active: 'Active', paused: 'Paused',
  enable: 'Enable hourly review', resume: 'Resume', pause: 'Pause',
  when: 'Recommended · At 13 minutes past every hour Orca reminds the current lead of this run.',
  task: 'The lead reviews incoming messages, resources, approvals, quotas including usage and reserves, and the queue.',
  cost: 'A temporary terminal sends the reminder. The lead may use AI quota. No additional assignments or approvals. Pause here at any time.',
  stop: 'Reminders stay off until explicitly resumed. History is preserved.',
  watch: 'Watch', on: 'On', preview: 'Preview', enableWatch: 'Enable', disableWatch: 'Disable',
  idle: 'Idle with work available', mail: 'Unread mail', status: 'Silent status reports',
  quota: 'Quota trends', updates: 'Local notices of tool updates',
  short: { idle: 'Idle time', mail: 'Mail', status: 'Status', quota: 'Quota', updates: 'Updates' },
  action: { idle: 'Check prerequisites and prior work.', mail: 'Review pending handoffs.',
    status: 'Check the inbox for action.', quota: 'Review usage and reserves.',
    updates: 'Check version and compatibility.' },
  last: 'Last watch check', alert: 'Alert', unavailable: 'Unknown · missing data',
  include: 'Starting next hour, the watch checks this condition locally and adds any findings to the hourly reminder for the current lead.',
  exclude: 'Starting next hour, the hourly reminder for the current lead will omit this condition.',
  scope: 'Only this setting changes. No second automation, new assignments or sessions, external contacts or updates.',
  price: 'The lead may use AI quota for the review. Pause still stops the entire hourly review including the watch.',
  savedWatch: 'Watch updated', again: 'Load new preview',
  next: 'Next scheduled time', sent: 'Last message accepted by Orca', queued: 'Delivery pending. Orca accepted the message.',
  uncertain: 'Last send attempt unconfirmed', checked: 'Last recorded review', missing: 'No evidence',
  due: 'Current review still unconfirmed.', stale: 'Last record over an hour old.',
  late: 'Overdue. Check the schedule in Orca.', saved: 'Schedule confirmed',
  overlap: 'Another hourly schedule may overlap. Check automations in Orca.',
  foreign: 'Another review was detected. Manage it where it was created. No second schedule.',
  binding: 'Binding unclear. Ask the lead to check the project, run and handover.',
  version: 'Check the project version first. Use the bound version to pause an existing review.',
  changed: 'Schedule or preview changed. Check Orca automations with your lead.',
  runtime: 'Local Python and Orca on macOS or Linux are required.',
  unknown: 'Change unconfirmed. Check automations in Orca before trying again.'
}

export function stundentitel(lang: Sprache) {
  return lang === 'de' ? de.title : en.title
}

export function stundendialog(lang: Sprache, r: Runde, close: () => void, apply: (karte: string) => void,
  version: () => void, code: Weckanlass | undefined, choose: (code?: Weckanlass) => void) {
  const t = { ...versionstext(lang), ...(lang === 'de' ? de : en) }
  const date = (n: number | null) => n === null ? t.missing : new Date(n).toLocaleString(lang)
  const watch = 'watch' in r && r.watch && weckerGueltig(r.watch) ? r.watch : undefined
  const change = r.status === 'preview' && r.mode === 'pause' && watch && code
  return (
    <Stack gap="md">
      <Heading>{t.title}</Heading>
      {r.status === 'preview' || r.status === 'done' ? (
        <Stack gap="sm">
          {r.status === 'done' && <Text tone="success">{code ? t.savedWatch + ' · ' + t[code] : t.saved}</Text>}
          <Text weight="semibold">{r.project} · {t.run} {r.run}</Text>
          <Text muted>{t.asOf} · {date(r.time)}</Text>
          <Heading level={2}>{r.mode === 'pause' ? t.active : r.mode === 'enable' ? t.off : t.paused}</Heading>
          {r.mode === 'pause' && <Text>{t.next} · {date(r.next)}</Text>}
          {r.mode === 'pause' && (!r.next || r.next < r.time) && <Text tone="warning">{t.late}</Text>}
          <Box background="card" border radius="md" padding="md" gap="sm">
            <Text>{t.sent} · {date(r.sent)}</Text>
            {r.attempt?.status === 'queued' && r.attempt.ref !== r.report?.ref && <Text>{t.queued}</Text>}
            {r.attempt?.status === 'unknown' && <Text tone="warning">{t.uncertain} · {date(r.attempt.time)}</Text>}
            <Text>{t.checked} · {date(r.report?.time ?? null)}</Text>
            {r.report && <Text>{r.report.text}</Text>}
            {r.report && r.time - r.report.time > 3600000 && <Text tone="warning">{t.stale}</Text>}
            {r.attempt && r.attempt.ref !== r.report?.ref && <Text>{t.due}</Text>}
          </Box>
          {r.status === 'preview' && !change && <Stack gap="sm">
            <Text>{t.when}</Text>
            <Text>{t.task}</Text>
            <Text>{t.cost}</Text>
            {r.mode === 'pause' && <Text>{t.stop}</Text>}
            <Button tone="accent" variant="solid" onPress={() => apply(r.karte)}>{t[r.mode]}</Button>
          </Stack>}
          {watch && <Stack gap="sm">
            <Heading level={2}>{t.watch}</Heading>
            <Text>{t.last} · {date(watch.time)}</Text>
            {watch.alerts.map(c => <Text key={c} tone="warning">{t.alert} · {t[c]} · {t.action[c]}</Text>)}
            {watch.unknown.map(c => <Text key={c} tone="warning">{t.unavailable} · {t[c]}</Text>)}
            {weckanlaesse.filter(c => !change || c === change).map(c =>
              <Box key={c} background="card" border radius="md" padding="sm" gap="sm">
                <Text weight="semibold">{t[c]} · {watch.selected.includes(c) ? t.on : t.off}</Text>
                {r.mode === 'pause' && r.status === 'preview' && (change ? <Stack gap="sm">
                  <Text>{watch.selected.includes(c) ? t.exclude : t.include}</Text>
                  <Text>{t.scope}</Text>
                  <Text>{t.price}</Text>
                  <Button tone="accent" variant="solid" onPress={() => apply(r.karte)}>
                    {watch.selected.includes(c) ? t.disableWatch : t.enableWatch}
                  </Button>
                </Stack> : <Button variant="outline" onPress={() => choose(c)}>{t.preview + ' · ' + t.short[c]}</Button>)}
              </Box>)}
            {r.status === 'done' && r.mode === 'pause' && <Button onPress={() => choose()}>{t.again}</Button>}
          </Stack>}
        </Stack>
      ) : <Text>{t[r.status]}</Text>}
      {r.status === 'version' && <Button onPress={version}>{versionstext(lang).title}</Button>}
      <Button variant="outline" onPress={change ? () => choose() : close}>{r.status === 'preview' ? t.cancel : t.back}</Button>
    </Stack>
  )
}
