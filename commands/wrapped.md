---
description: Generate your Claude Wrapped, a Spotify-Wrapped-style recap of your Claude Code usage
argument-hint: "[year] [--all] [--private] [--name \"Your Name\"]"
allowed-tools: Bash(node "${CLAUDE_PLUGIN_ROOT}/bin/claudewrapped":*)
---

Generate the user's Claude Wrapped by running this with the Bash tool:

```
node "${CLAUDE_PLUGIN_ROOT}/bin/claudewrapped" $ARGUMENTS
```

This runs only the copy of claudewrapped that ships inside this plugin. Do not fall back to npx or any other copy.

It scans the local Claude Code logs, writes a self-contained HTML story and opens it in the browser. It can take up to a minute on large histories, so give the command a timeout of at least 5 minutes.

When it finishes, reply in two or three sentences: the headline numbers it printed (total tokens, top model, API-price value, Claude personality), the path of the HTML file, and the "Open it on your phone" link it printed, as a markdown link, explaining that on a phone every slide's Share button sends it to Instagram or saves it to Photos, and on a computer it downloads the image. Mention `--private` if they plan to post the HTML file or screenshots publicly, since project names appear in the story. The phone link never contains project names. Do not read or print the HTML file.
