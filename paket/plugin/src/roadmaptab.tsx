import { atom, read, set, Badge, Box, Collapsible, Heading, Progress, Row, Stack, Text } from 'orca'
import { verified, progress, type Build, type MVP, type Roadmap } from './roadmap'
import type { Sprache } from './protokoll'

const de = {
  verified: 'Lokal belegt', reported: 'Nur gemeldet',
  missing: 'Noch keine Roadmap gemeldet. Die Leitung übernimmt die vereinbarten Ziele beim nächsten Stand.',
  date: 'Letzter Bericht der Leitung', stale: 'Älterer oder unklarer Stand. Den aktuellen Fortschritt mit der Leitung prüfen.',
  count: 'Ziele erfüllt', met: 'Erfüllt', partial: 'Teilweise', open: 'Offen', gap: 'Noch offen',
  current: 'Aktuelles MVP', next: 'Nächstes MVP', now: 'Jetzt', after: 'Nächster Schritt', none: 'Keines geplant',
  goals: 'Vereinbarte Ziele', sequence: 'Etappen', unknown: 'Unklar', gapLabel: 'Lücke', pending: 'Ausstehend', done: 'Abgeschlossen',
  build: 'Fassung', planned: 'Geplant', details: 'Prüfverlauf', test: 'Selbstprüfung', review: 'Unabhängige Prüfung',
  recheck: 'Nachprüfung', validation: 'Validierung der Leitung', blocker: 'Sperrgrund', note: 'Hinweis',
  fix: 'Korrektur', saved: 'Sicherung', accepted: 'Abnahme', required: 'Abnahme für Abschluss erforderlich',
  optional: 'Abnahme ausstehend · keine Sperre', pass: 'Bestanden', fail: 'Nicht bestanden',
  unresolved: 'Nachprüfung steht aus', unassigned: 'Noch keinem MVP zugeordnet', past: 'Früherer Sperrgrund', unconfirmed: 'Nachprüfung nicht belegt'
}
const en: typeof de = {
  verified: 'Local evidence checked', reported: 'Reported only',
  missing: 'No roadmap reported yet. The lead will map the agreed goals at the next status check.',
  date: 'Latest lead report', stale: 'Older or uncertain data. Check current progress with the lead.',
  count: 'goals met', met: 'Met', partial: 'Partial', open: 'Open', gap: 'Still needed',
  current: 'Current MVP', next: 'Next MVP', now: 'Now', after: 'Next step', none: 'None planned',
  goals: 'Agreed goals', sequence: 'Milestones', unknown: 'Unknown', gapLabel: 'Gap', pending: 'Pending', done: 'Complete',
  build: 'Build', planned: 'Planned', details: 'Review history', test: 'Self-check', review: 'Independent review',
  recheck: 'Recheck', validation: 'Lead validation', blocker: 'Blocker', note: 'Finding',
  fix: 'Correction', saved: 'Saved version', accepted: 'Acceptance', required: 'Acceptance required to complete',
  optional: 'Acceptance pending · non-blocking', pass: 'Passed', fail: 'Failed',
  unresolved: 'Recheck pending', unassigned: 'No MVP assigned yet', past: 'Previous blocker', unconfirmed: 'Recheck unverified'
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

function milestone(r: Roadmap, m: MVP, t: typeof de) {
  const b = m.builds.at(-1)
  const previous = m.builds.slice(0, -1)
  const blocker = previous.filter(x => x.blocker).at(-1)?.blocker
  const accepted = verified(r, b, 'accepted')
  return <Stack gap="sm">
    <Text weight="semibold">{m.title}</Text>
    {blocker && !(b?.review?.ok && verified(r, b, 'review')) && <Text tone="warning">
      {t.past} · {blocker} · {b?.review?.ok ? t.unconfirmed : t.unresolved}
    </Text>}
    {b ? checks(r, b, previous.some(x => x.review), t) : <Text muted>{t.build} · {t.pending}</Text>}
    <Box background="muted" radius="sm" padding="sm" gap="xs">
      {m.gate && !accepted && <Text tone="warning">{t.required}</Text>}
      {b?.accepted ? <Text size="sm">{t.accepted} · {accepted ? t.verified : t.reported} · {b.accepted}</Text>
        : !m.gate && <Text size="sm">{t.optional}</Text>}
    </Box>
    {previous.length > 0 && <Collapsible key="history" title={t.details + ' · ' + previous.length}>
      {previous.map((x, i) => checks(r, x, previous.slice(0, i).some(y => y.review), t))}
    </Collapsible>}
    <Text weight="medium">{t.goals}</Text>
    {r.plan.goals.map(g => {
      const part = g.parts.find(p => p.mvp === m.n)
      return part && <Text key={g.id} size="sm">{g.id} · {part.result}</Text>
    })}
  </Stack>
}

// Only build the selected details, even for long plans with many revisions.
const stage = atom(0)
const goal = atom('')

export function roadmapTab(lang: Sprache, r: Roadmap | null | undefined, stale: boolean, date: (ms: number) => string) {
  const t = lang === 'de' ? de : en
  if (!r?.plan.goals.length) return <Text muted>{t.missing}</Text>
  const { current, next, goals, done, met } = progress(r)
  const unplanned = goals.some(g => !g.parts.length || g.gap)
  const name = (m?: MVP) => m ? m.n + ' · ' + m.title : unplanned ? t.open : t.none
  const old = stale || r.reported > Date.now()
  const count = met + ' / ' + goals.length + ' ' + t.count
  const selectedStage = read(stage), selectedGoal = read(goal)
  return <Stack gap="sm">
    <Box background="card" border radius="md" padding="sm" gap="xs">
      {old ? <Text tone="warning">{t.stale}</Text> : <Stack gap="xs">
        <Heading level={2}>{count}</Heading>
        <Progress label={count} labelHidden value={100 * met / goals.length} />
        <Text weight="semibold" tone="accent">{t.current} · {name(current)}</Text>
        <Text>{t.next} · {name(next)}</Text>
        <Text size="sm">{t.now} · {r.plan.now ?? t.open}</Text>
        <Text weight="semibold">{t.after} · {r.plan.next ?? t.open}</Text>
      </Stack>}
      <Text muted size="sm">{t.date} · {date(r.reported)}</Text>
    </Box>
    {!!r.plan.mvps.length && <Heading level={3}>{t.sequence}</Heading>}
    <Stack gap="none">
      {r.plan.mvps.map((m, i) => {
        const open = selectedStage === m.n
        const complete = !old && done.has(m.n)
        const active = !old && m === current
        const state = old ? t.unknown : complete ? t.done : active ? t.current : m === next ? t.next : t.planned
        const tone = complete ? 'success' : active ? 'accent' : 'neutral'
        return <Row key={'step-' + m.n} align="stretch" gap="sm">
          <Box align="center" gap="none" shrink={false}>
            <Badge tone={tone}>{complete ? '✓' : active ? '●' : '○'}</Badge>
            {i < r.plan.mvps.length - 1 && <Box grow width={2} minHeight={12} background={complete ? 'success' : 'muted'} />}
          </Box>
          <Box grow shrink minWidth={0} paddingY="xs">
            <Collapsible key={'mvp-' + m.n} title={'MVP ' + m.n + ' · ' + m.title} description={state}
              open={open} onChange={value => set(stage, value ? m.n : 0)}>
              {open && milestone(r, m, t)}
            </Collapsible>
          </Box>
        </Row>
      })}
    </Stack>
    <Heading level={3}>{t.goals} · {goals.length}</Heading>
    {goals.map(g => {
      const open = selectedGoal === g.id
      const status = old ? t.unknown : t[g.state]
      const detail = !g.parts.length ? t.unassigned : g.gap ? t.gapLabel : ''
      return <Collapsible key={'goal-' + g.id} title={g.id + ' · ' + g.title}
        description={detail ? status + ' · ' + detail : status}
        open={open} onChange={value => set(goal, value ? g.id : '')}>
        {open && <Stack gap="xs">
          <Text weight="medium">{g.title}</Text>
          {!g.parts.length && <Text muted size="sm">{t.unassigned}</Text>}
          {g.parts.map(p => <Text key={String(p.mvp)} size="sm">
            {'MVP ' + p.mvp + ' · ' + (old ? t.unknown : done.get(p.mvp) ?? t.open) + ' · ' + p.result}
          </Text>)}
          {g.gap && <Text size="sm" tone="warning">{t.gap} · {g.gap}</Text>}
        </Stack>}
      </Collapsible>
    })}
  </Stack>
}
