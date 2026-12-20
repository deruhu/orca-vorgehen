import { Badge, Box, Button, Heading, RelativeTime, Row, Spinner, Stack, Text } from 'orca'
import type { Channel, ContactResult } from './kontaktdaten'
import type { Sprache } from './protokoll'
import { versionstext } from './versionsdialog'

const de = {
  renewed: 'Nach Leitungs- oder Versionswechsel ruht der Kontakt. Prüfe Ziel und Umfang erneut und schalte den Weg bei Bedarf wieder ein.',
  invalid: 'Zuordnung oder Datei prüfen. Nach einem Projektwechsel den Zugang lokal neu einrichten.',
  checking: 'Lokalen Kontaktstand lesen', refresh: 'Stand neu laden',
  setup: 'Lokale Einrichtung', guide: 'Siehe KONTAKT.md im Paket. Im Projektordner den Pfad zum Paket vor werkzeug/ ergänzen.',
  serve: 'Für den Austausch muss der Helfer separat laufen.',
  signal: 'Direktnachricht', gitlab: 'Privates Issue', missing: 'Nicht eingerichtet',
  enabled: 'Ein', disabledLabel: 'Aus', target: 'Ziel', checked: 'Letzte Prüfung',
  health: { off: 'Aus', waiting: 'Wartet auf Prüfung', ok: 'Prüfung erfolgreich', error: 'Störung · Helfer prüfen' },
  stale: 'Stand veraltet', noTime: 'Prüfzeit unbekannt', future: 'Prüfzeit liegt in der Zukunft',
  pending: 'Angefragt · Annahme offen', uncertain: 'Zustellung unklar', accepted: 'Von der Leitung angenommen', replied: 'Antwort belegt',
  scope: 'Fragenkennungen und Zähler, Bausteinkennungen, Projektkurzname, Prüfzeit, Eingangsstatus und knappe Antworten der Leitung.',
  details: 'Zusätzlich Kurztexte zu Fragen und Bausteinen aus dem Lagebild.',
  review: 'Freigabe prüfen', confirm: 'einschalten', revoke: 'widerrufen',
  effects: 'Der Bot reagiert nur auf eingehende Nachrichten. Antworten gehen in dasselbe Gespräch. Rückfragen und Vorschläge gehen an die aktuelle Leitung, auch ohne Stundenrunde und Prozesskontrolle. Das kann Modellkontingent verbrauchen und KI-Kosten verursachen.',
  stop: 'Hier oder über die Leitung im lokalen Gespräch abschalten. Beim Widerruf werden wartende Antworten verworfen.',
  disabled: 'Lagebild nicht freigegeben. Kläre die Freigabe mit der Leitung.',
  changed: 'Die Vorschau ist nicht mehr gültig. Lade den Stand neu.',
  busy: 'Eine Prüfung läuft bereits. Versuche es gleich erneut.',
  runtime: 'Lokaler Helfer nicht verfügbar. Prüfe Python und Orca.',
  unknown: 'Kontaktstand unbestätigt. Lade den Stand neu, bevor du fortfährst.'
}
const en: typeof de = {
  renewed: 'Contact paused after a lead or version change. Review the destination and scope before enabling it again.',
  invalid: 'Check the binding and file. Configure locally again if the project changed.',
  checking: 'Reading local contact status', refresh: 'Reload status',
  setup: 'Local setup', guide: 'See CONTACT.md in the package. From the project folder, prefix werkzeug/ with the package path.',
  serve: 'For messages to flow, keep the helper running separately.',
  signal: 'Direct message', gitlab: 'Private issue', missing: 'Not configured',
  enabled: 'On', disabledLabel: 'Off', target: 'Destination', checked: 'Last checked',
  health: { off: 'Off', waiting: 'Waiting for check', ok: 'Check passed', error: 'Service error · Check the helper' },
  stale: 'Status outdated', noTime: 'Check time unknown', future: 'Check time is in the future',
  pending: 'Requested · Acceptance pending', uncertain: 'Delivery unclear', accepted: 'Accepted by the lead', replied: 'Reply confirmed',
  scope: 'Question IDs and counts, component IDs, project short name, check time, receipt status and brief replies from the lead.',
  details: 'Also shares short summaries of questions and components from the project overview.',
  review: 'Review access', confirm: 'Enable', revoke: 'Revoke',
  effects: 'Only incoming messages trigger replies in the same conversation. Questions and suggestions go to the current lead even when hourly review and process checks are off. This may use model quota and incur AI costs.',
  stop: 'Revoke here or ask the lead in the local conversation. Revoking access discards pending replies.',
  disabled: 'Project overview not authorized. Discuss access with your lead.',
  changed: 'Preview expired or changed. Reload the status.',
  busy: 'A check is in progress. Try again shortly.',
  runtime: 'Local helper unavailable. Check Python and Orca.',
  unknown: 'Contact status unconfirmed. Reload the status before continuing.'
}

type Actions = {
  check: () => void
  version: () => void
  review: (channel: Channel | null) => void
  choose: (channel: Channel) => void
}

export function contactTab(lang: Sprache, r: ContactResult | null, preview: Channel | null, actions: Actions,
  date: (ms: number) => string, maxAge: number) {
  const t = lang === 'de' ? de : en
  const v = versionstext(lang)
  if (!r) return <Spinner label={t.checking} />
  const retry = <Button icon="refresh" variant="outline" onPress={actions.check}>{t.refresh}</Button>
  if (r.status !== 'ok') return <Stack gap="sm">
    <Text tone="warning">{({ ...v, ...t })[r.status]}</Text>
    {r.status === 'version' && <Button onPress={actions.version}>{v.title}</Button>}
    {retry}
  </Stack>
  function card(c: Channel) {
    const name = c.kind === 'signal' ? 'Signal' : 'GitLab'
    const action = (verb: string) => lang === 'de' ? name + ' ' + verb : verb + ' ' + name
    const age = c.checked === null ? t.noTime : c.checked > Date.now() ? t.future
      : Date.now() - c.checked > maxAge ? t.stale : ''
    return <Box key={c.kind} background="card" border radius="md" padding="sm" gap="sm">
      <Row wrap align="center" justify="between">
        <Heading level={2}>{name} · {t[c.kind]}</Heading>
        {!c.target && c.health === 'error'
          ? <Badge tone="danger">{t.health.error}</Badge>
          : <Badge tone={c.enabled ? 'accent' : 'neutral'}>{c.enabled ? t.enabled : t.disabledLabel}</Badge>}
      </Row>
      {c.health === 'error' && !c.enabled && <Text tone="warning">{c.target ? t.renewed : t.invalid}</Text>}
      {!c.target ? c.health !== 'error' && <Text muted>{t.missing}</Text> : <Stack gap="sm">
        <Text weight="semibold">{t.target} · {c.target}</Text>
        <Text size="sm">{t.scope}{c.details ? ' ' + t.details : ''}</Text>
        {preview === c ? <Stack gap="sm">
          <Text>{t.effects}</Text>
          <Text size="sm">{t.stop}</Text>
          <Button tone="accent" variant="solid" onPress={() => actions.choose(c)}>{action(t.confirm)}</Button>
          <Button variant="outline" onPress={() => actions.review(null)}>{v.cancel}</Button>
        </Stack> : <Stack gap="xs">
          {c.enabled && c.health !== 'off' && <Text tone={c.health === 'error' ? 'warning' : undefined}>{t.health[c.health]}</Text>}
          {c.checked !== null && <Text muted size="sm">{t.checked} · {date(c.checked)} · <RelativeTime at={c.checked} /></Text>}
          {age && <Text size="sm" tone={c.enabled ? 'warning' : undefined}>{age}</Text>}
          <Text size="sm">{t.pending} · {c.pending}</Text>
          <Text size="sm" tone={c.uncertain ? 'warning' : undefined}>{t.uncertain} · {c.uncertain}</Text>
          <Text size="sm">{t.accepted} · {c.accepted}</Text>
          <Text size="sm">{t.replied} · {c.replied}</Text>
          {c.enabled && <Text size="sm" muted>{t.stop}</Text>}
          {c.enabled
            ? <Button variant="outline" onPress={() => actions.choose(c)}>{action(t.revoke)}</Button>
            : <Button variant="outline" onPress={() => actions.review(c)}>{t.review} · {name}</Button>}
        </Stack>}
      </Stack>}
    </Box>
  }
  return <Stack gap="md">
    <Text weight="semibold">{r.project} · {v.run} {r.run}</Text>
    {!preview && retry}
    {preview ? card(preview) : r.channels.map(card)}
    {!preview && <Stack gap="xs">
      <Heading level={2}>{t.setup}</Heading>
      <Text>{t.guide}</Text>
      <Text size="sm">python3 -I -B -X utf8 werkzeug/kontakt.py --configure signal</Text>
      <Text size="sm">python3 -I -B -X utf8 werkzeug/kontakt.py --configure gitlab</Text>
      <Text size="sm">{t.serve}</Text>
      <Text size="sm">python3 -I -B -X utf8 werkzeug/kontakt.py --serve</Text>
    </Stack>}
  </Stack>
}
