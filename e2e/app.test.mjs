// End-to-end: launches the real Electron app and checks the step-1 behaviour.
// Linux needs a display server: run under `xvfb-run -a npm run test:e2e`.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { _electron as electron } from "playwright";
import { defaultCalibration, visibleRect } from "../src/core/calibration.ts";
import { fogAt } from "../src/core/fog.ts";
import { fillTable } from "../src/core/map.ts";

/** The DM window's size on the laptop: 1920 x 1080 at Windows' 150%. */
const LAPTOP = [1280, 680];

/**
 * Wait until `fn`, run in the page, resolves truthy. Playwright's waitForFunction counts a promise as truthy at once, so
 * an async check (one reading the state over the bridge) never waited there (LESSONS). Polls every 50 ms for 10 s.
 */
async function until(page, fn, arg) {
  const end = Date.now() + 10_000;
  while (!(await page.evaluate(fn, arg))) {
    if (Date.now() > end) throw new Error(`timed out waiting for ${String(fn).slice(0, 120)}`);
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

/** The Party sheet, from the Fight menu (D-032). */
async function openParty(dm) {
  await dm.click(".menu-btn[data-menu='fight']");
  await dm.click("#partyBtn");
}

async function launch(userData, [width, height] = [1920, 1080]) {
  const app = await electron.launch({ args: ["."], env: { ...process.env, TERRA_USER_DATA: userData } });
  // Wait until both windows exist, then tell them apart by title.
  while (app.windows().length < 2) await app.waitForEvent("window");
  const byTitle = async (t) => {
    for (const w of app.windows()) {
      await w.waitForLoadState("domcontentloaded");
      if ((await w.title()).includes(t)) return w;
    }
    throw new Error(`no window titled ${t}`);
  };
  // The DM window at 1920 x 1080 unless a journey asks for another size: the fight runs at 1280 x 680, the laptop's
  // screen at Windows' 150% (D-038).
  await app.evaluate(
    ({ BrowserWindow }, [w, h]) => {
      for (const b of BrowserWindow.getAllWindows()) if (b.getTitle().includes("(DM)")) b.setContentSize(w, h);
    },
    [width, height],
  );
  const dm = await byTitle("(DM)");
  // Errors in the DM page: a panel that throws can stop the others from showing a new state, and nothing else says so.
  const errors = [];
  dm.on("pageerror", (e) => errors.push(e.message));
  dm.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  return { app, dm, table: await byTitle("(Table)"), errors };
}

test("DM controls what the table shows, and it survives a restart", async () => {
  const userData = fs.mkdtempSync(path.join(os.tmpdir(), "terra-e2e-"));
  let { app, dm, table } = await launch(userData);
  try {
    await dm.waitForSelector("#display option", { state: "attached" });
    assert.match(await dm.textContent("#status"), /No second screen found/);
    await table.waitForFunction(() => document.body.dataset.view === "testGrid");
    // The table window can read the player view and nothing else (no way to the library either), and can't be navigated
    // away (D-002).
    assert.deepEqual(await table.evaluate(() => Object.keys(window.terra).sort()), [
      "getView",
      "onLaser",
      "onMapPatched",
      "onPing",
      "onSightLive",
      "onSketch",
      "onView",
    ]);
    // A file dropped on a window arrives as a file:// navigation.
    await table.evaluate((url) => (location.href = url), new URL("../package.json", import.meta.url).href);
    await table.waitForTimeout(300);
    assert.match(table.url(), /player\.html$/);

    await dm.click("#curtain");
    await table.waitForFunction(() => document.body.dataset.view === "curtain");
    await dm.click("#curtain");
    await dm.click("#testGrid");
    await table.waitForFunction(() => document.body.dataset.view === "idle");
    await dm.click("#testGrid");
    // Map brightness (D-046): set once in Setup, sent to the table as a factor and kept by the save.
    await dm.locator("#brightness").fill("80");
    await until(table, async () => (await window.terra.getView()).brightness === 0.8);
    assert.equal(await dm.textContent("#brightnessValue"), "80%");

    // Calibrate: drag corner 3 in the DM's preview, and the table's warp follows (D-004).
    assert.equal(await table.getAttribute("body", "data-calibrated"), "false");
    const before = await table.evaluate(() => document.getElementById("layer").style.transform);
    await dm.click("#calibrate");
    await table.waitForFunction(() => document.body.dataset.view === "calibrate");
    // "Start over" saves the default square; then drag its corner 3 to three quarters of the way across the screen.
    await dm.click("#calReset");
    const [from, to] = await dm.evaluate(async () => {
      const [st, s] = [await window.terra.getStatus(), await window.terra.getState()];
      const r = document.getElementById("calPreview").getBoundingClientRect();
      const c = s.calibrations[st.surfaceKey].corners[2];
      return [
        { x: r.left + c.x * r.width, y: r.top + c.y * r.height },
        { x: r.left + r.width * 0.75, y: r.top + r.height * 0.75 },
      ];
    });
    await dm.mouse.move(from.x, from.y);
    await dm.mouse.down();
    await dm.mouse.move(to.x, to.y, { steps: 4 });
    await dm.mouse.up();
    await dm.focus("#calPreview");
    await dm.keyboard.press("Shift+ArrowRight");
    // Wait for the nudge to land: the corner sits right of where the drag left it.
    await until(dm, async () => {
      const [st, s] = [await window.terra.getStatus(), await window.terra.getState()];
      const c = s.calibrations[st.surfaceKey]?.corners[2];
      return c && Math.abs(c.y - 0.75) < 0.01 && c.x > 0.751;
    });
    await table.waitForFunction(() => document.body.dataset.calibrated === "true");
    await table.waitForFunction((b) => document.getElementById("layer").style.transform !== b, before);
    await dm.click("#calDone");
    // The first screen's checklist (D-038) ticks Calibrate once this screen has a calibration.
    await dm.locator("#readyCal.done").waitFor();
    await table.waitForFunction(() => document.body.dataset.view === "testGrid");

    // Shortcuts (D-023): Tab folds the side panels when no control has focus, and B blanks the table.
    await dm.evaluate(() => document.activeElement.blur());
    await dm.keyboard.press("Tab");
    assert.equal(await dm.getAttribute("body", "data-panels"), "folded");
    await dm.keyboard.press("b");
    await table.waitForFunction(() => document.body.dataset.view === "curtain");

    // View → Appearance… picks a light look; the table window keeps its own colours (D-033).
    assert.equal(await dm.getAttribute("html", "data-look"), "ember");
    await dm.click(".menu-btn[data-menu='view']");
    await dm.click("#menu >> text=Appearance…");
    await dm.click("#menu >> text=Linen");
    assert.equal(await dm.getAttribute("html", "data-look"), "linen");
    assert.equal(await table.getAttribute("html", "data-look"), null);
    // A crashed table page loads again and shows the table as it was, so the projector isn't left blank (D-029).
    const crashed = new Promise((resolve) => table.once("crash", resolve));
    await app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()
        .find((w) => w.getTitle().includes("(Table)"))
        .webContents.forcefullyCrashRenderer(),
    );
    await crashed;
    // Playwright lets go of a crashed page, so ask the main process what the reloaded page shows.
    const reloaded = () =>
      app.evaluate(async ({ BrowserWindow }) => {
        const w = BrowserWindow.getAllWindows().find((x) => x.getTitle().includes("(Table)"));
        return w.webContents.isCrashed() ? null : w.webContents.executeJavaScript("document.body.dataset.view").catch(() => null);
      });
    for (let tries = 0; (await reloaded()) !== "curtain"; tries++) {
      assert.ok(tries < 50, "the table page didn't come back");
      await new Promise((r) => setTimeout(r, 200));
    }
  } finally {
    await app.close();
  }

  ({ app, dm, table } = await launch(userData));
  try {
    await table.waitForFunction(() => document.body.dataset.view === "curtain");
    assert.equal(await dm.getAttribute("#curtain", "aria-pressed"), "true");
    assert.equal(await dm.getAttribute("#testGrid", "aria-pressed"), "true");
    assert.equal(await table.getAttribute("body", "data-calibrated"), "true");
    assert.equal(await dm.inputValue("#brightness"), "80");
    assert.match(await dm.textContent("#calState"), /^Calibrated for/);
    assert.equal(await dm.getAttribute("html", "data-look"), "linen");

    // Earlier saves (D-037): the table as it opened was kept, so a change made now can be rolled back after a restart.
    const party = () => dm.evaluate(async () => (await window.terra.getState()).party.length);
    await dm.evaluate(() =>
      window.terra.apply({ type: "addCharacter", character: { name: "Ash", ac: 15, hp: 20, hpMax: 20, passive: 12, speed: 30 } }),
    );
    assert.equal(await party(), 1);
    const goBack = async (summary) => {
      await dm.click(".menu-btn[data-menu='table']");
      await dm.click("#menu >> text=Earlier saves…");
      await dm.click(`#menu >> text=${summary}`);
    };
    await goBack("no map, 0 characters");
    await until(dm, async () => (await window.terra.getState()).party.length === 0);
    // Going back keeps the rig as it is (D-037), and the table it left became an earlier save, so it can be taken back.
    await table.waitForFunction(() => document.body.dataset.view === "curtain");
    assert.equal(await table.getAttribute("body", "data-calibrated"), "true");
    await goBack("no map, 1 character");
    await until(dm, async () => (await window.terra.getState()).party.length === 1);
    assert.ok(fs.readdirSync(path.join(userData, "earlier-saves")).length <= 3);

    // Table → New table… goes back to "Get the table ready": the scenes go, the party and the rig stay, and the table it
    // left is an earlier save.
    await dm.evaluate(() => window.terra.apply({ type: "addScene", name: "Two" }));
    await until(dm, async () => (await window.terra.getState()).scenes.length === 2);
    await dm.click(".menu-btn[data-menu='table']");
    await dm.click("#menu >> text=New table…");
    await dm.click("#newTableOk");
    await until(dm, async () => (await window.terra.getState()).scenes.length === 1);
    assert.equal(await party(), 1);
    assert.ok(await dm.locator("#emptyMap").isVisible());
    assert.equal(await table.getAttribute("body", "data-calibrated"), "true");
    assert.match(await dm.textContent("#calState"), /^Calibrated for/);
    await dm.click(".menu-btn[data-menu='table']");
    await dm.click("#menu >> text=Earlier saves…");
    assert.ok(await dm.locator("#menu >> text=no map, 1 character").first().isVisible());
    await dm.keyboard.press("Escape");

    // The problem report is copied for Morgan to paste to Claude, and shown.
    await dm.click(".menu-btn[data-menu='table']");
    await dm.click("#menu >> text=Problem report");
    assert.match(await dm.textContent("#reportText"), /^Project Terra problem report/);
    const copied = await app.evaluate(({ clipboard }) => clipboard.readText());
    assert.match(copied, /Screens:\n- \d+ /);
    // Only screens and problems: nothing from the game, such as a character's name.
    assert.doesNotMatch(copied, /Ash/);
  } finally {
    await app.close();
  }
});

test("an unreadable save is kept aside and the app starts fresh", async () => {
  const userData = fs.mkdtempSync(path.join(os.tmpdir(), "terra-e2e-"));
  fs.writeFileSync(path.join(userData, "table-state.json"), "{ not json");
  const { app, dm, table } = await launch(userData);
  try {
    await table.waitForFunction(() => document.body.dataset.view === "testGrid");
    const kept = fs.readdirSync(userData).find((f) => f.startsWith("table-state.unreadable-"));
    assert.ok(kept);
    // The packaged app has no console, so the DM window says what happened.
    await dm.waitForSelector("#notice:not([hidden])");
    assert.ok((await dm.textContent("#notice")).includes(kept));
  } finally {
    await app.close();
  }
});

/** A PNG checkerboard of 50-pixel squares, 8 × 8, made here so the test needs no image files. */
function checkerboardPng() {
  return png(400, 400, (x, y) => {
    const v = (Math.floor(x / 50) + Math.floor(y / 50)) % 2 ? 40 : 230;
    return [v, v, v];
  });
}

/** A handout drawn by code (D-010): top half red, bottom half blue, so its facing can be read from pixels. */
const halvesPng = () => png(800, 600, (_x, y) => (y < 300 ? [220, 30, 30] : [30, 60, 220]));

/** An RGBA PNG of `width` × `height`, each pixel's colour from `rgb`. */
function png(width, height, rgb) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) raw.set([...rgb(x, y), 255], y * (width * 4 + 1) + 1 + x * 4);
  const chunk = (type, data) => {
    const head = Buffer.alloc(8);
    head.writeUInt32BE(data.length);
    head.write(type, 4, "ascii");
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(zlib.crc32(Buffer.concat([head.subarray(4), data])));
    return Buffer.concat([head, data, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

/**
 * Where a canvas shows red and blue (a halves handout): the centre of each colour's pixels as fractions of the canvas,
 * and how bright a small block at (bx, by) is, on average.
 */
const handoutPixels = (page, id, block = { x: 0.6, y: 0.89 }) =>
  page.evaluate(
    ([canvasId, b]) => {
      const c = document.getElementById(canvasId);
      const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
      const red = { x: 0, y: 0, n: 0 };
      const blue = { x: 0, y: 0, n: 0 };
      for (let i = 0; i < d.length; i += 4) {
        const [r, g, bl] = [d[i], d[i + 1], d[i + 2]];
        const at = r > 150 && g < 80 && bl < 80 ? red : bl > 150 && r < 80 ? blue : null;
        if (!at) continue;
        at.x += (i / 4) % c.width;
        at.y += Math.floor(i / 4 / c.width);
        at.n++;
      }
      const mid = (a) => (a.n ? { x: a.x / a.n / c.width, y: a.y / a.n / c.height } : null);
      let sum = 0;
      const [cx, cy] = [Math.round(b.x * c.width), Math.round(b.y * c.height)];
      for (let y = cy - 4; y <= cy + 4; y++)
        for (let x = cx - 4; x <= cx + 4; x++) {
          const j = (y * c.width + x) * 4;
          sum += (d[j] + d[j + 1] + d[j + 2]) / 3;
        }
      return { red: mid(red), blue: mid(blue), block: sum / 81 };
    },
    [id, block],
  );

test("handouts: prepare, show, flip, close", async () => {
  const userData = fs.mkdtempSync(path.join(os.tmpdir(), "terra-e2e-"));
  let { app, dm, table, errors } = await launch(userData, LAPTOP);
  const state = () => dm.evaluate(() => window.terra.getState());
  const loads = (src) =>
    table.evaluate(
      (u) =>
        new Promise((resolve) => {
          const img = new Image();
          img.onload = () => resolve(true);
          img.onerror = () => resolve(false);
          img.src = u;
        }),
      src,
    );
  let letter;
  try {
    // A map on the table, all uncovered, so the dim behind a handout shows.
    await dm.setInputFiles("#mapFile", { name: "board.png", mimeType: "image/png", buffer: checkerboardPng() });
    await dm.waitForSelector("#importer:not([hidden])");
    await dm.click("#importFill");
    await until(dm, async () => !!(await window.terra.getState()).map);
    await dm.evaluate(() => window.terra.apply({ type: "fog", op: { kind: "revealAll" } }));
    await dm.evaluate(() => window.terra.apply({ type: "curtain", on: false }));
    await table.waitForFunction(() => document.body.dataset.view === "map");
    // No handouts yet: no section in Explore (D-046 item 1).
    await dm.click("[role='tab'][data-tab='explore']");
    assert.equal(await dm.locator("#handoutsPanel").isVisible(), false);

    // J1 Prepare: the scene's ⋯ menu, Handouts…, Add handout… with a picture; renamed with its pencil.
    await dm.click("[role='tab'][data-tab='setup']");
    await dm.click("#sceneList .entry.current .icon");
    await dm.click(".scene-handouts");
    await dm.setInputFiles("#handoutFile", { name: "letter.png", mimeType: "image/png", buffer: halvesPng() });
    await dm.locator("#handoutList .entry").first().waitFor();
    assert.deepEqual(await dm.locator("#handoutList .scene-name").allTextContents(), ["letter"]);
    await dm.click(".handout-rename");
    await dm.fill("#handoutList input", "Letter from the mayor");
    await dm.press("#handoutList input", "Enter");
    await until(dm, async () => (await window.terra.getState()).scenes[0].handouts[0]?.name === "Letter from the mayor");
    // A refused file says so and adds nothing.
    await dm.setInputFiles("#handoutFile", { name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("not a picture") });
    await dm.locator("#handoutList + * + * + .hint.alert, .pop .hint.alert").first().waitFor();
    // A second handout, then removed with a hold of its bin.
    await dm.setInputFiles("#handoutFile", { name: "spare.png", mimeType: "image/png", buffer: checkerboardPng() });
    await dm.locator("#handoutList .entry:nth-child(2)").waitFor();
    const bin = await dm.locator("#handoutList .entry:nth-child(2) .handout-remove").boundingBox();
    await dm.mouse.move(bin.x + bin.width / 2, bin.y + bin.height / 2);
    await dm.mouse.down();
    await dm.waitForTimeout(650);
    await dm.mouse.up();
    await until(dm, async () => (await window.terra.getState()).scenes[0].handouts.length === 1);
    await dm.keyboard.press("Escape");
    // Another scene with its own handout, for Other scenes… (J7).
    await dm.evaluate(() => window.terra.apply({ type: "addScene", name: "Inn" }));
    await until(dm, async () => (await window.terra.getState()).scenes.length === 2);
    const scrap = await dm.evaluate((bytes) => window.terra.savePicture(new Uint8Array(bytes)), [...halvesPng()]);
    await dm.evaluate((p) => window.terra.apply({ type: "addHandout", scene: "scene-2", name: "Map scrap", picture: p }), scrap);
    await dm.evaluate(() => window.terra.apply({ type: "switchScene", id: "scene-1" }));
    await dm.evaluate(() => window.terra.apply({ type: "curtain", on: false }));
    letter = (await state()).scenes[0].handouts[0].picture;
    await dm.evaluate(() => window.terra.apply({ type: "showHandout", scene: "scene-1", id: "h-1" }));
    await until(table, async () => !!(await window.terra.getView()).handout);
  } finally {
    await app.close();
  }

  ({ app, dm, table, errors } = await launch(userData, LAPTOP));
  try {
    // J6: still listed after a restart, and nothing showing.
    await table.waitForFunction(() => document.body.dataset.view === "map");
    let s = await state();
    assert.equal(s.handout, null);
    assert.deepEqual(
      s.scenes.map((sc) => sc.handouts.map((h) => h.name)),
      [["Letter from the mayor"], ["Map scrap"]],
    );
    // J4: nothing early. The table can't load a handout's picture before Show.
    const view = await table.evaluate(() => window.terra.getView());
    assert.equal(view.handout, null);
    assert.ok(!JSON.stringify(view).includes("mayor"));
    assert.equal(await loads(`terra-curtain://${letter}/?a`), false);
    const before = await handoutPixels(table, "layer");
    assert.ok(before.block > 20, `the map behind should be lit, was ${before.block}`);

    // J2 Show: one tap on its row in Explore's Handouts section.
    await dm.click("[role='tab'][data-tab='explore']");
    await dm.click("#handoutsPanel .handout-row[data-id='h-1'] .who");
    await until(table, async () => !!(await window.terra.getView()).handout);
    assert.ok(!JSON.stringify(await table.evaluate(() => window.terra.getView())).includes("mayor"));
    assert.equal(await loads(`terra-curtain://${letter}/?b`), true);
    const scrapPic = (await state()).scenes[1].handouts[0].picture;
    assert.equal(await loads(`terra-curtain://${scrapPic}/?b`), false);
    await until(table, () => {
      const c = document.getElementById("layer");
      const d = c.getContext("2d").getImageData(c.width / 2, c.height / 4, 1, 1).data;
      return d[0] > 150 && d[2] < 80;
    });
    let px = await handoutPixels(table, "layer");
    assert.ok(px.red.y < px.blue.y, "facing the near side: red on top");
    assert.ok(Math.abs(px.red.x - 0.5) < 0.05 && Math.abs((px.red.y + px.blue.y) / 2 - 0.5) < 0.05, "centred");
    assert.ok(px.block <= before.block / 2, `the map behind at most half as bright: ${px.block} of ${before.block}`);
    // The DM's thumbnail shows it too, and the Showing bar names it.
    await until(dm, () => {
      const c = document.getElementById("tablePreview");
      const d = c.getContext("2d").getImageData(c.width / 2, c.height / 3, 1, 1).data;
      return d[0] > 150 && d[2] < 80;
    });
    assert.match(await dm.textContent("#handoutBar"), /Letter from the mayor/);

    // J3 Flip, then Turn: half round, then a quarter clockwise (D-050).
    await dm.click("#handoutFlip");
    await until(table, async () => (await window.terra.getView()).handout?.turn === 2);
    await until(table, () => {
      const c = document.getElementById("layer");
      return c.getContext("2d").getImageData(c.width / 2, (c.height * 3) / 4, 1, 1).data[0] > 150;
    });
    px = await handoutPixels(table, "layer");
    assert.ok(px.red.y > px.blue.y, "flipped: red at the bottom");
    await dm.click("#handoutTurn");
    await until(table, async () => (await window.terra.getView()).handout?.turn === 3);
    await until(table, () => {
      const c = document.getElementById("layer");
      return c.getContext("2d").getImageData(c.width / 2 - 40, c.height / 2, 1, 1).data[0] > 150;
    });
    px = await handoutPixels(table, "layer");
    // Three quarters clockwise from facing the near side: the picture's top (red) is at the left.
    assert.ok(px.red.x < px.blue.x && Math.abs(px.red.y - px.blue.y) < 0.02, "turned: red on the left");

    // J5: B's black curtain hides it; lifting brings it back. The bar says so meanwhile.
    await dm.evaluate(() => document.activeElement.blur());
    await dm.keyboard.press("b");
    await until(table, async () => (await window.terra.getView()).handout === null);
    assert.match(await dm.textContent("#handoutBar"), /Hidden by the curtain/);
    await dm.keyboard.press("b");
    await until(table, async () => (await window.terra.getView()).handout !== null);

    // An undo of a map change leaves the handout shown and turned (outside undo).
    await dm.evaluate(() => window.terra.apply({ type: "placePin", x: 1, y: 1, table: false }));
    await dm.evaluate(() => document.activeElement.blur());
    await dm.keyboard.press("Control+z");
    await until(dm, async () => (await window.terra.getState()).map.pins.length === 0);
    s = await state();
    assert.deepEqual([s.handout, s.handoutTurn], [{ scene: "scene-1", id: "h-1" }, 3]);

    // J7 Other scenes…: the Inn's scrap, with no file picker.
    await dm.click("#handoutOthers");
    await dm.click(".pop .scene-choice[data-id='h-3']");
    await until(table, async (p) => (await window.terra.getView()).handout?.picture === p, scrapPic);
    assert.equal(await loads(`terra-curtain://${letter}/?c`), false);
    // Close takes it off, and the picture can't be loaded again.
    await dm.click("#handoutClose");
    await until(table, async () => (await window.terra.getView()).handout === null);
    assert.equal(await loads(`terra-curtain://${scrapPic}/?c`), false);
    assert.ok(await dm.locator("#handoutBar").isHidden());
    // A scene switch closes one that shows.
    await dm.click("#handoutsPanel .handout-row[data-id='h-1'] .who");
    await until(dm, async () => !!(await window.terra.getState()).handout);
    await dm.evaluate(() => window.terra.apply({ type: "switchScene", id: "scene-2" }));
    await until(dm, async () => (await window.terra.getState()).handout === null);
    assert.deepEqual(errors, []);
  } finally {
    await app.close();
  }
});

/** The board the next two tests share: the first imports it, the second reopens the app on it. */
let board = null;

test("a map picture is straightened, placed, moved and undone, and scenes keep it", async () => {
  const userData = fs.mkdtempSync(path.join(os.tmpdir(), "terra-e2e-"));
  const { app, dm, table } = await launch(userData);
  let id;
  try {
    await dm.setInputFiles("#mapFile", { name: "board.png", mimeType: "image/png", buffer: checkerboardPng() });
    await dm.waitForSelector("#importer:not([hidden])");
    // The starting rectangle is the picture's middle quarter: exactly 2 × 2 squares of this board.
    await dm.fill("#markW", "2");
    await dm.fill("#markH", "2");
    await dm.selectOption("#markFeet", "10");
    await dm.click("#importOk");
    await table.waitForFunction(() => document.body.dataset.view === "map");

    // The table gets the map's place and extent but not its name (D-002). The marked block starts 3 squares in; the
    // map lands with its middle on the middle of what the projector reaches.
    const view = await table.evaluate(() => window.terra.getView());
    id = view.map.id;
    const st = await dm.evaluate(() => window.terra.getStatus());
    const area = visibleRect(defaultCalibration(st.surface), st.surface);
    const middle = (from, size, b, bSize) => Math.round(from + size / 2 - (b + bSize / 2)) + 0;
    assert.deepEqual(
      { ...view.map, id: undefined },
      {
        id: undefined,
        bounds: { x: -3, y: -3, width: 8, height: 8 },
        x: middle(area.x, area.width, -3, 8),
        y: middle(area.y, area.height, -3, 8),
        turns: 0,
        fog: [],
      },
    );
    assert.ok(!JSON.stringify(view).includes("board"));
    // The picture is in the personal library, and terra-map:// serves only library maps.
    assert.deepEqual(fs.readdirSync(path.join(userData, "library", "maps")).sort(), [`${id}.json`, `${id}.png`]);
    // A 10-ft map (D-036) is still 1 inch a square; the library and the DM's map title remember the feet.
    assert.equal(JSON.parse(fs.readFileSync(path.join(userData, "library", "maps", `${id}.json`), "utf8")).feetPerSquare, 10);
    assert.equal(await dm.textContent("#mapTitle"), "board · 10 ft squares");
    const served = await table.evaluate(async (mapId) => {
      const width = (src) =>
        new Promise((resolve) => {
          const img = new Image();
          img.onload = () => resolve(img.naturalWidth);
          img.onerror = () => resolve(0);
          img.src = src;
        });
      return [await width(`terra-map://${mapId}/`), await width("terra-map://map-nope/")];
    }, id);
    // 400 × 400 picture at 50 pixels a square, straightened at the same 50 pixels per inch.
    assert.deepEqual(served, [400, 0]);

    // Patch tool (D-036): swipe across the middle and save. The DM still loads the original; the table window, asking
    // for either picture, only ever gets the patched copy.
    await dm.click("#patchMap");
    await dm.waitForFunction(() => document.getElementById("patchStatus").textContent.startsWith("Swipe"));
    const pc = await dm.locator("#patchCanvas").boundingBox();
    await dm.mouse.move(pc.x + pc.width * 0.3, pc.y + pc.height / 2);
    await dm.mouse.down();
    await dm.mouse.move(pc.x + pc.width * 0.7, pc.y + pc.height / 2, { steps: 5 });
    await dm.mouse.up();
    await dm.click("#patchSave");
    await dm.waitForSelector("#patcher", { state: "hidden" });
    assert.ok(fs.existsSync(path.join(userData, "library", "maps", `${id}.table.png`)));
    const fingerprint = (page, src) =>
      page.evaluate(async (s) => {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.src = s;
        await img.decode();
        const c = new OffscreenCanvas(img.naturalWidth, img.naturalHeight);
        const ctx = c.getContext("2d");
        ctx.drawImage(img, 0, 0);
        return ctx.getImageData(0, 0, c.width, c.height).data.join(",");
      }, src);
    const original = await fingerprint(dm, `terra-map://${id}/?a`);
    const patched = await fingerprint(dm, `terra-map://${id}/table?a`);
    assert.notEqual(original, patched);
    assert.equal(await fingerprint(table, `terra-map://${id}/?b`), patched);
    assert.equal(await fingerprint(table, `terra-map://${id}/table?b`), patched);

    // Walls editor (D-044): from the map bar (the library has it too, with no map placed), tap four corners and the first again for a closed room, drag a door
    // across one wall, Done. The walls are saved beside the map; the DM map shows them with its switch, and the table
    // window has no way to get them (D-002).
    await dm.click("#editWalls");
    await dm.waitForFunction(() => document.getElementById("wallsStatus").textContent.startsWith("Tap each corner"));
    const wc = await dm.locator("#wallsCanvas").boundingBox();
    const tap = (fx, fy) => dm.mouse.click(wc.x + wc.width * fx, wc.y + wc.height * fy);
    // The map is 8 inches across from -3: 0.2 is -1.4 inches, snapped to -1.5; 0.8 is 3.4, snapped to 3.5.
    for (const [fx, fy] of [
      [0.2, 0.2],
      [0.8, 0.2],
      [0.8, 0.8],
      [0.2, 0.8],
      [0.2, 0.2],
    ])
      await tap(fx, fy);
    await dm.click("button[data-walls-tool='door']");
    await dm.mouse.move(wc.x + wc.width * 0.4, wc.y + wc.height * 0.2);
    await dm.mouse.down();
    await dm.mouse.move(wc.x + wc.width * 0.6, wc.y + wc.height * 0.2, { steps: 3 });
    await dm.mouse.up();
    // Rooms (D-044 step 2C): a tap inside the walls and the door finds the room, named 1; the name box renames it.
    await dm.click("button[data-walls-tool='room']");
    await tap(0.5, 0.5);
    assert.equal(await dm.inputValue("#roomName"), "1");
    await dm.fill("#roomName", "Hall");
    await dm.press("#roomName", "Enter");
    // Floors and areas (D-044 step 2D): the room is wood; an area drawn round with the pen is rubble, difficult terrain;
    // the wall check from inside the room says what the shading means.
    await dm.click("#tagRow [data-tag='wood']");
    await dm.click("button[data-walls-tool='area']");
    await dm.mouse.move(wc.x + wc.width * 0.3, wc.y + wc.height * 0.6);
    await dm.mouse.down();
    for (const [fx, fy] of [
      [0.45, 0.6],
      [0.45, 0.75],
      [0.3, 0.75],
      [0.3, 0.6],
    ])
      await dm.mouse.move(wc.x + wc.width * fx, wc.y + wc.height * fy, { steps: 4 });
    await dm.mouse.up();
    assert.equal(await dm.getAttribute("#tagRow [data-tag='difficult']", "aria-pressed"), "true");
    await dm.click("button[data-walls-tool='check']");
    await tap(0.5, 0.5);
    await dm.waitForFunction(() => document.getElementById("wallsStatus").textContent.startsWith("Shaded"));
    assert.equal(await dm.textContent("#wallsCount"), "4 wall pieces, 0 pillars, 1 opening, 1 room, 1 area · not saved yet");
    await dm.click("#wallsDone");
    await dm.waitForSelector("#walls", { state: "hidden" });
    const saved = JSON.parse(fs.readFileSync(path.join(userData, "library", "maps", `${id}.walls.json`), "utf8"));
    assert.deepEqual(saved.walls, [
      {
        points: [
          { x: -1.5, y: -1.5 },
          { x: 3.5, y: -1.5 },
          { x: 3.5, y: 3.5 },
          { x: -1.5, y: 3.5 },
        ],
        closed: true,
      },
    ]);
    assert.deepEqual(saved.openings, [{ kind: "door", a: { x: 0.25, y: -1.5 }, b: { x: 1.75, y: -1.5 }, open: false }]);
    assert.deepEqual(
      saved.rooms.map((r) => [r.name, r.outline.length, r.material]),
      [["Hall", 4, "wood"]],
    );
    assert.deepEqual(
      saved.areas.map((r) => [r.material, r.difficult]),
      [[null, true]],
    );
    assert.equal(await table.evaluate(() => typeof window.terra.loadWalls), "undefined");
    assert.ok(!JSON.stringify(await table.evaluate(() => window.terra.getView())).includes("door"));
    const wallPixels = () =>
      dm.evaluate(() => {
        const c = document.getElementById("mapCanvas");
        const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
        let n = 0;
        for (let i = 0; i < d.length; i += 4) if (d[i] > 240 && Math.abs(d[i + 1] - 211) < 12 && Math.abs(d[i + 2] - 107) < 16) n++;
        return n;
      });
    assert.equal(await wallPixels(), 0);
    await dm.click("#wallsMap");
    await until(dm, () => {
      const c = document.getElementById("mapCanvas");
      const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
      for (let i = 0; i < d.length; i += 4) if (d[i] > 240 && Math.abs(d[i + 1] - 211) < 12 && Math.abs(d[i + 2] - 107) < 16) return true;
      return false;
    });
    assert.ok((await wallPixels()) > 100);
    await dm.click("#wallsMap");

    // Fog (D-025): a new map is all black on the table. Paint a box with Uncover, and the table and the DM's preview
    // show the map there; Ctrl+Z covers it again.
    await dm.evaluate(() => window.terra.apply({ type: "testGrid", on: false }));
    const lit = (page, id) =>
      page.evaluate((canvasId) => {
        const c = document.getElementById(canvasId);
        const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
        let n = 0;
        for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 60) n++;
        return n;
      }, id);
    await until(table, async () => (await window.terra.getView()).grid === false);
    assert.equal(await lit(table, "layer"), 0);
    // The fog tools' keys (D-038): G picks Dim, U picks Uncover.
    await dm.evaluate(() => document.activeElement.blur());
    await dm.keyboard.press("g");
    assert.equal(await dm.getAttribute("button[data-tool='hide']", "aria-pressed"), "true");
    await dm.keyboard.press("u");
    assert.equal(await dm.getAttribute("button[data-tool='reveal']", "aria-pressed"), "true");
    await dm.click("button[data-draw='box']");
    const box = await dm.locator("#mapCanvas").boundingBox();
    await dm.mouse.move(box.x + box.width / 2 - 30, box.y + box.height / 2 - 30);
    await dm.mouse.down();
    await dm.mouse.move(box.x + box.width / 2 + 30, box.y + box.height / 2 + 30, { steps: 3 });
    await dm.mouse.up();
    await until(table, async () => (await window.terra.getView()).map?.fog.length === 1);
    await table.waitForFunction(() => {
      const c = document.getElementById("layer");
      const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
      return d.some((v, i) => i % 4 !== 3 && v > 60);
    });
    assert.ok((await lit(dm, "tablePreview")) > 0);
    await dm.keyboard.press("Control+z");
    await until(table, async () => (await window.terra.getView()).map?.fog.length === 0);
    // A tap inside the traced room uncovers the whole room as one outline; a drag still paints (D-044 item 6).
    await dm.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await until(table, async () => (await window.terra.getView()).map?.fog[0]?.kind === "outline");
    assert.ok(!JSON.stringify(await table.evaluate(() => window.terra.getView())).includes("Hall"));
    await dm.keyboard.press("Control+z");
    await until(table, async () => (await window.terra.getView()).map?.fog.length === 0);
    await table.waitForFunction(() => {
      const c = document.getElementById("layer");
      return !c
        .getContext("2d")
        .getImageData(0, 0, c.width, c.height)
        .data.some((v, i) => i % 4 !== 3 && v > 60);
    });
    // Morgan uses a stylus: a palm touching the screen mid-stroke must not cancel the pen's stroke.
    const cdp = await dm.context().newCDPSession(dm);
    const pen = (type, dx) =>
      cdp.send("Input.dispatchMouseEvent", {
        type,
        x: box.x + box.width / 2 + dx,
        y: box.y + box.height / 2,
        pointerType: "pen",
        button: "left",
        buttons: type === "mouseReleased" ? 0 : 1,
        clickCount: 1,
      });
    await dm.click("button[data-draw='brush']");
    await pen("mousePressed", -40);
    await pen("mouseMoved", -20);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: box.x + 10, y: box.y + 10 }] });
    await pen("mouseMoved", 0);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await pen("mouseReleased", 20);
    await until(table, async () => (await window.terra.getView()).map?.fog[0]?.kind === "brush");
    await dm.keyboard.press("Control+z");
    // Cover (D-048): C picks it, and a box painted over uncovered fog turns it black again on the table.
    await dm.evaluate(() => window.terra.apply({ type: "fog", op: { kind: "revealAll" } }));
    await dm.evaluate(() => document.activeElement.blur());
    await dm.keyboard.press("c");
    assert.equal(await dm.getAttribute("button[data-tool='cover']", "aria-pressed"), "true");
    await dm.click("button[data-draw='box']");
    await dm.mouse.move(box.x + box.width / 2 - 30, box.y + box.height / 2 - 30);
    await dm.mouse.down();
    await dm.mouse.move(box.x + box.width / 2 + 30, box.y + box.height / 2 + 30, { steps: 3 });
    await dm.mouse.up();
    await until(table, async () => (await window.terra.getView()).map?.fog[1]?.mode === "cover");
    const covered = (await table.evaluate(() => window.terra.getView())).map.fog;
    const { x: cx, y: cy, width: cw, height: ch } = covered[1];
    assert.equal(fogAt(covered, { x: cx + cw / 2, y: cy + ch / 2 }), "unexplored");
    await dm.keyboard.press("Control+z");
    await dm.keyboard.press("Control+z");
    await until(dm, async () => (await window.terra.getState()).map.fog.length === 0);
    await dm.click("button[data-draw='brush']");
    // Uncover all takes a hold while the players can see the map (D-046): a tap only says so.
    await dm.click(".side-tabs button[data-tab='explore']");
    await dm.click("#fogRevealAll");
    await dm.locator("#fogRevealAll", { hasText: "Hold to uncover all" }).waitFor();
    assert.equal(await dm.evaluate(async () => (await window.terra.getState()).map.fog.length), 0);
    await dm.hover("#fogRevealAll");
    await dm.mouse.down();
    await until(dm, async () => (await window.terra.getState()).map.fog[0]?.kind === "revealAll");
    await dm.mouse.up();
    await dm.keyboard.press("Control+z");
    await until(dm, async () => (await window.terra.getState()).map.fog.length === 0);
    await dm.click(".side-tabs button[data-tab='setup']");
    await dm.click("button[data-tool='select']");

    // A new map starts locked (D-032): Turn is off, and a drag on the map pans the view rather than moving the map.
    await dm.waitForSelector("#turnMap:disabled");
    const dragAcross = async () => {
      await dm.mouse.move(box.x + 20, box.y + 20);
      await dm.mouse.down();
      await dm.mouse.move(box.x + box.width / 2, box.y + 20, { steps: 4 });
      await dm.mouse.up();
    };
    const placedX = (await table.evaluate(() => window.terra.getView())).map.x;
    await dragAcross();
    assert.equal((await table.evaluate(() => window.terra.getView())).map.x, placedX);
    // Unlocked, a drag moves the map on the table by whole inches, and Ctrl+Z takes it back.
    await dm.click("#lockMap");
    await dm.waitForSelector("#turnMap:enabled");
    await dragAcross();
    await until(table, async (x) => (await window.terra.getView()).map?.x > x, placedX);
    await dm.evaluate(() => document.activeElement.blur());
    await dm.keyboard.press("Control+z");
    await until(table, async (x) => (await window.terra.getView()).map?.x === x, placedX);

    // Zoom (D-030): zooming keeps the square under the pointer where it is, so a tap there lands on the same square.
    await dm.click("button[data-tool='marker']");
    const placeAt = async (x, y) => {
      await dm.mouse.click(x, y);
      await until(dm, async () => (await window.terra.getState()).map.discs.length === 1);
      const d = (await dm.evaluate(() => window.terra.getState())).map.discs[0];
      await dm.keyboard.press("Control+z");
      await until(dm, async () => (await window.terra.getState()).map.discs.length === 0);
      return [d.x, d.y];
    };
    // A point well inside a square: a few pixels either way still places the same disc.
    const now = await dm.locator("#mapCanvas").boundingBox();
    let spot = null;
    for (const k of [0.5, 0.42, 0.58, 0.35]) {
      const [x, y] = [now.x + now.width * k, now.y + now.height * k];
      const here = await placeAt(x, y);
      if (
        JSON.stringify(await placeAt(x - 4, y - 4)) === JSON.stringify(here) &&
        JSON.stringify(await placeAt(x + 4, y + 4)) === JSON.stringify(here)
      ) {
        spot = { x, y, here };
        break;
      }
    }
    assert.ok(spot, "no point well inside a square");
    await dm.mouse.move(spot.x, spot.y);
    await dm.mouse.wheel(0, -400);
    await dm.waitForTimeout(100);
    assert.deepEqual(await placeAt(spot.x, spot.y), spot.here);
    await dm.click("#zoomIn");
    await dm.click("#zoomFit");
    await dm.click("button[data-tool='select']");

    // Scenes (D-039): a new scene opens empty behind the curtain, and the board waits in the list with its map.
    await dm.click(".side-tabs button[data-tab='setup']");
    await dm.click("#newScene");
    await dm.fill("#sceneName", "Road");
    await dm.press("#sceneName", "Enter");
    await table.waitForFunction(() => document.body.dataset.view === "curtain");
    let s = await dm.evaluate(() => window.terra.getState());
    assert.deepEqual([s.scene, s.map, s.curtain], ["scene-2", null, true]);
    assert.deepEqual(await dm.locator("#sceneList .scene-name").allTextContents(), ["board", "Road"]);
    assert.equal(await dm.textContent("#sceneBtn span"), "Road");
    // Each scene has its own undo steps: the board's placing isn't undone from here.
    await dm.waitForSelector("#undo:disabled");
    // The table window can't load the waiting scene's map, so it can't show a place the players haven't reached.
    const loads = (src) =>
      table.evaluate(
        (u) =>
          new Promise((resolve) => {
            const img = new Image();
            img.onload = () => resolve(true);
            img.onerror = () => resolve(false);
            img.src = u;
          }),
        src,
      );
    assert.equal(await loads(`terra-map://${id}/table?c`), false);
    // Back to the board from the name above the tabs: everything is where it was, still behind the curtain.
    await dm.click("#sceneBtn");
    await dm.click(".scene-pick button:has-text('board')");
    await until(dm, async () => (await window.terra.getState()).scene === "scene-1");
    s = await dm.evaluate(() => window.terra.getState());
    assert.deepEqual([s.map.id, s.curtain, s.scenes[1].parked.map], [id, true, null]);
    assert.equal(await loads(`terra-map://${id}/table?d`), true);
    await dm.waitForSelector("#undo:enabled");

    // A scene's own curtain (D-039): the Road shows a picture when switched to, and the table may load only that
    // picture, only while it shows. B means black again.
    const pic = await dm.evaluate((bytes) => window.terra.savePicture(new Uint8Array(bytes)), [...checkerboardPng()]);
    await dm.evaluate((id) => window.terra.apply({ type: "sceneCurtain", id: "scene-2", curtain: { kind: "picture", id } }), pic);
    await dm.evaluate(() => window.terra.apply({ type: "switchScene", id: "scene-2" }));
    await until(table, async () => (await window.terra.getView()).cover?.picture?.startsWith("pic-"));
    assert.equal(await loads(`terra-curtain://${pic}/?a`), true);
    await table.waitForFunction(() => {
      const c = document.getElementById("layer");
      return (
        !c.hidden &&
        c
          .getContext("2d")
          .getImageData(0, 0, c.width, c.height)
          .data.some((v, i) => i % 4 !== 3 && v > 60)
      );
    });
    await dm.keyboard.press("b");
    await dm.keyboard.press("b");
    await until(table, async () => (await window.terra.getView()).cover === null);
    assert.equal(await loads(`terra-curtain://${pic}/?b`), false);

    // Saved spots: back on the board, save where the map is, move it, and the spot slides it back though it is locked.
    await dm.evaluate(() => window.terra.apply({ type: "switchScene", id: "scene-1" }));
    await dm.click("#spotsMap");
    await dm.fill("#spotName", "Gate");
    await dm.press("#spotName", "Enter");
    await dm.evaluate(async () => {
      await window.terra.apply({ type: "lockMap", on: false });
      await window.terra.apply({ type: "moveMap", dx: 6, dy: 0 });
      await window.terra.apply({ type: "lockMap", on: true });
    });
    await until(dm, async (x) => (await window.terra.getState()).map.x === x + 6, placedX);
    await dm.click("#spotsMap");
    await dm.click(".pop button.who:has-text('Gate')");
    await until(dm, async (x) => (await window.terra.getState()).map.x === x, placedX);

    // The world map (D-039): with the board as the Road's curtain, the table shows the board as its players know it,
    // party marker and all, and may load its picture only while it does.
    await dm.evaluate(async () => {
      await window.terra.apply({ type: "party", at: { x: 1, y: 1 } });
      await window.terra.apply({ type: "sceneCurtain", id: "scene-2", curtain: { kind: "scene", id: "scene-1" } });
      await window.terra.apply({ type: "switchScene", id: "scene-2" });
    });
    await until(table, async () => !!(await window.terra.getView()).party);
    const world = await table.evaluate(() => window.terra.getView());
    assert.deepEqual([world.view, world.map.id, world.strip], ["map", id, null]);
    assert.equal(await loads(`terra-map://${id}/table?e`), true);
    // B lifts the curtain, then drops plain black.
    await dm.keyboard.press("b");
    await dm.keyboard.press("b");
    await until(table, async () => (await window.terra.getView()).view === "curtain");
    assert.equal(await loads(`terra-map://${id}/table?f`), false);
    await dm.evaluate(() => window.terra.apply({ type: "switchScene", id: "scene-1" }));
    await dm.evaluate(() => window.terra.apply({ type: "curtain", on: false }));
    // Close on the Explore tab: the window reopens there, with Setup's sections out of the page.
    await dm.click("[role='tab'][data-tab='explore']");
  } finally {
    await app.close();
  }
  board = { userData, id };
});

test("after a restart the board is still there; fill the table, VTT import, doors and sight", async () => {
  assert.ok(board, "needs the test above to have placed the board");
  const { userData, id } = board;
  const { app, dm, table } = await launch(userData);
  try {
    await table.waitForFunction(() => document.body.dataset.view === "map");
    // Reopened on Explore, the DM window still sets up the Setup tab's party roster (it once stopped here).
    assert.equal(await dm.getAttribute("[role='tab'][data-tab='explore']", "aria-selected"), "true");
    await dm.click("[role='tab'][data-tab='setup']");
    await dm.locator(".roster").waitFor();
    assert.equal((await table.evaluate(() => window.terra.getView())).map.id, id);
    assert.match(await dm.textContent("#mapTitle"), /board/);
    assert.deepEqual(
      (await dm.evaluate(() => window.terra.getState())).scenes.map((sc) => sc.name),
      ["", "Road"],
    );
    // Fill the table (D-039): a picture with no squares is sized and placed to fill what the projector reaches.
    await dm.evaluate(() => window.terra.apply({ type: "addScene", name: "Region" }));
    await dm.setInputFiles("#mapFile", { name: "region.png", mimeType: "image/png", buffer: checkerboardPng() });
    await dm.waitForSelector("#importer:not([hidden])");
    await dm.click("#importFill");
    await until(dm, async () => !!(await window.terra.getState()).map);
    const [s2, status] = await dm.evaluate(async () => [await window.terra.getState(), await window.terra.getStatus()]);
    const filled = s2.map;
    const cal = s2.calibrations[status.surfaceKey] ?? defaultCalibration(status.surface);
    const fit = fillTable({ width: 400, height: 400 }, visibleRect(cal, status.surface));
    assert.deepEqual(
      [filled.bounds, filled.x, filled.y, filled.turns],
      [{ x: 0, y: 0, width: fit.widthIn, height: fit.heightIn }, fit.x, fit.y, fit.turns],
    );

    // VTT import (D-044): a library VTT file with no picture inside asks for its picture, then needs no corners. Its
    // walls and doors are stored with the new map, from the picture's corner, and never reach the table (D-002).
    const vtt = {
      format: 0.3,
      resolution: { map_origin: { x: -0.5, y: 0 }, map_size: { x: 4, y: 4 }, pixels_per_grid: 100 },
      line_of_sight: [
        [
          { x: 0.5, y: 1 },
          { x: 1.5, y: 1 },
        ],
        [
          { x: 2.5, y: 1 },
          { x: 3.5, y: 1 },
        ],
      ],
      portals: [
        {
          bounds: [
            { x: 1.5, y: 1 },
            { x: 2.5, y: 1 },
          ],
          closed: false,
        },
      ],
      lights: [{}],
    };
    await dm.setInputFiles("#mapFile", { name: "Hall.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(vtt)) });
    await dm.waitForSelector("#importer:not([hidden])");
    assert.equal(await dm.textContent("#import-heading"), "Import a VTT map");
    assert.equal(await dm.textContent("#importOk"), "Choose picture…");
    assert.ok(await dm.locator("#markW").isHidden());
    await dm.setInputFiles("#vttPicture", { name: "hall.png", mimeType: "image/png", buffer: checkerboardPng() });
    await dm.waitForFunction(() => document.getElementById("importOk").textContent === "Import and place");
    assert.equal(
      await dm.textContent("#importStatus"),
      "4 × 4 squares from the file · 2 wall pieces, 1 door. Doors and windows come in closed: tap one to open it, or change windows in Walls. 1 light left out until light sources.",
    );
    await dm.click("#importOk");
    await until(dm, async () => (await window.terra.getState()).map?.name === "Hall");
    const hall = (await dm.evaluate(() => window.terra.getState())).map;
    assert.deepEqual(hall.bounds, { x: 0, y: 0, width: 4, height: 4 });
    const hallWalls = JSON.parse(fs.readFileSync(path.join(userData, "library", "maps", `${hall.id}.walls.json`), "utf8"));
    assert.deepEqual(
      [hallWalls.walls.map((w) => w.points), hallWalls.openings],
      [
        [
          [
            { x: 1, y: 1 },
            { x: 2, y: 1 },
          ],
          [
            { x: 3, y: 1 },
            { x: 4, y: 1 },
          ],
        ],
        [{ kind: "door", a: { x: 2, y: 1 }, b: { x: 3, y: 1 }, open: false }],
      ],
    );
    await until(table, async (hallId) => (await window.terra.getView()).map?.id === hallId, hall.id);
    assert.ok(!JSON.stringify(await table.evaluate(() => window.terra.getView())).includes("door"));
    // Open a door (Sight S1): with Walls shown, a Select tap on a door turns it for this scene, the map stays put and
    // Undo takes it back; the table gets no door state (D-002). Two pings give the map-to-screen transform: each reports
    // the exact table inches under a screen point; the curtain hides pings, so it goes up first.
    await dm.evaluate(() => window.terra.apply({ type: "curtain", on: false }));
    await table.waitForFunction(() => document.body.dataset.view === "map");
    const hb = await dm.locator("#mapCanvas").boundingBox();
    await dm.click("button[data-tool='ping']");
    const pingAt = async (x, y) => {
      const pinged = table.evaluate(
        () =>
          new Promise((resolve, reject) => {
            window.terra.onPing(resolve);
            setTimeout(() => reject(new Error("no ping reached the table")), 5000);
          }),
      );
      await dm.mouse.click(x, y);
      return { x, y, at: await pinged };
    };
    const [p1, p2] = [
      await pingAt(hb.x + hb.width * 0.3, hb.y + hb.height * 0.3),
      await pingAt(hb.x + hb.width * 0.7, hb.y + hb.height * 0.7),
    ];
    const onScreen = (tx, ty) => ({
      x: p1.x + ((tx - p1.at.x) * (p2.x - p1.x)) / (p2.at.x - p1.at.x),
      y: p1.y + ((ty - p1.at.y) * (p2.y - p1.y)) / (p2.at.y - p1.at.y),
    });
    const doorKey = "d:2.00,1.00,3.00,1.00";
    const doorTap = onScreen(hall.x + 2.5, hall.y + 1);
    await dm.click("#wallsMap");
    await dm.click("button[data-tool='select']");
    await dm.mouse.click(doorTap.x, doorTap.y);
    await until(dm, async (key) => (await window.terra.getState()).map.doors[key] === true, doorKey);
    assert.equal((await dm.evaluate(() => window.terra.getState())).map.x, hall.x);
    assert.ok(!JSON.stringify(await table.evaluate(() => window.terra.getView())).includes("door"));
    await dm.evaluate(() => document.activeElement.blur());
    await dm.keyboard.press("Control+z");
    await until(dm, async () => Object.keys((await window.terra.getState()).map.doors).length === 0);
    // A wall line toggles the same way (Morgan, 2026-11-07): with Walls shown, a tap on it switches it off for this
    // scene, and Undo puts it back.
    const wallTap = onScreen(hall.x + 1.5, hall.y + 1);
    await dm.mouse.click(wallTap.x, wallTap.y);
    await until(dm, async () => (await window.terra.getState()).map.doors["w:1.00,1.00,2.00,1.00,2"] === true);
    await dm.evaluate(() => document.activeElement.blur());
    await dm.keyboard.press("Control+z");
    await until(dm, async () => Object.keys((await window.terra.getState()).map.doors).length === 0);
    await dm.click("#wallsMap");

    // Sight follows a token (Sight S2, D-047): set On in the scene's menu; with Walls hidden the doors still show. The
    // door came in closed, as every VTT portal does. A token below the wall sees its side only; opening the door shows the far side, and
    // Undo takes the door and its re-look back together. The table gets fog, never the walls or doors (D-002).
    const fogLevels = async (...at) => {
      const fog = (await table.evaluate(() => window.terra.getView())).map.fog;
      return at.map((p) => fogAt(fog, p));
    };
    /** Polls the table's fog until it reads `want` at the points (LESSONS: wait for state, never read it once). */
    const fogBecomes = async (want, ...at) => {
      const end = Date.now() + 10_000;
      while (JSON.stringify(await fogLevels(...at)) !== JSON.stringify(want)) {
        if (Date.now() > end) assert.deepEqual(await fogLevels(...at), want);
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
    };
    const near = { x: 1.5, y: 3 };
    const far = { x: 2.5, y: 0.5 };
    // The Sight button sits on the map bar, not in the scene's menu (Morgan, 2026-11-06: the menu buried it).
    assert.equal((await dm.textContent("#sightMap")).trim(), "Sight: Off");
    await dm.click("#sightMap");
    assert.equal(await dm.getAttribute("button:has-text('Off: fog changes only')", "aria-pressed"), "true");
    await dm.click("button:has-text('On: the table shows what the tokens can see.')");
    await until(dm, async () => {
      const st = await window.terra.getState();
      return st.scenes.find((sc) => sc.id === st.scene).sight === "on";
    });
    await dm.waitForFunction(() => document.getElementById("sightMap").textContent.trim() === "Sight: On");
    assert.equal(await dm.getAttribute("#sightMap", "aria-pressed"), "true");
    await dm.evaluate(async () => {
      await window.terra.apply({ type: "addCharacter", character: { name: "Ash", ac: 15, hp: 10, hpMax: 10, passive: 12, speed: 30 } });
    });
    const pc = (await dm.evaluate(() => window.terra.getState())).party.at(-1).id;
    await dm.evaluate((id) => window.terra.apply({ type: "token", id, at: { x: 1.5, y: 2.5 } }), pc);
    await fogBecomes(["seen", "unexplored"], near, far);
    await dm.mouse.click(doorTap.x, doorTap.y);
    await until(dm, async (key) => (await window.terra.getState()).map.doors[key] === true, doorKey);
    await fogBecomes(["seen", "seen"], near, far);
    assert.ok(!JSON.stringify(await table.evaluate(() => window.terra.getView())).includes("door"));
    await dm.evaluate(() => document.activeElement.blur());
    await dm.keyboard.press("Control+z");
    await until(dm, async (key) => (await window.terra.getState()).map.doors[key] !== true, doorKey);
    await fogBecomes(["seen", "unexplored"], near, far);
    // Hidden enemy (Sight S3, D-047 item 3): a disc On table in the unseen room, in a fight, is in neither the table's
    // discs nor its turn strip (D-002). Opening the door shows both; closing it leaves the room explored, and both go.
    await dm.evaluate(async (at) => {
      await window.terra.apply({ type: "placeDisc", colour: "red", ...at, size: 1 });
      await window.terra.apply({ type: "showDiscs", colour: "red", letter: "A", on: true });
      await window.terra.apply({ type: "startFight" });
      await window.terra.apply({ type: "initiative", who: "red", init: 12 });
    }, far);
    const enemyOnTable = async () => {
      const v = await table.evaluate(() => window.terra.getView());
      const chip = v.strip?.chips.some((c) => c.kind === "enemy" && c.colour === "red" && c.letter === "A") ?? false;
      return { strip: !!v.strip, disc: v.discs.some((d) => d.colour === "red" && d.letter === "A"), chip };
    };
    /** Polls the table's view until the enemy's disc and chip are as wanted. */
    const enemyBecomes = async (want) => {
      const end = Date.now() + 10_000;
      while (JSON.stringify(await enemyOnTable()) !== JSON.stringify(want)) {
        if (Date.now() > end) assert.deepEqual(await enemyOnTable(), want);
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
    };
    await enemyBecomes({ strip: true, disc: false, chip: false });
    // By command: the disc stands half an inch from the door, where a tap picks the disc (the tap is tested above).
    const door = (open) => dm.evaluate((c) => window.terra.apply(c), { type: "door", key: doorKey, open });
    await door(true);
    await fogBecomes(["seen", "seen"], near, far);
    await enemyBecomes({ strip: true, disc: true, chip: true });
    await door(false);
    await fogBecomes(["seen", "explored"], near, far);
    await enemyBecomes({ strip: true, disc: false, chip: false });
    await dm.evaluate(() => window.terra.apply({ type: "endFight" }));
    assert.match(await dm.evaluate(() => window.terra.problemReport()), /\nSlowest sight update: \d+\.\d ms\n/);
    // Live sight (Sight S5, D-047): while a token is dragged, the table gets the dragged token's outline on
    // `table:sight-live`; nothing is stored until the drop, and nothing is sent while the curtain is down. With the door
    // open the enemy moves behind the wall, out of the token's view; dragged beside the door the token sees it, live,
    // but the enemy shows only at the drop (Morgan, 2026-11-01).
    const hidden = { x: 1.5, y: 0.5 };
    await door(true);
    await dm.evaluate((at) => window.terra.apply({ type: "moveDisc", colour: "red", letter: "A", ...at }), hidden);
    await fogBecomes(["seen", "seen", "unexplored"], near, far, hidden);
    await enemyBecomes({ strip: false, disc: false, chip: false });
    await table.evaluate(() => {
      window.liveSeen = [];
      window.terra.onSightLive((points) => window.liveSeen.push(points));
    });
    const liveSeen = () => table.evaluate(() => window.liveSeen);
    const fogCount = async () => (await dm.evaluate(() => window.terra.getState())).map.fog.length;
    const fogBefore = await fogCount();
    const grab = onScreen(hall.x + 1.5, hall.y + 2.5);
    const left = onScreen(hall.x + 0.5, hall.y + 2.5);
    const right = onScreen(hall.x + 3.5, hall.y + 1.5);
    await dm.mouse.move(grab.x, grab.y);
    await dm.mouse.down();
    await dm.mouse.move(right.x, right.y, { steps: 5 });
    const seesFar = async () =>
      (await liveSeen()).some(
        (l) =>
          Array.isArray(l?.points) &&
          l.points.length >= 3 &&
          fogAt([{ kind: "outline", mode: "reveal", points: l.points }], hidden) === "seen",
      );
    for (const end = Date.now() + 10_000; !(await seesFar()); await new Promise((resolve) => setTimeout(resolve, 50)))
      assert.ok(Date.now() < end, "a live outline that sees the enemy's square");
    assert.equal(await fogCount(), fogBefore, "no fog op until the drop");
    // The token moves on the table with the drag (Morgan, 2026-11-07).
    assert.ok(
      (await liveSeen()).some((l) => l?.token && typeof l.token.x === "number"),
      "the dragged token's place reaches the table",
    );
    assert.deepEqual(await enemyOnTable(), { strip: false, disc: false, chip: false }, "the enemy waits for the drop");
    await dm.evaluate(() => window.terra.apply({ type: "curtain", on: true }));
    await table.waitForFunction(() => document.body.dataset.view === "curtain");
    const sentBefore = (await liveSeen()).length;
    await dm.mouse.move(left.x, left.y, { steps: 5 });
    await dm.mouse.move(right.x, right.y, { steps: 5 });
    // A sentinel instead of a sleep: two frames let the DM window send its last drag, a round trip from the DM window
    // queues behind it in main, and a round trip from the table arrives after anything main sent before it.
    await dm.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await dm.evaluate(() => window.terra.getState());
    await table.evaluate(() => window.terra.getView());
    assert.equal((await liveSeen()).length, sentBefore, "nothing on table:sight-live while the curtain is down");
    await dm.evaluate(() => window.terra.apply({ type: "curtain", on: false }));
    await table.waitForFunction(() => document.body.dataset.view === "map");
    assert.equal(await fogCount(), fogBefore, "still no fog op before the drop");
    await dm.mouse.up();
    await until(dm, async (id) => (await window.terra.getState()).map.tokens.find((t) => t.id === id)?.x === 3.5, pc);
    await until(table, () => window.liveSeen.at(-1) === null);
    assert.ok((await fogCount()) > fogBefore, "the drop runs the normal re-look");
    await enemyBecomes({ strip: false, disc: true, chip: false });
    // A long fog list packs into one base in the background worker (D-047 item 8), and nothing is reported.
    await dm.evaluate(async () => {
      for (let k = 0; k < 500; k++)
        await window.terra.apply({ type: "fog", op: { kind: "box", mode: "reveal", x: 0, y: 0, width: 1, height: 1 } });
    });
    await until(dm, async () => (await window.terra.getState()).map.fog[0].kind === "base");
    assert.doesNotMatch(await dm.evaluate(() => window.terra.problemReport()), /Fog packing/);
    await dm.evaluate(
      (id) => window.terra.apply({ type: "sceneSight", id, sight: "off" }),
      (await dm.evaluate(() => window.terra.getState())).scene,
    );
    // A .dd2vtt carries its picture inside it, so it goes straight to Import.
    const dd2vtt = { ...vtt, image: checkerboardPng().toString("base64") };
    await dm.setInputFiles("#mapFile", { name: "Inn.dd2vtt", mimeType: "", buffer: Buffer.from(JSON.stringify(dd2vtt)) });
    await dm.waitForFunction(() => document.getElementById("importOk").textContent === "Import and place");
    await dm.click("#importCancel");
  } finally {
    await app.close();
  }
});

/** A library entry in the private library's shape, with SRD 5.2 numbers and no book text (D-010). */
const srdZombie = {
  id: "zombie",
  name: "Zombie",
  source: { book: "SRD52", page: null },
  size: "Medium",
  type: "Undead",
  alignment: "Neutral Evil",
  ac: 8,
  initiative: { mod: -2, score: 8 },
  hp: { avg: 15, formula: "2d8 + 6" },
  speed: { walk: 20 },
  cr: "1/4",
  actions: [{ name: "Slam", text: "Test attack." }],
  checks: { pageChecked: true },
  // A generated picture, not book art (D-010).
  portrait: `data:image/png;base64,${checkerboardPng().toString("base64")}`,
};

test("a character's token (D-045): crop a picture, place it, drag it, and only its picture reaches the table", async () => {
  const userData = fs.mkdtempSync(path.join(os.tmpdir(), "terra-e2e-"));
  const { app, dm, table, errors } = await launch(userData, LAPTOP);
  try {
    await dm.setInputFiles("#mapFile", { name: "board.png", mimeType: "image/png", buffer: checkerboardPng() });
    await dm.fill("#markW", "2");
    await dm.fill("#markH", "2");
    await dm.click("#importOk");
    await table.waitForFunction(() => document.body.dataset.view === "map");
    await dm.evaluate(() =>
      window.terra.apply({ type: "addCharacter", character: { name: "Ash Vale", ac: 15, hp: 20, hpMax: 20, passive: 12, speed: 30 } }),
    );
    await openParty(dm);
    const party = dm.locator("[data-float='party']");

    // Pick a picture, crop it, and it's saved square on the card, with a picture id the table can't guess.
    await party
      .locator('[data-key="pc-picture-file"]')
      .setInputFiles({ name: "ash.png", mimeType: "image/png", buffer: checkerboardPng() });
    await party.locator(".crop-frame").waitFor();
    await party.getByRole("button", { name: "Use this picture" }).click();
    await until(dm, async () => (await window.terra.getState()).party[0].picture !== null);
    const picture = await dm.evaluate(async () => (await window.terra.getState()).party[0].picture);

    // Before the token is on the table, the table can't load the picture. Each try asks the route afresh: a page keeps
    // an image it has already loaded under the same address.
    const load = (key) =>
      new Promise((resolve) => {
        const img = new Image();
        img.onload = () => resolve(img.naturalWidth);
        img.onerror = () => resolve(0);
        img.src = `terra-portrait://${key}?try=${performance.now()}`;
      });
    assert.equal(await table.evaluate(load, `pc/${picture}`), 0);

    // Place on map, then a tap puts it on a square; the table's view holds nothing else from the card.
    await party.locator('[data-key="pc-place"]').click();
    const box = await dm.locator("#mapCanvas").boundingBox();
    await dm.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await until(dm, async () => (await window.terra.getState()).map.tokens.length === 1);
    const [before] = await dm.evaluate(async () => (await window.terra.getState()).map.tokens);
    assert.equal((before.x * 2) % 2, 1);
    assert.equal(await table.evaluate(load, `pc/${picture}`), 512);
    assert.equal(await table.evaluate(load, `pc/pic-0000000000000000`), 0);

    // Select drags it; a drag doesn't move the map or open its HP pad.
    await dm.click("button[data-tool='select']");
    const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    await dm.mouse.move(at.x, at.y);
    await dm.mouse.down();
    await dm.mouse.move(at.x + 80, at.y, { steps: 4 });
    await dm.mouse.up();
    await until(dm, async (x) => (await window.terra.getState()).map.tokens[0].x !== x, before.x);

    // Conditions and the mini switch save on the card; Take off map stops the picture reaching the table.
    await party.locator('[data-key="pc-condition-prone"]').click();
    await party.locator('[data-key="pc-mini"]').click();
    await until(dm, async () => {
      const p = (await window.terra.getState()).party[0];
      return p.mini && p.conditions.includes("prone");
    });
    await party.locator('[data-key="pc-place"]').click();
    await until(dm, async () => (await window.terra.getState()).map.tokens.length === 0);
    assert.equal(await table.evaluate(load, `pc/${picture}`), 0);

    // The party is right there in Setup: drag Ash from the roster onto the map and the token lands where it's let go.
    await dm.click("[role='tab'][data-tab='setup']");
    const row = dm.locator(".roster-row[data-pc]", { hasText: "Ash Vale" });
    await row.scrollIntoViewIfNeeded();
    const from = await row.boundingBox();
    await dm.mouse.move(from.x + 20, from.y + from.height / 2);
    await dm.mouse.down();
    const drop = await dm.locator("#mapCanvas").boundingBox();
    await dm.mouse.move(drop.x + drop.width / 2, drop.y + drop.height / 2, { steps: 8 });
    await dm.mouse.up();
    await until(dm, async () => (await window.terra.getState()).map.tokens.length === 1);
    await row.getByText("On map").waitFor();
    assert.deepEqual(errors, []);
  } finally {
    await app.close();
    fs.rmSync(userData, { recursive: true, force: true });
  }
});

test("a fight: party and monster windows, discs placed with the pen, HP by number pad, a stat block, and nothing DM-only on the table", async () => {
  const userData = fs.mkdtempSync(path.join(os.tmpdir(), "terra-e2e-"));
  let { app, dm, table, errors } = await launch(userData, LAPTOP);
  try {
    await dm.setInputFiles("#mapFile", { name: "board.png", mimeType: "image/png", buffer: checkerboardPng() });
    await dm.fill("#markW", "2");
    await dm.fill("#markH", "2");
    await dm.click("#importOk");
    await table.waitForFunction(() => document.body.dataset.view === "map");

    // The Fight layout (D-032), then a character in the Party sheet, from the Fight menu; damage takes temp HP first.
    await dm.click("[data-tab='fight']");
    await dm.locator("#startFight").waitFor();
    await openParty(dm);
    const party = dm.locator("[data-float='party']");
    await party.locator("[aria-label='Add a character']").click();
    await dm.fill('[data-key="pc-name"]', "Ash");
    await dm.fill('[data-key="pc-ac"]', "16");
    await dm.fill('[data-key="pc-hpMax"]', "24");
    await dm.fill('[data-key="pc-passive"]', "13");
    // Darkvision and carried light, for dark scenes (Sight S4).
    await dm.fill('[data-key="pc-darkvision"]', "60");
    await dm.selectOption('[data-key="pc-light"]', "torch");
    await dm.press('[data-key="pc-passive"]', "Enter");
    await party.locator(".tabs [role=tab]").waitFor();
    assert.deepEqual(
      await dm.evaluate(async () => {
        const p = (await window.terra.getState()).party[0];
        return [p.darkvision, p.light];
      }),
      [60, "torch"],
    );
    assert.equal(await party.locator(".stat", { hasText: "Light" }).locator("b").textContent(), "Torch");
    const pad = async (win, keys, act) => {
      for (const k of keys) await win.locator(`.k.digit[aria-label='${k}']`).click();
      await win.locator(`.k.${act}`).click();
    };
    await pad(party, "3", "temp");
    await pad(party, "5", "damage");
    await until(dm, async () => {
      const p = (await window.terra.getState()).party[0];
      return p?.hp === 22 && p.tempHp === 0;
    });

    // Marker with the pen: a palm touching the screen mid-tap doesn't cancel it. The disc starts hidden.
    await dm.click("button[data-tool='marker']");
    const box = await dm.locator("#mapCanvas").boundingBox();
    const cdp = await dm.context().newCDPSession(dm);
    const pen = (type) =>
      cdp.send("Input.dispatchMouseEvent", {
        type,
        x: box.x + box.width / 2,
        y: box.y + box.height / 2,
        pointerType: "pen",
        button: "left",
        buttons: type === "mouseReleased" ? 0 : 1,
        clickCount: 1,
      });
    await pen("mousePressed");
    // Two contact points: without the palm rule, a second finger cancels what is under way.
    const palm = [
      { x: box.x + 10, y: box.y + 10, id: 1 },
      { x: box.x + 30, y: box.y + 20, id: 2 },
    ];
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: palm });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await pen("mouseReleased");
    await until(dm, async () => (await window.terra.getState()).map.discs.length === 1);
    assert.deepEqual((await table.evaluate(() => window.terra.getView())).discs, []);

    // A tap on the disc with Select opens its HP pad beside it (D-032); Sheet opens the monster sheet. Book: import a
    // library file and link the stat block.
    await dm.click("button[data-tool='select']");
    await dm.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await dm.click(".quick-hp button.sheet");
    const mon = dm.locator("[data-float='monster-yellow']");
    await mon.locator("button", { hasText: "Book" }).click();
    await mon.locator("input[type=file]").setInputFiles({
      name: "library.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify([srdZombie, { ...srdZombie, id: "unchecked", name: "Zombie twin", checks: {} }])),
    });
    await mon.locator(".hits .warn").waitFor();
    await mon.locator(".hits button", { hasText: "Use" }).click();
    await mon.locator(".statblock h3", { hasText: "Zombie" }).waitFor();
    assert.deepEqual(
      await dm.evaluate(async () => {
        const g = (await window.terra.getState()).map.groups.yellow;
        return [g.creature, g.ac, g.hpMax, g.speed, g.name];
      }),
      ["SRD52:zombie", 8, 15, 20, "Zombie"],
    );
    await mon.locator("button", { hasText: "Book" }).click();
    await pad(mon, "9", "damage");
    await until(dm, async () => (await window.terra.getState()).map.discs[0].hp === 6);

    // Rolls; the hidden disc's colour is in the order but not on the strip until it is shown. Back from the sheet to the
    // Fight tab's lists (D-038). Start fight goes back to Select from Ping (D-046).
    await dm.click(".sheet-back");
    await dm.keyboard.press("p");
    await dm.click("#startFight");
    assert.equal(await dm.getAttribute("button[data-tool='select']", "aria-pressed"), "true");
    // With the pen, a roll box opens a number pad instead of the on-screen keyboard (D-032). After Set it stays open
    // for the next one without a roll, and closes when everyone has one (D-046).
    const roll = await dm.locator('[data-key="init-pc-1"]').boundingBox();
    for (const type of ["mousePressed", "mouseReleased"])
      await cdp.send("Input.dispatchMouseEvent", {
        type,
        x: roll.x + roll.width / 2,
        y: roll.y + roll.height / 2,
        pointerType: "pen",
        button: "left",
        buttons: type === "mousePressed" ? 1 : 0,
        clickCount: 1,
      });
    const rollPad = dm.locator(".roll-pad");
    await rollPad.locator(".pop-head", { hasText: "Ash" }).waitFor();
    for (const k of "15") await rollPad.locator(`.k.digit[aria-label='${k}']`).click();
    await rollPad.locator(".k.act", { hasText: "Set" }).click();
    await rollPad.locator(".pop-head", { hasText: "Zombie" }).waitFor();
    await rollPad.locator(".k.digit[aria-label='9']").click();
    await rollPad.locator(".k.act", { hasText: "Set" }).click();
    await rollPad.waitFor({ state: "detached" });
    await until(dm, async () => (await window.terra.getState()).fight.entries.map((e) => e.init).join() === "15,9");
    await dm.keyboard.press("n");
    await until(table, async () => (await window.terra.getView()).strip?.round === 1);
    await dm.click(".group-row .eye");
    await dm.keyboard.press("n");
    await until(table, async () => (await window.terra.getView()).strip?.chips[0]?.kind === "enemy");
    // The zombies are linked to a monster, so their sheet opens on their turn and closes on the next (D-046). The turn
    // strip stays pinned above it, saying whose turn it is.
    await dm.locator("#turnStrip", { hasText: "Zombie now" }).waitFor();
    await mon.waitFor();
    // On the table, the zombies' disc wears the turn ring while it is their turn (D-046).
    assert.equal((await table.evaluate(() => window.terra.getView())).discs[0].turn, true);
    await dm.keyboard.press("n");
    await mon.waitFor({ state: "detached" });
    await until(table, async () => (await window.terra.getView()).discs[0].turn === false);
    // The Encounter list (D-038): a character's name opens its HP pad.
    await dm.locator("#order button.who", { hasText: "Ash" }).click();
    await pad(dm.locator(".quick-hp"), "1", "damage");
    await until(dm, async () => (await window.terra.getState()).party[0].hp === 21);
    await dm.locator("#order", { hasText: "21/24" }).waitFor();
    await dm.keyboard.press("Escape");
    const view = await table.evaluate(() => window.terra.getView());
    // 6 of 15 HP: bloodied, worked out from HP. Only the word reaches the table (D-013, D-028).
    assert.equal(view.strip.chips.find((c) => c.kind === "enemy").condition, "bloodied");
    // The map's id is random hex, which can hold "ac" by chance; it is checked to be the library id elsewhere.
    const shown = JSON.stringify({ ...view, map: view.map && { ...view.map, id: "" } });
    for (const secret of ["Zombie", "SRD52", "board", "hp", "ac", "passive", "init", "notes"]) assert.ok(!shown.includes(secret), secret);
    // Show picture (D-036, D-038): linking the zombie chose its symbol; one tap shows it on the table, still without its name. Mini
    // on it, from the disc's HP pad, tells the table to put the letter on a tab.
    await dm.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await dm.click(".quick-hp button.sheet");
    // The strip stays pinned above an open sheet, so whose turn it is never goes out of sight.
    assert.ok(await dm.locator("#turnStrip").isVisible());
    await mon.locator("button", { hasText: "Show picture" }).click();
    await until(table, async () => (await window.terra.getView()).discs[0]?.symbol === "undead");
    await dm.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await dm.click(".quick-hp button.mini");
    await until(table, async () => (await window.terra.getView()).discs[0]?.mini === true);
    assert.ok(!JSON.stringify(await table.evaluate(() => window.terra.getView())).includes("Zombie"));
    // Portraits (D-036): the test zombie carries a generated picture. A 1-inch token shows the symbol until the DM asks
    // for the portrait there too; then the table loads it by the key it was given, and no other key finds anything.
    assert.equal((await table.evaluate(() => window.terra.getView())).discs[0].portrait, null);
    await dm.evaluate(async () => {
      const g = (await window.terra.getState()).map.groups.yellow;
      await window.terra.apply({ type: "group", colour: "yellow", info: { ...g, smallPortrait: true } });
    });
    await until(table, async () => !!(await window.terra.getView()).discs[0]?.portrait);
    const key = (await table.evaluate(() => window.terra.getView())).discs[0].portrait;
    const loads = (src) =>
      table.evaluate(
        (s) =>
          new Promise((res) => {
            const img = new Image();
            img.onload = () => res(img.naturalWidth);
            img.onerror = () => res(0);
            img.src = s;
          }),
        src,
      );
    assert.deepEqual(
      [
        await loads(`terra-portrait://${key}`),
        await loads("terra-portrait://yellow/other"),
        await loads("terra-portrait://book/SRD52%3Azombie"),
      ],
      [400, 0, 0],
    );

    // Ping (D-034): a tap pings the table; holding leaves a pin the players see; a tap on the pin takes it away.
    await dm.keyboard.press("p");
    const spot = { x: box.x + box.width * 0.3, y: box.y + box.height * 0.3 };
    const pinged = table.evaluate(() => new Promise((resolve) => window.terra.onPing(resolve)));
    await dm.mouse.click(spot.x, spot.y);
    const at = await pinged;
    assert.ok(Number.isFinite(at.x) && Number.isFinite(at.y));
    await dm.mouse.move(spot.x, spot.y);
    await dm.mouse.down();
    await until(dm, async () => (await window.terra.getState()).map.pins.length === 1);
    await dm.mouse.up();
    await until(table, async () => (await window.terra.getView()).pins.length === 1);
    await dm.mouse.click(spot.x, spot.y);
    await until(table, async () => (await window.terra.getView()).pins.length === 0);
    // Draw (D-035): a lasting line reaches the table and a tap on it rubs it out; a fading line goes to the table only as a moment.
    await dm.keyboard.press("d");
    const stroke = async () => {
      await dm.mouse.move(spot.x, spot.y);
      await dm.mouse.down();
      await dm.mouse.move(spot.x + 120, spot.y + 40, { steps: 8 });
      await dm.mouse.up();
    };
    await stroke();
    await until(table, async () => (await window.terra.getView()).drawings.length === 1);
    await dm.mouse.click(spot.x + 60, spot.y + 20);
    await until(table, async () => (await window.terra.getView()).drawings.length === 0);
    // Eraser (D-048): one swipe over a line and a pin takes both off the table, and one Ctrl+Z brings both back.
    await stroke();
    await dm.keyboard.press("p");
    await dm.mouse.move(spot.x, spot.y);
    await dm.mouse.down();
    await until(dm, async () => (await window.terra.getState()).map.pins.length === 1);
    await dm.mouse.up();
    await until(
      table,
      async () => (await window.terra.getView()).drawings.length === 1 && (await window.terra.getView()).pins.length === 1,
    );
    const swipe = async () => {
      await dm.keyboard.press("e");
      await dm.mouse.move(spot.x - 10, spot.y);
      await dm.mouse.down();
      await dm.mouse.move(spot.x + 120, spot.y + 40, { steps: 10 });
      await dm.mouse.up();
      await until(table, async () => (await window.terra.getView()).drawings.length + (await window.terra.getView()).pins.length === 0);
    };
    await swipe();
    await dm.keyboard.press("Control+z");
    await until(
      table,
      async () => (await window.terra.getView()).drawings.length === 1 && (await window.terra.getView()).pins.length === 1,
    );
    await swipe();
    await dm.keyboard.press("d");
    await dm.click("button[data-ink-fade=true]");
    const sketched = table.evaluate(() => new Promise((resolve) => window.terra.onSketch(resolve)));
    await stroke();
    assert.ok((await sketched).points.length >= 2);
    assert.equal((await dm.evaluate(() => window.terra.getState())).map.drawings.length, 0);
    await dm.keyboard.press("v");

    // Drag the disc two squares; Ctrl+Z puts it back and doesn't take back the character's HP.
    const before = (await dm.evaluate(() => window.terra.getState())).map.discs[0];
    await dm.click(".sheet-back");
    await dm.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await dm.mouse.down();
    await dm.mouse.move(box.x + box.width / 2 + box.width / 6, box.y + box.height / 2, { steps: 4 });
    await dm.mouse.up();
    await until(dm, async (x) => (await window.terra.getState()).map.discs[0].x !== x, before.x);
    await dm.keyboard.press("Control+z");
    await until(dm, async (x) => (await window.terra.getState()).map.discs[0].x === x, before.x);
    assert.equal((await dm.evaluate(() => window.terra.getState())).party[0].hp, 21);

    // Batch 3 (D-046). Held still for half a second, a disc lifts its whole colour: both yellow discs move together, and
    // one Ctrl+Z puts both back.
    await dm.evaluate((d) => window.terra.apply({ type: "placeDisc", colour: "yellow", x: d.x + 2, y: d.y, size: 1 }), before);
    await until(dm, async () => (await window.terra.getState()).map.discs.length === 2);
    await dm.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await dm.mouse.down();
    await dm.waitForTimeout(700);
    await dm.mouse.move(box.x + box.width / 2 + box.width / 6, box.y + box.height / 2, { steps: 4 });
    await dm.mouse.up();
    await until(
      dm,
      async (x) => {
        const ds = (await window.terra.getState()).map.discs;
        return ds[0].x !== x && ds[1].x - ds[0].x === 2;
      },
      before.x,
    );
    await dm.keyboard.press("Control+z");
    await until(dm, async (x) => (await window.terra.getState()).map.discs[0].x === x, before.x);
    // A drag with Ping is the laser: pieces of its trail reach the table, and no ping or pin is left.
    await dm.keyboard.press("p");
    const lasered = table.evaluate(() => new Promise((resolve) => window.terra.onLaser(resolve)));
    await dm.mouse.move(spot.x, spot.y);
    await dm.mouse.down();
    await dm.mouse.move(spot.x + 150, spot.y, { steps: 10 });
    await dm.mouse.up();
    assert.equal((await lasered).length, 2);
    assert.equal((await dm.evaluate(() => window.terra.getState())).map.pins.length, 0);
    await dm.keyboard.press("v");
    // Legendary actions: pips on the group's row in the fight; a tap uses one.
    await dm.evaluate(async () => {
      const g = (await window.terra.getState()).map.groups.yellow;
      await window.terra.apply({ type: "group", colour: "yellow", info: { ...g, legendary: 2 } });
    });
    await dm.locator(".group-row button.pips", { hasText: "●●" }).click();
    await until(dm, async () => (await window.terra.getState()).map.groups.yellow.spent === 1);
    // Place party: one button, then one tap on the map puts the party's tokens down.
    await openParty(dm);
    await dm.click("[data-float='party'] [data-key='place-party']");
    await dm.mouse.click(box.x + box.width * 0.3, box.y + box.height * 0.7);
    await until(dm, async () => (await window.terra.getState()).map.tokens.length === 1);
    await dm.click(".sheet-back");
    // The Fight tab takes Table setup out of the page; its buttons must still follow the state (they once threw on every
    // change). The Party sheet is left open, to open again next time (D-034).
    assert.deepEqual(errors, []);
    await openParty(dm);
  } finally {
    await app.close();
  }

  // The party and the imported library are kept between sessions, and the Party sheet open at the end opens again (D-034).
  ({ app, dm, table } = await launch(userData));
  try {
    const party = dm.locator("[data-float='party']");
    await party.locator(".tabs [role=tab]", { hasText: "Ash" }).waitFor();
    // Remove asks first; Keep keeps the card.
    await party.locator("button", { hasText: "Edit" }).click();
    await party.locator("button", { hasText: "Remove…" }).click();
    await party.locator(".confirm .hint", { hasText: "Remove Ash?" }).waitFor();
    await party.locator(".confirm button", { hasText: "Keep" }).click();
    assert.equal((await dm.evaluate(() => window.terra.getState())).party.length, 1);
    assert.equal(await dm.evaluate(() => window.terra.countCreatures()), 2);
  } finally {
    await app.close();
  }
});
