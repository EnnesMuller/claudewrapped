---
description: Generate your Claude Wrapped, a Spotify-Wrapped-style recap of your Claude Code usage
argument-hint: "[year] [--all] [--private] [--name \"Your Name\"]"
allowed-tools: Bash(token-wrapped:*), Bash(npx:*), Bash(node:*)
---

Generate the user's Claude Wrapped by running this with the Bash tool:

```
token-wrapped $ARGUMENTS
```

If `token-wrapped` is not found on the PATH, run this instead:

```
npx -y github:aethernode42/token-wrapped $ARGUMENTS
```

It scans the local Claude Code logs, writes a self-contained HTML story and opens it in the browser. It can take up to a minute on large histories, so give the command a timeout of at least 5 minutes.

When it finishes, reply in two or three sentences: the headline numbers it printed (total tokens, top model, API-price value, Claude personality), the path of the HTML file, and the "Open it on your phone" link it printed, as a markdown link, explaining that on a phone every slide's Share button sends it to Instagram or saves it to Photos, and on a computer it downloads the image. Mention `--private` if they plan to post it publicly, since project names appear in the story. Do not read or print the HTML file.
