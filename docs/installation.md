# Installation, in detail

[← README](../README.md)

Every agent reads the same `skills/<skill>/SKILL.md`. Choose one install method per agent; installing a skill twice makes it show up twice. In the commands below, replace `<skill>` with `explain-with-slides`, `explain-with-video`, `refactor-tests`, `self-documented-code`, `dont-repeat-yourself`, `eval-report`, `eval-report-install-ci`, `refactor-evals`, `baby-sitting`, `finish-pr` or `wallet-test`. `eval-report-install-ci` uses `eval-report`'s scripts, so install both. `finish-pr` hands over to `baby-sitting`, so install both.

## Claude Code

As a plugin, which installs all ten skills and updates itself:

```bash
claude plugin marketplace add marekkirejczyk/skills
claude plugin install marekkirejczyk-skills@marekkirejczyk --scope user     # every project
claude plugin install marekkirejczyk-skills@marekkirejczyk --scope project  # this repo, via .claude/settings.json
```

Inside a session you can do the same with `/plugin marketplace add marekkirejczyk/skills` and then `/plugin install marekkirejczyk-skills@marekkirejczyk`.

Plugin skills get the plugin name as a prefix, so the full names are `/marekkirejczyk-skills:explain-with-slides`, `/marekkirejczyk-skills:explain-with-video`, `/marekkirejczyk-skills:refactor-tests`, `/marekkirejczyk-skills:self-documented-code` and `/marekkirejczyk-skills:dont-repeat-yourself`. Typing `/explain-with-slides`, `/explain-with-video`, `/refactor-tests`, `/self-documented-code` or `/dont-repeat-yourself` still finds them in autocomplete.

As editable files, one skill at a time:

```bash
npx skills add marekkirejczyk/skills --skill <skill> -a claude-code      # .claude/skills/
npx skills add marekkirejczyk/skills --skill <skill> -a claude-code -g   # ~/.claude/skills/
```

## Codex (CLI, IDE extension, app)

```bash
npx skills add marekkirejczyk/skills --skill <skill> -a codex      # .agents/skills/ in this repo
npx skills add marekkirejczyk/skills --skill <skill> -a codex -g   # ~/.agents/skills/
```

Restart Codex afterwards. Run a skill with `$explain-with-slides` or `$explain-with-video`, or pick it from `/skills`. Each skill's `agents/openai.yaml` sets `allow_implicit_invocation: false`, so Codex only runs a skill when you ask for it.

Codex has no artifacts: `explain-with-slides` builds a standalone `deck.html`, and `explain-with-video` hands over the MP4 and a local page that plays it.

You can also install the skills as a Codex plugin from the same marketplace, with `codex plugin marketplace add marekkirejczyk/skills` and then `codex plugin add marekkirejczyk-skills@marekkirejczyk`. I haven't tested that.

## Any other agent (Cursor, OpenCode, Windsurf, …)

```bash
npx skills add marekkirejczyk/skills --skill <skill> -a <agent>   # leave out -a to choose interactively
```

To update a copied skill, run `npx skills update`. A plugin updates itself.

## Repository layout

```
.claude-plugin/
  plugin.json        plugin manifest (lists the skills)
  marketplace.json   makes this repository a one-plugin marketplace
skills/
  <skill>/SKILL.md           one folder per skill
  <skill>/scripts/           its helper scripts
  <skill>/reference/         references it reads when it needs them
  <skill>/assets/            templates and examples (explain-with-video)
  <skill>/agents/openai.yaml Codex settings (invocation policy)
docs/                        these pages, and the README's media
```

To add a skill, create `skills/<name>/SKILL.md`, add `./skills/<name>` to `plugin.json`, bump the version and run `claude plugin validate .`.
