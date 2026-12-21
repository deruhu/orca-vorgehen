import { atom, read, set, Badge, Box, Button, Collapsible, Heading, List, ListItem, Row, Select, Stack, Text } from 'orca'
import { componentMap } from './architektur'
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
  parts: 'Teile', goalsMet: 'Ziele erfüllt', components: 'Komponenten', inside: 'Teilkomponenten', uses: 'Nutzt', users: 'Genutzt von',
  flat: 'Einzelteile · Die Leitung hat noch keine Gruppen gemeldet.', more: 'Weiter', back: 'Zurück',
  dependencies: 'Pfeil zur benötigten Komponente', needs: 'Benötigt', affects: 'Änderung betrifft',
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
  parts: 'Parts', goalsMet: 'Goals met', components: 'Components', inside: 'Subcomponents', uses: 'Uses', users: 'Used by',
  flat: 'Individual parts · No grouping reported by the lead yet.', more: 'Next', back: 'Back',
  dependencies: 'Arrow points to the required component', needs: 'Requires', affects: 'A change affects',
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
const view = atom<typeof views[number]>('logic')
const selected = atom('')
const page = atom(0)
const filter = atom('')

export function showParts(question = '') {
  set(selected, '')
  set(page, 0)
  set(view, 'logic')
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

export function workOverview(lang: Sprache, s: ArchitectureState) {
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
  const { blocks, owner } = componentMap(model.components ?? [], s)
  const group = blocks.find(c => c.id === (part ? owner.get(part.node.id) : selection))
  const overview = () => { set(selected, ''); set(filter, '') }
  const title = (c: typeof blocks[number]) => owner.has(c.members[0]) ? c.name : c.parts[0].node[mode]
  const short = (text: string) => [...text].length > 32 ? [...text].slice(0, 30).join('') + '…' : text
  const byId = new Map(blocks.map(c => [c.id, c]))
  const items = question ? blocks.filter(c => c.waiting.has(question.id)) : blocks
  const size = 6
  const start = Math.min(read(page), Math.floor(Math.max(0, items.length - 1) / size) * size)
  function ports(targets: typeof blocks, limit = 60) {
    return <Row gap="xs" wrap align="center">
      {targets.slice(0, limit).map(c => <Button key={c.id} size="sm" variant="outline"
        tooltip={title(c)} onPress={() => set(selected, c.id)}>{short(title(c))}</Button>)}
      {targets.length > limit && <Text muted size="sm">+{targets.length - limit}</Text>}
    </Row>
  }
  function leaf(p: Part) {
    return <Box key={p.node.id} background="card" border radius="md" padding="sm" gap="xs">
      <Row align="center" gap="sm">
        <Box grow shrink minWidth={0}><Text weight="semibold">{p.node[mode]}</Text></Box>
        <Button size="sm" tone="accent" variant="outline" tooltip={p.node[mode]}
          onPress={() => set(selected, p.node.id)}>{p.node.id}</Button>
      </Row>
      {!s.historical && p.state !== 'unknown' && <Text size="sm">{t[p.state]} · {p.met}/{p.linked.length}</Text>}
      {!s.historical && !!p.waiting.length && <Text size="sm" tone="warning">{t.waiting} · {p.waiting.map(d => d.id).join(', ')}</Text>}
      {!!p.node.needs.length && <Text muted size="sm">{t.uses} · {p.node.needs.map(id =>
        model.nodes.find(n => n.id === id)![mode]).join(', ')}</Text>}
      {question && assignments(p)}
    </Box>
  }
  function block(c: typeof blocks[number]) {
    const targets = [...c.needs].map(k => byId.get(k)!)
    return <Box key={c.id} direction="row" align="center" gap="none">
      <Box width="48%" shrink minWidth={0} border="accent" background="card" radius="md">
        <List><ListItem key={'open-' + c.id} onPress={() => set(selected, c.id)}>
          <Stack gap="xs">
            <Box direction="row" align="center" gap="xs">
              <Box grow shrink minWidth={0}><Text weight="semibold">{title(c)}</Text></Box>
              <Text tone="accent">›</Text>
            </Box>
            <Text muted size="sm">{c.id}{owner.has(c.members[0]) && ' · ' + t.parts + ' ' + c.parts.length}</Text>
            {c.credit && <Text size="sm" tone={c.met === c.goals.size ? 'success' : 'neutral'}>
              {t.goalsMet} · {c.met}/{c.goals.size}</Text>}
            {!s.historical && !!c.waiting.size && <Text tone="warning" size="sm">{t.waiting} · {[...c.waiting].join(', ')}</Text>}
          </Stack>
        </ListItem></List>
      </Box>
      {!!targets.length && <Box grow shrink minWidth={0} gap="xs">
        {targets.slice(0, 3).map(other => <Box key={other.id} direction="row" align="center" gap="none">
          <Box width={14} height={2} background="accent" shrink={false} />
          <Text tone="accent">→</Text>
          <Box grow shrink minWidth={0} background="muted" radius="md">
            <List><ListItem key={'edge-' + c.id + '-' + other.id} onPress={() => set(selected, other.id)}>
              <Text weight="medium" size="sm">{title(other)}</Text>
            </ListItem></List>
          </Box>
        </Box>)}
        {targets.length > 3 && <Button size="sm" variant="ghost"
          onPress={() => set(selected, c.id)}>+{targets.length - 3}</Button>}
      </Box>}
    </Box>
  }
  function links(title: string, nodes: Node[], before = false) {
    if (!nodes.length) return null
    return <Stack gap="xs">
      <Text muted size="sm">{title}</Text>
      {nodes.map(n => <Row key={n.id} gap="xs" align="center" wrap>
        <Button size="sm" variant="outline" onPress={() => set(selected, n.id)}>
          {before ? part!.node.id + ' → ' + n.id : n.id + ' → ' + part!.node.id}
        </Button>
        <Text size="sm">{n[mode]}</Text>
      </Row>)}
    </Stack>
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
    <Heading level={2}>{t.components} · {blocks.length}</Heading>
    <Text muted size="sm">{t.date} {model.revision} · {date(reported)}{lage.roadmap && '   /   Roadmap ' + lage.roadmap.plan.revision + ' · ' + date(lage.roadmap.reported)}</Text>
    {s.historical && <Text tone="warning">{s.outdated ? t.outdated + ' · ' + model.roadmapRevision + ' → ' + (lage.roadmap?.plan.revision ?? 0) + '. ' : ''}{t.historical}</Text>}
    {s.unclear && <Text tone="warning">{t.unclear}</Text>}
    {!!missing.length && <Text tone="warning">{t.check} · {missing.join(', ')}</Text>}
    {!s.historical && !!s.mapped.size && <Text weight="semibold">{count} / {s.mapped.size} {t.count}</Text>}
    <Row gap="xs" wrap>
      {views.map(k => <Button key={k} size="sm" tone={mode === k ? 'accent' : 'neutral'}
        variant={mode === k ? 'solid' : 'outline'} onPress={() => set(view, k)}>{t[k]}</Button>)}
    </Row>
    <Select label={t.details} value={part?.node.id ?? group?.id ?? '-'} onChange={v => { overview(); set(selected, v) }}
      options={[{ value: '-', label: t.all }, ...(model.components ?? []).map(c => ({ value: c.id, label: c.name })),
        ...s.parts.map(({ node }) => ({ value: node.id, label: node.id + ' · ' + node[mode] }))]} />
    {(part || group || question) && <Row wrap gap="xs">
      <Button size="sm" variant="ghost" onPress={overview}>← {t.all}</Button>
      {part && group && <Button size="sm" variant="outline" tooltip={group.name} onPress={() => set(selected, group.id)}>{short(group.name)}</Button>}
      {(part || group) && question && <Button size="sm" variant="ghost" onPress={() => set(selected, '')}>{question.id}</Button>}
    </Row>}
    {part ? <Stack gap="sm">

      <Box background="card" border="accent" radius="md" padding="sm" gap="sm">
        <Heading level={2}>{part.node.id} · {part.node[mode]}</Heading>
        {status(part)}
        <Text>{t.requirement} · {part.node.requirement}</Text>
        <Text>{t.interface} · {part.node.interface}</Text>
      </Box>
      {links(t.needs, model.nodes.filter(n => part.node.needs.includes(n.id)), true)}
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
    </Stack> : group ? <Stack gap="xs">
      {blocks.some(c => c.needs.has(group.id)) && <Box align="center" gap="xs">
        {ports(blocks.filter(c => c.needs.has(group.id)))}
        <Text tone="accent">{t.users} ↓</Text>
      </Box>}
      <Box background="card" border="accent" padding="sm" radius="md" gap="sm">
        <Heading level={2}>{group.name}</Heading>
        <Text muted size="sm">{t.inside} · {group.parts.length}</Text>
        <Stack gap="sm">{group.parts.map(leaf)}</Stack>
      </Box>
      {!!group.needs.size && <Box align="center" gap="xs">
        <Text tone="accent">↓ {t.uses}</Text>
        {ports([...group.needs].map(k => byId.get(k)!))}
      </Box>}
    </Stack> : <Stack gap="sm">
      {question && <Stack gap="xs">
        <Heading level={3}>{t.affected} · {question.id}</Heading>
        {!s.questions.some(q => q.decision === question && q.changed) && <Text>{question.question}</Text>}
        {decision(question, t, s)}
      </Stack>}
      {!owner.size && <Text size="sm" muted>{t.flat}</Text>}
      {question ? <Stack gap="sm">{visible.map(leaf)}</Stack> : <Stack gap="sm">
        <Text muted size="sm">{t.dependencies}</Text>
        <Stack gap="sm">{items.slice(start, start + size).map(block)}</Stack>
        {items.length > size && <Row align="center" justify="between" wrap>
          <Button size="sm" variant="outline" disabled={!start} onPress={() => set(page, start - size)}>{t.back}</Button>
          <Text>{start + 1}–{Math.min(start + size, items.length)} / {items.length}</Text>
          <Button size="sm" variant="outline" disabled={start + size >= items.length} onPress={() => set(page, start + size)}>{t.more}</Button>
        </Row>}
      </Stack>}
    </Stack>}
  </Stack>
}
