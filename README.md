# Claude Wrapped (token-wrapped)

**Your year with Claude Code, wrapped.** A Spotify-Wrapped-style story of every token you and Claude traded: total tokens, your top models, projects and tools, your busiest day, longest streak, what it would have cost at API prices, and your Claude personality.

![Claude Wrapped preview](assets/preview.png)

**[See the live demo →](https://aethernode42.github.io/token-wrapped/)** (sample data)

It reads the session logs Claude Code already keeps on your machine, so there is nothing to sign into and nothing is uploaded. The result is a single HTML file you can open, tap through, and save as a shareable image.

## Get your Wrapped

You need [Node.js](https://nodejs.org) 18 or newer and some Claude Code history.

### Option 1: one command

```bash
npx -y github:aethernode42/token-wrapped
```

Your Wrapped opens in the browser and is saved as `~/claude-wrapped-<year>.html`.

### Option 2: as a Claude Code plugin

Inside Claude Code (terminal, desktop app or IDE), add the marketplace and install the plugin:

```
/plugin marketplace add aethernode42/token-wrapped
/plugin install token-wrapped@token-wrapped
```

Then just run:

```
/token-wrapped:wrapped
```

You can pass the same options as the CLI, for example `/token-wrapped:wrapped --all --private`.

### Option 3: install the CLI globally

```bash
npm install -g github:aethernode42/token-wrapped
token-wrapped
```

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

Controls in the story: tap or press **→** to skip ahead, **←** to go back, hold to pause, **P** to pause. The last slide has a **Download image** button that saves a 1080×1920 share card.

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
12. A share card you can download

## How it works

Claude Code writes every session to `~/.claude/projects/<project>/<session>.jsonl` (and `~/.config/claude/projects` on some Linux setups, or wherever `CLAUDE_CONFIG_DIR` points). Each assistant reply carries a `usage` block with input, output, cache-write and cache-read token counts plus the model name.

`token-wrapped` streams those files, removes the duplicate entries that resumed sessions copy over, and adds everything up. Subagent sessions count toward your tokens and tools. Active time is the time between replies within a session, with any gap longer than 10 minutes capped, so a session left open overnight doesn't count as eight hours of work.

Costs use Anthropic's public per-token prices for each model, including the cache write and cache read rates. If you're on a Pro or Max plan you didn't pay this; think of it as the value of what you used.

**Privacy:** the script only reads files on your computer and makes no network requests. The HTML it writes has your stats baked in and loads nothing from the internet. Project folder names appear in the story, so use `--private` before sharing screenshots. The share card never includes project names.

## Notes

- Claude Code deletes session logs older than 30 days by default. To keep a full year of history, raise `cleanupPeriodDays` in `~/.claude/settings.json` (for example to `400`).
- Only Claude Code usage is counted. Chats on claude.ai and the Claude mobile apps don't leave local logs, so they can't be included.
- Large histories are fine: about 7 GB of logs takes roughly 15 seconds.

## Contributing

Ideas for new slides, better personalities or fixes are welcome. The whole project is two files with no dependencies:

- `bin/token-wrapped`: reads the logs and computes the stats
- `docs/index.html`: the story page (it also serves as the live demo, using sample data when no stats are injected)

Open `docs/index.html?slide=5&still` to jump to a slide and freeze it while you design.

## License

MIT. Claude Wrapped (token-wrapped) is an unofficial fan project and is not affiliated with or endorsed by Anthropic. Claude is a trademark of Anthropic.
