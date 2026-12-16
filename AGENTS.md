# Agent instructions

Project Terra is a projected tabletop battle map for Morgan's in-person D&D 5e (2024) games. A Linux laptop (Ubuntu 26.04, GNOME on Wayland) runs it (D-049): Morgan controls it from the laptop screen, and a projector shows the player view on the table, where players move physical minis.

Shared rules come from AI-Master-Instructions and load through CLAUDE.md (`.claude/master/RULES.md`). This file holds only what is specific to this project. Keep it under 80 lines.

Sessions on this project may not have the AI-Master-Instructions repo. Everything needed is in this repo: the synced rules, agents, skills (including `planning-interview` and `write-spec`) and hook (D-019). `node .claude/master/sync.mjs --check` works offline; a full sync needs the master and isn't needed for normal work.

## Read first

1. `docs/HANDOFF.md`: current state and next step.
2. `docs/DECISIONS.md`: settled rules. Read only the headings at session start (`grep '^## D-'`); open an entry when the task touches it. Don't reopen them.
3. `docs/LESSONS.md`: entries for the area you are about to work in.
4. `docs/PLAN.md`: the approved plan. Open the section for the current step.

## Code layout

- `src/core/`: pure logic (no Electron, no DOM, no clock, no `Math.random`), unit tested next to the code (`*.test.ts`).
- `src/main/`: Electron main process and one preload bridge per window, the only way pages reach the main process. The table window's bridge is read-only.
- `src/renderer/`: the DM window (`dm.*`) and the table window (`player.*`).
- `e2e/`: end-to-end tests that launch the real app with Playwright.

## Local checks (run before pushing)

- Every push: `npm run check` (test-traps warnings, format, typecheck of the app and the web demo, unused-code check with knip, unit tests).
- Test time budgets (D-020): unit suite under 2 s, e2e suite under 60 s locally. Over budget: use the `test-design` skill.
- App changes: `xvfb-run -a npm run test:e2e` (builds, then drives both windows). On the laptop's Wayland desktop, prefix `env -u WAYLAND_DISPLAY`, or Electron skips the virtual screen.
- UI changes: look at a screenshot of both windows before calling it done (VER-06).

## What CI runs

- **CI** (`ci.yml`): `npm run check`, the sync drift check, the web demo's build and the end-to-end tests on every main push and every update to a PR that isn't a draft; marking a draft ready starts it. Markdown-only changes skip it.
- **Build Windows app** (`build-windows.yml`): manual only. Produces a Windows zip, now only for Morgan's Windows PC; the laptop builds its own copy with `npm run install:linux` (D-049). Run it when a step is ready for Morgan to try, not on every change (CI-02).

## Project rules

- Pull requests (D-018): open the PR as a draft, then give Morgan a short summary with its link. After Morgan approves, mark it ready and merge it once CI is green without asking again.
- Plan new phases with the `planning-interview` skill (`.claude/skills/planning-interview/`) before building them.
- The table window gets only what players may see. DM-only data (hidden items, notes, enemy HP) never crosses into the table window's renderer. Why: anything sent there can end up projected (D-002).
- Content from Morgan's own books (stat blocks, DMG tables, adventure maps) goes only in the private repo `project-terra-library`, never in this public repo, its CI logs or artifacts. Only SRD 5.2 content ships here, with attribution (D-010). Tests, fixtures, screenshots and PR text use SRD creatures only and never quote the books.
- Store positions and sizes in inches. The grid is drawn on top, so hex and gridless can come later (D-005).
- Player-facing text appears twice, once facing each long side of the table (D-008).
- Anything projected counts as working only with Morgan's photo of the table (VER-07, D-016).
- Saves carry a version, and an unreadable save is kept aside, never overwritten (GAME-05).
- Numbers read from saves or IPC are normalised with `+ 0` before storing: `-0` passes integer checks but JSON saves it as `0` (LESSONS ×2). Keep `-0` in the property tests' inputs.
- At the end of each plan step, review the tests: cut or merge what is redundant, and keep the time budgets (D-020).

## Overrides

Master rules this project deliberately changes. Each line names the rule id and the reason; the same entry is in `.ai-master.json` "overrides".

- **WEB-06** (first-load JavaScript budget): Terra is an Electron app that loads its pages from the laptop's disk, not over a network, so a gzipped first-load budget measures nothing that players or Morgan wait on; start-up speed is checked on the laptop at the rehearsal instead (VER-06).
- **CTX-07** (phase, milestone and slice ids): Terra keeps its own step names (7n, 8b, 2D, S5) in branches, PRs and HANDOFF, as PLAN.md, DECISIONS and Morgan's walkthroughs already use them; Morgan chose this on 2026-12-15 (audit F15).
