# Handoff

Updated: 2026-12-15. A fresh session must be able to continue from this file alone. Keep it to 60 lines; finished entries move to `docs/archive/`.

## Phase

Building toward session 1 ([PLAN.md](PLAN.md)). Everything before the rehearsal is built and merged: steps 1–7m, map annotation 2A–2D (D-044, #36, #37, #40, #41), character tokens (#38) and the Wants batches (D-046): 7n fewer taps (#39), 7o table looks (#42), and 8b fewer drags (#43), the post-rehearsal batch built early at Morgan's request. Left before session 1: step 8, the rehearsal, which needs the laptop and projector (an HP Pavilion x360 14", 1920 × 1080 touch; arrived, runs Ubuntu 26.04 with GNOME on Wayland, D-049). Tested in the cloud only, plus one old install test on Morgan's Windows PC, so every step since #38 is "built, awaiting Morgan's check" (VER-07).

## Just done

- 2026-12-16: H1 picture handouts mock-up ([page](https://claude.ai/artifact/8N5eaZgcviqJj5NPBTsd1Z)), approved by Morgan in chat 2026-12-16 ("Approved as recommended"; the form round was closed unanswered). Prep sits in each scene's ⋯ menu (Handouts…, beside Curtain), since Terra has no "Scenes dialog"; the Showing bar overlays the thumbnail's bottom so nothing moves; Turn (quarter turn) added beside Flip at Morgan's request (spec and D-050 item 2 updated). Next: a fresh session builds H1 from the spec and this mock-up (WS-02). Mock-up scripts: project files `handouts-planning/mockup-scripts/`.
- 2026-12-16: handout popups planned (rounds `questions-handouts-1`, `review-handouts-1` on the Form inbox; Morgan took every recommendation). Spec [specs/handouts.md](specs/handouts.md) approved (D-050). Next for it: H1 picture handouts (PLAN step 8d), in a fresh session, starting with a mock-up (`ui-mockups`); it must not delay the rehearsal.
- 2026-12-15: master instructions synced v4.3.0 → v10.5.0 (merged from branch `claude/project-thread-gqz7tn`, Morgan approved): 73 synced files, new rules (WS-09, WS-10, CTX-07, VER-10, VER-11, GIT-08, SAFE-06, CI-07), `docs/CLAUDE-PROJECT.md`, `docs/DATA-SOURCES.md`, first-deploy security record for the web demo (`docs/security/first-deploy.md`, approved by Morgan 2026-12-15).
- 2026-12-02: browser demo (`web-demo/`, PRs #69–#75, live at https://project-terra-demo.vercel.app, Vercel builds production from `main`); details in [December](archive/handoff-2026-12.md).
- 2026-11-07 and earlier: [December](archive/handoff-2026-12.md), [November](archive/handoff-2026-11.md), [October](archive/handoff-2026-10.md). Latest: wall lines toggle like doors; Sight S5 live sight merged (#53, laptop "Slowest sight update" still to read); seen-before look, centring and Setup party list awaiting Morgan's check on the table.

## Next

0. **Pen blocker (2026-11-06, found on the laptop):** under XWayland (`--ozone-platform=x11`, D-049 item 2) the pen only reaches Electron as a hovering mouse; no press ever arrives, so the pen can't draw. Under `--ozone-platform=wayland` a probe got the pen fully (`pointerType` pen, presses, eraser as buttons 32; pressure 0), but native Wayland puts the table window on the wrong screen (Just done), so XWayland stays. XWayland does get the taps (`xinput test-xi2`: RawButtonPress button 1 from `xwayland-tablet stylus`, id 11), so Chromium drops them. Stopgap on the laptop only: a local app-grid entry "Project Terra (pen, no projector)" runs `--ozone-platform=wayland`. Next: find an XWayland pen fix; it needs Morgan at the laptop with the pen. Confirm the Wayland placement result once with a real second screen if one is to hand. The laptop has main from c7cea2f (everything through #54); rerun `npm run install:linux` there for #56. Then Morgan's checks, each from its walkthrough: 7n mock round (if the sheet on turn gets in the way, take it out, D-046 item 2); 8b on the laptop with the pen; 2B import Sleeping Giant and Thundertree; 2D tag a building as wood and find a gap with the wall check.
0a. On hold until Morgan says go: monster portraits for Shattered Obelisk chapters 1–4 ([token choices](https://claude.ai/artifact/XmWb3JnJY8eECwx12SkgmF)). Art order: book art, freely licensed art, a look-alike stand-in, then OpenArt with a price first. The adventure's image files aren't in the library, and art of unclear rights isn't copied from the web. Re-read the book as the library README says; the creature list has to be rebuilt.
0b. Book maps still untraced (trace each before it is played, with the private library's `tools/trace/`): Cragmaw Hideout, Wave Echo Cave, Cragmaw Castle and Redbrand Hideout (keyed handouts only). Secret door marks on a map are patched out of the table copy (D-044 item 6).
1. Step 8, rehearsal, when the laptop and projector arrive: follow [REHEARSAL.md](REHEARSAL.md). Confirm the built-in screen shows as "This laptop, in a window", that the table window goes fullscreen on the projector under XWayland, and the pen and touch (untested on Linux). The display runs at 200%, not the expected 150%. Re-import `data/monsters/mm2024.json` from the private library on the laptop. Set the map brightness. Uncover Thundertree room by room (2C).
2. Morgan's photos decide (VER-07): letters, symbols and portraits readable from the players' seats; 7o's turn ring, light under minis, grid and see-through big discs; the 8b laser; HP ring, patched Thundertree, ping, pins and lines; close the app mid-fight and reopen it; Sight S1–S4 on the projected table: **deferred by Morgan** (2026-11-01), not a blocker for merging. Dark is settled: "Keep Dark as built"; from S4 it limits sight by darkvision and light.
3. Still open: calibration keyed to the display id (X11 output ids under XWayland); unplugging the projector drops the table window over the DM window; no Windows CI run of the app (REHEARSAL.md part 4). Retyping the current turn higher still lets Next turn repeat those it jumped (left as is, D-046 covers lower only). The e2e group move uses a 700 ms hold; watch for flakes.
3a. Audit 2026-12-15 fixes, all 16 accepted by Morgan ([report](audit/2026-12-15-repo.md)): F1 unit suite under 2 s; F2 web demo in the checks and CI; F3 D-002 allowlist test; F4 -0 in property inputs; F5 PR-flow docs (Morgan agreed: ask whether D-018's summary-first stays, then reword); F6 HANDOFF size; F7 dev-dep advisories; F8 split the e2e map journey; F9-F11 test waits, timeouts, homography and rng tests; F12 Electron licence row, SRD line in README, ask Morgan about a repo licence; F13 F14 F16 doc fixes; F15 slice ids or a CTX-07 override (ask Morgan).
4. After session 1 (PLAN.md): the scenes leftovers, then Sight (doors opening and closing, kept per scene; Look from here; line of sight; more wall kinds), then the library.
- **Book library** (private repo `project-terra-library`; attach with add_repo; D-010, D-026): 503 MM creatures (6 page-checked, 4 with portraits), 35 Phandelver creatures, 391 PHB spells, 39 DMG treasure tables, 17 magic items, MM habitat lists, Lost Mine maps. How to re-read the book PDFs (Drive files, PDF page = book page + 3 for the MM) is in that repo's README, never here: this repo is public. Never use 5e.tools; book content never goes in this repo, its CI or PR text.

## Open questions

- Button size: Morgan thinks buttons could be a little smaller (2026-10-28), but wants to decide after trying the laptop. Keep D-023's 40 px / 56 px until then.
- Windows SmartScreen warns on the unsigned app ("More info" → "Run anyway"). Recommended: accept for now; code signing costs money.
- Table area: plan for a 2 × 3.5 ft board (24 × 42 in), Morgan 2026-10-29; the projected area is measured at the rehearsal. A map bigger than it is dragged under the projector (D-036; saved spots with scenes).
- Library loose ends: portraits could be touched up on Morgan's PC (320 × 320 in `mm2024.json`); 4 files damaged in Morgan's map zip (listed in `maps/lmop/README.md`); Wave Echo Cave scale unchecked; Flesh Meld and Nellik DCs don't fit their stats (adventure Markdown only, no page to check); wall spells have no template area; spell class lists include Artificer from the source file.

## How to work here

- Read AGENTS.md, then this file, then the DECISIONS index and LESSONS. Local checks: `npm run check` and `xvfb-run -a npm run test:e2e`. On the laptop, Ubuntu's `nodejs` package can't load `.ts` files (built without amaro), so the tests need the pinned Node: `export PATH=$HOME/.local/share/node-v22.22.0/bin:$PATH` (the official 22.22.0 build, unpacked there 2026-11-06, checksum verified), and `env -u WAYLAND_DISPLAY xvfb-run -a` for the e2e suite. The unit suite took 2.1–2.3 s there with another Electron session running (budget 2 s, D-020).
- PRs: summary to Morgan first; after approval, open the PR and squash-merge when green (D-018). After a merge, restart the working branch from main by merging main into it (force-push is blocked in cloud sessions).
- Morgan reads on a phone: short messages, links and taps. Show UI work as screenshots; for design choices, use phone forms (`planning-interview` skill) or a short chat proposal with a recommendation.
- Keep Terra streamlined (D-046): no new permanent panel row, no per-scene setting unless the default works untouched; every review, adversarial ones included, checks for added steps and friction. Prefer defaults and automatic behaviour over new buttons, settings or prompts.
- One building session at a time, or say which step each owns: on 2026-10-29 two sessions both built step 7g from HANDOFF's next step (#26 kept).
- Screenshot scripts live in the session scratchpad and are lost with it; regenerate with Playwright (`_electron.launch`, `xvfb-run`). A fresh container may lack the Electron binary and its download can fail through the proxy: curl the release zip, check it against `node_modules/electron/checksums.json`, unzip into `node_modules/electron/dist` and write `path.txt` (`electron`).

## Planning pages

- Form inbox: https://claude.ai/artifact/Jfyh7bBSxmFL7cmSn1edK4
Links to every planning and walkthrough page, with Morgan's answers: [PLANNING-PAGES.md](PLANNING-PAGES.md).

## Decisions since the last plan update

- 2026-12-16 D-050 handouts on the table: one copy with Flip, centred over the dimmed map; H1 before session 1.
- 2026-11-05 D-049 the DM laptop runs Linux: built there with `npm run install:linux`, started through XWayland; changes D-001.
- 2026-11-02 D-048 Cover brush (back to black) and Eraser (lines and pins, one undo per swipe); changes D-025 item 3.
- 2026-11-01 D-047 Sight: follows tokens, per-scene setting Off by default, built before session 1 behind rehearsal fixes.
- 2026-10-31 D-046 streamlining rule; the Wants placed as steps 7n, 7o and 8b and in later phases. D-044 item 6 changed: the room grow is even past secret doors.
- 2026-10-30 D-045 player character tokens, per character, dragged by the DM; changes D-027 item 1.
