# Handouts

- **Status:** Approved 2026-12-16 (Form inbox round `spec-approval-handouts-1`: "Approved, start building"), after three fresh-context checks and two re-checks. Changed 2026-12-16 at the H1 mock-up: a Turn button (quarter turn) beside Flip (Morgan, decision card "Flip and Turn, two buttons"), and prep placed in each scene's ⋯ menu (the "Scenes dialog" doesn't exist; the approval round said "where you set each scene's curtain")
- **Planned in:** [Forms inbox](https://claude.ai/artifact/Jfyh7bBSxmFL7cmSn1edK4), rounds `questions-handouts-1` and `review-handouts-1` (2026-12-16). Morgan: "Go with all as recommended". Research: [2026-12-16-handouts.md](../research/2026-12-16-handouts.md). **Decisions:** D-050 (new), D-002, D-005, D-008, D-010, D-039, D-046.

## Problem

In Morgan's words: "Getting a legendary weapon or receiving a letter or finding a note would be cool to throw on screen." Today handouts are printed or shared by phone. It fails if it is "too difficult to click through and find, like I have to load it from my PC real time", or "too tedious and annoying to use. Took me out of the flow."

## Words used here

- **Handout:** a picture the DM adds to a scene at prep (a letter, a note, a weapon's art) and shows on the table during play. Its **name** is DM-only, like a scene's name.
- **Picture store:** `<app data>/library/curtains/`, written by `savePicture` and read by `pictureFile` in `src/main/curtains.ts`. Curtain and character pictures already live there, named `pic-<hex>`.
- **Near side / far side:** the long side of the table at the bottom / top of the table window's picture, as Flip letters uses them (D-028).
- **Facing:** `handoutTurn`, the quarter turns clockwise from facing the near side: 0 near, 1 the left short end, 2 far, 3 the right short end. Flip adds 2, Turn adds 1, both modulo 4.
- **Black curtain:** B or the Curtain button (`state.curtain` with `cover` false). A **scene curtain** is a scene's own title, picture or other scene shown after a switch (`cover` true, D-039).

## Goals

- Mid-game, showing a prepared handout takes one tap, and closing it one tap. No file picker during play: any handout added at prep, in any scene, can be shown from any scene.
- The handout fills as much of the table as it can while facing one long side; the map stays visible but dimmed behind it.
- Nothing about a handout reaches the table window before Show: not its picture, name or file (D-002).
- A scene with no handouts looks exactly as today: no new permanent row (D-046 item 1).
- Morgan's table photo shows a handout read from the side it faces (VER-07).

## Non-goals

- Adding handouts from files mid-game (Morgan's hard limit). Files are added at prep only.
- Two copies facing both sides: one copy, with Flip and Turn (Morgan, round 1 and the H1 mock-up). An exception to D-008 for handouts only; titles still show twice.
- Fades. D-046 item 6 already plans fades later (uncover, curtain lift) and keeps B instant; handouts join that later work rather than adding a draw loop now. This changes a round 1 default (see Open questions).
- Thumbnails in the DM's list: names only, so up to 30 large phone photos are never decoded at once.
- Sending handouts to phones, a given list, revealing bit by bit, zoom on the table, several pages, NPC pictures: later (H3 list), not specced.
- Shrinking or converting pictures on import. HEIC and other types are refused with the existing message.

## Journeys and checks

### J1 Prepare a handout

- **Given** a scene, **when** the DM opens a scene's ⋯ menu in Setup's scene list, taps Handouts…, then Add handout…, and picks a PNG, JPEG or WebP, **then** it is listed there under the file's name (without extension), can be renamed (its pencil) and removed (hold its bin), and is still listed after the e2e restart step. **Check:** e2e `handouts: prepare, show, flip, close` (restarts the app midway); unit `addHandout`, `renameHandout`, `removeHandout`, and an undo after a disc move leaves the list, the shown handout and `handoutTurn` alone.

### J2 Show and close

- **Given** a listed handout, **when** the DM taps its row in the Explore tab's Handouts section, **then** the table draws the picture centred, the map behind it at most half as bright as before Show, the DM window shows the Showing bar (`#handoutBar`: name, Flip, Turn, Close) under the table thumbnail on every tab, and the thumbnail shows it too. Tapping another row replaces it; Close removes it. **Check:** e2e reads table canvas pixels at the centre (the handout's colour) and at a map point outside it (brightness at most half its value before Show), and a thumbnail pixel at its centre.

### J3 Flip and Turn

- **When** the DM taps Flip, **then** the handout turns half round to face the other long side, and the next handout shown faces the same side, also after a scene switch, until Flip or Turn is tapped again. **When** the DM taps Turn, **then** it turns a quarter clockwise (its bottom towards the left short end on the laptop rig), fitted whole and as big as fits that way round; facing is remembered the same way. **Check:** e2e with a code-drawn picture whose top half is red and bottom half blue: the table pixel above centre is red before Flip and blue after; after Flip then Turn (three quarters clockwise), the pixel left of centre is red and right of centre blue (corrected at the H1 build: the draft said right, which contradicts Turn's definition; turn 1, a single Turn from near, puts red on the right). Unit: `handoutTurn` survives `switchScene` and a save round trip; Flip and Turn step it modulo 4.

### J4 Nothing early (D-002)

- **Given** a scene with handouts, none shown, **then** `playerViewOf` has `handout: null` and its JSON holds no handout name. **When** one is shown, **then** the table window can load `terra-curtain://<its picture>/` (the part that fails today), and still gets 404 for the other handouts' pictures; after Close, 404 again. **Check:** unit on `playerViewOf` with a deepEqual of the `handout` key; e2e fetch from the table window before Show, during and after Close.

### J5 Curtains

- **Given** a handout showing, **when** B drops the black curtain, **then** `playerViewOf(...).handout` is null; when it lifts, it is back. **When** the scene's own curtain is up (title, picture, black kind, or another scene such as the world map), **then** `playerViewOf(...).handout` is set. **Check:** unit on `playerViewOf` for each curtain kind, the scene kind included.

### J6 Restarts, switches, old saves

- **Then** a restart starts with no handout showing (a save written while one shows loads with `handout: null`), a switch to another scene closes it (whatever made the switch), removing the shown handout or its scene closes it, and a version 18 save loads with every scene's `handouts` empty and `handoutTurn` 0. **Check:** unit cases on `parseSave` and on the switch.

### J7 Other scenes

- **Given** a handout prepared in scene A, **when** the DM is in scene B with no handouts of its own and taps Other scenes… in the Handouts section, **then** A's handouts are listed under A's name, and a tap shows it, with no file picker. **Check:** e2e within `handouts: prepare, show, flip, close`.

### J8 On the table (Morgan, VER-07)

- A photo from a player's seat on the side the handout faces, with a letter-sized scan shown; one with a mini under it. Time from tap to table on the laptop, by eye, under 1 s.

## Decisions

- One copy facing the near or far side, with Flip, or a short end, with Turn (a quarter turn clockwise); the facing is remembered for the next handout. Exception to D-008 for handouts.
- Centred over the dimmed map until closed (round 1, "where").
- Files are added at prep, per scene, from the scene's ⋯ menu (Handouts…); mid-game any scene's handouts can be shown (round 1, "prep"; review F2).
- Shown over any scene curtain; only B's black curtain hides it (review, "curtain").
- As big as fits, no size setting (review, "size").
- Shown with a tap in a Handouts section of the Explore tab that appears only once some scene has a handout; no top-bar menu (review, "tap"; D-046 item 1).
- Showing, closing and list edits are outside undo, like a scene's curtain setting; Remove takes a half-second hold, as Uncover all does (D-046).
- Pictures go in the picture store; removing a handout never deletes its file, as with curtain pictures. Tests and screenshots use pictures drawn by code, never book art (D-010).
- The table gets the shown picture's id only, at Show (D-002).
- No fade until D-046 item 6's fades (approval form: "Yes, no fade now").
- Prep in the scene's ⋯ menu, beside its Curtain ("where you set each scene's curtain"); the Explore section shows only once handouts exist (approval form: "Yes, as described").
- H1 is built before session 1 (Morgan, round 1 "when"): this lifts the feature freeze (D-039, D-046) for H1 only.
- The table may also load the shown handout's picture: widens D-039 item 3, amended at approval with D-008's status line.

## Alternatives rejected

- **Two copies, one per side (D-008 as written):** each copy at most about half the board; a letter becomes unreadable. Fails for any page with body text.
- **On top of the map, draggable:** Morgan chose centred and dimmed; dragging is a step mid-game. Would win only if the map must stay readable while a handout is up.
- **The whole table, like the picture curtain:** already exists (D-039) for location art; hides where the minis stand.
- **Add from a file mid-game:** Morgan's hard limit.
- **One list for the whole campaign, not per scene:** simpler data, but mid-game the DM would scroll every handout of the adventure; per scene puts this scene's first, and Other scenes… covers the rest.
- **A Handouts section always in the Explore tab:** a permanent row, against D-046 item 1.
- **A Handouts menu on the top bar:** one tap more than a row in the panel.
- **A new protocol scheme for handouts:** the picture store and `terra-curtain` already serve these pictures; one wider gate is less code. Would fail only if handouts needed a different lifetime.
- **Shrinking pictures on import:** curtain pictures are drawn fitted without it. Revisit if J8's time is over 1 s.

## Risks

- Small or joined-up writing may not read on the table: about 46 projector pixels per inch on a 42 in wide board (estimate; the projected area is measured at the rehearsal). → J8 photo; typed handouts (H2) if scans fail.
- The centred handout covers minis, and projected text breaks up on them. → Accepted for a short moment; J8's second photo shows how bad it is.
- A large phone photo may be slow to decode on the laptop. → J8's time.
- H1 lands before session 1 and adds one more thing to the rehearsal. → It touches no pen, sight or fog code; Morgan runs J8 inside the rehearsal.

## Design

### State (`src/core/table.ts`)

- `type Handout = { id: string; name: string; picture: string }`.
  - `id` is `h-<n>`, `n` from 1 to 9999 (`/^h-[1-9][0-9]{0,3}$/`), from a new `lastHandout` counter on `TableState`, never reused; on load it is the larger of the saved value and the highest `h-<n>` in any scene, removed ones included, as `lastScene` is (`table.ts:1355`); a saved `lastHandout` must be an integer from 0 to 9999. At 9999, Add handout and Duplicate of a scene with handouts are refused, as `newScene` is at its limit (`table.ts:984`).
  - `name` is DM-only: trimmed, cut to `MAX_HANDOUT_NAME = 60` characters; a blank name on add becomes "Handout"; a blank rename keeps the old name; duplicates allowed.
  - `picture` must match `/^pic-[a-f0-9]{8,32}$/` (as `PICTURE_ID` in `src/main/curtains.ts:8`); a command with any other is refused.
- `Scene` gains `handouts: Handout[]`, at most `MAX_HANDOUTS = 30`. Not part of `SceneContent`, so Mark ready and Reset leave them alone. Duplicating a scene (`table.ts:1190`) copies its handouts with new ids from `lastHandout` and the same pictures. A removed scene keeps them (they come back with it) and is left out of Other scenes….
- `TableState` gains `handout: { scene: string; id: string } | null` (shown now) and `handoutTurn: number` (0 to 3, see Facing).
- Save version 19; `18` joins the accepted list (`table.ts:1317`). `handoutTurn` and `lastHandout` are top-level save fields; `handoutTurn` must be an integer from 0 to 3 and loads through a `turnHandout` entry in `parseSave`'s `fields` list (`table.ts:1321`). `parseScenes` (`table.ts:1286`) reads each scene's `handouts`; older saves read `handouts: []`, `handoutTurn: 0`, `lastHandout: 0`. A scene's list is malformed, and the save unreadable and kept aside like any other bad scene (GAME-05), when it is not an array, holds more than 30, repeats an id, or has an entry whose id or picture fails its pattern or whose name is not a string; a saved name goes through the add rules (trimmed, cut to 60, blank becomes "Handout"). A version 19 scene with no `handouts` key reads `[]`, as a missing curtain reads black (`table.ts:1295`). `parseSave` always sets `handout: null`, so a restart starts closed.

### Commands (none in `UNDOABLE`; each has a `parseCommand` case)

- `addHandout { scene, name, picture }` adds to that scene (any listed one); refused at 30 or for a removed scene.
- `renameHandout { scene, id, name }`, `removeHandout { scene, id }`. Removing the shown one sets `handout: null`.
- `showHandout { scene, id }`: refused for an unknown or removed scene's handout; replaces any shown one.
- `closeHandout`; `turnHandout { turn }` sets the facing (0 to 3), also with nothing shown; Flip sends `(turn + 2) % 4`, Turn `(turn + 1) % 4`.
- `switchTo` (`table.ts:988`, used by every scene change) sets `handout: null` and keeps `handoutTurn`. Removing the scene the shown handout belongs to (`table.ts:1193`) also sets `handout: null`.
- `showHandout` is allowed under B's black curtain: nothing reaches the table until B lifts, and the Showing bar says "Hidden by the curtain" meanwhile, so the DM can line up a letter behind the curtain and lift it.
- Undo: `keepOnUndo` (`main.ts:57`) also keeps `handout`, `handoutTurn` and `lastHandout`, so an undo of a disc move never opens, closes or turns a handout or reuses an id.

### Player view

- `handoutOf(state): { picture: string; turn: number } | null`: null when `handout` is null, when its scene or handout is missing or the scene is removed, when the black curtain is down (`curtain && !cover`) or while calibrating; else the shown handout's picture and `handoutTurn`.
- `PlayerView` gains `handout`. `playerViewOf` computes it from the outer state first, then, under a scene curtain, sets it on the view returned for the curtain scene, so the world map curtain shows it too. Never a name.
- Main (`main.ts:622-626`): the table partition serves an id that is the cover's picture **or** `handoutOf(state)?.picture`; anything else 404. The DM window's handler is unchanged.

### Table window (`src/renderer/table-draw.ts`, `player.ts`)

- `player.ts:137` and the thumbnail's copy of that line (`dm.ts:143`): when `view.handout` is set and `mode` would be null (idle, or a black scene curtain), use `"cover"` (which draws nothing when `cover` is null), so the handout draws on any view but calibrate, on the table and in the thumbnail alike.
- `drawTable`'s early returns (`table-draw.ts:697`, `:721`, `:736`) become one exit: draw the mode, then `drawHandout(ctx, scene, X)` when `view.handout` is set. Order: map (or cover), effects, discs, tokens and pins, then the dim, then the handout, then the turn strip; `drawFight` (`:680`) is split so its strip draws last, undimmed. Pings stay on their own canvas above, as today. The dim covers a title or picture curtain too, as it does the map.
- `drawHandout`: black at 65% opacity over the projected area, except the turn strip bands when a strip shows (the band height `drawStripSide` uses, about 0.75 in, `table-draw.ts:472`, `:535-544`; reuse its value, don't restate it); then, once the picture has loaded (`img.complete && img.naturalWidth`, as `drawCover` at `:650`), an opaque white box and the picture fitted whole inside the area less 1 in each side and less those bands, centred. Until it loads, only the dim shows; `pictureImages` redraws on load.
- Facing: the picture's bottom faces the near long side. When the area is wider than tall (the laptop rig), near is the bottom edge of the table picture and `turn` turns it that many quarters clockwise; at 1 or 3 the picture's width and height swap places for the fit, so a tall page turned sideways is drawn bigger (a letter page on a 42 × 24 in board: 28.5 in long instead of 22 in, worked out from the 1 in margins). `handoutTurn` is independent of Flip letters (`flipLetters`): the DM's Flip and Turn are what the players see, whatever the letters do. When the area is taller than wide, the picture turns a further quarter clockwise so turn 0 faces the left edge (assumption: no rig today is tall; the strip code already handles it).
- No fade.

### DM window

- **Scene ⋯ menu** (`src/renderer/dm-scenes.ts`): **Handouts (n)…** after Curtain, in every listed scene's menu, opens a popover "Handouts for <scene>": the list (`#handoutList`, names) with **Add handout…** (`#handoutAdd`, a hidden file input `#handoutFile`, saved through `terra.savePicture`); each row has Rename (pencil, `.handout-rename`) and Remove (bin, `.handout-remove`, hold half a second). The list scrolls inside the popover. At 30 the Add button is disabled with "30 handouts at most".
- **Explore tab** (`src/renderer/dm-handouts.ts`, new): a **Handouts** section (`#handoutsPanel`) after the fog buttons, shown only while some listed scene has a handout. It lists the current scene's handouts (`.handout-row`, `data-id`); a tap shows one. **Other scenes…** (`#handoutOthers`, shown when another listed scene has one) opens a sheet listing those scenes in scene-list order, each with its handouts; a tap shows one and closes the sheet. With none in the current scene, the section holds only Other scenes….
- Add handout… is disabled while a picture saves; a refused file shows the curtain picker's message, "That picture couldn't be used: pick a PNG, JPEG or WebP under 32 MB." (`dm-scenes.ts:196`).
- **Showing bar** (`#handoutBar`) in `#preview`'s container under the table thumbnail, visible on every tab while a handout shows: its name, **Flip** (`#handoutFlip`), **Turn** (`#handoutTurn`) and **Close** (`#handoutClose`). The bar overlays the bottom of the thumbnail, so nothing below it moves when a handout opens or closes (H1 mock-up). If the DM window can't load the picture, the bar says "Picture missing" beside the name. No keyboard shortcut.
- The thumbnail draws the handout through the same `drawTable`.

## Slices

H1 is before session 1 (round 1, "when"); H2 joins Story tools (PLAN.md after session 1, item 7). Each changes a screen, so each starts with a mock-up approved by Morgan (`ui-mockups`).

### H1 Picture handouts

- **Morgan tries:** at prep, add two pictures to one scene and one to another; in play, show one, flip it, show the other scene's from Other scenes…, close; drop and lift B while one shows. Then J8's photos at the rehearsal.
- **Checks that fail now:** J1–J7; e2e `handouts: prepare, show, flip, close`; unit tests for the commands, `handoutOf`, `playerViewOf` and save version 19.
- **Files:**
  - `src/core/table.ts`: types, commands, `handoutOf`, `PlayerView.handout`, save version 19 and upgrade.
  - `src/core/table.test.ts`: the unit checks above.
  - `src/main/main.ts`: the table's `terra-curtain` gate and `keepOnUndo`.
  - `src/renderer/dm-scenes.ts`: Handouts… in each scene's ⋯ menu and its prep list.
  - `src/renderer/dm-handouts.ts` (new): the Explore section, Other scenes… and the Showing bar.
  - `src/renderer/dm.ts`, `dm.html`, `dm.css`: mount them; the thumbnail's mode line.
  - `src/renderer/table-draw.ts`, `player.ts`: the dim and the handout.
  - `e2e/app.test.mjs`: one new test with a restart, as the test at `:62` does; pictures drawn by code (800 × 600 PNG, top half red, bottom half blue); pixels read with the existing `lit`-style helpers (`:445`) on the table's layer canvas and the DM's `tablePreview`. Record the suite's time before and after (under 60 s).
  - `docs/DECISIONS.md`, `docs/PLAN.md`, `docs/HANDOFF.md`: as written at approval; H1's merge state.
- **Mock-up:** [H1 mock-up](https://claude.ai/artifact/8N5eaZgcviqJj5NPBTsd1Z), approved by Morgan 2026-12-16. The build's last check compares screenshots at 1280 × 680 with it.

### H2 Item cards and typed handouts

- **Morgan tries:** prepare a legendary weapon card (picture, name, what the players know) and a typed letter; show each and read it from the seats.
- **Checks that fail now:** unit: `Handout.picture` becomes optional and a handout may carry `card: { title, text }` (title ≤ 60, text ≤ 600 characters); save version 20; `PlayerView.handout` carries `picture | null`, `title` and `text` only once shown. e2e: a card with no picture draws dark text on the white box; a card's text is never smaller than the curtain title's size (`table-draw.ts:657`), checked by the drawn size the layout function returns.
- **Files:** `src/core/table.ts`, `src/renderer/dm-scenes.ts` (card editor), `src/renderer/table-draw.ts` (card layout), tests.
- **Waits on:** H1, and Morgan's answer on DM notes for cards (Open questions).

### H3 Later, not specced

Given list, reveal bit by bit, zoom on the table, several pages, NPC pictures (with the NPC player, D-043), fades (with D-046 item 6).

## Verification

- Every push: `npm run check`.
- End to end: `xvfb-run -a npm run test:e2e`; the suite stays under 60 s (D-020).
- On the table: J8, Morgan's photos at the rehearsal (VER-07).

## Open questions

- H2: DM notes on an item card, yes or no. Asked before H2 is built.
