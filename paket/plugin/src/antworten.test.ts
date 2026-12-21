import { assert, mockHost, mount, test } from 'orca/testing'
import * as panel from './panel'
import { fokus, library, results } from './panel.check.ts'
import type { Fachantwort, Lage } from './protokoll'

for (const locale of ['de', 'en']) {
  test('Question → impact → draft → return → reply to this question only · ' + locale, async () => {
    const de = locale === 'de'
    const bezug = 'a'.repeat(64)
    const lage = { ...library, antwortbezug: bezug }
    const replies: Fachantwort[] = []
    const host = mockHost({ results, requests: {
      'lage.lesen': { status: 'ok', fokus, lage },
      'weiter.stand': input => {
        assert.equal(input.fokus, fokus)
        replies.push(input.antwort!)
        return { status: 'queued', ref: '1'.repeat(24) }
      }
    } })
    const v = await mount(panel, { locale, host })
    try {
      const field = { label: de ? 'Deine Antwort' : 'Your reply' }
      const back = { text: de ? '← Offene Fragen' : '← Open questions' }
      const send = { text: de ? 'Antwort an die Leitung senden' : 'Send reply to lead' }
      const open = { testId: 'question-Q1' }
      await v.press(open)
      const content = JSON.stringify(v.tree())
      for (const word of ['Loan period?', '14 days', 'Librarian', 'Compute due date', 'Display due date',
        'Check returns', 'Q2', 'Set period', de ? 'Wartet indirekt' : 'Waiting indirectly'])
        assert.ok(content.includes(word), word)
      const text = '21 Tage 📚\nNur Bücher'
      await v.type(field, text)
      await v.press(back)
      assert.equal(replies.length, 0)
      await v.press({ testId: 'question-Q2' })
      assert.equal(v.valueOf(field), '')
      await v.press(back)
      await v.press(open)
      assert.equal(v.valueOf(field), text)
      await v.press(send)
      assert.deepEqual(replies, [{ id: 'Q1', frage: 'Loan period?', text, bezug }])
      assert.ok(!v.find(send))
      await v.press(back)
      assert.ok(v.find(open))
      assert.ok(JSON.stringify(v.tree()).includes(de ? 'Im Postfach' : 'inbox'))
      await v.emit('workspace.changed', { context: null })
      assert.ok(!JSON.stringify(v.tree()).includes('21 Tage'))
      assert.deepEqual(v.errors, [])
      assert.deepEqual(v.warnings, [])
    } finally { await v.unmount() }
  })
}
test('Stale or legacy questions can be read but cannot be sent', async () => {
  for (const lage of [library, { ...library, zeit: Date.now() - 901000, antwortbezug: 'a'.repeat(64) }] as Lage[]) {
    const v = await mount(panel, { locale: 'de', host: mockHost({ results, requests: { 'lage.lesen': { status: 'ok', fokus, lage } } }) })
    try {
      await v.press({ testId: 'question-Q1' })
      assert.ok(v.find({ text: 'Loan period?' }))
      assert.ok(!v.find({ type: 'Textarea' }))
      assert.deepEqual(v.errors, [])
    } finally { await v.unmount() }
  }
})
