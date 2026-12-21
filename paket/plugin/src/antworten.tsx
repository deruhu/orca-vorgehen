import { atom, read, set, plugin, Box, Button, Heading, List, ListItem, Stack, Text, Textarea } from 'orca'
import { absichtsfehler, type Lage, type Sprache, type Weiter } from './protokoll'
import type { ArchitectureState } from './architektur'

const de = {
  back: '← Offene Fragen', reason: 'Warum die Frage wichtig ist', recommend: 'Empfehlung', owner: 'Entscheidung bei',
  effects: 'Auswirkungen', affected: 'Betroffene Teile', direct: 'Wartet direkt', indirect: 'Wartet indirekt', independent: 'Von offenen Fragen unabhängig',
  unclear: 'Abhängigkeiten noch unklar. Die Leitung prüft die Zuordnung.', next: 'Nach deiner Antwort',
  reply: 'Deine Antwort', send: 'Antwort an die Leitung senden', sending: 'Wird gesendet …',
  scope: 'Nur für diese Frage im laufenden Projekt. Die Leitung prüft die Antwort. Das kann KI-Kontingent verbrauchen.',
  update: 'Der Stand fehlt oder ist veraltet. Bitte die Leitung um einen aktuellen Stand oder antworte im Gespräch.',
  invalid: 'Höchstens 10.000 Zeichen. Unzulässige Steuerzeichen entfernen.',
  queued: 'Im Postfach der Leitung. Die Frage bleibt bis zur Klärung offen.',
  delivered: 'An die Leitung zugestellt. Die Frage bleibt bis zur Klärung offen.',
  failed: 'Versand nicht bestätigt. Bitte zuerst im Leitungsgespräch prüfen.',
  changed: 'Nicht gesendet. Projekt, Frage und aktuellen Stand prüfen.',
  busy: 'Ein anderer Versand läuft. Bitte kurz warten.', shared: 'Außerdem abhängig von',
  missing: 'Aufträge ohne sichere Zuordnung'
}
const en: typeof de = {
  back: '← Open questions', reason: 'Why it matters', recommend: 'Recommendation', owner: 'Decision owner',
  effects: 'Impact', affected: 'Affected parts', direct: 'Waiting directly', indirect: 'Waiting indirectly', independent: 'Independent of open questions',
  unclear: 'Dependencies are unclear. The lead needs to check the mapping.', next: 'After your reply',
  reply: 'Your reply', send: 'Send reply to lead', sending: 'Sending …',
  scope: 'Only for this question in the current project. The lead will review your reply. This may use AI quota.',
  update: 'Missing or outdated snapshot. Ask the lead for an update or reply in the conversation.',
  invalid: 'Use at most 10,000 characters and remove unsupported control characters.',
  queued: 'In the lead’s inbox. The question stays open until resolved.',
  delivered: 'Delivered to the lead. The question stays open until resolved.',
  failed: 'Delivery unconfirmed. Check with the lead before trying again.',
  changed: 'Not sent. Check the project, question and current snapshot.',
  busy: 'Another message is being sent. Please wait.', shared: 'Also waiting for',
  missing: 'Assignments with uncertain dependencies'
}
type Question = NonNullable<Lage['fachfragen']>['offen'][number]
type Entry = { id: string; text: string; result?: Weiter['status'] | 'sending' }
const selected = atom('')
const drafts = atom<Entry[]>([])
let generation = 0

export function editingReply() {
  const id = read(selected)
  const status = read(drafts).find(e => e.id === id)?.result
  return !!id && status !== 'queued' && status !== 'delivered'
}

export function clearReplies() {
  generation++
  set(selected, '')
  set(drafts, [])
}

function store(entry: Entry) {
  set(drafts, [...read(drafts).filter(e => e.id !== entry.id), entry])
}

export function questionList(questions: Question[], lang: Sprache) {
  const t = lang === 'de' ? de : en
  return <List>{questions.map(q => {
    const status = read(drafts).find(e => e.id === q.id)?.result
    return <ListItem key={'question-' + q.id} onPress={() => set(selected, q.id)}>
      <Box direction="row" gap="sm" align="center">
        <Box grow shrink minWidth={0}>
          <Text weight="medium">{q.id + ' · ' + q.frage}</Text>
          {(status === 'queued' || status === 'delivered') && <Text muted size="sm">{t[status]}</Text>}
        </Box>
        <Text tone="accent">›</Text>
      </Box>
    </ListItem>
  })}</List>
}

export function questionDetail(d: Lage, s: ArchitectureState, stale: boolean, lang: Sprache, fokus: string, open: (id: string) => void) {
  const q = s.questions.find(q => q.id === read(selected))
  if (!q) return null
  const { id, frage } = q
  const t = lang === 'de' ? de : en
  const decision = !q.changed && !s.historical ? q.decision : undefined
  const entry: Entry = read(drafts).find(e => e.id === id) ?? { id, text: '' }
  const { text, result } = entry
  const token = generation
  const sent = result === 'queued' || result === 'delivered'
  const invalid = !!absichtsfehler(text)
  const blocked = stale || !d.antwortbezug
  const waiting = s.parts.filter(p => p.waiting.some(x => x.id === id))
  function impact(title: string, parts: typeof waiting) {
    if (!parts.length) return null
    return <Stack gap="xs">
      <Text weight="medium">{title}</Text>
      {parts.map(p => {
        const other = p.waiting.filter(x => x.id !== id).map(x => x.id)
        const jobs = p.node.tasks.map(k => s.tasks.get(k)?.titel).filter(Boolean)
        return <Stack key={p.node.id} gap="xs">
          <Text>{p.node.logic} · {p.node.function}</Text>
          {!!jobs.length && <Text muted size="sm">{jobs.join(', ')}</Text>}
          {!!other.length && <Text size="sm">{t.shared} · {other.join(', ')}</Text>}
        </Stack>
      })}
    </Stack>
  }
  async function send() {
    const current = read(drafts).find(e => e.id === id)
    if (generation !== token || read(selected) !== id || !current || current.text !== text ||
        (current.result && current.result !== 'busy') || blocked || !d.antwortbezug || !text.trim() || invalid) return
    store({ id, text, result: 'sending' })
    let status: Weiter['status'] = 'unknown'
    try {
      const r = await plugin.request('weiter.stand', { fokus, antwort: { id, frage, text, bezug: d.antwortbezug } }, { timeoutMs: 100000 })
      status = r.status
    } catch { /* No automatic retry after uncertain delivery. */ }
    if (token === generation) store({ id, text, result: status })
  }
  const independent = s.work.filter(w => w.status === 'independent' && !w.task.recheck)
  const unknown = s.work.filter(w => w.status === 'unknown' || w.task.recheck)
  return <Stack gap="sm">
    <Button variant="ghost" onPress={() => set(selected, '')}>{t.back}</Button>
    <Text muted size="sm">{d.projekt} · {id}</Text>
    <Heading level={2}>{frage}</Heading>
    {decision && <Box background="card" radius="md" border padding="sm" gap="xs">
      <Text weight="semibold">{t.recommend}</Text>
      <Text>{decision.recommendation}</Text>
      <Text>{t.reason} · {decision.reason}</Text>
      <Text muted size="sm">{t.owner} · {decision.owner}</Text>
    </Box>}
    <Heading level={3}>{t.effects}</Heading>
    {decision && impact(t.direct, waiting.filter(p => decision.blocks.includes(p.node.id)))}
    {decision && impact(t.indirect, waiting.filter(p => !decision.blocks.includes(p.node.id)))}
    {decision && !!waiting.length && <Button size="sm" variant="outline" onPress={() => {
      set(selected, '')
      open(id)
    }}>{t.affected + ' · ' + id}</Button>}
    {(!decision || s.unclear) && <Text tone="warning">{t.unclear}</Text>}
    {decision && !s.unclear && !!independent.length && <Text>{t.independent} · {independent.map(w => w.task.titel).join(', ')}</Text>}
    {!!unknown.length && <Text muted size="sm">{t.missing} · {unknown.map(w => w.task.titel).join(', ')}</Text>}
    {!stale && (decision?.next || d.fachfragen?.danach) && <Text weight="medium">{t.next} · {decision?.next ?? d.fachfragen?.danach}</Text>}
    {blocked && !sent && <Text tone="warning">{t.update}</Text>}
    {(!blocked || !!text) && <Stack gap="xs">
      <Textarea key={'reply-' + id} label={t.reply} rows={4} value={text}
        invalid={invalid} onChange={blocked || result && result !== 'busy' ? undefined : value => {
          const state = read(drafts).find(e => e.id === id)?.result
          if (generation === token && read(selected) === id && (!state || state === 'busy'))
            store({ id, text: value })
        }} />
      {invalid && <Text tone="warning">{t.invalid}</Text>}
      {!blocked && (!result || result === 'busy') && <Stack gap="xs">
        <Text muted size="sm">{t.scope}</Text>
        <Button disabled={!text.trim() || invalid} onPress={send}>{t.send}</Button>
      </Stack>}
      {result && <Text tone={sent ? 'success' : result === 'sending' ? 'neutral' : 'warning'}>
        {sent || result === 'busy' || result === 'sending' ? t[result] : result === 'unknown' || result === 'failed' ? t.failed : t.changed}
      </Text>}
    </Stack>}
  </Stack>
}
