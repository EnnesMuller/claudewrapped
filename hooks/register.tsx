// Claude Wrapped pop-up.
//
// - At the start of every session, copies new usage into the ledger in the
//   background (so December's Wrapped still has January after Claude Code
//   deletes old logs).
// - Right after install, and every year from December 3, builds that year's
//   Wrapped and pops it up as a card: a notification, then a dialog with the
//   headline numbers, a button that plays the story, and a link that opens it
//   on a phone, where each slide shares to Instagram or saves to Photos.
// - A Wrapped nobody has seen yet stays ready: it pops up the next time any
//   Claude Code surface opens (desktop, terminal, IDE, or the phone attaching),
//   however long after December 3 that is, until the next year's replaces it.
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

// The Wrapped that is due: this year's from December 3, otherwise last year's.
export function dueYear(now: Date): number {
  return now.getMonth() === 11 && now.getDate() >= 3 ? now.getFullYear() : now.getFullYear() - 1
}

const shownKey = (c: Current) => (c.mode === 'yearly' ? `shown-${c.summary.year}` : 'welcomed')

// A stored card from an older build may point at another site: ignore it and rebuild.
const SHARE_PREFIX = 'https://ennesmuller.github.io/claudewrapped/'
const usable = (c: Current | undefined): c is Current => !!c && typeof c.summary?.shareUrl === 'string' && c.summary.shareUrl.startsWith(SHARE_PREFIX)

let busy = false

function cli($: EngineInterface, args: string[]) {
  return $.process.run(['node', `${$.plugin.root}/bin/claudewrapped`, ...args], {
    timeoutMs: 600_000,
  })
}

async function build($: EngineInterface, year: number): Promise<Summary | null> {
  const ran = await cli($, ['--summary', '--year', String(year)])
  const line = ran.stdout.trim().split('\n').pop() ?? ''
  if (ran.exitCode !== 0 || !line.startsWith('{')) {
    $.ui.log(`claudewrapped: could not build ${year} (${(ran.stderr || line).slice(0, 200)})`)
    return null
  }
  const s = JSON.parse(line) as Summary
  return s.empty ? null : s
}

function headline(c: Current) {
  const s = c.summary
  return c.mode === 'yearly'
    ? `Here's your Claude Wrapped for the year ${s.year}`
    : `Here's your ${s.year} with Claude so far`
}

// Open the card if one is waiting. Marked seen only once a surface drew it.
async function showPending($: EngineInterface, full = false) {
  const stored = (await $.store.get('current')) as Current | undefined
  const cur = usable(stored) ? stored : undefined
  if (!cur || !(await $.store.get('pending'))) return false
  const opened = await $.ui.open({
    id: PANE,
    title: `Claude Wrapped ${cur.summary.year}`,
    focus: true,
    closeOnEscape: true,
    holdToasts: true,
    rows: 26,
    ...(full ? { placement: 'full' as const } : {}),
  })
  if (!opened.isPlaced) return false
  await $.store.set('pending', false)
  await $.store.set(shownKey(cur), true)
  return true
}

async function popUp($: EngineInterface, summary: Summary, mode: Current['mode']) {
  const cur: Current = { summary, mode, builtAt: await $.clock.now() }
  await $.store.set('current', cur)
  await $.store.set('pending', true)
  const text =
    mode === 'yearly'
      ? `${headline(cur)} ✻ ${summary.totalPretty} tokens, ${summary.activeDays} days, and you are ${summary.persona}.`
      : `${headline(cur)}: ${summary.totalPretty} tokens. Your full Wrapped arrives on December 3.`
  void $.ui.notify(text, { title: 'Claude Wrapped', key: `wrapped-${summary.year}` }).catch(() => {})
  await showPending($)
}

// Everything a session start sets off, run off the start's own clock.
async function check($: EngineInterface) {
  if (busy) return
  busy = true
  try {
    // A card that had nowhere to draw yet goes first.
    if (await $.store.get('pending')) {
      if (usable((await $.store.get('current')) as Current | undefined)) {
        await showPending($)
        return
      }
      // A card left by another build is never shown: drop it and go on, so the sync below still runs.
      await $.store.set('pending', false)
    }
    const now = new Date(await $.clock.now())
    const year = now.getFullYear()

    if (!(await $.store.get('welcomed'))) {
      // First run after install: count Wrappeds from this year, and mark it at
      // once so later sessions never take this path again.
      await $.store.set('welcomed', true)
      if ((await $.store.get('since')) === undefined) await $.store.set('since', year)
      // Outside December, show the year so far. In December, the yearly check
      // below shows this year's Wrapped, once.
      if (dueYear(now) !== year) {
        const s = await build($, year)
        if (s) return await popUp($, s, 'welcome')
      }
    }

    // The latest December 3 that has passed, if its Wrapped was never seen.
    // Each year's pops up once: seen, it stays closed until next December 3.
    const due = dueYear(now)
    const since = ((await $.store.get('since')) as number | undefined) ?? due
    if (due >= since && !(await $.store.get(`shown-${due}`))) {
      const s = await build($, due)
      if (s) return await popUp($, s, 'yearly')
    }

    // Book December 3's notification once we are within a week of it, unless
    // this year's Wrapped was already seen.
    const dec3 = new Date(year, 11, 3, 10, 0, 0).getTime()
    const until = dec3 - now.getTime()
    const booked = `booked-${year}`
    if (
      until > 0 && until < 7 * 24 * HOUR &&
      !(await $.store.get(booked)) && !(await $.store.get(`shown-${year}`))
    ) {
      const sent = await $.ui
        .notify(`Here's your Claude Wrapped for the year ${year} ✻ Open Claude Code to see it.`, {
          title: 'Claude Wrapped',
          key: `wrapped-${year}`,
          at: dec3,
        })
        .catch(() => ({ isSent: false }))
      if (sent.isSent) await $.store.set(booked, true)
    }

    await cli($, ['--sync'])
  } catch (err) {
    $.ui.log(`claudewrapped: ${String(err).slice(0, 200)}`)
  } finally {
    busy = false
  }
}

// ---------------------------------------------------------------------------
// The card's hero: a small share-card in Claude's colors, drawn as SVG on the
// surfaces that draw SVG (desktop and phone). The terminal gets text.
// ---------------------------------------------------------------------------
const xml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c] as string)

function sparkSvg(cx: number, cy: number, r: number, fill: string, opacity = 1) {
  const w = r * 0.23, h = r * 0.83, y = -r
  const rays = Array.from({ length: 12 }, (_, i) =>
    `<rect x="${-w / 2}" y="${y}" width="${w}" height="${h}" rx="${w / 2}" transform="rotate(${i * 30})"/>`).join('')
  return `<g transform="translate(${cx} ${cy})" fill="${fill}" opacity="${opacity}">${rays}</g>`
}

export function heroSvg(c: Current) {
  const s = c.summary
  const serif = `'Tiempos Headline','Copernicus','Iowan Old Style','Palatino Linotype',Palatino,Georgia,serif`
  const sans = `'Styrene A',ui-sans-serif,system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif`
  const stats: [string, string][] = [
    ['TOP MODEL', s.topModel ?? '-'],
    ['HOURS', String(s.activeHours)],
    ['ACTIVE DAYS', String(s.activeDays)],
    ['STREAK', `${s.longestStreak} days`],
  ]
  const statCells = stats.map(([k, v], i) => {
    const x = 32 + i * 134
    return `<text x="${x}" y="292" font-family="${sans}" font-size="10" font-weight="700" letter-spacing="1.2" fill="#b0aea5">${k}</text>` +
      `<text x="${x}" y="318" font-family="${serif}" font-size="22" fill="#faf9f5">${xml(v)}</text>`
  }).join('')
  const sub = c.mode === 'yearly' ? 'tokens with Claude this year' : 'tokens with Claude so far this year'
  return `<svg xmlns="http://www.w3.org/2000/svg" width="560" height="380" viewBox="0 0 560 380">
<defs>
  <linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e88a66"/><stop offset=".55" stop-color="#d97757"/><stop offset="1" stop-color="#c6613f"/></linearGradient>
  <clipPath id="c"><rect width="560" height="380" rx="18"/></clipPath>
</defs>
<g clip-path="url(#c)">
  <rect width="560" height="380" fill="url(#g)"/>
  ${sparkSvg(478, 170, 74, '#141413', 0.92)}
  <circle cx="20" cy="250" r="90" fill="#d4a27f" opacity=".35"/>
  <text x="32" y="44" font-family="${sans}" font-size="12" font-weight="700" letter-spacing="1.8" fill="#141413">CLAUDE WRAPPED · ${xml(s.label)}</text>
  <text x="32" y="84" font-family="${serif}" font-size="22" fill="#141413">${xml(headline(c))}</text>
  <text x="30" y="170" font-family="${serif}" font-size="84" letter-spacing="-2" fill="#141413">${xml(s.totalPretty)}</text>
  <text x="32" y="202" font-family="${serif}" font-size="20" font-style="italic" fill="#141413">${xml(sub)}</text>
  <rect y="250" width="560" height="130" fill="#141413"/>
  ${statCells}
  ${sparkSvg(42, 352, 11, '#d97757')}
  <text x="62" y="357" font-family="${serif}" font-size="16" fill="#faf9f5">${xml(s.persona)}</text>
</g>
</svg>`
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'wrapped-popup', description: 'Show your Claude Wrapped pop-up' })
    $.clock.after(1500, () => void check($))
    // A session left open over midnight on December 2 still gets its pop-up.
    $.clock.every(HOUR, () => void check($))
    return next(e)
  })

  // The phone or the desktop app joining later sees a card that had nowhere to go.
  on('session.attach', async ($, e, next) => {
    const res = await next(e)
    await showPending($)
    return res
  })

  on('command.run', { command: 'wrapped-popup' }, async $ => {
    const now = new Date(await $.clock.now())
    let cur = (await $.store.get('current')) as Current | undefined
    if (!usable(cur)) cur = undefined
    const want = dueYear(now) === now.getFullYear() || !cur ? now.getFullYear() : cur.summary.year
    if (!cur || cur.summary.year !== want || now.getTime() - cur.builtAt > HOUR) {
      const s = await build($, want)
      if (!s) return { text: `No Claude Code usage found for ${want} yet.` }
      cur = { summary: s, mode: dueYear(now) === want ? 'yearly' : 'welcome', builtAt: now.getTime() }
      await $.store.set('current', cur)
    }
    await $.store.set('pending', true)
    // Asked for, so it may take the whole window: the card sits in its middle.
    await showPending($, true)
    return { text: `Your Claude Wrapped ${cur.summary.year} is open. The story is at ${cur.summary.htmlPath}` }
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text, Button, Link } = $.ui.resolve(e)
    const stored = (await $.store.get('current')) as Current | undefined
    const cur = usable(stored) ? stored : undefined
    if (!cur) return <Text dimColor>Building your Wrapped…</Text>
    const s = cur.summary
    const phone = e.surface === 'mobile'
    const graphic = e.surface === 'desktop' || e.surface === 'mobile'
    const Svg = graphic ? ($.ui.resolve(e) as unknown as { Svg: (p: { source: string; alt: string }) => unknown }).Svg : null
    const play = () =>
      $.process.run(['node', `${$.plugin.root}/bin/claudewrapped`, '--show', s.htmlPath]).then(() => undefined)
    const copy = (press: { surface: Parameters<typeof $.ui.copy>[0]['surface'] }) =>
      $.ui.copy({ text: s.shareUrl, surface: press.surface }).then(() => undefined)
    const close = () => $.ui.close({ id: PANE })
    const alt = `${headline(cur)}: ${s.totalPretty} tokens, top model ${s.topModel ?? '-'}, ${s.activeHours} hours, ${s.activeDays} active days, ${s.longestStreak}-day streak. Your Claude personality: ${s.persona}.`

    return (
      <Box flexDirection="column" flexGrow={1} alignItems="center" justifyContent="center" padding={1}>
        <Box
          flexDirection="column"
          gap={1}
          padding={graphic ? 0 : 1}
          borderStyle={graphic ? undefined : 'round'}
          borderColor="#d97757"
          width={graphic ? undefined : 64}
        >
          {Svg ? (
            // @ts-expect-error Svg comes from the desktop and mobile tables only
            <Svg source={heroSvg(cur)} alt={alt} />
          ) : (
            <Box flexDirection="column">
              <Text bold color="#d97757">
                ✻ CLAUDE WRAPPED {s.label}
              </Text>
              <Text bold>{headline(cur)}</Text>
              <Text> </Text>
              <Text>
                <Text bold color="#d97757">{s.totalPretty}</Text> tokens with Claude
              </Text>
              <Text>
                {s.topModel ?? '-'} · {String(s.activeHours)} hours · {String(s.activeDays)} days · {String(s.longestStreak)}-day streak
              </Text>
              <Text>
                You are <Text bold color="#d97757">{s.persona}</Text>
              </Text>
            </Box>
          )}
          {cur.mode === 'welcome' && <Text dimColor>Your full Wrapped arrives on December 3.</Text>}
          <Box flexDirection="row" gap={1} flexWrap="wrap" justifyContent="center">
            {!phone && (
              <Button key="play" variant="primary" onPress={play}>
                Play my Wrapped
              </Button>
            )}
            {phone ? (
              <Link href={s.shareUrl}>Open and share to Instagram</Link>
            ) : (
              <Button key="copy" variant="secondary" onPress={copy}>
                Copy link for my phone
              </Button>
            )}
            <Button key="close" role="dismiss" variant="secondary" onPress={close}>
              Later
            </Button>
          </Box>
          <Text dimColor>
            {phone
              ? 'Each slide has a Share button: pick Instagram, or Save Image for your gallery.'
              : 'On your phone every slide shares to Instagram or saves to Photos. Your stats stay on your devices.'}
          </Text>
        </Box>
      </Box>
    )
  })
}
