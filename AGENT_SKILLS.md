# Agent skills for CitaFácil RD

These project-level skills are mirrored into both supported agent locations:

- `.agents/skills/` — Codex project skills.
- `.claude/skills/` — Claude Code project skills.

## Included

- **taste** — frontend art direction and visual quality.
- **impeccable** — UI/UX critique, accessibility, responsive behavior and polish.
- **emil-kowalski** — interaction and animation design engineering.
- **scroll-craft** — scroll-led marketing-page composition and motion.
- **playwright** — browser-test workflow for safe end-to-end verification.

The four design skills are instruction packages, not runtime libraries. They do not automatically change the site or install frontend dependencies. Playwright is a test framework: the Playwright skill tells the agent how to install and use it, but the npm package/browser binaries still need installation in the local development environment.

## Project guardrails

- Keep the current Next.js, React, Tailwind and Supabase architecture unless a change is required and approved.
- Preserve the CitaFácil RD brand, existing features, authentication, booking flows and data contracts.
- Inspect `package.json` before adding dependencies.
- Never run destructive database operations or tests against production.
- Verify changes with build, typecheck, lint and browser tests where the local environment permits.

## Upstream sources

- Taste: https://github.com/Leonxlnx/taste-skill
- Impeccable: https://github.com/pbakaus/impeccable
- Emil Kowalski: https://github.com/emilkowalski/skills
- Scroll Craft: https://github.com/nateherkai/scroll-craft
- Playwright: https://playwright.dev/

Some upstream skills have optional reference documents, helper scripts or asset libraries that are not bundled in this lightweight project installation. Their core instructions are included; consult the upstream source if a task specifically needs an omitted companion file.
