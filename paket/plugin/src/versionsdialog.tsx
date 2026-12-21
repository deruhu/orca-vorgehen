import { Box, Button, Heading, Stack, Text } from 'orca'
import type { Sprache, Wechsel } from './protokoll'

const de = {
  currentVersion: 'Derzeit',
  changes: 'Die Leitung nutzt den vorhandenen Arbeitsbereich für getrennte Sitzungen. Bestehende Kopien bleiben erhalten. Die Architektur öffnet mit den Komponenten. Mit freigegebenem Lagebild prüft der lokale Bot beim Wechsel auf 0.21.0 automatisch die Belege. Bei Lücken beauftragt er einmalig die bestehende Leitung mit dem Abgleich. Das kann KI-Kontingent verbrauchen. Es entsteht kein Zeitplan. Dauerhafte Folgeaufträge kannst du separat in „Process Health“ einschalten.',
  title: 'Projektversion prüfen', run: 'Lauf', upgrade: 'Jetzt wechseln', rollback: 'Zur vorigen Version',
  recover: 'Unterbrochenen Wechsel zurücknehmen', pin: 'Fassung lokal sichern', cancel: 'Abbrechen', back: 'Zur Übersicht',
  done: 'Projekt verwendet jetzt', next: 'Im selben Gespräch weiterarbeiten. Die Leitung prüft vor dem nächsten Auftrag die Zuordnung.',
  scope: 'Nur dieses Projekt. Die Paketversion in koordination/projekt.json und der private Paketpfad in ort.json werden abgeglichen. Der Lauf, die Leitung, Aufgaben, Fragen, Messungen und Freigaben bleiben erhalten.',
  when: 'Der Lauf ist bereit. Wechsle zwischen zwei Arbeitsschritten, während niemand schreibt. Vor der Übernahme wird erneut geprüft.',
  save: 'Beide Fassungen bleiben lokal verfügbar. Über „Projektversion prüfen“ kannst du zurückwechseln.',
  store: 'Das geprüfte Paket bleibt privat im Projektprofil gespeichert.',
  fetch: 'Für den Rückweg wird die fehlende bisherige Fassung von GitHub geladen und anhand ihrer Prüfsumme geprüft.',
  current: 'Das Projekt verwendet die aktuelle gesicherte Fassung.',
  busy: 'Es läuft noch Arbeit. Prüfe laufende Aufträge und offene Sitzungen mit der Leitung. Versuche es nach Abschluss erneut.',
  schedule: 'Die Leitung muss zuerst die geplante Betreuung für den Wechsel koordinieren.',
  binding: 'Projekt und Lauf sind nicht eindeutig bestätigt. Lass die Leitung im selben Gespräch die Zuordnung prüfen.',
  version: 'Diese Fassung erfordert eine Prüfung durch die Leitung.',
  changed: 'Die Vorschau ist nicht mehr gültig. Prüfe die Projektversion erneut.',
  package: 'Paketprüfung fehlgeschlagen. Lass die Leitung Herkunft und Dateien prüfen.',
  download: 'Die bisherige Fassung konnte nicht gesichert werden. Prüfe die Verbindung zu GitHub und versuche es erneut.',
  runtime: 'Lokales Python oder Orca fehlt. Bitte die Leitung im laufenden Gespräch um die Wechselvorschau.',
  unknown: 'Ergebnis unklar. Prüfe nach Abschluss die Projektversion erneut.',
  failed: 'Wechsel fehlgeschlagen. Prüfe die Projektversion erneut und nutze bei Bedarf den angebotenen Rückweg.'
}
const en: typeof de = {
  currentVersion: 'Current version',
  changes: 'Separate sessions share the existing workspace. Existing copies stay intact. Architecture opens on components. If the project overview is authorized, the local bot automatically checks the evidence when switching to 0.21.0. If needed, it sends a one-time reconciliation request to the current lead. This may use AI quota. No schedule is created. Enable ongoing follow-up requests separately in Process Health.',
  title: 'Check project version', run: 'Run', upgrade: 'Switch now', rollback: 'Restore previous version',
  recover: 'Undo interrupted switch', pin: 'Save local copy', cancel: 'Cancel', back: 'Back to overview',
  done: 'Project now uses', next: 'Continue in the same conversation. The lead checks the binding before the next assignment.',
  scope: 'Only this project. The package version in koordination/projekt.json and private path in ort.json are matched. The run, lead, tasks, decisions, measurements and approvals stay in place.',
  when: 'The run is ready. Switch between steps while nobody is writing. The binding and run are checked again before switching.',
  save: 'Both versions remain available locally. Use “Check project version” to switch back.',
  store: 'The verified package is saved in your private project profile.',
  fetch: 'The missing previous version will be downloaded from GitHub and verified by checksum for rollback.',
  current: 'The project is using the current saved version.',
  busy: 'Work in progress. Check outstanding work and open sessions with your lead. Try again after completion.',
  schedule: 'Ask the lead to coordinate the switch with scheduled work first.',
  binding: 'Project and run could not be verified. Ask the lead to check the binding in this conversation.',
  version: 'Ask the lead to review this version before switching.',
  changed: 'Preview expired or changed. Check the project version again.',
  package: 'Package verification failed. Ask the lead to check the source and files.',
  download: 'Could not save the previous version. Check your connection to GitHub and try again.',
  runtime: 'Local Python or Orca is unavailable. Ask the lead to preview the switch in this conversation.',
  unknown: 'Result unknown. Check the project version again when the operation finishes.',
  failed: 'Switch failed. Check the project version again and use the recovery option if offered.'
}

export function versionstext(lang: Sprache) {
  return lang === 'de' ? de : en
}

export function versionsdialog(lang: Sprache, w: Wechsel, close: () => void, apply: (karte: string) => void) {
  const t = versionstext(lang)
  return (
    <Stack gap="md">
      <Heading>{t.title}</Heading>
      {w.status === 'preview' ? (
        <Stack gap="sm">
          <Text weight="semibold">{w.project} · {t.run} {w.run}</Text>
          <Box background="card" border radius="md" padding="md" gap="sm">
            <Text muted>{t.currentVersion} · {w.previous}</Text>
            <Heading level={2}>{w.previous === w.target ? w.target : w.previous + ' → ' + w.target}</Heading>
            {w.mode === 'upgrade' && w.target === '0.21.0' && <Text>{t.changes}</Text>}
            <Text>{t.when}</Text>
            <Text size="sm">{t.scope}</Text>
            <Text size="sm">{w.mode === 'upgrade' ? t.save : t.store}</Text>
            {w.download && <Text tone="warning">{t.fetch}</Text>}
          </Box>
          <Button tone="accent" variant="solid" onPress={() => apply(w.karte)}>{t[w.mode]}</Button>
        </Stack>
      ) : w.status === 'done' ? (
        <Stack gap="sm">
          <Text tone="success">{t.done} {w.target}</Text>
          <Text>{t.next}</Text>
        </Stack>
      ) : <Text>{t[w.status]}</Text>}
      <Button variant="outline" onPress={close}>{w.status === 'preview' ? t.cancel : t.back}</Button>
    </Stack>
  )
}
