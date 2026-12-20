import { Box, Button, Heading, Row, Spinner, Stack, Text } from 'orca'
import { providers, type CompactPreview, type CompactResult, type Provider } from './compactdaten'
import type { Sprache } from './protokoll'

const names = { claude: 'Claude Code', codex: 'Codex' }
const files = { claude: '.claude/settings.local.json', codex: '.codex/hooks.json' }
const de = {
  scope: 'Nur für die bestätigte Leitung dieses Laufs. Vor automatischer und manueller Zusammenfassung wird ein privater lokaler Zwischenstand mit Kennungen gesichert. Die Hooks speichern keine Gesprächsprotokolle, erteilen keine neuen Freigaben und starten keine Arbeit.',
  support: 'Der Anbieter muss lokale Hooks laden und zulassen. Die Registrierung allein belegt keine Ausführung. Den Abgleich durch die Leitung separat prüfen.',
  back: 'Zum Rückbau denselben Anbieter erneut prüfen und das Entfernen bestätigen. Nach jedem Versionswechsel neu prüfen. Bei Problemen im selben Gespräch „vorgehen stand“ nutzen.',
  preview: 'Vorschau', checking: 'Vorschau wird geladen', applying: 'Änderung läuft', cancel: 'Abbrechen',
  claude: 'Claude Code erhält vor der Zusammenfassung einen lokalen Hinweis.',
  codex: 'Codex erhält den Hinweis zur Wiederaufnahme in derselben Sitzung.',
  reconcile: 'Die Leitung prüft vor der Weiterarbeit die aktuellen Regeln, Freigaben und Aufträge. Neuere Änderungen haben Vorrang.',
  existing: 'Datei vorhanden', absent: 'Datei fehlt', preserve: 'Fremde Einträge bleiben erhalten. Die Formatierung kann sich ändern. Lokale Programmpfade privat halten und nicht einchecken.',
  enable: 'Hooks eintragen', remove: 'Eigene Hooks und privaten Zwischenstand entfernen',
  stale: 'Veraltete Bindung. Entferne die alten Einträge und prüfe vor dem erneuten Einrichten die Vorschau.',
  confirm: { enable: 'Einrichtung bestätigen', remove: 'Rückbau bestätigen' },
  done: { enable: 'Hooks registriert.', remove: 'Rückbau abgeschlossen.' },
  last: 'Letzte lokale Meldung', none: 'Keine lokale Meldung verfügbar.',
  manual: 'manuell', auto: 'automatisch', saved: 'Zwischenstand gesichert',
  resumed: 'Wiederaufnahme gemeldet', missing: 'Zwischenstand fehlt',
  binding: 'Projekt und Lauf sind nicht eindeutig zugeordnet.',
  version: 'Prüfe zuerst die Projektversion und öffne danach eine neue Vorschau.',
  changed: 'Der Stand hat sich geändert. Öffne eine neue Vorschau.',
  conflict: 'Die Einstellungen sind nicht eindeutig. Prüfe die Datei mit der Leitung.',
  busy: 'Eine Prüfung läuft bereits. Versuche es gleich erneut.',
  runtime: 'Der lokale Helfer ist nicht verfügbar.', unknown: 'Ergebnis unklar. Prüfe die Vorschau erneut.',
  package: 'Paketprüfung fehlgeschlagen. Lass die Leitung Herkunft und Dateien prüfen.'
}
const en: typeof de = {
  scope: 'Only for the confirmed lead of this run. Before automatic and manual summarization, the hooks save a private local checkpoint with identifiers. They do not save transcripts, grant new permissions or start work.',
  support: 'The provider must load and allow local hooks. Registration alone does not prove execution. Verify the lead’s review separately.',
  back: 'To undo, preview the same provider again and confirm removal. Check again after each version switch. If anything is unclear, use “vorgehen stand” in the same conversation.',
  preview: 'Preview', checking: 'Loading preview', applying: 'Applying change', cancel: 'Cancel',
  claude: 'Claude Code receives a local reminder before summarization.',
  codex: 'Codex receives a reminder to resume in the same session.',
  reconcile: 'Before continuing, the lead checks current rules, permissions and assignments. Recent changes take precedence.',
  existing: 'File exists', absent: 'File missing', preserve: 'Other entries stay intact. Formatting may change. Keep local program paths private and out of shared commits.',
  enable: 'Register hooks', remove: 'Remove these hooks and their private checkpoint',
  stale: 'Outdated binding. Remove the old entries and check the preview before registering again.',
  confirm: { enable: 'Confirm setup', remove: 'Confirm removal' },
  done: { enable: 'Hooks registered.', remove: 'Removal complete.' },
  last: 'Last local report', none: 'No local report available.',
  manual: 'manual', auto: 'automatic', saved: 'Checkpoint saved',
  resumed: 'Resume reported', missing: 'Checkpoint missing',
  binding: 'Could not verify the project and run.',
  version: 'Check the project version first, then open a fresh preview.',
  changed: 'The state has changed. Open a fresh preview.',
  conflict: 'Settings are ambiguous. Check the file with the lead.',
  busy: 'A check is in progress. Try again shortly.',
  runtime: 'Local helper unavailable.', unknown: 'Outcome unclear. Check the preview again.',
  package: 'Package verification failed. Ask the lead to check the source and files.'
}

export type CompactState = { fokus: string; provider: Provider; applying: boolean; result: CompactResult | null }

export function compactSection(lang: Sprache, state: CompactState | null, actions: {
  preview: (provider: Provider) => void
  apply: (plan: CompactPreview) => void
  cancel: () => void
}, date: (ms: number) => string) {
  const t = lang === 'de' ? de : en
  const r = state?.result
  return <Box border radius="md" padding="sm" gap="sm">
    <Heading level={2}>Compact Hooks</Heading>
    <Text size="sm">{t.scope}</Text>
    <Row wrap gap="xs">
      {providers.map(p => <Button key={p} variant="outline" disabled={r === null}
        onPress={() => actions.preview(p)}>{t.preview + ' · ' + names[p]}</Button>)}
    </Row>
    {state && <Text weight="semibold">{names[state.provider]} · {files[state.provider]}</Text>}
    {r === null && <Spinner label={state?.applying ? t.applying : t.checking} />}
    {r && (r.status === 'preview' ? <Stack gap="sm">
      <Text weight="semibold">{r.project} · {t[r.mode]}</Text>
      <Text size="sm">{r.existing ? t.existing : t.absent} · {t.preserve}</Text>
      {r.stale && <Text tone="warning">{t.stale}</Text>}
      <Text size="sm">{t[r.provider]} {t.reconcile}</Text>
      <Text size="sm" tone={r.last?.phase === 'missing' ? 'warning' : undefined}>
        {r.last ? [t.last, date(r.last.time), t[r.last.trigger], t[r.last.phase]].join(' · ') : t.none}
      </Text>
      <Row wrap gap="xs">
        <Button onPress={() => actions.apply(r)}>{t.confirm[r.mode]}</Button>
        <Button variant="ghost" onPress={actions.cancel}>{t.cancel}</Button>
      </Row>
    </Stack> : r.status === 'done' ? <Text tone="success">{t.done[r.mode]}</Text>
      : <Text tone="warning">{t[r.status]}</Text>)}
    <Text size="sm">{t.support}</Text>
    <Text size="sm" muted>{t.back}</Text>
  </Box>
}
