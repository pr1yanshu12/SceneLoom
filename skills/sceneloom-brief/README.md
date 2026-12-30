# `creatoros-brief` OpenClaw Skill (Local Preparation)

This directory contains a **read-only** OpenClaw skill prepared for local testing and potential future publication to [ClawHub](https://clawhub.ai).

> **Not published yet.** Do not publish until reviewed and approved by the maintainer.

## Permissions Declared

- `filesystem`: `read-only`
- `network`: `false`
- `publish`: `false`
- `spend`: `false`

## Local Verification

```bash
node tests/test-skill.cjs
node lib/html-guard.cjs templates/sample-composition.html --json
```

## Pre-Publication Checklist (Future)

- Confirm no private business data, brand names, or absolute paths exist in `SKILL.md` or `skill.json`.
- Verify compatibility with the latest ClawHub package schema (`clawhub` CLI).
- Run a final security review confirming read-only permission declarations match actual skill behavior.
