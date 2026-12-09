# Claude Wrapped: Spotify Wrapped, but for Claude

**Your year with Claude Code, wrapped.** A Spotify-Wrapped-style story of every token you and Claude traded: total tokens, your top models, projects and tools, your busiest day, longest streak, what it would have cost at API prices, and your Claude personality.

<p align="center"><b><a href="https://ennesmuller.github.io/claudewrapped/">See the live demo →</a></b> (sample data) · <a href="https://ennesmuller.github.io/claudewrapped/about/">Guide and FAQ</a></p>

<p align="center"><img src="assets/wrapped-preview.png" alt="Five slides of Claude Wrapped made from demo data: the title, total tokens, top model, peak hour and Claude personality" width="100%"></p>

```bash
npx -y github:EnnesMuller/claudewrapped#v2.0.0
```

It reads the session logs Claude Code already keeps on your machine, so there is nothing to sign into and nothing is uploaded. Install it as a plugin and it pops up by itself: right away with your year so far, and then **every year on December 3** with *"Here's your Claude Wrapped for the year 2026"*. Every slide can be shared straight to Instagram or saved to your photos.

## Get your Wrapped

You need [Node.js](https://nodejs.org) 18 or newer and some Claude Code history.

### Option 1: one command

```bash
npx -y github:EnnesMuller/claudewrapped#v2.0.0
```

Your Wrapped opens in the browser and is saved as `~/claude-wrapped-<year>.html`.

### Option 2: as a Claude Code plugin

Inside Claude Code (terminal, desktop app or IDE), add the marketplace and install the plugin:

```
/plugin marketplace add EnnesMuller/claudewrapped
/plugin install claudewrapped@claudewrapped
```

That's it. Your Wrapped pops up in Claude Code right away (your year so far), and again every December 3 with the full year: a notification, then a card in Claude's colors with your numbers, a **Play my Wrapped** button and a link for your phone.

You can also make one any time:

```
/claudewrapped:wrapped
```

You can pass the same options as the CLI, for example `/claudewrapped:wrapped --all --private`. `/wrapped-popup` brings the card back, filling the window.

## Options

| Option | What it does |
| --- | --- |
| `2025` or `--year 2025` | Wrap a specific year (default: this year) |
| `--all` | Use your whole history |
| `--name "Ada"` | Put your name on the intro and share card |
| `--private` | Replace project names with "Project A", "Project B"… (good before posting) |
| `--out path.html` | Choose where the HTML is written |
| `--dir path` | Scan another Claude config folder (repeatable) |
| `--no-open` | Don't open the browser |
| `--json` | Print the raw stats as JSON |
| `--sync` | Only copy new usage into the ledger |
| `--summary` | Build quietly and print a short JSON summary (used by the plugin) |
| `--no-ledger` | Read the logs directly, without the ledger |

Controls in the story: tap or press **→** to skip ahead, **←** to go back, hold to pause, **P** to pause, **S** to share the current slide.

## Share it

Every slide is drawn as a 1080×1920 image, the size of an Instagram or TikTok story.

**Posting yours?** Tag it **#ClaudeWrapped** so others can find it. Make it with `--private` first if you'd rather keep your project names to yourself.

- **On your phone:** tap **Share** at the top of any slide and pick Instagram, or Save Image to put it in your gallery. On the last slide, **Download this card** and **Download all slides** save the images. To get your Wrapped onto your phone, use the link the pop-up and the CLI give you (it starts with `https://ennesmuller.github.io/claudewrapped/#d=`; it holds no project names or folder paths), or tap it in the pop-up in the Claude mobile app.
- **On a computer** (Claude desktop app, browser, terminal): **Save** downloads the slide as a PNG; **Download all slides** saves the set.

The link carries your numbers, compressed, after the `#`: totals, models, tools, hours and dates. It never carries project names or folder paths. Browsers never send that part to a server, so the page reads it on your device and nothing is stored anywhere. Anyone you give the link to can see those numbers, so share it only with people you trust.

## Every December 3

The plugin keeps a small ledger of your usage in `~/.claude/claudewrapped/` (see "What the ledger stores" below; never your prompts or code). Claude Code deletes old session logs after 30 days, so without it a December Wrapped would only see one month. The ledger is topped up in the background each time a session starts and takes well under a second once it is built.

From December 3 the next session pops up that year's Wrapped. If a session is already open it shows within the hour, and a week before the day the plugin books a notification with the Claude app so it reaches you on the 3rd. Missed it? It waits: the card pops up the next time you open Claude Code anywhere (desktop app, terminal, IDE, or the Claude app on your phone connected to a session), however long after December 3 that is.

Without the plugin, run `npx -y github:EnnesMuller/claudewrapped#v2.0.0 --sync` now and then (or keep `cleanupPeriodDays` high) to keep the year complete. `CLAUDEWRAPPED_HOME` moves the ledger, and `--no-ledger` reads the logs directly.

## What's in it

1. Total tokens, with a "how long to read it aloud" comparison
2. Where the tokens went: cache reads, cache writes, output, fresh input
3. How much Claude wrote for you, in novels, and how many words you sent
4. Hours together and a year-long activity heatmap
5. Longest streak, biggest day and your marathon session
6. Your #1 model and the full model lineup
7. Your top projects
8. Your most-played tools
9. Prime time: a 24-hour clock of when you work and your busiest weekday
10. What your usage would cost at API list prices, and how much prompt caching saved
11. Your Claude personality, like *The Night Owl Builder* or *The Golden Hour Operator*
12. A summary card, plus Share and Download buttons for every slide

## How it works

Claude Code writes every session to `~/.claude/projects/<project>/<session>.jsonl` (and `~/.config/claude/projects` on some Linux setups, or wherever `CLAUDE_CONFIG_DIR` points). Each assistant reply carries a `usage` block with input, output, cache-write and cache-read token counts plus the model name.

`claudewrapped` streams those files, removes the duplicate entries that resumed sessions copy over, and adds everything up. Subagent sessions count toward your tokens and tools. Active time is the time between replies within a session, with any gap longer than 10 minutes capped, so a session left open overnight doesn't count as eight hours of work.

Costs use Anthropic's public per-token prices for each model, including the cache write and cache read rates. If you're on a Pro or Max plan you didn't pay this; think of it as the value of what you used.

**Privacy:** the script only reads files on your computer and makes no network requests. The HTML it writes has your stats baked in and loads nothing from the internet. Project folder names appear in that local HTML file, so use `--private` before sharing it or screenshots. The phone link never includes project names.

## What the ledger stores

Each ledger line is one JSON record, and the format version is 2. These are all the fields.

- Reply line: `k` (the letter r), `id` (the message id and request id from the log), `ts` (time), `m` (model name), `i`, `o`, `w5`, `w1`, `c` (the five token counts), `s` (the first 12 hex characters of the SHA-256 hash of the session id), `d` (the last folder name of the project, never the full path), `x` (1 for sub-agent work) and `v` (the format version).
- Tool line: `k` (the letter t), `id` (the tool call id from the log), `ts` and `n` (the tool name).
- Prompt line: `k` (the letter p), `id` (the prompt id from the log, or a session hash plus the time when the log has none), `ts` and `w` (the word count).

The ledger folder also holds `state.json`. It has the format version, the time of the last sync and, for each log file, a SHA-256 hash of the log's path (not the path), the file size, its modified time and how far it was read. Nothing else is kept: no prompt text, no code, no full paths, no raw session ids. The session hash is only used to group replies into sessions. A ledger from an older version is rewritten to this format the first time you run this version.

## What this fork changes

This fork is version 2.0.0. Compared with the original it does the following:

1. It is rebranded to EnnesMuller. The package is marked private so it can never be published to npm by mistake. Install it from GitHub with the lines above.
2. It removes the original author's Google verification file, IndexNow key file and Google verification meta tag.
3. It keeps the MIT license with the original copyright line and adds this fork's line.
4. The phone link now points to this fork's page and never carries project names or folder paths. The shared page skips the projects slide and the project name in the marathon session. The plugin card therefore copies and shows a link with no project names.
5. On Windows it opens the HTML with the full path to `cmd.exe` in the system folder, and on macOS with `/usr/bin/open`, so a program in the current folder cannot take their place. It also passes `/d` to `cmd.exe`, and it does not open a file whose path holds a `"` or `%` character.
6. The ledger keeps only the last folder name and a short hash of each session id, and the sync state is keyed by a hash of each log path. A ledger from the old format is rewritten on first run.
7. The plugin never shows or shares a stored card whose link points to another site. A session start drops such a card and goes on with its sync, and the `/wrapped-popup` command builds a new one. The `/claudewrapped:wrapped` command runs only the plugin's own copy with `node`, and no longer allows `npx` or falls back to a package from npm.
8. It removes the original demo images (`og.png`, `demo.gif`, `preview.png`) because they showed other people's addresses. The preview at the top of this README is new, made from this fork's demo data. The site has no social preview image for now. Every `npx` line is pinned to the `v2.0.0` tag.

## Notes

- The ledger starts the day you first run it, so for this year it can only go back as far as your oldest log. Raising `cleanupPeriodDays` in `~/.claude/settings.json` (for example to `400`) keeps more logs as a backup.
- Only Claude Code usage is counted. Chats on claude.ai and the Claude mobile apps don't leave local logs, so they can't be included.
- Large histories are fine: about 7 GB of logs takes roughly 15 seconds.

## Contributing

Ideas for new slides, better personalities or fixes are welcome. There are no dependencies:

- `bin/claudewrapped`: reads the logs, keeps the ledger and computes the stats
- `docs/index.html`: the story page and its image export (also the live demo, with sample data when no stats are injected)
- `hooks/register.tsx`: the plugin's pop-up (a Claude Code mod), tested in `tests/` with `claude plugin test .`

Open `docs/index.html?slide=5&still` to jump to a slide and freeze it while you design, or `?png=5` to see exactly the image it shares.

## License

Based on [musfaa/claudewrapped](https://github.com/musfaa/claudewrapped) (MIT). Claude Wrapped (claudewrapped) is an unofficial fan project and is not affiliated with or endorsed by Anthropic. Claude is a trademark of Anthropic.
