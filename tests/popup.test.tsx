import { expect, mock, test } from 'claude-code/testing'

const SUMMARY = {
  year: 2026, label: '2026', total: 21.8e9, totalPretty: '21.78B', output: 35e6, sessions: 123, activeDays: 97, activeHours: 338,
  cost: 8429.41, topModel: 'Opus 5.5', topTool: 'Bash', longestStreak: 16, persona: 'The Golden Hour Operator',
  firstDate: '2026-06-24', lastDate: '2026-12-03', htmlPath: '/home/me/claude-wrapped-2026.html',
  fileUrl: 'file:///home/me/claude-wrapped-2026.html', shareUrl: 'https://aethernode42.github.io/token-wrapped/#d=abc',
}

const PANE = {
  plugin: 'token-wrapped',
  component: 'Pane',
  requestId: 'wrapped',
  props: { title: 'Claude Wrapped 2026', isFocused: true, bodyColumns: 60, placement: 'dock', scroll: { offset: 0, bodyRows: 30 }, view: {} },
} as const

// The engine beneath the plugin: records what the mod asks of it.
function engine(on: any, placed = true) {
  const seen = { runs: [] as string[][], opens: [] as string[], toasts: [] as string[], notes: [] as { text: string; at?: number }[] }
  on('command.register', () => ({ value: { command: 'wrapped-popup' } }))
  on('process.run', (_: unknown, e: { argv: string[] }) => {
    seen.runs.push(e.argv)
    const out = e.argv.includes('--summary') ? JSON.stringify(SUMMARY) : '{"synced":true,"added":0}'
    return { value: { exitCode: 0, stdout: out + '\n', stderr: '' } }
  })
  on('ui.open', (_: unknown, e: { id: string }) => { seen.opens.push(e.id); return { value: placed ? { isPlaced: true } : { isPlaced: false, reason: 'narrow' } } })
  on('ui.toast', (_: unknown, e: { text: string }) => { seen.toasts.push(e.text); return { value: undefined } })
  on('ui.notify', (_: unknown, e: { text: string; at?: number }) => { seen.notes.push({ text: e.text, at: e.at }); return { value: { isSent: true, channel: 'client' } } })
  on('ui.log', () => ({ value: undefined }))
  on('session.start', (_: unknown, e: { cwd: string }) => ({ cwd: e.cwd }))
  return seen
}

test('on December 3 it pops up this year\'s Wrapped, once', async ($, on) => {
  const clock = mock.clock(on, { now: new Date(2026, 11, 3, 9, 0).getTime() })
  mock.store(on, { welcomed: true })
  const seen = engine(on)

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await clock.advance(2000)

  expect(seen.runs.some((a) => a.includes('--summary') && a.includes('2026'))).toBe(true)
  expect(seen.opens).toEqual(['wrapped'])
  expect(seen.toasts[0]).toContain("Here's your Claude Wrapped for the year 2026")
  expect(seen.notes[0]?.text).toContain("Here's your Claude Wrapped for the year 2026")

  // An hour later the same session does not pop it up again.
  await clock.advance(60 * 60 * 1000 + 10)
  expect(seen.opens.length).toBe(1)
})

test('the pane shows the numbers, and phones get the share link first', async ($, on) => {
  mock.clock(on, { now: new Date(2026, 11, 3, 9, 0).getTime() })
  mock.store(on, { current: { summary: SUMMARY, mode: 'yearly', builtAt: 0 } })

  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    expect((await ui.find({ type: 'Text', text: /for the year 2026/ }))?.text).toContain("Here's your Claude Wrapped for the year 2026.")
    expect(await ui.find({ type: 'Text', text: /Golden Hour Operator/ })).toBeTruthy()
    const link = await ui.find({ type: 'Link' })
    expect(link?.props?.href).toBe(SUMMARY.shareUrl)
    const play = await ui.find({ type: 'Button', key: 'play' })
    if (surface === 'mobile') expect(play).toBeFalsy()
    else expect(play).toBeTruthy()
    await ui.unmount()
  }
})

test('outside the season it only syncs the ledger', async ($, on) => {
  const clock = mock.clock(on, { now: new Date(2026, 6, 10, 9, 0).getTime() })
  mock.store(on, { welcomed: true })
  const seen = engine(on)

  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await clock.advance(2000)

  expect(seen.opens).toEqual([])
  expect(seen.runs.some((a) => a.includes('--sync'))).toBe(true)
})

test('a week before December 3 it books the notification for the day', async ($, on) => {
  const clock = mock.clock(on, { now: new Date(2026, 10, 28, 9, 0).getTime() })
  mock.store(on, { welcomed: true })
  const seen = engine(on)

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await clock.advance(2000)

  expect(seen.opens).toEqual([])
  expect(seen.notes[0]?.text).toContain("Here's your Claude Wrapped for the year 2026")

  // Booked once: a later check does not book it again.
  await clock.advance(60 * 60 * 1000 + 10)
  expect(seen.notes.length).toBe(1)
})

test('right after install it shows the year so far', async ($, on) => {
  const clock = mock.clock(on, { now: new Date(2026, 6, 10, 9, 0).getTime() })
  mock.store(on, {})
  const seen = engine(on)

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await clock.advance(2000)

  expect(seen.opens).toEqual(['wrapped'])
  expect(seen.toasts[0]).toContain('so far')
})
