// Claude Wrapped pop-up.
//
// - At the start of every session, copies new usage into the ledger in the
//   background (so December's Wrapped still has January after Claude Code
//   deletes old logs).
// - Right after install, and every year from December 3, builds that year's
//   Wrapped and pops it up: a notification, a toast and a pane with the
//   headline numbers, a button that plays the story, and a link that opens it
//   on a phone, where each slide shares to Instagram or saves to Photos.
// - A week before December 3 it books the notification with the app, so it
//   arrives on the day even when no session is open.
import type { EngineInterface, Register } from 'claude-code'

const PANE = 'wrapped'
const HOUR = 60 * 60 * 1000

type Summary = {
  year: number
  label: string
  totalPretty: string
  sessions: number
  activeDays: number
  activeHours: number
  cost: number
  topModel: string | null
  topTool: string | null
  longestStreak: number
  persona: string
  firstDate: string
  lastDate: string
  htmlPath: string
  fileUrl: string
  shareUrl: string
  empty?: boolean
}

type Current = { summary: Summary; mode: 'welcome' | 'yearly'; builtAt: number }

// December 3 onward shows this year's Wrapped; all of January still catches
// last year's for anyone who was away in December.
function dueYear(now: Date): number | null {
  if (now.getMonth() === 11 && now.getDate() >= 3) return now.getFullYear()
  if (now.getMonth() === 0) return now.getFullYear() - 1
  return null
}

let busy = false

function cli($: EngineInterface, args: string[]) {
  return $.process.run(['node', `${$.plugin.root}/bin/token-wrapped`, ...args], {
    timeoutMs: 600_000,
  })
}

async function build($: EngineInterface, year: number): Promise<Summary | null> {
  const ran = await cli($, ['--summary', '--year', String(year)])
  const line = ran.stdout.trim().split('\n').pop() ?? ''
  if (ran.exitCode !== 0 || !line.startsWith('{')) {
    $.ui.log(`token-wrapped: could not build ${year} (${(ran.stderr || line).slice(0, 200)})`)
    return null
  }
  const s = JSON.parse(line) as Summary
  return s.empty ? null : s
}

async function popUp($: EngineInterface, summary: Summary, mode: Current['mode']) {
  await $.store.set('current', { summary, mode, builtAt: await $.clock.now() } satisfies Current)
  const text =
    mode === 'yearly'
      ? `Here's your Claude Wrapped for the year ${summary.year} ✻ ${summary.totalPretty} tokens, ${summary.activeDays} days, and you are ${summary.persona}.`
      : `Claude Wrapped is set up. Here's your ${summary.year} so far: ${summary.totalPretty} tokens. Your full Wrapped arrives on December 3.`
  $.ui.toast(text, { timeoutMs: 12_000 })
  void $.ui.notify(text, { title: 'Claude Wrapped', key: `wrapped-${summary.year}` }).catch(() => {})
  const opened = await $.ui.open({ id: PANE, title: `Claude Wrapped ${summary.year}`, focus: true })
  if (opened.isPlaced) await $.store.set(mode === 'yearly' ? `shown-${summary.year}` : 'welcomed', true)
  else await $.store.set('pending', true)
}

// Everything the session start sets off, run off the start's own clock.
async function check($: EngineInterface) {
  if (busy) return
  busy = true
  try {
    const now = new Date(await $.clock.now())
    const year = dueYear(now)

    if (year !== null && !(await $.store.get(`shown-${year}`))) {
      const s = await build($, year)
      if (s) return await popUp($, s, 'yearly')
    }
    if (!(await $.store.get('welcomed'))) {
      const s = await build($, now.getFullYear())
      if (s) return await popUp($, s, year === now.getFullYear() ? 'yearly' : 'welcome')
      await $.store.set('welcomed', true) // no usage yet: nothing to show
      return
    }

    // Book December 3's notification once we are within a week of it.
    const dec3 = new Date(now.getFullYear(), 11, 3, 10, 0, 0).getTime()
    const until = dec3 - now.getTime()
    const booked = `booked-${now.getFullYear()}`
    if (until > 0 && until < 7 * 24 * HOUR && !(await $.store.get(booked))) {
      const sent = await $.ui
        .notify(`Here's your Claude Wrapped for the year ${now.getFullYear()} ✻ Open Claude Code to see it.`, {
          title: 'Claude Wrapped',
          key: `wrapped-${now.getFullYear()}`,
          at: dec3,
        })
        .catch(() => ({ isSent: false }))
      if (sent.isSent) await $.store.set(booked, true)
    }

    await cli($, ['--sync'])
  } catch (err) {
    $.ui.log(`token-wrapped: ${String(err).slice(0, 200)}`)
  } finally {
    busy = false
  }
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'wrapped-popup', description: 'Show your Claude Wrapped pop-up' })
    $.clock.after(1500, () => void check($))
    // A session left open over midnight on December 2 still gets its pop-up.
    $.clock.every(HOUR, () => void check($))
    return next(e)
  })

  // A phone or the desktop app joining later sees a pop-up that had nowhere to go.
  on('session.attach', async ($, e, next) => {
    const res = await next(e)
    const cur = (await $.store.get('current')) as Current | undefined
    if (cur && (await $.store.get('pending'))) {
      const opened = await $.ui.open({ id: PANE, title: `Claude Wrapped ${cur.summary.year}`, focus: true })
      if (opened.isPlaced) {
        await $.store.set('pending', false)
        await $.store.set(cur.mode === 'yearly' ? `shown-${cur.summary.year}` : 'welcomed', true)
      }
    }
    return res
  })

  on('command.run', { command: 'wrapped-popup' }, async $ => {
    const now = new Date(await $.clock.now())
    const year = dueYear(now) ?? now.getFullYear()
    const s = await build($, year)
    if (!s) return { text: `No Claude Code usage found for ${year} yet.` }
    await $.store.set('current', { summary: s, mode: 'yearly', builtAt: await $.clock.now() } satisfies Current)
    await $.ui.open({ id: PANE, title: `Claude Wrapped ${s.year}`, focus: true })
    return { text: `Your Claude Wrapped ${s.year} is open. The story is at ${s.htmlPath}` }
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text, Button, Link } = $.ui.resolve(e)
    const cur = (await $.store.get('current')) as Current | undefined
    if (!cur) return <Text dimColor>Building your Wrapped…</Text>
    const s = cur.summary
    const phone = e.surface === 'mobile'
    const play = () =>
      $.process.run(['node', `${$.plugin.root}/bin/token-wrapped`, '--show', s.htmlPath]).then(() => undefined)

    return (
      <Box flexDirection="column" gap={1} padding={1}>
        <Box flexDirection="column">
          <Text bold color="#d97757">
            ✻ Claude Wrapped {s.label}
          </Text>
          <Text bold>
            {cur.mode === 'yearly'
              ? `Here's your Claude Wrapped for the year ${s.year}.`
              : `Here's your ${s.year} so far. The full Wrapped arrives on December 3.`}
          </Text>
        </Box>
        <Box flexDirection="column">
          <Text>
            <Text bold>{s.totalPretty}</Text> tokens · <Text bold>{String(s.sessions)}</Text> sessions ·{' '}
            <Text bold>{String(s.activeDays)}</Text> active days
          </Text>
          <Text>
            Top model <Text bold>{s.topModel ?? '-'}</Text> · {String(s.activeHours)} hours together ·{' '}
            {String(s.longestStreak)}-day streak
          </Text>
          <Text>
            Your Claude personality: <Text bold color="#d97757">{s.persona}</Text>
          </Text>
        </Box>
        <Box flexDirection="column">
          {!phone && (
            <Button key="play" variant="primary" onPress={play}>
              Play my Wrapped
            </Button>
          )}
          <Link href={s.shareUrl}>
            {phone ? 'Open my Wrapped to share on Instagram or save to Photos' : 'Open on any device (phone: share to Instagram)'}
          </Link>
          <Button key="copy" dimColor onPress={press => $.ui.copy({ text: s.shareUrl, surface: press.surface }).then(() => undefined)}>
            Copy the link
          </Button>
          <Button key="close" role="dismiss" dimColor onPress={() => $.ui.close({ id: PANE })}>
            Close
          </Button>
        </Box>
        <Text dimColor>Every slide has a Share button. Your stats stay on your devices.</Text>
      </Box>
    )
  })
}
