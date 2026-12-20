import { Badge, Box, Collapsible, Heading, Row, Stack, Text } from 'orca'
import { verified, progress, type Build, type MVP, type Roadmap } from './roadmap'
import type { Sprache } from './protokoll'

const de = {
  verified: 'Lokal belegt', reported: 'Nur gemeldet',
  missing: 'Noch keine Roadmap gemeldet. Die Leitung übernimmt die vereinbarten Ziele beim nächsten Stand.',
  date: 'Letzter Bericht der Leitung', stale: 'Älterer oder unklarer Stand. Den aktuellen Fortschritt mit der Leitung prüfen.',
  count: 'Ziele erfüllt', met: 'Erfüllt', partial: 'Teilweise', open: 'Offen', gap: 'Noch offen',
  current: 'Aktuelles MVP', next: 'Nächstes MVP', now: 'Jetzt', after: 'Danach', none: 'Keines geplant',
  goals: 'Vereinbarte Ziele', sequence: 'MVPs und Qualität', pending: 'Ausstehend', done: 'Abgeschlossen',
  build: 'Fassung', planned: 'Geplant', details: 'Prüfverlauf', test: 'Selbstprüfung', review: 'Unabhängige Prüfung',
  recheck: 'Nachprüfung', validation: 'Validierung der Leitung', blocker: 'Sperrgrund', note: 'Hinweis',
  fix: 'Korrektur', saved: 'Sicherung', accepted: 'Abnahme', required: 'Abnahme für Abschluss erforderlich',
  optional: 'Abnahme ausstehend · keine Sperre', pass: 'Bestanden', fail: 'Nicht bestanden',
  unresolved: 'Nachprüfung steht aus', unassigned: 'Noch keinem MVP zugeordnet', past: 'Früherer Sperrgrund'
}
const en: typeof de = {
  verified: 'Local evidence checked', reported: 'Reported only',
  missing: 'No roadmap reported yet. The lead will map the agreed goals at the next status check.',
  date: 'Latest lead report', stale: 'Older or uncertain data. Check current progress with the lead.',
  count: 'goals met', met: 'Met', partial: 'Partial', open: 'Open', gap: 'Still needed',
  current: 'Current MVP', next: 'Next MVP', now: 'Now', after: 'Then', none: 'None planned',
  goals: 'Agreed goals', sequence: 'MVPs and quality', pending: 'Pending', done: 'Complete',
  build: 'Build', planned: 'Planned', details: 'Review history', test: 'Self-check', review: 'Independent review',
  recheck: 'Recheck', validation: 'Lead validation', blocker: 'Blocker', note: 'Finding',
  fix: 'Correction', saved: 'Saved version', accepted: 'Acceptance', required: 'Acceptance required to complete',
  optional: 'Acceptance pending · non-blocking', pass: 'Passed', fail: 'Failed',
  unresolved: 'Recheck pending', unassigned: 'No MVP assigned yet', past: 'Previous blocker'
}

function checks(r: Roadmap, b: Build, recheck: boolean, t: typeof de) {
  return (
    <Stack key={b.id} gap="xs">
      <Text weight="semibold">{t.build} · {b.id}</Text>
      {b.fix && <Text>{t.fix} · {b.fix}</Text>}
      {(['test', 'review', 'validation'] as const).map(k => {
        const c = b[k]
        const label = k === 'review' && recheck ? t.recheck : t[k]
        return <Text key={k} size="sm" tone={c?.ok === false ? 'warning' : 'neutral'}>
          {label + ' · ' + (c ? (verified(r, b, k) ? t.verified : t.reported) + ' · ' + (c.ok ? t.pass : t.fail) + ' · ' + c.ref : t.pending)}
        </Text>
      })}
      {b.blocker && <Text tone="warning">{t.blocker} · {b.blocker}</Text>}
      {b.note && <Text>{t.note} · {b.note}</Text>}
      <Text size="sm">{t.saved} · {b.saved ? (verified(r, b, 'saved') ? t.verified : t.reported) + ' · ' + b.saved : t.pending}</Text>
    </Stack>
  )
}

export function roadmapTab(lang: Sprache, r: Roadmap | null | undefined, stale: boolean, date: (ms: number) => string) {
  const t = lang === 'de' ? de : en
  if (!r?.plan.goals.length) return <Text muted>{t.missing}</Text>
  const { current, next, goals, done, met } = progress(r)
  const unplanned = goals.some(g => !g.parts.length || g.gap)
  const name = (m?: MVP) => m ? m.n + ' · ' + m.title : unplanned ? t.open : t.none
  const old = stale || r.reported > Date.now()
  return (
    <Stack gap="md">
      <Box background="card" border radius="md" padding="md" gap="sm">
        <Text muted size="sm">{t.date} · {date(r.reported)}</Text>
        {old && <Text tone="warning">{t.stale}</Text>}
        <Heading level={2}>{met} / {goals.length} {t.count}</Heading>
        <Text weight="semibold">{t.current} · {name(current)}</Text>
        <Text>{t.next} · {name(next)}</Text>
        <Text size="sm">{t.now} · {r.plan.now ?? t.open}</Text>
        <Text size="sm">{t.after} · {r.plan.next ?? t.open}</Text>
      </Box>
      <Heading level={2}>{t.goals}</Heading>
      {goals.map(g => <Stack key={g.id} gap="xs">
        <Row align="center" wrap>
          <Badge tone={old ? 'neutral' : g.state === 'met' ? 'success' : g.state === 'partial' ? 'accent' : 'neutral'}>{t[g.state]}</Badge>
          <Text weight="semibold">{g.id} · {g.title}</Text>
        </Row>
        {!g.parts.length && <Text muted size="sm">{t.unassigned}</Text>}
        {g.parts.map(p => <Text key={String(p.mvp)} size="sm">
          {'MVP ' + p.mvp + ' · ' + (done.get(p.mvp) ?? t.open) + ' · ' + p.result}
        </Text>)}
        {g.gap && <Text size="sm">{t.gap} · {g.gap}</Text>}
      </Stack>)}
      <Heading level={2}>{t.sequence}</Heading>
      {r.plan.mvps.map(m => {
        const b = m.builds.at(-1)
        const previous = m.builds.slice(0, -1)
        const blocker = previous.filter(x => x.blocker).at(-1)?.blocker
        const review = previous.some(x => x.review)
        return <Box key={String(m.n)} border radius="md" padding="md" gap="sm">
          <Text weight="semibold">MVP {m.n} · {m.title}</Text>
          <Text muted>{done.has(m.n) ? t.done : m === current ? t.current : t.planned}</Text>
          {blocker && !b?.review?.ok && <Text tone="warning">{t.past} · {blocker} · {t.unresolved}</Text>}
          {b && checks(r, b, review, t)}
          {previous.length > 0 && <Collapsible title={t.details}>
            {previous.map((x, i) => checks(r, x, previous.slice(0, i).some(y => y.review), t))}
          </Collapsible>}
          {(b || m.gate) && <Text size="sm" tone={m.gate && !verified(r, b, 'accepted') ? 'warning' : 'neutral'}>
            {b?.accepted ? t.accepted + ' · ' + (verified(r, b, 'accepted') ? t.verified : t.reported) + ' · ' + b.accepted : m.gate ? t.required : t.optional}
          </Text>}
        </Box>
      })}
    </Stack>
  )
}
