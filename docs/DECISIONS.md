# Decisions

Settled rules for this project. Not a changelog: an entry stays while the rule is in force. Change a rule here in the same change that changes the behaviour. Mark ideas Proposed until the owner approves them; mark retired entries SUPERSEDED with a pointer, never delete them.

All entries up to D-017 were approved by Morgan in the planning forms on 2026-10-27/28 (links in HANDOFF.md).

## D-001 An Electron desktop app in TypeScript (the DM laptop runs Linux, D-049)

- **Status:** Accepted (2026-10-28). The laptop's system changed by D-049: Linux, not Windows.
- **Decision:** Project Terra is an Electron app written in TypeScript. Morgan starts it by double-clicking a program on a Windows laptop. It works offline and uses no paid services. Step 1 drew with Canvas 2D; maps and fog are Canvas 2D too; the step 5 speed measurement kept Canvas 2D, without PixiJS (D-024, D-025).
- **Why:** Morgan wanted a program to double-click, offline, with a budget under 50 one-off. Electron handles two screens and offline use well, and agents build with it reliably.

## D-002 Two windows: the table shows only the player view

- **Status:** Accepted (2026-10-28)
- **Decision:** The DM window runs on the laptop screen. A separate table window goes fullscreen on the projector and only ever receives what players may see. On the laptop's own screen the table window stays a normal window, so it never covers the DM window.
- **Why:** with one mirrored screen, fog can't hide anything and DM notes or enemy HP would be projected. Morgan kept the separate window in round 2.

## D-003 Session 1 scope

- **Status:** Accepted (2026-10-28); character cards added 2026-10-28 in the book library interview; save rollback and a problem report added by D-037; the one-panel DM window by D-038; scenes by D-039.
- **Decision:** Session 1 needs two windows, calibration, map import, a square grid, manual fog, an initiative tracker with simple markers and character cards, ping, autosave and the curtain, since D-035 freehand drawing, since D-036 map scale, a corner magnifier, the HP ring, the patch tool and revealed tokens, since D-037 keeping the last 3 saves and a problem report, since D-038 the one-panel DM window, and since D-039 scenes (step 7k; steps 7l and 7m too if they are done by then). Everything else waits until after session 1 (PLAN.md). Session 1 has no fixed date: it happens when this list is ready.
- **Why:** 22 features were ranked "Now" against 1–3 months with games monthly or less. Both reviews flagged it, and Morgan cut the list in the review. In the book library interview Morgan first moved six library features into session 1, then kept only character cards after the review showed the cost.

## D-004 Projector rig and calibration

- **Status:** Accepted (2026-10-28)
- **Decision:** Morgan's own projector sits angled from a shelf onto a white mat, in a room that can be fully dark. Calibration is a corner-pin warp: Morgan drags four corners until a projected square matches a ruler. One square is 1 inch. If the angle can't be made to work, the fallback is pointing the projector straight down.
- **Why:** an angled projector distorts squares, and the projector's own keystone loses pixels and leaves squares uneven. 1-inch squares fit standard minis.

## D-005 Positions are stored in inches

- **Status:** Accepted (2026-10-28)
- **Decision:** Positions and sizes are stored in real inches. The square grid is a layer drawn on top.
- **Why:** Morgan wants hex and gridless later. Grid-cell coordinates would force a rewrite.

## D-006 Visibility: one switch per item, plus named groups

- **Status:** Accepted (2026-10-28)
- **Decision:** Every item has an eye switch: on the table, or only the DM sees it. Hidden items look see-through on the DM screen. Items can be put in named groups ("Ambush goblins") that reveal or hide with one tap. There is no stacking order to manage: map, then effects, then markers, then pings.
- **Why:** Roll20's token layers and hiding felt clumsy to Morgan. Layers are fine only if they're this simple.

## D-007 Session 1 fog is revealed by hand

- **Status:** Accepted (2026-10-28). Automatic line of sight cut by D-037 and brought back into the Sight phase by D-043; rooms come from map annotation; sight from a tapped point (Look from here) added by D-040.
- **Decision:** Fog is revealed with a brush and shapes, and by room where the map defines rooms. Explored areas stay dimmed. Automatic line of sight comes after session 1, and only for markers Morgan moves on the laptop.
- **Why:** the app can't see physical minis, so automatic fog would mean mirroring every move on the laptop.

## D-008 Player-facing text faces both long sides

- **Status:** Accepted (2026-10-28). Disc letters are an exception since D-028; handouts since D-050 (one copy with Flip).
- **Decision:** Any text on the table (turn order, cards, subtitles, labels) appears twice, once facing each long side.
- **Why:** players sit on two opposite sides, so single text is upside down for half the table.

## D-009 Maps come from images and photos

- **Status:** Accepted (2026-10-28)
- **Decision:** Maps are imported from images or photos; Morgan marks one square to set the scale. Morgan can send photos of hand-drawn or book maps to Claude during prep for a clean version. The generator comes after session 1.
- **Why:** Morgan has no Dungeondraft and draws on a mix of grid and plain paper. Book maps often have no grid or an odd scale.

## D-010 Book content lives in the private library repo

- **Status:** Accepted (2026-10-28; changed 2026-10-28, was "the personal library stays on the laptop")
- **Decision:** Data from Morgan's own books (Monster Manual 2024, DMG 2024 and others bought on D&D Beyond or in print) may be extracted by Claude from Morgan's PDFs and committed to the private repo `DdraigFawr13/project-terra-library`. It never goes in `project-terra` (public), its CI logs or artifacts, or any build shared with others. The app reads it into the personal library on the laptop. Only SRD 5.2 content ships in `project-terra`, with its CC-BY-4.0 attribution.
- **Why:** Morgan wants the book monsters and DMG tables in the app without typing them in. Copyright covers copying and sharing whether or not it is commercial, and `project-terra` is public: its files and Actions artifacts are downloadable by others. A private repo keeps the data for Morgan's personal use only.

## D-011 Map art: projector-tuned pencil

- **Status:** Accepted (2026-10-28)
- **Decision:** The first generated style is pencil, with firm dark walls and pencil texture for details, plus a contrast slider. The final call comes after the first test on the table.
- **Why:** Morgan chose pencil but worried it would be too faint when projected.

## D-012 DM screen layout

- **Status:** Accepted (2026-10-28). Side panels became movable windows in D-031.
- **Decision:** Side panels: initiative and markers on the left, the map in the middle, and on the right a live table preview above the notes. Tools run along the bottom.
- **Why:** Morgan liked side panels most and also wanted to always see what the table shows.

## D-013 Initiative and enemies in session 1

- **Status:** Accepted (2026-10-28). HP on discs moved into session 1 by D-028.
- **Decision:** Enemies in session 1 are coloured discs with a letter; Morgan tracks HP on paper. The turn strip shows turn order, whose turn it is, and enemy condition in words (bloodied, near death), never enemy names. Players roll physical dice.
- **Why:** it keeps session 1 small. After session 1, the library phase links a disc to a stat block and tracks HP on it: tap the disc, type damage or healing, with temp HP, each disc separate. The condition word is then worked out from HP on the DM side, and only the word reaches the table (D-026).

## D-014 Effects spread each round; the DM decides damage

- **Status:** Accepted (2026-10-28)
- **Decision:** Spreading effects (fire, ice, water, lightning, collapse) advance when Morgan advances initiative. They decide what burns or freezes; Morgan decides damage and saves. Maps carry material tags (wood, stone, water) so effects can use them later.
- **Why:** Morgan wants the app to track and Morgan to apply the rules. Advancing per round keeps it predictable at the table.

## D-015 Later and out of scope

- **Status:** Accepted (2026-10-28)
- **Decision:** Remote players, hex and gridless, the encounter tester and camera tracking come last. Paid AI voices, if used, are generated at prep time and saved as files, so play needs nothing online.
- **Why:** remote players need a server, which breaks the simple local setup. Paid voices are usually subscriptions, and the budget is under 50 one-off.

## D-016 Testing and proof

- **Status:** Accepted (2026-10-28)
- **Decision:** Morgan tries each build on the laptop and sends a photo or screenshot; anything projected counts as working only with that evidence. Unit tests use Node's built-in test runner on TypeScript files. End-to-end tests drive the real Electron app with Playwright under Xvfb.
- **Why:** agents can't see the table. vitest 5.0.3 failed to install with npm 10.9.4 ("Cannot read properties of null (reading 'edgesOut')"), and Node 22's built-in runner needs no extra dependency.

## D-017 Phase order after session 1

- **Status:** SUPERSEDED by D-037 (2026-10-29). D-026 had already put the library first without marking this entry.
- **Decision:** Battle drama, then monsters from Morgan's books, the generator, living effects, story tools, and the rest (PLAN.md).
- **Why:** Morgan's dream is epic battle scenes, so the second session should already feel different.

## D-018 Pull requests: a draft and its summary first, then ready and merge

- **Status:** Accepted (2026-10-28). Changed 2026-12-15 (audit F5, Morgan on the form inbox: "Open a draft PR and send me the summary with its link"): the PR is opened as a draft before the summary, to match the shared rules CI-07 and GIT-08.
- **Decision:** When a change is ready, the agent opens its pull request as a draft and gives Morgan a short summary of the changes with the PR's link. A draft runs no CI. Once Morgan approves, the agent marks the PR ready, which starts CI, and merges it when CI is green (auto-merge where the repo allows it), with no further approval. Merges are squash merges.
- **Why:** Morgan's instruction on 2026-10-28: Morgan wants to see each change before it is merged, without a second approval step at merge time. The draft keeps that check and needs no override of the shared rules.

## D-019 The repo carries everything a session needs

- **Status:** Accepted (2026-10-28). Changed 2026-11-01: the project moved to master v0.6.0, the project-owned copy (identical to master v0.5.0) was deleted as this entry planned, and `planning-interview` is now synced and listed in `.ai-master.lock`, alongside `write-spec`.
- **Decision:** Sessions may not have access to AI-Master-Instructions. The synced files (rules, agents, the CI skill, the session hook, the sync script) stay committed. The `planning-interview` skill is a project-owned copy of the AI-Master-Instructions v0.4.0 version, in `.claude/skills/planning-interview/`, not listed in `.ai-master.lock`. Before syncing a master version that includes it (v0.4.0 or later), delete this copy, or sync refuses to overwrite it.
- **Why:** Morgan's instruction on 2026-10-28. v0.4.0 isn't tagged yet, so the skill can't be synced the normal way.

## D-020 Test upkeep at the end of each step

- **Status:** Accepted (2026-10-28)
- **Decision:** At the end of each plan step, review every test. Ask: does it guard something Morgan relies on or a settled rule? Is another test already covering it? Can it share setup with a neighbour? Cut or merge what fails those questions, and say so in the commit message. Budgets: the unit suite stays under 2 s and the e2e suite under 60 s locally. A new e2e test needs its own app launch only for a new user journey; otherwise it extends an existing one. Logic is tested in `src/core/`; e2e covers only the wiring between windows, the main process and disk. Use `npm run knip` and `node --test --experimental-test-coverage "src/**/*.test.ts"` in the review to find unused code and untested lines. Never cut a test to get green (VER-01).
- **Why:** Morgan asked on 2026-10-28 that tests stay efficient and are regularly checked for continued need. Each Electron launch costs about 0.5–1.5 s (measured locally), so e2e cost grows with launches, not assertions.

## D-021 How calibration is stored and drawn

- **Status:** Accepted (2026-10-28), approved by Morgan with the step 2 pull request after a walkthrough (https://claude.ai/artifact/Dk2LB8FkDL3Jaj7JExoqfY).
- **Decision:** Calibration stores the measured rectangle's size in whole inches and where its four corners land, as fractions (0–1) of the table screen. There is one calibration per table surface: `display:<id>` for each projector, and `window` for the table window on the laptop (for ruler tests on the laptop screen). Everything on the table is drawn in inches on one layer canvas, and a single CSS `matrix3d` warp puts that layer onto the screen. Corners are dragged in the DM window; arrow keys move one physical pixel.
- **Why:** fractions of the screen don't change with resolution or Windows display scaling, so no conversion between CSS and physical pixels can go wrong. Drawing in inches keeps D-005, and maps, fog and markers in steps 4–6 get the warp for free instead of each doing its own maths. The table window stays read-only (D-002): only the DM window changes the calibration.

## D-022 UI design is a plan step before map import

- **Status:** Accepted (2026-10-28)
- **Decision:** Step 3 of the session 1 plan is UI design: how the DM window and the table look and feel, decided with the `planning-interview` skill and mockups before more screens are built. Map import, fog, initiative, ping and rehearsal become steps 4–8.
- **Why:** Morgan's instruction on 2026-10-28, after step 2 merged. Steps 4–6 each add DM controls and table visuals; deciding the look first means building them once.

## D-023 UI design

- **Status:** Accepted (2026-10-28), approved by Morgan in the UI design interview; control sizes changed by D-031, colours by D-033, the R and H shortcuts by D-038, the per-scene curtain by D-039 ([round 1](https://claude.ai/artifact/CXKec4y4K2JBqv6gAC8eyx), [round 2](https://claude.ai/artifact/8dnwH7FRSRMLrYBkuHCtW2), [final](https://claude.ai/artifact/VUP3qZFNYp2gZTPbXch4Re)).
- **Decision:**
  - DM window: the "Ember" look. Dark warm brown, a copper-red highlight (not amber, so it can't be mistaken for the yellow enemy disc), Alegreya SC for headings only, and Source Sans 3 for everything else. Both fonts are bundled (SIL OFL), so the app looks the same on any laptop and works offline.
  - Layout: D-012 with the "Classic" sizes (left about 290 px, right about 340 px). The side panels fold away with a button or Tab. Tools run along the bottom with icons, names and keys.
  - Icons: Lucide line icons for now. Fantasy icons later.
  - Controls: every button and row is at least 40 px tall, for both touch and mouse. Shortcuts: B curtain, N next turn, V select, R reveal, S shape, H hide, M marker, P ping, Ctrl+Z undo, Esc cancel, Tab panels. Shortcuts never fire while typing, and Tab folds the panels only when no control has focus.
  - Table: plain bold lettering (Source Sans 3), twice per D-008. The turn strip is one chip per creature, with the current turn larger and outlined, and enemies shown with their disc colour and condition in words. When the chips don't fit, show the current turn and those after it that fit, then "+N more". Enemy discs are solid strong colours (yellow kept) with a white rim. Areas explored but not currently seen are grey and hatched.
  - Between scenes: a black curtain for session 1. A per-scene choice comes with scene switching after session 1.
  - Step 3 builds the styled shell: theme, fonts, layout with empty panels, toolbar, folding, and the curtain and next-turn keys. Steps 4–6 fill it.
- **Why:** Morgan wants a clean tool with a light fantasy touch that reads fast mid-fight, in a dark room, on a 1080p laptop with mouse and touch. On a projector, strong colours and plain bold text survive best.

## D-024 Map import, undo and the library

- **Status:** Accepted (2026-10-28), Morgan chose all five recommendations in chat.
- **Decision:**
  1. Import straightens: the DM drags four corners onto a rectangle of known size on the picture (for example 8 × 6 grid squares), the same gesture as calibration. One square becomes 1 inch (D-005). The picture is straightened once at import; the parts of a slanted photo squashed more than 4 times are left out.
  2. Imported maps go to the personal library, `<app data>/library/maps/` on the laptop, as a straightened PNG plus a JSON file with its name and extent (D-010). Saves hold only the map's id and place. Windows load maps through `terra-map://<id>/`, which serves only library files.
  3. The table window gets the whole map image. From step 5, fog is drawn over the hidden parts. The map's name stays DM-only.
  4. Every change is a command applied by one function in `src/core/table.ts`. Map commands (place, move, turn, take off) can be undone with Ctrl+Z or the Undo button; switches such as the curtain, and calibration, are not part of undo. The undo history lasts for the session.
  5. Maps are drawn with Canvas 2D on the calibrated table layer (D-021). PixiJS is reconsidered at step 5, with a speed measurement, before adding it (SAFE-03).
- **Why:** a phone photo of a book page is never square on, so one marked square can't fix it; four corners fix scale and slant together and reuse the calibration maths. Commands give undo and replayable, testable state (GAME-02, GAME-06). Sending only revealed parts to the table would be slower and more work; Morgan accepted fog over the whole map.

## D-025 Fog

- **Status:** Accepted (2026-10-28), Morgan approved the touch sketch ([fog controls](https://claude.ai/artifact/GKdfQJajEesUen1zUCnFhg)) in chat; the two open points took the recommended defaults. Item 5's op limit changed by D-029: long fog lists are baked, never refused. Item 8 changed by D-037: rooms come from map annotation, not only the generator; built by D-044. Tool names and keys changed by D-038 (Uncover U, Dim G). Item 3 changed by D-048: Cover paints back to black.
- **Decision:**
  1. Three states on the table: never seen is black; seen before is the map in grey with a slate tint, darkened, a faint dot every quarter inch and a soft dark band where sight ends (Morgan's pick, 2026-11-07, from the [out-of-sight look](https://claude.ai/artifact/WGHosJCvEmxsTkQpVyGBDr) page; the half-inch lines striped the table once Sight gave every tree a shadow); in view now is the map itself (D-023). The DM sees the whole map, tinted where players can't see now and darker where they've never been.
  2. Touch first. The bottom tools are 56 px buttons: Select (V), Reveal (R), Hide (H); draw with Brush (1, 2 or 4 inches), Outline (a freehand loop that fills) or Box (snaps to whole squares), with S stepping through them; Undo. Under the preview: "Party moves on" (in view becomes seen before), Reveal all and Cover all. One finger, the pen or the mouse paints; a second finger or Esc cancels the stroke. Morgan uses a stylus: touches are ignored while the pen draws (a resting palm), a hovering pen shows the brush ring, and the pen's eraser hides.
  3. Hide turns in view back into seen before, never black. Cover all and Undo cover the black case.
  4. A stroke reaches the table when the finger lifts, as one fog command that Undo takes back (D-024).
  5. Fog is the list of strokes and shapes on the placed map, in the map's own inches, so it moves and turns with the map. A placed map starts all black; taking it off drops its fog. Points are kept to hundredths of an inch; at most 2,000 ops per map and 1,000 points per op. Save version 4; older saves load with all-black fog.
  6. The DM's live preview at the top of the right panel is drawn by the table's own drawing code (`src/renderer/table-draw.ts`), without the projector's warp.
  7. Canvas 2D stays; PixiJS is not added. Measured on a cloud machine with no GPU, on an 80 × 60 inch map with 500 strokes: a new stroke redraws the table in about 30 ms and the DM map in about 20 ms; Undo of the last stroke about 47 ms; loading the map with all 500 strokes about 0.2–0.3 s.
  8. Rooms that reveal with one tap (D-007) wait for maps that know their rooms (the generator). Outline covers them until then.
- **Why:** Morgan runs the game on a 14-inch touch laptop (HP Pavilion x360, 1920 × 1080) with a stylus, so the tools must work with a finger or a pen, without keys or modifiers. Lifting before sending lets the DM cancel a slip before players see it, and makes each stroke one undo step. Storing strokes rather than pixels keeps saves small and replayable (GAME-02, GAME-06).

## D-026 Book library: data track and first features

- **Status:** Accepted (2026-10-28), approved by Morgan in the book library interview ([round 1](https://claude.ai/artifact/FUAenSA2tNkCqRnp62DZ2v), [round 2](https://claude.ai/artifact/FJbNz8xutdeTdynbCB6gQT), [review and approval](https://claude.ai/artifact/DtmiYuaqWcob54HQt5rjpB)).
- **Decision:**
  - Data is extracted now, in the private repo only (D-010), alongside the app work: every Monster Manual 2024 creature with habitat, treasure, a short lore summary in Claude's words, encounter tables by habitat and cropped art; the Phandelver and Below creatures and its magic items; PHB spells; DMG treasure tables. DMG traps, hazards, weather and the other magic items come after session 1. Subclasses: SRD for now; Morgan adds the rest later.
  - Every stat block carries a "checked against the page" mark. Only checked entries can be linked to a disc; unchecked ones show a warning in the DM window. Session 1's creatures are all checked.
  - Monster Manual entries are transcribed from page images, with the scan's text and arithmetic checks as cross-checks (pilot: 3 of 20 entries came clean from the scan's text alone). DMG tables are read twice and compared.
  - The app gets an import button that loads a library file from the private repo.
  - After session 1, first phase: import, monster search, a stat block and HP per disc (D-013), portraits shown in the DM window and revealed to the table per monster by a tap, spell lookup, and a treasure roller on the DMG tables with seeded dice (GAME-01). Items not yet extracted show name and rarity only.
  - Character cards (name, AC, HP, passive Perception, speed), typed in by Morgan, are in session 1 (D-003). Full character sheets are a later phase.
  - The table window never receives library data. A test asserts the player view holds no monster, HP or library fields.
- **Why:** Morgan wants the books in the app without typing. The review showed the cost of putting the library in session 1, so Morgan kept only the cards there. The scan's text needed image fixes in 17 of 20 pilot entries, and wrong text such as an immunity can't be caught by arithmetic, hence the checked mark.

## D-027 Initiative, markers and character cards

- **Status:** Accepted (2026-10-28), Morgan took all five recommendations in chat ("Go") and asked that everything works with touch and a stylus. Items 3, 4 and 6 changed by D-028. Item 1's "Players have no discs" changed by D-045: a character may have a token, per character.
- **Decision:**
  1. Enemy discs: Marker (M), pick a colour and a size (1 to 4 inches), tap the map. A disc snaps to the squares and takes the next free letter of its colour. Six strong colours, yellow kept. Select drags a disc. Players have no discs: they use their minis. Discs live on the placed map in its inches, like fog, so they move and turn with it, and taking the map off drops them.
  2. New discs start hidden. A colour is a group, with a DM-only name and one eye switch; each disc also has its own (D-006).
  3. Condition by hand until HP on discs (D-013): fine, bloodied, near death, down. A down disc leaves the table and the turn strip.
  4. Character cards in the left panel: name, AC, HP (current and max, with − and +), passive Perception, speed. Typed once, kept between sessions. DM-only: the table gets names on the turn strip.
  5. Initiative: the DM types each roll; one roll per colour. Ties keep the typed order, and ↑ ↓ swap tied entries only. N or Next turn moves on and counts rounds; entries whose discs are all down are skipped. A hidden enemy's chips reach the strip only once it is revealed. The strip runs along both long edges of the projected area (D-008, D-023).
  6. Touch and stylus: every control is at least 40 px, the bottom tools 56 px; a disc can be grabbed within 22 px of its edge however small it is drawn; a resting palm is ignored while the pen moves a disc or places one.
  7. Disc, condition and fight changes undo with Ctrl+Z (D-024). Character cards are not part of undo, so an undo never takes back typed HP. Save version 5.
- **Why:** session 1 needs enemies the players can name ("I attack B") without giving away an ambush or HP (D-002, D-013). Colour as the group keeps hiding to one tap without a separate group editor (WS-05). Morgan runs the game on a touch laptop with a pen (D-025).

## D-028 Step 6 redo: floating windows, monster HP and stat blocks

- **Status:** Accepted (2026-10-28), from Morgan's review of step 6 and the [sketch](https://claude.ai/artifact/7RHmUtvNBaQGqk7sw95thk): floating windows, party and monster windows, per-disc editing, then "go with recommended for the rest". Changes D-027 items 3, 4 and 6, brings HP on discs (D-013) and the library stat block (D-026) into session 1, and makes disc letters an exception to D-008. Items 1 and 7 changed by D-031: sheets are dockable windows, and controls are smaller.
- **Decision:**
  1. Character cards and monster info move out of the left panel into floating windows inside the DM window: dragged by the title bar, folded to a bar, closed, and reopened where they were left. They never become OS windows, so none can land on the projector. The left panel keeps initiative and the colour groups, with more room.
  2. A Party window with a tab per character: name, AC, HP, temp HP, speed, passive Perception, Insight and Investigation, spell save DC (optional) and notes. Damage takes temp HP first.
  3. A monster window per colour: AC, speed and HP max for the group, a different HP max for any disc, HP per disc, notes. The condition word comes from HP: Bloodied at half or below (2024 rules), Near death at a quarter or below (Claude's proposal, accepted), Down at 0. Without an HP max the manual condition of D-027 stays.
  4. HP changes with a number pad: pick a disc or character, tap the amount, tap Damage or Heal. The engine applies the change (GAME-02).
  5. Book: the monster window shows the stat block from the private library (D-010). The DM imports a library file once; it is copied to `<app data>/library/creatures/`. Only page-checked entries can be linked (D-026); linking fills AC, HP and speed. The table window never receives library data.
  6. Disc letters are drawn once, upright from the bottom edge of the projected picture, with a Flip switch in Table setup. The turn strip keeps its two copies (D-008).
  7. Button sizes stay at D-023's 40 px and 56 px until Morgan tries the laptop.
- **Why:** Morgan found the panel crowded and typing HP not touch friendly, and wants the Monster Manual entry at the table. Floating windows inside the DM window keep DM-only data off the projector (D-002). The six Thundertree creatures are already page-checked, so the stat block costs about one step, not the whole library phase (estimate).

## D-029 Hardening before step 7

- **Status:** Accepted (2026-10-28). Morgan asked for an adversarial audit of the app as built, then said "go with your recommendations" for the fixes that need no design choices. Changes D-025 item 5.
- **Decision:**
  1. Fog never stops taking strokes. A list of 500 ops is baked into one `base` op before the next: seen and explored for each cell at 24 cells per inch (the renderer's mask resolution, so the table looks the same), stored as run lengths. Baking reads the same as replaying the ops at every cell centre (a property test checks it). The 2,000-op limit now only bounds untrusted lists. Save version 7.
  2. Each change reaches the DM window once: the window takes each new state from the bridge in one place and hands it to every panel, and `apply` and `undo` no longer send the state back. Saves are compact JSON.
  3. The app keeps the display awake (`powerSaveBlocker`, "prevent-display-sleep") so Windows can't switch off the projector or sleep the laptop mid-session.
  4. Lock map: a switch beside the map's name. A locked map can't be moved, turned or taken off; Select still drags discs. A newly placed map starts unlocked (since D-032: locked). Like the curtain, the lock is outside undo, and a command a lock refuses leaves no undo step.
  5. A failed save never crashes the app: renames retry briefly (on Windows a scanner or indexer can hold the file), then the DM sees a notice and the save is tried again every 2 seconds; the last good save stays on disk. A window whose page crashes reloads itself, up to three times a minute. An unreadable save that Windows won't move is copied aside instead.
- **Why:** measured on Morgan's PC (Ryzen 7 5800X3D) with fog at the old 2,000-op limit: every change took about 400 ms, as the state was copied once per panel, and the save was 5.9 MB; past the limit new strokes were dropped with only a hint in the right panel. Now: about 9 ms for an HP change and 25 ms for a stroke, about 0.2 s once per 500 strokes to bake, and a 39 KB save. Zoom on the DM map and the floating windows covering the table preview change how the DM screen works, so they go through the planning interview first.

## D-030 Zoom on the DM map

- **Status:** Accepted (2026-10-28), Morgan chose "Pinch + buttons" in the audit follow-up.
- **Decision:** The DM's map view zooms from fitting the whole map up to 8 times: pinch with two fingers (which also pans), the mouse wheel about the pointer, and + / − / Fit buttons over the map's corner. With the map locked, dragging with Select pans; the middle mouse button pans with any tool. Zooming keeps the square under the pointer where it is. The view is the DM's own: it never reaches the table or the save, and a newly placed map starts fitted.
- **Why:** at the laptop's 1280 × 680 a 40 × 28 inch map drew about 11 pixels per inch, too small to paint fog along a wall by finger or pen. Two fingers already cancel a stroke (D-025), so a pinch fits the same gesture.

## D-031 Movable windows and smaller controls

- **Status:** Accepted (2026-10-28). Morgan asked for windows that move "like Visual Studio" and for buttons "smaller by a bit", since a stylus doesn't need big targets. Changes D-012 (fixed side panels), D-023 (40 px controls, 56 px tools) and D-028 items 1 and 7 (floating sheets, button sizes). Items 1–3 SUPERSEDED by D-038 (one panel, no docking); item 4's sizes stand.
- **Decision:**
  1. The map stays in the middle. Initiative, Groups, "On the table now" (with the whole-map fog buttons), the Party sheet and each monster sheet are windows. A window docks in the left, right or bottom area, where windows share a group as tabs and groups stack with dividers; or it floats over the DM window and is sized from its corner. Drag a tab or a floating title bar: a highlight shows where it lands (an area's edge, beside or into a group, or floating).
  2. Areas and groups resize by dragging the dividers. Tab (or Panels) folds every docked window away. The Windows menu shows or hides the map's windows and resets the layout. Sheets close when done and open where they were last, as tabs beside any open sheet by default.
  3. The layout is kept on this laptop (browser storage); it is not part of the table's save. Everything stays inside the DM window, so nothing DM-only can reach the projector (D-002).
  4. Sizes: 32 px buttons, 36 px list rows, 44 px bottom tools, 14 px text.
- **Why:** Morgan's instruction on 2026-10-28, after the audit showed the old floating windows covering the map and the table preview. Docking keeps both in view by default, and Morgan can arrange the rest. At 1920 × 1080 (the size the tests now run at) the map fills most of the window and a monster sheet fits without scrolling.

## D-032 DM window redesign

- **Status:** Accepted (2026-10-28), from the UI review ([round 1](https://claude.ai/artifact/N2LH9mtnUHNT5QydAdB8Zz), [round 2 and draft](https://claude.ai/artifact/To2kRT3RWFcb16mti3cDov)): "Approved with the changes I wrote". Builds on D-031; changes D-023 (top bar, bottom tools) and D-028 (a tap on a disc). Items 1–5 SUPERSEDED by D-038; items 6–10 stand.
- **Decision:** all of it before step 7 (Morgan: "we have time to do all of these").
  1. Window look: framed windows on a dark ground with a 6–8 px gap, slightly rounded corners; the window last touched has a copper outline. Headers: see D-033. A window slides into place in about 0.15 s when it docks or floats.
  2. Window bars: grab a window anywhere on its bar that isn't a button; its own buttons sit in a second row under the tabs, so tab names stay whole; a window folds to its bar; a floating window can be pinned, staying above other floating windows and in place when presets change.
  3. Tools: one Tools window, docked as a strip directly beside the map by default, or floated as a palette.
  4. The map is a window: it moves and tabs but never closes; its own buttons (Lock, Turn, Take off, and zoom: − / % / + / Fit) are its second row. Table setup is a window too. A newly placed map starts locked, so a drag pans the view; unlocked, a drag moves it on the table (changes D-029 item 4). The arrow buttons are gone: Morgan pans and zooms by dragging, two fingers and the wheel; the arrow keys still nudge an unlocked map.
  5. Presets: Prep, Explore and Fight, each remembering its own arrangement; Reset puts one back.
  6. Menus on the top bar (Table, Fight, View); Curtain and Next turn stay as buttons. A status bar at the bottom: saved, table screen, round, zoom, notices.
  7. A tap on a disc opens a small HP pad beside it (amount, Damage, Heal, Sheet); dragging still moves it.
  8. Initiative rolls with a number pad (no on-screen keyboard).
  9. Unbuilt features are hidden (Ping, the scene name) until they work.
  10. Later: a compact/comfortable switch and a shortcut sheet. The colour round is D-033.
- **Why:** Morgan found the movable windows blended in and wanted the DM window rethought around them, from a stylus on a 14-inch screen.

## D-033 Looks: three dark, two light, high contrast

- **Status:** Accepted (2026-10-28), from the colour round ([round 1](https://claude.ai/artifact/BCikF4kJUnR1eN1kHRQBvN), [round 2](https://claude.ai/artifact/QsR6UJcgnXaj39py6Dqjj2), [final](https://claude.ai/artifact/FPq4WeyfgBsefRwU1Vyuap)): "Approved, start building". Changes D-023 (the Ember colours) and D-032 items 1 and 10.
- **Decision:**
  1. Looks for the DM window: dark Ember (the default: a deeper, near-black brown), Deep water (dark teal-grey) and Soot (near-neutral black); light Parchment (the default) and Linen (pale warm grey). Copper-red stays the highlight in every look (D-023). Cut: Midnight and Moonlit paper.
  2. View → Appearance… picks Dark or Light, and the dark and light look; picking a look switches to its mode. The choice stays on this laptop, like the layouts. No keyboard shortcut (Morgan: the menu is enough).
  3. Contrast: text and grey text at least 7:1 on every surface in every look; copper, warning and notice colours at least 4.5:1; a unit test (`src/core/looks.test.ts`) checks every look. Light looks keep full contrast, since Morgan uses them at the desk and in a bright room.
  4. Headers: a line under every window header, and the window in use has a copper header as well as its copper outline. A floating window is copper only while in use.
  5. HP keeps green, orange and red, always with a sign or word: Damage and Heal carry − and +, and the Party sheet shows its condition word beside the bar.
  6. The map, calibration and table previews stay black in every look, since they show the table; the table window never changes (D-023).
- **Why:** Morgan liked the deeper Ember best but asked for several looks to choose from, dark and light, and wanted to switch between them. 7:1 suits reading at a glance in a dim room or in daylight. The line under each header plus the copper header makes the window in use easy to find without colouring every header.

## D-034 Ping, pins and reopening (step 7)

- **Status:** Accepted (2026-10-28), from the [step 7 form](https://claude.ai/artifact/UmVczUweJXm3EdVEXRJNm7). D-039 adds link pins, which a tap with Select opens. Builds PLAN.md step 7. Two behaviours change: sheets no longer start closed each run, and placing a map switches the test grid off.
- **Decision:**
  1. Ping: a Ping tool (P). A tap pings the table: thin white rings, at most two at once, for about 2 seconds, around a fading dot. Pings are moments: never saved or undone, and not shown while the curtain is down. The DM sees the rings over the map too, faint under the curtain.
  2. Pins: holding still with Ping for half a second leaves a pin; a tap on a pin takes it away; Table → Clear pins removes them all; Ctrl+Z undoes all three. A pin is a white diamond with a ring. Under Ping, "Players see" or "Only me" sets who sees new pins; the DM's own pins are hollow copper on the DM's map and never reach the table window (D-002). Pins live on the map in its inches, like discs, at most 40. Save version 8; older saves load with no pins.
  3. Reopening: the Party and monster sheets open when the DM window closed open again where they were; a monster sheet whose colour has no discs left is dropped. Docked windows such as Initiative already kept their place.
  4. From the audit: Remove on a character card asks first ("Remove Ash? This can't be undone.", Keep or Remove). The turn strip covers about 0.75 inch of map instead of about 1 inch (chips just taller than their text, same text size). Placing a map switches the test grid off. The placeholders were already hidden by D-032.
  5. Not in step 7: Morgan also asked for marks, symbols and freehand drawing on the map. Settled in D-035.
- **Why:** rings read from every side of the table without covering the minis or pointing one way (D-008); white stands apart from the six disc colours. A separate tool keeps a tap with Select for a disc's HP pad and a drag for panning (D-032). Pins in undo match discs and fog.

## D-035 Freehand drawing before session 1; symbols, shapes and labels after

- **Status:** Accepted (2026-10-28), from the [drawing form](https://claude.ai/artifact/3BtQEkjjm5cJ7pCes2r4Uw). Adds freehand drawing to session 1 (D-003).
- **Decision:**
  1. A Draw tool (D). Lines are drawn with the pen, a finger or the mouse, for paths, areas and where traps are.
  2. Under Draw: who sees new lines (players, or only the DM: dashed on the DM's map and never sent to the table, D-002); how long (lasting, or fading after about 10 seconds, the last 3 fading out); colour: white, cyan or pink, none of them a disc colour.
  3. Lasting lines live on the map in its inches, like pins: undoable, saved (save version 9), at most 100 lines of up to 400 points. A fading line is a moment, like a ping: drawn on the table, never saved, and gone under the curtain.
  4. Rubbing out: a tap on a line, or the pen's eraser over it; Table → Clear drawings removes them all.
  5. After session 1: symbols (X, skull, fire, star/treasure, danger/trap, door), shapes (a line with its length, a circle) and labels written twice (D-008). Shapes join the ruler and spell templates in Battle drama (PLAN.md).
- **Why:** Morgan wants to mark traps, paths and areas at the table, and chose freehand now and the rest later, so session 1 isn't pushed back far. The same two switches as pins (who sees, how long) keep one rule for marks on the map.


## D-036 Maps and monster tokens

- **Status:** Accepted (2026-10-29), approved by Morgan in the maps and tokens interview ([round 1](https://claude.ai/artifact/XmKuvAKNAt1LjGoYDCV4MR), [round 2](https://claude.ai/artifact/Csn63Q1Sx2BtGEDHESXJLe), [final](https://claude.ai/artifact/FeT13w8okCXeqrcCSjvy4s)). Adds four pieces to session 1 (D-003); changes D-024, D-026, D-027 and D-028 as listed. D-039 brings saved spots forward into scenes.
- **Decision:**
  1. Before session 1, in order: (a) feet per square (5 or 10) asked at import and stored on each map, while 1 square stays 1 inch on the table, plus a magnifier under a corner while it is dragged; (b) an HP ring round each disc on the DM map only, green to amber to red; (c) a patch tool: swipe to fill a room number from its edges, or clone clean floor over it; (d) revealed tokens.
  2. Patched maps: the table gets its own patched copy, and the main process checks which window asks before serving a map, so the table can never load the numbered original. A test proves it.
  3. Revealed tokens: one tap on Reveal shows a group's picture in its coloured ring. 1-inch tokens show a creature-type symbol by default, and a group can be switched to its portrait; 2 inches and up show the portrait. Symbols are drawn in code by Claude (SAFE-05) and follow the stat block's creature type, or are picked for an unlinked group. The letter sits on a badge inside the ring, or on a tab below the token when the disc is marked "Mini on it". Portrait art comes from the private library file (cropped by Claude; Morgan may touch it up), or from a picture Morgan picks.
  4. Exception to D-026 and D-028: the table window may receive the picture or symbol of a revealed group, never its name, stats or notes, and nothing before Reveal. The player-view test checks exactly that.
  5. After session 1, at the start of the library phase: corner snapping to grid lines; PDF page import with pdf.js (Apache 2.0, approved under SAFE-03); library maps that arrive ready to place; map library tidy-up (rename, thumbnails, groups by adventure set at import, a Removed list Morgan empties); a down monster leaves a faded, crossed-out mark until cleared, and still leaves the turn strip (changes D-027 item 3); place a group by count; size from the stat block counted in feet on the map's scale (Large is 1 inch on a 10-ft map); monster search. Saved spots on big maps: later. Big maps are dragged, as now.
  6. If the laptop arrives first, the rehearsal (step 8) runs with what is ready; the rest lands before session 1.
- **Why:** Thundertree is a 10-ft map and a keyed DM map, so it needs the scale setting and a way to hide room numbers without hiding the floor. Morgan wants monsters to look like monsters and chose to build it all. The review measured a 1-inch token at about 40 projector pixels (estimate), where a portrait blurs, so symbols are the default there and the table photo decides (VER-07).

## D-037 Plan audit: scenes and map annotation first, merges and cuts

- **Status:** Accepted (2026-10-29). Morgan asked for an adversarial audit of the plan, then said "do what you recommend". Supersedes D-017; changes D-003, D-007 and D-025 item 8. Item 3's order and item 7's light-radius shape changed by D-040. D-039 moves scenes (item 4) before session 1. D-043 brings back the dice roller (DM only), line of sight and the NPC conversation player from item 7.
- **Decision:**
  1. Before the rehearsal (step 7g): keep the last 3 saves so a bad state can be rolled back after a restart, and a Table → Problem report that copies the app version, displays and recent errors as text. Built: an earlier save is copied into `<app data>/earlier-saves/` when the app starts and at most every 10 minutes while things change, skipped when it matches the newest, so restarts can't push good saves out with copies of a bad one. Table → Earlier saves… lists them with time, map, discs, round and party size; going back first keeps the table as it is now as an earlier save, clears undo, and keeps the screens, calibration, curtain and letter flip as they are. The report holds screens, the table's surface, save size, notices and the last 50 problems (main-process problems and page console errors), never the game's contents; it is copied and shown in a pop-up.
  2. The rehearsal follows `docs/REHEARSAL.md`, with a pass line and evidence for each part. Anything that fails is hidden for session 1, not redesigned.
  3. After session 1, in order: scenes, map annotation, library, battle drama, living effects, story tools, generator, later (PLAN.md).
  4. Scenes: a scene keeps a map with its fog, discs, pins, drawings and fight. Scene switching, the per-scene curtain, saved spots and the world map join it.
  5. Map annotation: rooms, walls, doors and materials traced on imported maps. One-tap room reveal, doors, room notes and living effects' materials use it; the generator produces the same annotation.
  6. Merges: monster search and spell lookup become one book search; place by count and size from the stat block join it as "adding monsters"; the map follow-ups become map intake; ruler, shapes with lengths and spell templates become one measure tool; map symbols reuse the token symbols; down marks join conditions, which gain durations and concentration counted on Next turn; the encounter builder and encounter tester are one; item handouts appear once, in story tools; room notes, story tracker and Far Realm tracker move to story tools; weather becomes an optional layer of living effects.
  7. Cuts: automatic line of sight (replaced by a light-radius fog shape; camera tracking stays in Later as the only route to it), the dice roller, the name and loot generators, and the NPC conversation player until it is defined.
- **Why:** the state holds one map, and taking it off drops its fog, discs, pins and drawings (`src/core/table.ts`), so a session with two locations would lose prep. One-tap rooms, doors, room notes and material tags all needed map structure that only the generator would supply, while Morgan's maps come from the book. Automatic line of sight had nothing to see from: it was limited to markers the DM moves (D-007), and players have no discs (D-027). Players roll real dice (D-013). Several items were listed twice across phases. The rehearsal had no pass criteria, and the audit's save rotation and problem report were never built.

## D-038 DM window: the map first, one panel, one word per idea

- **Status:** Accepted (2026-10-29), from the [usability audit](https://claude.ai/artifact/R1TJm1AfCyvqSuktZjiSyD) and the layout interview ([round 1](https://claude.ai/artifact/BLvKT9sMLPEecrEdGC5dKX), [review and final](https://claude.ai/artifact/GwwNfsNY3ssddwUbF5tr98)): "Approved, start building". Supersedes D-031 items 1–3 and D-032 items 1–5; changes D-023 and D-025 (tool names and keys) and D-034 item 3 (how sheets reopen). Built in steps 7h–7j (PRs #27, #28 and the 7j PR).
- **Decision:**
  1. The map fills the DM window beside one panel on the right (Morgan holds the pen in the right hand). The tools stand in a column on the map's left edge, inside the map's frame, so they never cover it. The docked and floating windows, presets and View → Edit layout go. The panel's edge drags to resize it, and its width is remembered; Tab folds it away. The stored layout gets a new key.
  2. The panel has tabs: Setup (table screen, Calibrate, map library, party roster), Explore (the fog buttons, groups with On table / Off table switches) and Fight (the Encounter list in turn order). During a fight a turn strip (round, whose turn, who is next) is pinned above every tab and sheet. Start fight switches to Fight, End fight back to Explore. A thumbnail of the table sits at the top of every tab, and holding it shows it big.
  3. One Encounter list replaces Initiative and Groups. The party shows as a list with HP bars; tapping a name opens the same HP pad as tapping a disc. Sheets open in the panel below the turn strip, with Back, one at a time; the panel reopens the tab and sheet that were open.
  4. Words: the fog tools are Uncover (U) and Dim (G); the whole-map buttons are Dim what's in view, Uncover all and Cover all. Discs are On table / Off table, a switch with the word on it. A group's art button is Show picture. Each idea gets its own icon.
  5. Calibrate and map import use the whole window, with Cancel and Done fixed at the bottom. The empty map shows a checklist: table screen, calibrate, import a map, add the party; each step ticks itself.
  6. Window headers grow to 13–14 px in sentence case. One end-to-end journey runs the DM window at 1280 × 680; the suite stays under 60 s (D-020).
  7. Built after step 7g and before the rehearsal, as three steps (PLAN.md 7h–7j). The rehearsal waits until they are done.
- **Why:** At the laptop's 1280 × 680 the docked windows left the map about 30% of the screen and discs about 18 px across, the tool options were icons with names only in tooltips a pen never shows, and "Reveal" and "Hide" each meant three things. A sheet replacing the list would hide the turn order mid-fight, hence the pinned strip. The rehearsal should test the screen session 1 uses.

## D-039 Scenes before session 1

- **Status:** Accepted (2026-10-29), approved by Morgan in the scenes interview ([round 1](https://claude.ai/artifact/Y3uEnGfJziZzL4rDMKDhHg), [review](https://claude.ai/artifact/FwVL85QKKZwQoRzDg93s8s), [final](https://claude.ai/artifact/Vyme4FqB9tfjD2U6WNhQVR)): "Approved, start building". Changes D-003 (scenes join session 1), D-037 item 3 (scenes move before session 1), D-023 (the curtain per scene), D-034 item 2 (link pins) and D-036 item 5 (saved spots now). Item 3 widened by D-050: the table may also load the shown handout's picture.
- **Decision:**
  1. A scene holds a library map with its place, turn and lock on the table, fog, discs, groups, pins, drawings, a paused fight, saved spots, its curtain kind and the DM zoom. One library map can be in several scenes. The party, calibrations, Flip letters and the B curtain are shared. Old saves upgrade: the placed map becomes the first scene, named after the map (save version 13).
  2. Switching scenes is one command that also drops the black curtain; it is not undoable. Pings and fading lines end. Each scene keeps its own undo history for the run. A fight stays with its scene, paused; several scenes may each hold one, and the turn strip shows only the current scene's.
  3. The table window may load only the current scene's map and curtain picture; scene names, link targets, other scenes and reset copies never reach it (D-002). The player-view test covers several scenes. B and the Curtain button always mean black; a scene's curtain kind shows only on switching to it.
  4. Step 7k (needed for session 1): scenes keep everything; a Scenes list in Setup (add from a library map, rename, reorder, copy, delete to a Removed list emptied by hand); the current scene's name at the top of the panel switches in one tap; earlier saves count their scenes. When removing library maps arrives (D-036 item 5), a map a scene uses can't be removed. Built in step 7k: waiting scenes reach the DM window without their fog, discs, groups, pins and drawings (`dmStateOf`), and each scene's DM zoom is kept for the run.
  5. Step 7l: curtain kinds black, a chosen picture, or a title (player-facing text shown twice, D-008, separate from the DM-only name); saved spots (drag, Save spot, name; a tap slides the map there on the grid, even when locked); Mark ready and Reset (everything as it was at Mark ready). Saves stay one file: measure write time with 20 scenes on a production build and split only if it is slow. Built in step 7l (save version 14): pictures are kept in `<app data>/library/curtains/`, and the table may load only the picture its curtain shows now. Measured 2026-10-29 in the cloud container (the laptop's speed is not known): 20 used scenes with ready copies made an 8.3 MB save taking about 160 ms, 126 ms of it building the text and 19 ms writing; reusing unchanged scenes' text brought it to about 36 ms, so the save stays one file. An extreme case, 20 scenes each full of long lines: 42.5 MB, about 240 ms.
  6. Step 7m: the world map is a scene with its own fog; link pins open a scene with a Select tap (Ping still removes; link pins start Only me); a party marker the DM drags, which players see and which stays between visits; a World map curtain kind showing the world map's player view. Built in step 7m (save version 15): the curtain kind is another scene (`{ kind: "scene" }`), usually the world map, shown through `playerViewOf` without its fight; the table may load that scene's map only while it is the curtain. A Party marker button on the map bar puts the marker down with the next tap, and Select drags it. A Select tap on a pin opens a pop-up to link it, or to open the scene it links to; the DM map names the linked scene beside the pin.
  7. Later: scenes grouped by adventure (Soon); editing a scene while another is on the table. The rehearsal gains a step: switch scenes with minis on the map. Table size is planned as 24 × 42 squares (a 2 × 3.5 ft board) until the rehearsal measures it.
- **Why:** session 1 uses 2 or 3 places, and today taking a map off loses its fog, discs, pins and drawings. Eight pieces were marked Now; the review staged them so only step 7k holds session 1 back. A two-step switch could flash the next scene, and the table window could load any library map by id, so both close here. A picture under B would project art in a hurry, so B stays black.

## D-040 Sight: Look from here, discs hidden in fog, walls that block light, sight and sound

- **Status:** Accepted (2026-10-29). Morgan asked for research into Arkenforge with an independent audit ([report](https://claude.ai/artifact/Bq9i76akbah11aL3TyoZ3K)), then said "integrate this into the plan". Changes D-037 items 3 and 7 and PLAN.md's phase order. D-043 moves item 5's marker per character with live sight into the Sight phase.
- **Decision:**
  1. A new phase, Sight, comes right after map annotation and before the library (PLAN.md). In order: enemy discs hidden in never-seen fog, doors that open and close (moved from Battle drama), then Look from here.
  2. Look from here replaces the light-radius fog shape. A tap where a mini stands uncovers what can be seen from that point, cut off by walls and closed doors and, on a dark map, by the light range (a torch, a lantern, darkvision). It adds one ordinary Uncover op per tap, so saving, undo and baking work as they do now; the sight shape is worked out in `src/core/`. Bright and dim light show the same. On a dark map the table shows the furthest anyone sees (one projector), and Morgan rules on stealth and cover (D-014). Light ranges are checked against the SRD 5.2 text before building.
  3. Map annotation traces walls, doors and windows (a window blocks nothing by default), and each blocks light, sight and sound separately (Arkenforge's model). Wall files for book maps live in the private library (D-010); Claude may trace them from the map picture at prep. Tests and screenshots use made-up or SRD maps.
  4. Discs hidden in fog: the player view (`playerViewOf`) leaves out discs in never-seen fog, so their positions never reach the table window (D-002). The DM map marks them hidden by fog. It only hides: a disc set Off table never shows. Whether the centre or any part of the disc counts is settled when the phase is planned.
  5. Not planned: a marker per character with live sight (unlike D-039's world-map party marker, which only shows where the party is). Revisit after a session or two with Look from here. It would need a live sight layer outside the fog op list, a separately saved "seen before", a fourth drawn state for dim light, and a speed check on the laptop, about 3 steps (estimate), plus a drag for every mini that moves. Light sources on the map and a time-of-day tint go to Later, each after a projector photo. Mini detection, map art packs, 3D dice and video export from Arkenforge are not for Terra.
- **Why:** Morgan wants lighting that follows where they place the minis. In `src/core/fog.ts` an Uncover sets seen and explored together and Dim what's in view covers the whole map, so live sight from markers can't reuse the op list, while one tap per look can. The tap also avoids mirroring every move, the reason D-037 cut automatic line of sight. Today `playerViewOf` (`src/core/table.ts`) filters discs only by their On table switch, so a disc left On table shows in black fog. Arkenforge users report that walls on imported maps are the fragile part, so annotation gets the blocking flags from the start.

## D-041 Map generator concept: for testing only until its design phase

- **Status:** Accepted (2026-10-29). Morgan asked for preliminary map generation with wall and object detection and lighting, then: "make sure they are for testing purposes only until we go through the design phase for this. We can still use lessons learned from this when we do the design." [Test run page](https://claude.ai/artifact/Gs8EnBJbwqFJghRbyVyu64).
- **Decision:**
  1. `src/core/mapgen.ts`, `mapdraw.ts`, `detect.ts`, `light.ts` and `rng.ts`, and `scripts/maps.mjs`, make seeded test maps (dungeon, cave, ruins, town) with walls, doors, objects, lights and areas, and score the detector against them. They are for tests and prep experiments only: nothing in `src/main/` or `src/renderer/` imports them, and a unit test checks that. Using any of it in the app waits for the generator's planning interview (PLAN.md), Sight (D-040) or map annotation, which decide afresh what to keep.
  2. Findings for those designs. The generator's annotation (walls, doors with open or closed, solid objects, lights, room and area outlines with materials, in inches) worked as a format for tests. A wall-cut visibility polygon per light gave correct bright, dim and dark areas with shadows from walls, closed doors and solid objects, the shape Look from here needs. The detector found 100% of walls, objects and closed doors on generated pencil maps (doors need a picture of 20 pixels per inch or more), but on 5 painted Lost Mine battle maps, scored against their VTT walls, only 4–35% of what it found were real walls: dark-ink rules don't transfer to painted art, so real maps need hand tracing or a different method. A detector that finds no doors lets light through every doorway; closed doors must block like walls. Light ranges used (torch and lantern 20 ft bright + 20 ft dim, hearth 10 + 10, fungus 10 dim) are placeholders, not checked against the SRD.
- **Why:** the generator, Sight and map annotation each get their own planning interview; a concept built ahead of them shouldn't decide their design by being already wired in.

## D-042 Pictures without squares fill the table

- **Status:** Accepted (2026-10-29). Morgan, on the world map preview: "we want this to be in the proper orientation so it is larger. Images should get to fill as best they can without distortion."
- **Decision:** Map import has a Fill the table button for pictures with no squares, such as a region map. The whole picture is used, sized in whole inches to fill the part of the table the projector reaches, turned a quarter if that makes it bigger, and centred; its shape changes by at most 1.5% (`fillTable` in `src/core/map.ts`). Maps with squares keep 1 square = 1 inch (D-005). Curtain pictures already fit whole (D-039). Turn (on the map bar, once the map is unlocked) turns any map a quarter clockwise about its middle, so it stays in place; its corner moves by whole inches, so squares stay on the table grid, and four turns come back to the start.
- **Why:** a tall region map left unturned filled 17 × 23 inches of a 42 × 24 board; turned it fills 30 × 22. Place names then face a short end of the table, which Morgan accepted for the bigger map.

## D-043 Back from the cuts: a DM dice roller, line of sight, NPC conversations

- **Status:** Accepted (2026-10-29). Morgan, after reading the plan page: "bring back dice roller but only for the DM. Preferably animated but that can come later"; "bring back line of sight as we will be working on that soon"; and a definition of the NPC conversation player, "definitely a later addition". Changes D-037 item 7 and D-040 item 5.
- **Decision:**
  1. Dice roller, in Battle drama: for the DM's own rolls only. Rolls show in the DM window and never reach the table window (D-002); players still roll real dice (D-013). Rolls use the seeded generator (GAME-01). It starts plain; an animated roll is a later step of the same phase.
  2. Line of sight, in the Sight phase after Look from here: a marker per character that Morgan moves on the laptop, with the table uncovering what that marker sees as it moves. This is D-040 item 5's design, now planned rather than parked: a live sight layer outside the fog op list, a separately saved "seen before", a fourth drawn state for dim light and a speed check on the laptop, about 3 steps (estimate). Its exact shape, and whether Look from here ships first on its own, is settled in the Sight planning interview.
  3. NPC conversation player, in Later: Morgan shows an NPC's picture on the table and plays audio recorded for them at prep. When NPCs talk to each other, Next shows the next NPC's picture and plays their clip. Clips are saved files, so play needs nothing online (D-015). Pictures from Morgan's books stay in the private library (D-010).
- **Why:** the dice roller was cut because players roll real dice; a DM-only roller doesn't change that and saves Morgan dice behind the screen. Line of sight was cut because nothing could see the minis and mirroring every move is work; Morgan wants it anyway and it sits in the next phases, so it is planned now with that cost stated. The NPC player was cut only because it was undefined; Morgan has now defined it.

## D-044 Map annotation: walls, openings, rooms, areas, VTT import

- **Status:** Accepted (2026-10-29), from the annotation interview ([round 1](https://claude.ai/artifact/J5kSTU4AS96zwhwsbcudg7), [review](https://claude.ai/artifact/6hkYeaHBJGvFxnrwyQvoTH)). Morgan agreed every finding and approved in chat: "Done and approved please build". Scope in Morgan's words: "I want everything mentioned to be in this phase preferably but if it's not reasonable like some of the room stuff that can be pushed to soon or later." Changes D-025 item 8 (rooms arrive here) and PLAN.md item 2. Item 6 changed 2026-10-31 (Morgan, in chat: "switch to the even grow"): the grow no longer skips secret doors.
- **Decision:**
  1. Annotation belongs to a library map, in the map's own inches, so it moves, locks and turns with the map like fog (D-025). It is DM-only and never sent to the table window (D-002); a room uncover is an ordinary Uncover op. Re-importing a picture makes a new library map whose annotation starts empty.
  2. Annotate opens a whole-window editor from the map library, with Cancel and Done (like import, D-038 item 5) and its own undo. Pen first: zoom, the import magnifier under the pen, a wider grab for existing corners; a finger pans.
  3. Walls: tap corners, snapped to ¼ inch; freehand for caves, smoothed into straight pieces and not snapped; any wall end within ⅛ inch of another joins it. Pillars, boulders and trees as a circle or a closed loop. Walls are lines with no thickness. A walls switch on the DM map bar, off by default.
  4. Openings are lines of four kinds: Door, Secret door, Window, Opening (an arch or broken wall that closes a room but blocks nothing). Blocking per kind follows D-040. Whether a door is open, or a secret door has been found, is kept per scene; Reset sets it back to Mark ready (D-039).
  5. Universal VTT import (.dd2vtt, .uvtt, or a library VTT file with its picture) makes a new library map from the VTT's own picture and grid, skipping the four corners; walls and objects come in as walls, every portal as a door open or closed as in the file (Morgan changes windows by hand); lights and environment are ignored until light sources (Later). Claude traces book maps without VTT files at prep and writes them as VTT files in the private library, so the app has one way in (D-010). Library check 2026-10-29: 18 of 30 fan battle maps have VTT files; the 10 town and building maps have 5–76 walls each, the 8 night encounters only lights; the official maps have none.
  6. Rooms: draw an outline, or tap inside walls and openings that close it; a tap that would leak says so and asks for an outline (outlines are built first). Rooms are stored as their own outlines and don't overlap; a short DM-only name or key number. With Uncover a tap uncovers the room and with Dim it dims it; a drag still paints. The uncover grows ½ inch to show the walls, clipped so it never enters another room. Past a secret door it grows as past any wall, so the wall shows unbroken; a secret door marked on the map art is painted out of the table's copy with the patch tool (D-036) at prep.
  7. Areas: outlines that may overlap rooms, tagged with a material (stone, wood, earth, grass, water, ice) or difficult terrain, DM map only. Rooms take a material too.
  8. Wall check: in the editor, a tap shows the light from that point cut by walls and closed doors, DM only, to find gaps before play. It is the visibility shape Look from here needs (D-040, D-041).
  9. Built as four steps (PLAN.md 2A–2D): walls editor; VTT import and prep tracing; rooms; areas and the wall check. If a step runs long, the clipped grow and materials move to Soon first.
- **Why:** a tap-to-find room leaks through any unmarked gap, hence the Opening line and outlines first. A ½-inch grow passes thin inside walls, hence the clip at other rooms. Skipping the stretch along a secret door left about 2¼ inches of wall black (measured in a unit test of step 2C), a gap that pointed at the door, so a marked door is patched out instead. VTT walls are in squares from the picture's corner and only line up on that picture (checked in the library files: portals carry no door, window or secret type). Rooms linked to walls by id would break on every wall edit.

## D-045 Player character tokens

- **Status:** Accepted (2026-10-30), from Morgan's [token choices](https://claude.ai/artifact/XmWb3JnJY8eECwx12SkgmF), then "i approve". Changes D-027 item 1 (players have no discs). The research recommended no moving player token for session 1; Morgan chose tokens knowing the dragging cost.
- **Decision:**
  1. Per character: a character may have a token on a map or none, with or without a mini on it. A token lives on the placed map in its own inches (saved with the scene, undone like a disc), always 1 inch, snapped to a square. Save version 16.
  2. The DM moves tokens: Place on map on the Party sheet, then a tap; Select drags; a tap opens the character's HP pad. The table isn't a touch surface.
  3. Look: a square tile with the picture, a colour from a list kept apart from the enemy discs' colours, and initials. Square so the corners show round a mini's base and it never reads as a round enemy disc. With a mini on it, the initials move to a tab below.
  4. Each token faces its player's long side (near or far), whatever Flip letters does to the discs.
  5. Pictures: pick a file on the Party sheet, crop by hand with a token-size preview, saved as a 512 px square WebP in the app's data folder (the curtain picture store). Never in this repo (D-010).
  6. The table gets a field-by-field view (D-002): initials, position, colour number, picture key, side, mini, whose turn, down at 0 HP, and the conditions the DM ticks, as icons above the tile (three, then +). Never the name, HP, notes or other card fields. The main process serves a character's picture to the table only while their token is on the table.
- **Why:** Morgan wants characters shown with images (2026-10-30, "that will actually be important"). The research calculated that a 25 mm base hides nearly all of a 1-inch round token but leaves a square's corners, and that faces alone are weak at about 45 pixels, hence colour and initials. Flip letters would have turned pictures upside down for one side. Keeping the mini test to a table photo (VER-07): whether a picture or a plain light tile suits minis better is still open.

## D-046 Streamlining rule and the similar-apps Wants

- **Status:** Accepted (2026-10-31). Batches placed in PLAN.md as steps 7n, 7o and 8b (Morgan, 2026-10-31: "make sure the batches are in the formal plan"). Morgan answered the [Wants review](https://claude.ai/artifact/P9egMjv9LBUoNJEPdEWBRq) with "Take all your recommendations", which covers the rule, the timing and every card. The Wants came from the [similar apps research](https://claude.ai/artifact/EMsAgY1w1Ls7oyMGWDs6Ma) (18 Want). Lifts the feature freeze (D-039) for Batch 1 only. D-027 item 5 stays: no reorder arrows.
- **Decision:**
  1. Streamlining rule: a new feature can't add a permanent row to the panel, and can't add a per-scene setting unless the default works untouched. Every review, adversarial ones included, checks for added steps; prefer defaults and automatic behaviour over new buttons, settings or prompts.
  2. Batch 1, now, DM side only:
     - The roll pad stays open after Set and moves on to the next one without a roll; it closes when everyone has one, or after Clear.
     - Start fight switches the map to Select.
     - Retyping the current creature lower (a held turn or a wrong roll) hands the turn to the next one that still takes turns, so Next turn no longer skips those it jumped. Retyping higher leaves the turn where it is.
     - Uncover all takes a half-second hold, the gesture pins use; a tap says "Hold to uncover all". With the curtain down a tap is enough. Enter on the button acts at once.
     - Sheet on turn: when a colour linked to a monster gets the turn, its sheet opens, unless another sheet is open; one opened this way closes when the turn moves on, unless the DM is editing it. On trial: it comes out if it gets in the way in a mock round.
  3. Batch 2 (PLAN.md step 7o), built before the rehearsal (Morgan, 2026-10-31) and judged together in its table photos (VER-07). The grid is the existing Grid button, now kept per scene: a bright ring outside the base on every disc of the colour whose turn it is; a light centre under minis through the existing Mini on it switch; one map brightness slider in Setup, set once (try the projector's settings first); a grid on/off per scene, default off, with a dark-edged line and no clipping unless a photo shows lines on black look wrong; discs of 3 inches or more see-through automatically.
  4. Batch 3 (PLAN.md step 8b), right after the rehearsal, never delaying session 1: hold a disc to lift and move its whole colour, undone in one step; Place party, one button on the Party sheet and one tap, in roster order, for characters with a token in another scene (the party's last map; with none anywhere, the whole party), in a row from the tapped square; legendary action pips on the group row in a fight, counted from the stat block's Uses line when the group is linked, refilling on its turn, DM only (D-002); a drag with Ping leaves a short red trail on the table that fades in about a second, nothing saved.
  5. Later, each in a planned phase: roll tables with the treasure roller in Library (book tables in the private library, D-010; rolls DM-only); a cue as a hidden group linked to a room, uncovered with it, after step 2C, no sound; height tags with Measure in Battle drama; more wall kinds in Sight.
  6. Replaced: an enemy's move shows as a ring where a visible disc lands, not a walking path; fades come later as a soft fade-in on uncover and on lifting the curtain, no setting, and B stays instant.
- **Why:** the review found most Wants could be built without new buttons, and that entering initiative took about 28 taps for 7 entries (estimate) because the pad closed after each roll. At the laptop's 1280 × 680 the panel is already full at about 7 rows (estimate). A walking path or a B fade would redraw the shared fog canvas and could show a route through fog or the map during a panic blank.

## D-047 Sight: follows tokens, per-scene setting, built before session 1

- **Status:** Accepted (2026-11-01). Morgan approved the spec on the [approval page](https://claude.ai/artifact/FUdEiS1qeb8WyNhaiJVYsi) ("Approved, start building") after [round 1](https://claude.ai/artifact/LqReE9S5xvJ8YyGR5biVQw) and the [review and round 2](https://claude.ai/artifact/TuP8RVmukWHzrtxsT8bVoJ). First use of the `write-spec` skill. Two build decisions in S1 and one in S2 (Morgan, 2026-11-01) are in the spec's Decisions section; S2's moves darkvision and light in `sightKey` to S4. Morgan later confirmed "Keep Dark as built" (relayed by the planning session, 2026-11-01): "On, dark" stays in the Sight form and sees as On until S4. S3 needed no build decision. S4 needed none either: the torch (40 ft) and hooded lantern (60 ft) radii come from the official SRD 5.2 PDF, recorded in the spec's Decisions. S5 (Morgan, 2026-11-01): built now, merged only once the laptop's Problem report shows "Slowest sight update" under 8 ms with four tokens (cloud numbers can't pass); one build question, answered "Appear on drop": hidden enemies show at the drop, not during a drag. Changes D-003 (Sight is built before session 1), D-040 items 1, 2, 3 and 4 (order; sight follows tokens instead of a tap; walls block light and sight only, no sound; enemies hide in dimmed fog too, by any covered square's centre) and D-043 item 2 (live line of sight is the token drag itself, gated on speed).
- **Decision:** [docs/specs/sight.md](specs/sight.md) is the design. In short:
  1. One Sight setting per scene, Off / On / On and dark, default Off; Off is today's Terra. Set with a `Sight: Off` button on the map bar beside Walls (2026-11-06; it started in the scene's ⋯ menu, where Morgan couldn't find it).
  2. With Sight on, every change to tokens, doors or who can see re-looks from every token's centre: a `dimSeen` and one reveal outline per seeing token, run by main because the walls live in the library. It doesn't run after switching scenes or Reset, or on a map with no traced walls.
  3. Enemy discs show to players (discs and turn-strip chips) only while the centre of a square they cover is seen.
  4. Doors and secret doors open and close per scene with a Select tap whenever doors are drawn.
  5. Darkvision and carried light per character limit sight on dark scenes.
  6. Only movement needs undo: a re-look shares its command's undo step when that command is undoable.
  7. Live sight while dragging is merged only if the laptop's slowest sight update is under 8 ms with four tokens (built before that number, Morgan 2026-11-01).
  8. Fog packs in a background worker, not inside a command (Morgan, 2026-11-01, after S1's bench measured a 334–516 ms stall every ~100 moves); `addFog` bakes in place only at 1,900 ops as a fallback.
  9. A token standing inside a pillar or a closed wall loop (a tree trunk, a bush, a boulder) looks out of it: that shape's pieces are skipped for that token only, and from outside the shape still blocks (Morgan, 2026-11-06, with the walls pass: trees as trunk-sized pillars, shrubs and boulders as circles or short lines matching their footprint, cave and uneven walls as freehand runs).
- **Why:** Morgan's own words asked for sight "dynamic with where the player tokens are", which a tap per look can't give. A grid-indexed wall check measured 3.0 ms instead of 82.9 ms on a 1,974-piece map (cloud, not the laptop), which makes re-looking on every move affordable. Three fresh-context checks of the spec found the original design ran sight where the walls aren't loaded, leaked hidden enemies through the turn strip, revealed everything on maps without walls, could overflow the fog list in a save, and read the wrong scene under a curtain; all were fixed before approval.

## D-048 Cover brush and Eraser

- **Status:** Accepted (2026-11-02), Morgan's answers on the [Cover Brush and Eraser form](https://claude.ai/artifact/CaAPVSmbo2BAcGCuvss9rJ), every recommended option. Changes D-025 item 3 (painting can now go back to black) and adds a way to rub out D-035's lines and D-034's pins.
- **Decision:**
  1. A Cover tool (C), a moon, after Dim: it paints back to black, as if the players never saw the area. It uses Brush, Outline and Box and the brush sizes, like Uncover and Dim, and a tap in a traced room covers the room. Fog ops carry `mode: "cover"`; old saves read unchanged.
  2. The pen's eraser end still dims on every fog tool.
  3. An Eraser tool (E) after Draw. A swipe takes away every lasting line and pin it touches, the DM's own included; each line goes whole. They leave the DM map at once and the table on lift, as one `erase` command, so one Undo brings back the whole swipe. Enemy discs and the party marker are not erased.
  4. On a short window (under 760 px tall, the laptop at 150%) the tools stand two to a row, so a fog tool's options and Undo fit without scrolling; the strip is 52 px wider there.
- **Why:** Morgan asked for a cover brush and an eraser for drawn items. Black could only come back with Cover all or Undo, and lines and pins each came off a different way. Discs stay out because a hurried swipe could take an enemy and its HP off mid-fight. Eight tools in one column at 680 px pushed Undo out of sight with a fog tool picked (it already overflowed by up to 45 px on main), so the column became two.

## D-049 The DM laptop runs Linux

- **Status:** Accepted (2026-11-05), Morgan in chat: "this will be the laptop and it will be linux". Changes D-001's Windows laptop.
- **Decision:**
  1. The DM laptop, the HP Pavilion x360 14", runs Ubuntu 26.04 with GNOME on Wayland. The app is built on the laptop from the repo with `npm run install:linux` (an unpacked Electron build in `release/linux-unpacked`, a launcher in `~/.local/bin` and an app-grid entry), and rebuilt the same way after each update.
  2. The launcher starts the app through XWayland (`--ozone-platform=x11`). The install makes `release/linux-unpacked/chrome-sandbox` root-owned with mode 4755 through `sudo` (added 2026-11-06): Ubuntu restricts unprivileged user namespaces, so Electron needs the setuid helper, and the app-grid launch aborted without it.
  3. The Windows zip workflow stays for Morgan's Windows PC; nothing in the app is Windows-only.
- **Why:** Morgan set the laptop up with Linux. Native Wayland ignores where an app places a window, so `setBounds` couldn't put the table window fullscreen on the projector; under XWayland it can. Building on the laptop needs no CI artifact download and keeps the private library's data on the laptop (D-010).

## D-050 Handouts on the table

- **Status:** Accepted (2026-12-16), Morgan on the Form inbox (rounds `questions-handouts-1`, `review-handouts-1`, `spec-approval-handouts-1`, [inbox](https://claude.ai/artifact/Jfyh7bBSxmFL7cmSn1edK4)): "Go with all as recommended", then "Approved, start building". Spec: [specs/handouts.md](specs/handouts.md). Changes D-008 (one copy for handouts), D-039 item 3 (the table may load the shown handout's picture), and moves H1 of PLAN's Story tools handouts before session 1, lifting the feature freeze (D-039, D-046) for H1 only.
- **Decision:**
  1. A handout is a picture added to a scene at prep, from the scene's ⋯ menu (Handouts…, beside Curtain; amended 2026-12-16 at the H1 mock-up, as Terra has no Scenes dialog), and shown with one tap from a Handouts section of the Explore tab that appears only once some scene has a handout (D-046 item 1). Any scene's handouts can be shown from any scene (Other scenes…); files are never picked mid-game.
  2. One copy, centred over the dimmed map, as big as fits, facing the near or far long side; Flip turns it half round, and Turn a quarter clockwise to face a short end (added 2026-12-16, Morgan: "I want to be able to rotate the image by 90 degrees as well", two buttons chosen on a decision card). The facing is remembered. Close takes it off. No fade until the fades of D-046 item 6.
  3. Only B's black curtain hides it; it shows over a scene's own curtain. A restart or a scene switch closes it. Showing, closing and list edits are outside undo; Remove takes a hold.
  4. The table window gets only the shown picture's id, at Show, never a name (D-002). Pictures live in the curtain picture store; tests and screenshots use pictures drawn by code (D-010).
  5. Slices: H1 picture handouts before session 1; H2 item cards and typed handouts with Story tools; later the given list, reveal bit by bit, zoom, pages, NPC pictures and fades.
- **Why:** Morgan wants letters, notes and a legendary weapon "on screen", and named the failure: "too tedious", "load it from my PC real time". Two copies would halve a page on a 24 × 42 in board. A per-scene list keeps mid-game choice short; Other scenes… covers a letter found in the wrong place without a file dialog. Three fresh-context checks of the spec found undo, curtain-scene and draw-order gaps, all fixed before approval.

## D-051 Dev-only advisories in the build tools are an accepted risk

- **Status:** Accepted (2026-12-15), audit F7, which Morgan accepted on the form inbox: "if it can't be fixed, record the accepted risk in DECISIONS".
- **Decision:** `npm audit fix` took the 13 advisories to 12 (11 moderate, 1 high) on 2026-12-15; the critical one (cross-spawn) is fixed. The rest come through electron-builder 26 (tar, glob, minimatch), and its newest release, 26.18.0, still carries them; npm's only fix is a downgrade to electron-builder 24.13.3, which isn't taken. The shipped app has none (`npm audit --omit=dev`: 0). Check again when electron-builder updates tar past 8.0.1.
- **Why:** The tar advisories are about unpacking untrusted archives. electron-builder unpacks the Electron release it downloads from GitHub (not checked further here), on the laptop for `install:linux` and in the manual Windows build. A two-major downgrade of the packager risks the laptop build more than these do.

## D-052 The public repo has no licence for now

- **Status:** Accepted (2026-12-15), audit F12, Morgan on the form inbox: "No licence for now: others may look but not reuse".
- **Decision:** `project-terra` carries no LICENSE file, so others may read it but not reuse it. The SRD 5.2 material in it stays under its own CC BY 4.0, credited in the README (D-010); other sources are in `docs/DATA-SOURCES.md`.
- **Why:** A licence can be added later, but once granted it can't be taken back for copies already made.
