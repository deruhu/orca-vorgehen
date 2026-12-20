import { atom, read, set, Badge, Box, Button, Collapsible, Grid, Heading, Row, Select, Stack, Text } from 'orca'
import { verified } from './roadmap'
import type { ArchitectureState, Decision, Node } from './architektur'
import type { Auftrag, Lage, Sprache } from './protokoll'
import { de, en } from './texte'

const german = {
  missing: 'Noch kein Architekturmodell gemeldet. Die Leitung prüft die Zuordnung beim nächsten Stand.',
  date: 'Modell', historical: 'Nur früherer Stand. Bitte Zuordnung und Belege neu prüfen.',
  outdated: 'Zuordnung zur Roadmap veraltet', unclear: 'Zuordnung der Fragen unklar. Abhängigkeiten prüfen.',
  unknown: 'Unbekannt', unmapped: 'Keine Zuordnung gemeldet',
  function: 'Funktion', logic: 'Logik', technology: 'Technik', all: 'Alle Teile',
  reason: 'Grund', recommendation: 'Empfehlung', owner: 'Zuständig', next: 'Nach der Antwort',
  affected: 'Betroffene Teile', waiting: 'Wartet auf', independent: 'Von offenen Fragen unabhängig',
  ready: 'Unabhängig und bereit', running: 'Läuft unabhängig', other: 'Weitere unabhängige Aufträge',
  direct: 'Direkt', indirect: 'Indirekt', decisions: 'Entscheidungen', previous: 'Frühere Zuordnung',
  dependencies: 'Voraussetzung → abhängiger Teil', needs: 'Benötigt', affects: 'Änderung betrifft',
  requirement: 'Anforderung', interface: 'Schnittstelle', tasks: 'Aufträge', goals: 'Ziele und Belege',
  count: 'zugeordnete Ziele erfüllt', met: 'Erfüllt', partial: 'Teilweise', open: 'Offen', gap: 'Noch offen',
  build: 'Fassung', test: 'Selbstprüfung', review: 'Unabhängige Prüfung', validation: 'Validierung der Leitung',
  blocker: 'Sperrgrund', note: 'Befund', fix: 'Korrektur', saved: 'Sicherung', accepted: 'Abnahme',
  verified: 'Lokal belegt', reported: 'Nur gemeldet', source: 'Fachquelle erneut prüfen', changed: 'Frage geändert. Empfehlung neu prüfen.',
  pass: 'Bestanden', fail: 'Nicht bestanden', pending: 'Ausstehend', earlier: 'Frühere Fassung',
  gate: 'Abnahme erforderlich', check: 'Unbekannte Bezüge prüfen',
  plan: 'Geplant', details: 'Details', unknownWork: 'Abhängigkeit unklar'
}
const english: typeof german = {
  missing: 'No architecture model reported yet. The lead will check the mapping at the next status update.',
  date: 'Model', historical: 'Historical data only. Recheck the mapping and evidence.',
  outdated: 'Outdated roadmap mapping', unclear: 'Question mapping unclear. Check dependencies.',
  unknown: 'Unknown', unmapped: 'No mapping reported',
  function: 'Function', logic: 'Logic', technology: 'Technology', all: 'All parts',
  reason: 'Reason', recommendation: 'Recommendation', owner: 'Owner', next: 'After the answer',
  affected: 'Affected parts', waiting: 'Waiting for', independent: 'Independent of open questions',
  ready: 'Independent and ready', running: 'Running independently', other: 'Other independent assignments',
  direct: 'Direct', indirect: 'Indirect', decisions: 'Decisions', previous: 'Previous mapping',
  dependencies: 'Prerequisite → dependent part', needs: 'Requires', affects: 'A change affects',
  requirement: 'Requirement', interface: 'Interface', tasks: 'Assignments', goals: 'Goals and evidence',
  count: 'mapped goals met', met: 'Met', partial: 'Partial', open: 'Open', gap: 'Still needed',
  build: 'Build', test: 'Self-check', review: 'Independent review', validation: 'Lead validation',
  blocker: 'Blocker', note: 'Finding', fix: 'Correction', saved: 'Saved version', accepted: 'Acceptance',
  verified: 'Local evidence checked', reported: 'Reported only', source: 'Recheck source', changed: 'Question changed. Recheck recommendation.',
  pass: 'Passed', fail: 'Failed', pending: 'Pending', earlier: 'Previous build',
  gate: 'Acceptance required', check: 'Check unknown references',
  plan: 'Planned', details: 'Details', unknownWork: 'Dependency unclear'
}
type Labels = typeof german
type Part = ArchitectureState['parts'][number]
const views = ['function', 'logic', 'technology'] as const
const view = atom<typeof views[number]>('function')
const selected = atom('')
const filter = atom('')

export function showParts(question = '') {
  set(selected, '')
  set(filter, question)
}

function assignment(a: Auftrag, lang: Sprache) {
  const t = lang === 'de' ? de : en
  const states: Record<string, string> = {
    ready: t.ready, dispatched: t.dispatched, pending: t.pending, blocked: t.blocked,
    failed: t.failed, completed: t.completed
  }
  return [a.bezug, a.titel, Object.hasOwn(states, a.zustand) ? states[a.zustand] : t.statusOffen,
    a.zustand === 'ready' && a.frei === false && t.nichtFrei, a.besetzung].filter(Boolean).join(' · ')
}

function decision(d: Decision, t: Labels, s: ArchitectureState) {
  const q = s.questions.find(q => q.decision === d)
  if (q?.changed) return <Text tone="warning">{q.frage} · {t.changed}</Text>
  return <Stack gap="xs">
    {(['reason', 'recommendation', 'owner', 'next'] as const).map(k =>
      <Text key={k} size="sm">{t[k] + ' · ' + d[k]}</Text>)}
  </Stack>
}

export function workOverview(lang: Sprache, s: ArchitectureState, open: (id: string) => void) {
  const t = lang === 'de' ? german : english
  if (!s.parts.length || !s.questions.length && !s.unclear && !s.work.some(w => w.task.recheck)) return null
  if (s.historical) return <Text tone="warning">{t.historical}</Text>
  const groups = new Map<string, string[]>()
  for (const { status, task, part } of s.work) {
    const title = task.recheck ? t.source : status === 'unknown' ? t.unknownWork : status === 'waiting'
      ? t.waiting + ' ' + part!.waiting.map(d => d.id).join(', ')
      : task.zustand === 'dispatched' ? t.running
      : task.zustand === 'ready' && task.frei !== false && !task.besetzung ? t.ready : t.other
    if (!groups.has(title)) groups.set(title, [])
    groups.get(title)!.push(assignment(task, lang))
  }
  return <Stack gap="sm">
    {s.unclear && <Text tone="warning">{t.unclear}</Text>}
    {s.questions.map(({ id, decision: d }) => {
      if (!d) return <Text key={id} tone="warning">{id} · {t.unmapped}</Text>
      const indirect = s.parts.filter(p => p.waiting.includes(d) && !d.blocks.includes(p.node.id))
      return <Box key={id} border radius="md" padding="sm" gap="xs">
        <Text weight="semibold">{id} · {s.questions.some(q => q.decision === d && q.changed) ? t.previous : d.question}</Text>
        {decision(d, t, s)}
        <Text size="sm">{t.direct} → {d.blocks.join(', ')}</Text>
        {!!indirect.length && <Text size="sm">{t.indirect} → {indirect.map(p => p.node.id).join(', ')}</Text>}
        <Button size="sm" variant="outline" onPress={() => open(id)}>{t.affected + ' · ' + id}</Button>
      </Box>
    })}
    {[...groups].map(([title, rows]) => <Stack key={title} gap="xs">
      <Text weight="semibold">{title} · {rows.length}</Text>
      {rows.map((row, i) => <Text key={String(i)} size="sm">{row}</Text>)}
    </Stack>)}
  </Stack>
}

function evidence(p: Part, lage: Lage, s: ArchitectureState, t: Labels) {
  const numbers = new Set(p.linked.flatMap(g => g?.parts.map(a => a.mvp) ?? []))
  const mvps = lage.roadmap?.plan.mvps.filter(m => numbers.has(m.n)) ?? []
  return <Stack gap="sm">
    <Heading level={3}>{t.goals}</Heading>
    {!p.linked.length && <Text muted>{t.unmapped}</Text>}
    {p.linked.map((g, i) => g ? <Stack key={g.id} gap="xs">
      <Text weight="semibold">{g.id} · {g.title} · {s.historical ? t.unknown : t[g.state]}</Text>
      {!g.parts.length && <Text muted>{t.unmapped}</Text>}
      {g.parts.map(a => <Text key={String(a.mvp)} size="sm">MVP {a.mvp} · {s.historical ? t.unknown : s.done?.get(a.mvp) ?? t.open} · {a.result}</Text>)}
      {g.gap && <Text size="sm">{t.gap} · {g.gap}</Text>}
    </Stack> : <Text key={p.node.goals[i]} tone="warning">{p.node.goals[i]} · {t.unknown}</Text>)}
    {mvps.map(m => <Box key={String(m.n)} border padding="sm" radius="md" gap="xs">
      <Text weight="semibold">MVP {m.n} · {m.title}</Text>
      {m.gate && !verified(lage.roadmap, m.builds.at(-1), 'accepted') && <Text tone="warning">{t.gate}</Text>}
      {!m.builds.length && <Text muted>{t.plan}</Text>}
      {[...m.builds].reverse().map((b, i) => {
        const record = <Stack gap="xs">
          <Text weight="medium">{i ? t.earlier : t.build} · {b.id}</Text>
          {(['test', 'review', 'validation'] as const).map(k => {
            const c = b[k]
            return <Text key={k} size="sm" tone={c?.ok === false ? 'warning' : 'neutral'}>
              {t[k] + ' · ' + (c ? (verified(lage.roadmap, b, k) ? t.verified : t.reported) + ' · ' + (c.ok ? t.pass : t.fail) + ' · ' + c.ref : t.pending)}
            </Text>
          })}
          {(['blocker', 'note', 'fix', 'saved', 'accepted'] as const).map(k => b[k] &&
            <Text key={k} size="sm" tone={k === 'blocker' ? 'warning' : 'neutral'}>{t[k]} · {(k === 'saved' || k === 'accepted') && (verified(lage.roadmap, b, k) ? t.verified : t.reported) + ' · '}{b[k]}</Text>)}
        </Stack>
        return i ? <Collapsible key={b.id} title={t.earlier + ' · ' + b.id} description={b.blocker}>{record}</Collapsible>
          : <Stack key={b.id}>{record}</Stack>
      })}
    </Box>)}
  </Stack>
}

export function architectureTab(lang: Sprache, lage: Lage, s: ArchitectureState, date: (ms: number) => string) {
  const t = lang === 'de' ? german : english
  if (!lage.architektur) return <Text muted>{t.missing}</Text>
  const { model, reported } = lage.architektur
  const mode = read(view)
  const selection = read(selected), focus = read(filter)
  const part = s.parts.find(p => p.node.id === selection)
  const question = s.questions.find(q => q.id === focus)?.decision
  const visible = s.parts.filter(p => !question || p.waiting.includes(question))
  const missing = [...s.mapped].filter(k => !s.covered.some(g => g.id === k))
  const count = s.covered.filter(g => g.state === 'met').length
  const levels = [...new Set(visible.map(p => p.depth))]
  function links(title: string, nodes: Node[], before = false) {
    if (!nodes.length) return null
    return <Stack gap="xs">
      <Text muted size="sm">{title}</Text>
      {nodes.map(n => <Row key={n.id} gap="xs" align="center" wrap>
        <Button size="sm" variant="outline" onPress={() => set(selected, n.id)}>
          {before ? n.id + ' → ' + part!.node.id : part!.node.id + ' → ' + n.id}
        </Button>
        <Text size="sm">{n[mode]}</Text>
      </Row>)}
    </Stack>
  }
  function arrows(p: Part) {
    const next = p.affects.filter(n => n.needs.includes(p.node.id))
    if (!next.length) return null
    return <Row wrap gap="xs" align="center">
      <Text tone="accent">↓</Text>
      {next.slice(0, 3).map(n =>
        <Button key={n.id} size="sm" variant="ghost" onPress={() => set(selected, n.id)}>
          {p.node.id + ' → ' + n.id}
        </Button>)}
      {next.length > 3 && <Button size="sm" variant="outline" onPress={() => set(selected, p.node.id)}>
        {'+' + (next.length - 3)}
      </Button>}
    </Row>
  }
  function status(p: Part) {
    const b = p.build
    const passed = (['validation', 'review', 'test'] as const).find(k => b?.[k]?.ok)
    return <Row wrap gap="xs" align="center">
      <Badge tone={p.state === 'met' ? 'success' : p.state === 'partial' ? 'accent' : 'neutral'}>
        {t[p.state] + (p.state === 'unknown' ? '' : ' · ' + p.met + '/' + p.linked.length)}
      </Badge>
      {b && !s.historical && <Text size="sm" tone={b.blocker ? 'warning' : 'neutral'}>
        {b.id + ' · ' + (b.blocker ? t.blocker + ' · ' + b.blocker
          : passed ? t[passed] + ' · ' + (verified(lage.roadmap, b, passed) ? t.verified : t.reported) : t.test + ' · ' + t.pending)}
      </Text>}
      {!!p.waiting.length && <Text tone="warning" size="sm">
        {s.historical ? t.previous : t.waiting} · {p.waiting.map(d => d.id).join(', ')}
      </Text>}
      {p.node.tasks.some(id => s.tasks.get(id)?.recheck) ? <Text tone="warning">{t.source}</Text> : !!s.questions.length && !s.historical && !s.unclear && !p.waiting.length &&
        <Text size="sm">{t.independent}</Text>}
    </Row>
  }
  function assignments(p: Part) {
    return <Stack gap="xs">
      {!p.node.tasks.length && <Text muted size="sm">{t.tasks} · {t.unmapped}</Text>}
      {p.node.tasks.map(k => {
        const a = s.tasks.get(k)
        return <Text key={k} size="sm" tone={a ? 'neutral' : 'warning'}>{a ? assignment(a, lang) : k + ' · ' + t.unknown}</Text>
      })}
    </Stack>
  }
  return <Stack gap="sm">
    <Text muted size="sm">{t.date} {model.revision} · {date(reported)}</Text>
    {lage.roadmap && <Text muted size="sm">Roadmap {lage.roadmap.plan.revision} · {date(lage.roadmap.reported)}</Text>}
    {s.outdated && <Text tone="warning">{t.outdated} · {model.roadmapRevision} → {lage.roadmap?.plan.revision ?? 0}</Text>}
    {s.historical && <Text tone="warning">{t.historical}</Text>}
    {s.unclear && <Text tone="warning">{t.unclear}</Text>}
    {!!missing.length && <Text tone="warning">{t.check} · {missing.join(', ')}</Text>}
    {!s.historical && !!s.mapped.size && <Text weight="semibold">{count} / {s.mapped.size} {t.count}</Text>}
    <Row gap="xs" wrap>
      {views.map(k => <Button key={k} size="sm" tone={mode === k ? 'accent' : 'neutral'}
        variant={mode === k ? 'solid' : 'outline'} onPress={() => set(view, k)}>{t[k]}</Button>)}
    </Row>
    <Select label={t.details} value={part?.node.id ?? '-'} onChange={v => { showParts(); set(selected, v) }}
      options={[{ value: '-', label: t.all }, ...s.parts.map(({ node }) => ({ value: node.id, label: node.id + ' · ' + node[mode] }))]} />
    {(part || question) && <Button size="sm" variant="ghost" onPress={() => showParts()}>← {t.all}</Button>}
    {part ? <Stack gap="sm">
      {links(t.needs, model.nodes.filter(n => part.node.needs.includes(n.id)), true)}
      <Box background="card" border="accent" radius="md" padding="sm" gap="sm">
        <Heading level={2}>{part.node.id} · {part.node[mode]}</Heading>
        {status(part)}
        <Text>{t.requirement} · {part.node.requirement}</Text>
        <Text>{t.interface} · {part.node.interface}</Text>
      </Box>
      {links(t.affects, part.affects.filter(n => n.needs.includes(part.node.id)))}
      {links(t.affects + ' · ' + t.indirect, part.affects.filter(n => !n.needs.includes(part.node.id)))}
      <Heading level={3}>{t.tasks}</Heading>
      {assignments(part)}
      {!!part.decisions.length && <Heading level={3}>{t.decisions}</Heading>}
      {part.decisions.map(d => <Box key={d.id} border padding="sm" radius="md" gap="xs">
        <Text weight="semibold">{d.id} · {s.questions.some(q => q.decision === d && q.changed) ? t.previous : d.question}</Text>
        <Text muted>{part.waiting.includes(d) && !s.historical ? t.waiting + ' · ' + d.id : t.previous}
          {' · ' + (d.blocks.includes(part.node.id) ? t.direct : t.indirect)}</Text>
        {decision(d, t, s)}
      </Box>)}
      {evidence(part, lage, s, t)}
    </Stack> : <Stack gap="sm">
      {question && <Stack gap="xs">
        <Heading level={3}>{t.affected} · {question.id}</Heading>
        {!s.questions.some(q => q.decision === question && q.changed) && <Text>{question.question}</Text>}
        {decision(question, t, s)}
      </Stack>}
      <Text muted size="sm">{t.dependencies}</Text>
      {levels.map(depth => <Stack key={String(depth)} gap="xs">
        <Grid minItemWidth="sm" gap="sm">
          {visible.filter(p => p.depth === depth).map(p => <Box key={p.node.id} border={p.waiting.length ? 'warning' : true}
            background="card" minWidth={0} radius="md" padding="sm" gap="xs">
            {!!p.node.needs.length && <Text size="sm" tone="accent">
              {p.node.needs.length > 3 ? t.needs + ' · ' + p.node.needs.length : p.node.needs.join(' + ')} ↓
            </Text>}
            <Row gap="xs" align="center" wrap>
              <Button size="sm" tone="accent" variant="outline" onPress={() => set(selected, p.node.id)}>{p.node.id}</Button>
              <Box grow shrink minWidth={0}><Text weight="semibold">{p.node[mode]}</Text></Box>
            </Row>
            {status(p)}
            {question && assignments(p)}
            {arrows(p)}
          </Box>)}
        </Grid>
      </Stack>)}
    </Stack>}
  </Stack>
}
