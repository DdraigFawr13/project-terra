# Handoff

Updated: 2026-12-16. A fresh session must be able to continue from this file alone. Keep it to 60 lines; finished entries move to `docs/archive/`.

## Phase

Toward session 1 ([PLAN.md](PLAN.md)). Merged: steps 1–7m, map annotation 2A–2D (D-044), character tokens (#38) and the Wants batches 7n, 7o and 8b (D-046). Left before session 1: step 8, the rehearsal, with the laptop (HP Pavilion x360 14", 1920 × 1080 touch, Ubuntu 26.04 on Wayland, D-049) and projector. Cloud-tested only, so every step since #38 is "built, awaiting Morgan's check" (VER-07).

## Just done

- 2026-12-16: H1 picture handouts merged (D-050, PLAN 8d; Morgan approved the PR on a decision card, walkthrough https://claude.ai/artifact/Cfzm3RB92PNXvNHghdNWRG): prep in each scene's ⋯ menu (Handouts…), a Handouts section in Explore once any scene has one (Other scenes… for the rest), the Showing bar over the thumbnail (Flip, Turn, Close), save version 19, the table may load only the shown picture. Mock-up ([page](https://claude.ai/artifact/8N5eaZgcviqJj5NPBTsd1Z)) approved 2026-12-16; spec J3's expected pixels corrected (left, not right, after Flip then Turn). Next: Morgan tries it on the laptop (rerun `npm run install:linux`), J8's photos at the rehearsal. H2 waits for Story tools and Morgan's answer on DM notes.
- 2026-12-15: master instructions synced v4.3.0 → v10.5.0 (#76) and a repo audit (#77, all 16 fixes accepted); details in [December](archive/handoff-2026-12.md).
- 2026-12-02: browser demo (`web-demo/`, #69–#75, https://project-terra-demo.vercel.app, built by Vercel from `main`).
- 2026-11-07 and earlier: [December](archive/handoff-2026-12.md), [November](archive/handoff-2026-11.md), [October](archive/handoff-2026-10.md).

## Next

0. 2026-11-06 **Pen blocker:** under XWayland the pen can't draw (no press reaches Electron). Findings and the laptop-only stopgap: [REHEARSAL.md, Pen under XWayland](REHEARSAL.md#pen-under-xwayland). Next: find an XWayland pen fix, with Morgan at the laptop and the pen.
0b. 2026-11-06 Laptop build: main from c7cea2f (through #54); rerun `npm run install:linux` there to pick up everything since.
0c. Morgan's checks, each from its walkthrough: 7n mock round (if the sheet on turn gets in the way, take it out, D-046 item 2); 8b on the laptop with the pen; 2B import Sleeping Giant and Thundertree; 2D tag a building as wood and find a gap with the wall check; read the Problem report's "Slowest sight update" (S5); the seen-before look, centring and Setup party list on the table.
0d. On hold until Morgan says go: monster portraits for Shattered Obelisk chapters 1–4 ([token choices](https://claude.ai/artifact/XmWb3JnJY8eECwx12SkgmF)). Art order: book art, free art, a look-alike, then OpenArt priced first; never art of unclear rights. Re-read the book as the library README says; the creature list has to be rebuilt.
0e. Book maps still untraced (trace each before it is played, with the private library's `tools/trace/`): Cragmaw Hideout, Wave Echo Cave, Cragmaw Castle and Redbrand Hideout (keyed handouts only). Secret door marks on a map are patched out of the table copy (D-044 item 6).
1. Step 8, rehearsal, when the laptop and projector arrive: follow [REHEARSAL.md](REHEARSAL.md). Confirm the built-in screen shows as "This laptop, in a window", that the table window goes fullscreen on the projector under XWayland, and the pen and touch (untested on Linux). The display runs at 200%, not the expected 150%. Re-import `data/monsters/mm2024.json` from the private library on the laptop. Set the map brightness. Uncover Thundertree room by room (2C).
2. Morgan's photos decide (VER-07): letters, symbols and portraits readable from the players' seats; 7o's turn ring, light under minis, grid and see-through big discs; the 8b laser; HP ring, patched Thundertree, ping, pins and lines; close the app mid-fight and reopen it; Sight S1–S4 on the projected table: **deferred by Morgan** (2026-11-01), not a blocker for merging. Dark is settled: "Keep Dark as built"; from S4 it limits sight by darkvision and light.
3. Still open: calibration keyed to the display id (X11 output ids under XWayland); unplugging the projector drops the table window over the DM window (REHEARSAL.md part 4). Retyping the current turn higher still lets Next turn repeat those it jumped (left as is, D-046 covers lower only). The e2e group move uses a 700 ms hold; watch for flakes.
3a. Audit 2026-12-15 fixes ([report](audit/2026-12-15-repo.md)): all 16 merged in #78 (2026-12-16); Morgan chose a draft PR before the summary (D-018), no licence (D-052) and Terra's step names (CTX-07 override). Left: propose the CTX-07 override to the master (SRC-06); time the unit suite on the laptop.
4. After session 1 (PLAN.md): the scenes leftovers, then Sight (doors opening and closing, kept per scene; Look from here; line of sight; more wall kinds), then the library.
- **Book library** (private repo `project-terra-library`; attach with add_repo; D-010, D-026): its contents and how to re-read the book PDFs are in that repo's README, never here: this repo is public. Never use 5e.tools; book content never goes in this repo, its CI or PR text.

## Open questions

- Button size: Morgan thinks buttons could be a little smaller (2026-10-28), but wants to decide after trying the laptop. Keep D-023's 40 px / 56 px until then.
- Windows SmartScreen warns on the unsigned app ("More info" → "Run anyway"); accepted for now, signing costs money.
- Table area: plan for a 2 × 3.5 ft board (24 × 42 in), Morgan 2026-10-29; the projected area is measured at the rehearsal. A map bigger than it is dragged under the projector (D-036; saved spots with scenes).
- Library loose ends: portraits could be touched up (320 × 320 in `mm2024.json`); 4 damaged map files (`maps/lmop/README.md`); Wave Echo Cave scale unchecked; Flesh Meld and Nellik DCs don't fit their stats; wall spells lack a template area; spell lists include Artificer.

## How to work here

- Read AGENTS.md, then this file, then the DECISIONS index and LESSONS. Local checks: `npm run check` and `xvfb-run -a npm run test:e2e`. On the laptop the tests need the pinned Node (Ubuntu's `nodejs` can't load `.ts`): `export PATH=$HOME/.local/share/node-v22.22.0/bin:$PATH`, and `env -u WAYLAND_DISPLAY xvfb-run -a` for the e2e suite. The unit suite took 2.1–2.3 s there before audit fix F1 cut it to 1.7 s in the cloud (budget 2 s, D-020).
- PRs: as AGENTS.md and D-018 say. After a merge, restart the working branch from main by merging main into it (force-push is blocked in cloud sessions).
- Morgan reads on a phone: short messages, links and taps. Show UI work as screenshots; for design choices, use phone forms (`planning-interview` skill) or a short chat proposal with a recommendation.
- Keep Terra streamlined (D-046): no new permanent panel row, no per-scene setting unless the default works untouched; every review, adversarial ones included, checks for added steps and friction. Prefer defaults and automatic behaviour over new buttons, settings or prompts.
- One building session at a time, or say which step each owns (2026-10-29: two sessions both built 7g).
- Screenshot scripts live in the session scratchpad; regenerate with Playwright (`_electron.launch`, `xvfb-run`). No Electron binary after `npm ci`: `node node_modules/electron/install.js` (worked 2026-12-15); if the proxy blocks it, unzip the checked release zip into `node_modules/electron/dist`.

## Planning pages

- Form inbox: https://claude.ai/artifact/Jfyh7bBSxmFL7cmSn1edK4
Links to every planning and walkthrough page, with Morgan's answers: [PLANNING-PAGES.md](PLANNING-PAGES.md).

## Decisions since the last plan update

- 2026-12-16 D-050 handouts on the table: one copy with Flip, centred over the dimmed map; H1 before session 1.
- 2026-12-15 D-018 changed (draft PR, then summary); D-051 dev-tool advisories accepted; D-052 no licence for now; CTX-07 overridden (step names stay).
- 2026-11-05 D-049 the DM laptop runs Linux: built there with `npm run install:linux`, started through XWayland; changes D-001.
- 2026-11-02 D-048 Cover brush (back to black) and Eraser (lines and pins, one undo per swipe); changes D-025 item 3.
- 2026-11-01 D-047 Sight: follows tokens, per-scene setting Off by default, built before session 1 behind rehearsal fixes.
