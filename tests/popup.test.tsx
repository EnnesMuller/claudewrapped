import { expect, mock, test } from 'claude-code/testing'

const SUMMARY = {
  year: 2026, label: '2026', total: 21.8e9, totalPretty: '21.78B', output: 35e6, sessions: 123, activeDays: 97, activeHours: 338,
  cost: 8429.41, topModel: 'Opus 5.5', topTool: 'Bash', longestStreak: 16, persona: 'The Golden Hour Operator',
  firstDate: '2026-06-24', lastDate: '2026-12-03', htmlPath: '/home/me/claude-wrapped-2026.html',
  fileUrl: 'file:///home/me/claude-wrapped-2026.html', shareUrl: 'https://ennesmuller.github.io/claudewrapped/#d=abc',
}

const PANE = {
  plugin: 'claudewrapped',
  component: 'Pane',
  requestId: 'wrapped',
  props: { title: 'Claude Wrapped 2026', isFocused: true, bodyColumns: 80, placement: 'dock', scroll: { offset: 0, bodyRows: 30 }, view: {} },
} as const

// The engine beneath the plugin: records what the mod asks of it.
function engine(on: any, placed = true) {
  const seen = {
    runs: [] as string[][], opens: [] as { id: string; placement?: string }[], notes: [] as { text: string; at?: number }[], placed,
  }
  on('command.register', () => ({ value: { command: 'wrapped-popup' } }))
  on('process.run', (_: unknown, e: { argv: string[] }) => {
    seen.runs.push(e.argv)
    const y = e.argv[e.argv.indexOf('--year') + 1]
    const out = e.argv.includes('--summary') ? JSON.stringify({ ...SUMMARY, year: Number(y), label: y }) : '{"synced":true,"added":0}'
    return { value: { exitCode: 0, stdout: out + '\n', stderr: '' } }
  })
  on('ui.open', (_: unknown, e: { id: string; placement?: string }) => {
    seen.opens.push({ id: e.id, placement: e.placement })
    return { value: seen.placed ? { isPlaced: true } : { isPlaced: false, reason: 'no surface' } }
  })
  on('ui.notify', (_: unknown, e: { text: string; at?: number }) => { seen.notes.push({ text: e.text, at: e.at }); return { value: { isSent: true, channel: 'client' } } })
  on('ui.toast', () => ({ value: undefined }))
  on('ui.log', () => ({ value: undefined }))
  on('session.start', (_: unknown, e: { cwd: string }) => ({ cwd: e.cwd }))
  on('session.attach', (_: unknown, e: { clientId: string }) => ({ clientId: e.clientId }))
  return seen
}

const at = (y: number, m: number, d: number) => new Date(y, m, d, 9, 0).getTime()

test("on December 3 it pops up this year's Wrapped as a card, once", async ($, on) => {
  const clock = mock.clock(on, { now: at(2026, 11, 3) })
  mock.store(on, { welcomed: true, since: 2026 })
  const seen = engine(on)

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await clock.advance(2000)

  expect(seen.runs.some((a) => a.includes('--summary') && a.includes('2026'))).toBe(true)
  expect(seen.opens.map((o) => o.id)).toEqual(['wrapped'])
  expect(seen.notes[0]?.text).toContain("Here's your Claude Wrapped for the year 2026")

  // An hour later the same session does not pop it up again.
  await clock.advance(60 * 60 * 1000 + 10)
  expect(seen.opens.length).toBe(1)
})

test('a Wrapped missed in December pops up whenever Claude Code opens next, even months later', async ($, on) => {
  const clock = mock.clock(on, { now: at(2027, 4, 20) })
  mock.store(on, { welcomed: true, since: 2026 })
  const seen = engine(on)

  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await clock.advance(2000)

  expect(seen.runs.some((a) => a.includes('--summary') && a.includes('2026'))).toBe(true)
  expect(seen.opens.length).toBe(1)
  expect(seen.notes[0]?.text).toContain('for the year 2026')
})

test('with nowhere to draw, it waits and opens when the phone attaches', async ($, on) => {
  const clock = mock.clock(on, { now: at(2026, 11, 4) })
  mock.store(on, { welcomed: true, since: 2026 })
  const seen = engine(on, false)

  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: false })
  await clock.advance(2000)
  expect(seen.opens.length).toBe(1)
  const notified = seen.notes.length

  // The hourly check retries the open but does not notify again.
  await clock.advance(60 * 60 * 1000 + 10)
  expect(seen.notes.length).toBe(notified)

  seen.placed = true
  await $.session.attach({ surface: 'mobile', clientId: 'mobile:phone' })
  await clock.settle()
  const opensAfterAttach = seen.opens.length

  // Seen now: later checks leave it closed.
  await clock.advance(60 * 60 * 1000 + 10)
  expect(seen.opens.length).toBe(opensAfterAttach)
})

test('the card shows the numbers, drawn as a graphic where the surface can', async ($, on) => {
  mock.clock(on, { now: at(2026, 11, 3) })
  mock.store(on, { current: { summary: SUMMARY, mode: 'yearly', builtAt: 0 } })

  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    if (surface === 'desktop' || surface === 'mobile') {
      const svg = await ui.find({ type: 'Svg' })
      expect(String(svg?.props?.source)).toContain("Here&apos;s your Claude Wrapped for the year 2026")
      expect(String(svg?.props?.alt)).toContain('The Golden Hour Operator')
    } else {
      expect((await ui.find({ type: 'Text', text: /for the year 2026/ }))?.text).toContain("Here's your Claude Wrapped for the year 2026")
    }
    const play = await ui.find({ type: 'Button', key: 'play' })
    if (surface === 'mobile') {
      expect(play).toBeFalsy()
      expect((await ui.find({ type: 'Link' }))?.props?.href).toBe(SUMMARY.shareUrl)
    } else {
      expect(play).toBeTruthy()
      expect(await ui.find({ type: 'Button', key: 'copy' })).toBeTruthy()
    }
    await ui.unmount()
  }
})

test('outside the season, with last year seen, it only syncs the ledger', async ($, on) => {
  const clock = mock.clock(on, { now: at(2026, 6, 10) })
  mock.store(on, { welcomed: true, since: 2025, 'shown-2025': true })
  const seen = engine(on)

  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await clock.advance(2000)

  expect(seen.opens).toEqual([])
  expect(seen.runs.some((a) => a.includes('--sync'))).toBe(true)
})

test('a week before December 3 it books the notification for the day', async ($, on) => {
  const clock = mock.clock(on, { now: at(2026, 10, 28) })
  mock.store(on, { welcomed: true, since: 2026 })
  const seen = engine(on)

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await clock.advance(2000)

  expect(seen.opens).toEqual([])
  // The kit passes no host here, so the booked time (`at`) is not visible to a hook.
  expect(seen.notes[0]?.text).toContain('Open Claude Code to see it')
  await clock.advance(60 * 60 * 1000 + 10)
  expect(seen.notes.length).toBe(1)
})

test("right after install it shows the year so far, and never last year's", async ($, on) => {
  const clock = mock.clock(on, { now: at(2026, 6, 10) })
  mock.store(on, {})
  const seen = engine(on)

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await clock.advance(2000)

  expect(seen.opens.length).toBe(1)
  expect(seen.notes[0]?.text).toContain('so far')
  expect(seen.runs.some((a) => a.includes('--summary') && a.includes('2025'))).toBe(false)
})

test('installed in December, it pops up once and every later session stays quiet', async ($, on) => {
  const clock = mock.clock(on, { now: at(2026, 11, 3) })
  mock.store(on, {})
  const seen = engine(on)

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await clock.advance(2000)
  expect(seen.opens.length).toBe(1)
  expect(seen.notes.length).toBe(1)

  // New chats, phone attaching, and the hourly check over the next day.
  for (let i = 0; i < 3; i++) {
    await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
    await $.session.attach({ surface: 'mobile', clientId: `mobile:${i}` })
    await clock.advance(2000)
  }
  await clock.advance(24 * 60 * 60 * 1000)
  expect(seen.opens.length).toBe(1)
  expect(seen.notes.length).toBe(1)
})

test('a store from 1.3.0 that saw this year but never set welcomed stays quiet', async ($, on) => {
  const clock = mock.clock(on, { now: at(2026, 11, 4) })
  mock.store(on, { since: 2026, pending: false, 'shown-2026': true })
  const seen = engine(on)

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await clock.advance(2000)
  expect(seen.opens).toEqual([])
  expect(seen.notes).toEqual([])
  expect(seen.runs.some((a) => a.includes('--sync'))).toBe(true)
})

test('next December 3 it pops up the new year once', async ($, on) => {
  const clock = mock.clock(on, { now: at(2027, 11, 3) })
  mock.store(on, { welcomed: true, since: 2026, 'shown-2026': true })
  const seen = engine(on)

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await clock.advance(2000)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await clock.advance(2000)
  expect(seen.runs.some((a) => a.includes('--summary') && a.includes('2027'))).toBe(true)
  expect(seen.opens.length).toBe(1)
  expect(seen.notes[0]?.text).toContain('for the year 2027')
})

test('/wrapped-popup opens the card again after it was seen', async ($, on) => {
  mock.clock(on, { now: at(2026, 11, 5) })
  mock.store(on, { welcomed: true, since: 2026, 'shown-2026': true })
  const seen = engine(on)

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.session.attach({ surface: 'desktop', clientId: 'desktop:app' })
  await $.command.run({
    command: 'wrapped-popup', args: '', origin: { kind: 'composer' }, presentation: { isFullscreen: true, columns: 160 },
  } as Parameters<typeof $.command.run>[0])
  // It asks for the whole window (placement: 'full'); the test kit does not pass that ask on.
  expect(seen.opens.at(-1)?.id).toBe('wrapped')
})
