import { test } from "node:test";
import assert from "node:assert/strict";
import fc from "fast-check";
import { defaultCalibration } from "./calibration.ts";
import { blankGroup, creatureTypeOf } from "./fight.ts";
import { bake, fogAt, fogCheck, type FogOp } from "./fog.ts";
import { placedExtent } from "./map.ts";
import {
  parsePlacedMap,
  apply,
  defaultState,
  MAX_DRAWINGS,
  MAX_LINE_POINTS,
  MAX_PINS,
  parseCommand,
  parseSave,
  partyToPlace,
  playerViewOf,
  discSeen,
  handoutOf,
  MAX_HANDOUTS,
  newTable,
  sceneTitle,
  coverOf,
  dmStateOf,
  serialize,
  UNDOABLE,
  viewOf,
  type Command,
  type PlacedMap,
  type TableState,
} from "./table.ts";

const cal = defaultCalibration({ width: 1920, height: 1080, scale: 1 });
const map: PlacedMap = {
  id: "map-1",
  name: "Secret caves (DM only)",
  bounds: { x: -2, y: -3, width: 30, height: 20 },
  x: 4,
  y: 5,
  feetPerSquare: 5,
  turns: 0,
  fog: [],
  discs: [],
  groups: {},
  pins: [],
  drawings: [],
  spots: [],
  party: null,
  tokens: [],
  doors: {},
};
const run = (commands: unknown[], from: TableState = defaultState()) =>
  commands.reduce<TableState>((s, raw) => {
    const c = parseCommand(raw);
    return c ? apply(s, c) : s;
  }, from);

test("curtain wins over calibration, then the map, then the test grid", () => {
  const s = run([
    { type: "calibrating", on: true },
    { type: "curtain", on: true },
    { type: "placeMap", map },
    { type: "lockMap", on: false },
  ]);
  assert.equal(viewOf(s), "curtain");
  assert.equal(viewOf(run([{ type: "curtain", on: false }], s)), "calibrate");
  assert.equal(
    viewOf(
      run(
        [
          { type: "curtain", on: false },
          { type: "calibrating", on: false },
        ],
        s,
      ),
    ),
    "map",
  );
  const bare = [{ type: "removeMap" }, { type: "curtain", on: false }, { type: "calibrating", on: false }];
  // Placing the map switched the test grid off, so taking it away leaves the title until the DM turns the grid on.
  assert.equal(viewOf(run(bare, s)), "idle");
  assert.equal(viewOf(run([...bare, { type: "testGrid", on: true }], s)), "testGrid");
  assert.equal(viewOf(defaultState()), "testGrid");
  assert.equal(viewOf(run([{ type: "testGrid", on: false }])), "idle");
});

test("a new table keeps the rig and the party and drops every scene (Table → New table…)", () => {
  const s = run([
    { type: "calibrations", value: { window: cal } },
    { type: "brightness", value: 80 },
    { type: "flipLetters", on: true },
    { type: "curtain", on: true },
    { type: "placeMap", map },
    { type: "placeDisc", colour: "red", x: 1, y: 1, size: 1 },
    { type: "addCharacter", character: { name: "Ash", ac: 15, hp: 20, hpMax: 20, passive: 12, speed: 30 } },
    { type: "addScene", name: "Two" },
  ]);
  assert.equal(s.scenes.length, 2);
  const fresh = newTable(s);
  assert.deepEqual(
    { ...fresh, party: undefined, lastCharacter: undefined },
    {
      ...defaultState(),
      calibrations: { window: cal },
      brightness: 80,
      flipLetters: true,
      curtain: true,
      cover: true,
      party: undefined,
      lastCharacter: undefined,
    },
  );
  assert.deepEqual(fresh.party, s.party);
  assert.equal(fresh.lastCharacter, s.lastCharacter);
  assert.equal(viewOf(fresh), "curtain");
});

test("the table window gets only the player view: no map name, the calibration for its own screen", () => {
  const s = run([
    { type: "curtain", on: true },
    { type: "playerDisplay", id: 7 },
    { type: "calibrations", value: { "display:7": cal } },
    { type: "placeMap", map },
    { type: "lockMap", on: false },
  ]);
  assert.deepEqual(playerViewOf(s, "display:7"), {
    view: "curtain",
    calibration: cal,
    map: { id: "map-1", bounds: map.bounds, x: 4, y: 5, turns: 0, fog: [] },
    discs: [],
    strip: null,
    flipLetters: false,
    // Placing a map switches the test grid off (D-034).
    grid: false,
    brightness: 1,
    pins: [],
    drawings: [],
    cover: null,
    party: null,
    tokens: [],
    handout: null,
  });
  assert.equal(playerViewOf(s, "window").calibration, null);
  assert.ok(!JSON.stringify(playerViewOf(s, "display:7")).includes("Secret"));
});

test("maps move by whole inches and turn in quarter turns", () => {
  const s = run([
    { type: "placeMap", map },
    { type: "lockMap", on: false },
    { type: "moveMap", dx: -1, dy: 2 },
    { type: "turnMap" },
    { type: "turnMap" },
    { type: "turnMap" },
    { type: "turnMap" },
    { type: "turnMap" },
  ]);
  // Turning keeps the map's middle in place (D-042), on whole inches, and four turns come back to the start.
  const once = run([{ type: "placeMap", map }, { type: "lockMap", on: false }, { type: "moveMap", dx: -1, dy: 2 }, { type: "turnMap" }]);
  assert.deepEqual(s.map, once.map);
  const mid = (m: PlacedMap) => {
    const e = placedExtent(m);
    return { x: e.x + e.width / 2, y: e.y + e.height / 2 };
  };
  assert.deepEqual(mid(once.map!), mid({ ...map, x: 3, y: 7 }));
  assert.deepEqual(once.map!.turns, 1);
  const four = run([{ type: "turnMap" }, { type: "turnMap" }, { type: "turnMap" }, { type: "turnMap" }], once);
  assert.deepEqual(four.map, once.map);
  const odd = run([
    { type: "placeMap", map: { ...map, bounds: { x: 0, y: 0, width: 7, height: 4 } } },
    { type: "lockMap", on: false },
  ]);
  assert.deepEqual(run([{ type: "turnMap" }, { type: "turnMap" }, { type: "turnMap" }, { type: "turnMap" }], odd).map, odd.map);
  assert.equal(parseCommand({ type: "moveMap", dx: 0.5, dy: 0 }), null);
  // Fog is kept in map inches, so it moves and turns with the map; a fog command with no map changes nothing.
  const reveal = { kind: "box", mode: "reveal", x: 0, y: 0, width: 2, height: 2 } as const;
  const fogged = run([{ type: "fog", op: reveal }, { type: "moveMap", dx: 3, dy: 0 }, { type: "turnMap" }], s);
  assert.deepEqual(fogged.map!.fog, [reveal]);
  assert.deepEqual(playerViewOf(fogged, "window").map!.fog, [reveal]);
  assert.ok(UNDOABLE.has("fog"));
  assert.deepEqual(run([{ type: "fog", op: reveal }]), defaultState());
  // Moving or turning with no map changes nothing.
  assert.deepEqual(run([{ type: "moveMap", dx: 1, dy: 1 }, { type: "turnMap" }]), defaultState());
  // A locked map can't be moved, turned or taken off, and the same state comes back so no undo step is kept (D-029).
  const locked = run([{ type: "lockMap", on: true }], s);
  for (const c of [{ type: "moveMap", dx: 1, dy: 0 }, { type: "turnMap" }, { type: "removeMap" }] as const)
    assert.equal(apply(locked, c), locked);
  assert.equal(run([{ type: "lockMap", on: false }, { type: "removeMap" }], locked).map, null);
  // A newly placed map starts locked, so dragging pans the view (D-032).
  assert.equal(
    run(
      [
        { type: "lockMap", on: false },
        { type: "placeMap", map },
      ],
      locked,
    ).mapLocked,
    true,
  );
});

test("commands with wrong parts are refused", () => {
  const bad = [
    { type: "curtain", on: "yes" },
    { type: "testGrid", on: 1 },
    { type: "playerDisplay", id: 1.5 },
    { type: "calibrations", value: [cal] },
    { type: "placeMap", map: { ...map, id: "../../etc/passwd" } },
    { type: "placeMap", map: { ...map, turns: 4 } },
    { type: "placeMap", map: { ...map, bounds: { ...map.bounds, width: 0 } } },
    { type: "explode" },
    { type: "placeDisc", colour: "black", x: 1, y: 1, size: 1 },
    { type: "placeDisc", colour: "red", x: 1, y: 1, size: 5 },
    { type: "moveDisc", colour: "red", letter: "a", x: 1, y: 1 },
    { type: "condition", colour: "red", letter: "A", condition: "dead" },
    { type: "initiative", who: "red", init: 2.5 },
    { type: "initiative", who: "pc-x", init: 2 },
    { type: "swapTie", who: "red", by: 2 },
    { type: "addCharacter", character: { name: "", ac: 15, hp: 10, hpMax: 10, passive: 12, speed: 30 } },
    { type: "addCharacter", character: { name: "Ash", ac: 15, hp: 10, hpMax: 0, passive: 12, speed: 30 } },
    null,
  ];
  for (const c of bad) assert.equal(parseCommand(c), null, JSON.stringify(c));
  // A broken calibration is dropped; the good ones in the same command are kept, and odd keys like __proto__ go.
  const t = run([
    JSON.parse(
      `{"type":"calibrations","value":{"window":${JSON.stringify(cal)},"display:2":{"widthIn":-1},"__proto__":${JSON.stringify(cal)}}}`,
    ),
  ]);
  assert.deepEqual(t.calibrations, { window: cal });
});

test("the same commands give the same state, and any state saves and loads unchanged (GAME-05, GAME-06)", () => {
  const anyValue = fc.oneof(
    fc.boolean(),
    fc.integer({ min: -600, max: 600 }),
    fc.double(),
    fc.constant(-0),
    fc.string(),
    fc.constant(null),
  );
  const command = fc.oneof(
    fc.record({ type: fc.constantFrom("curtain", "calibrating", "testGrid"), on: anyValue }),
    fc.record({ type: fc.constant("playerDisplay"), id: anyValue }),
    fc.record({
      type: fc.constant("calibrations"),
      value: fc.oneof(anyValue, fc.dictionary(fc.constantFrom("window", "display:2", "x"), fc.oneof(fc.constant(cal), anyValue))),
    }),
    fc.record({
      type: fc.constant("placeMap"),
      map: fc.oneof(
        anyValue,
        fc.record({ x: anyValue, y: anyValue, turns: anyValue }).map((m) => ({ ...map, ...m })),
      ),
    }),
    fc.record({ type: fc.constant("moveMap"), dx: anyValue, dy: anyValue }),
    fc.record({ type: fc.constantFrom("turnMap", "removeMap") }),
    fc.record({ type: fc.constant("placeDisc"), colour: fc.constantFrom("red", "yellow"), x: anyValue, y: anyValue, size: anyValue }),
    fc.record({ type: fc.constant("moveDisc"), colour: fc.constant("red"), letter: fc.constantFrom("A", "B"), x: anyValue, y: anyValue }),
    fc.record({
      type: fc.constantFrom("removeDisc", "condition", "showDiscs"),
      colour: fc.constant("red"),
      letter: fc.constantFrom("A", null),
      condition: fc.constantFrom("down", "bloodied", "x"),
      on: anyValue,
    }),
    fc.record({
      type: fc.constant("group"),
      colour: fc.constant("red"),
      info: fc.oneof(
        anyValue,
        fc.record({ name: fc.string(), hpMax: fc.oneof(anyValue, fc.constant(10)), ac: anyValue, notes: fc.string() }),
      ),
    }),
    fc.record({
      type: fc.constantFrom("discHp", "discMax"),
      colour: fc.constant("red"),
      letter: fc.constant("A"),
      change: anyValue,
      hpMax: anyValue,
    }),
    fc.record({ type: fc.constantFrom("characterHp", "tempHp"), id: fc.constant("pc-1"), change: anyValue, tempHp: anyValue }),
    fc.record({ type: fc.constantFrom("flipLetters", "lockMap"), on: anyValue }),
    fc.record({
      type: fc.constant("addCharacter"),
      character: fc.record({
        name: fc.constantFrom("Ash", " "),
        ac: anyValue,
        hp: anyValue,
        hpMax: anyValue,
        passive: anyValue,
        speed: anyValue,
        darkvision: fc.oneof(anyValue, fc.constantFrom(60, 62.5, -0)),
        light: fc.oneof(anyValue, fc.constantFrom("torch", "lantern")),
      }),
    }),
    fc.record({
      type: fc.constant("updateCharacter"),
      character: fc.record({
        id: fc.constantFrom("pc-1", "pc-2"),
        name: fc.constant("Bo"),
        ac: fc.constant(12),
        hp: anyValue,
        hpMax: fc.constant(9),
        passive: fc.constant(10),
        speed: fc.constant(30),
      }),
    }),
    fc.record({ type: fc.constant("removeCharacter"), id: fc.constantFrom("pc-1", "red") }),
    fc.record({ type: fc.constantFrom("startFight", "endFight", "nextTurn") }),
    fc.record({
      type: fc.constant("initiative"),
      who: fc.constantFrom("pc-1", "pc-2", "red", "yellow"),
      init: fc.oneof(anyValue, fc.integer({ min: -2, max: 3 })),
    }),
    fc.record({ type: fc.constant("swapTie"), who: fc.constantFrom("pc-1", "red"), by: fc.constantFrom(-1, 1, -0) }),
    fc.record({ type: fc.constant("brightness"), value: fc.oneof(anyValue, fc.integer({ min: 40, max: 160 })) }),
    fc.record({ type: fc.constant("moveGroup"), colour: fc.constantFrom("red", "x"), dx: fc.constantFrom(-0, 1, -2.5), dy: anyValue }),
    fc.record({
      type: fc.constant("legendary"),
      colour: fc.constantFrom("red", "yellow"),
      spent: fc.oneof(anyValue, fc.integer({ min: -1, max: 4 })),
    }),
    fc.record({ type: fc.constant("placeParty"), x: fc.constantFrom(-0, 1.4, "x"), y: fc.constantFrom(0, -0) }),
    fc.record({
      type: fc.constantFrom("addScene", "renameScene"),
      id: fc.constantFrom("scene-1", "scene-2", "x"),
      name: fc.oneof(fc.string(), anyValue),
    }),
    fc.record({
      type: fc.constantFrom("switchScene", "copyScene", "moveScene", "removeScene", "emptyRemoved"),
      id: fc.constantFrom("scene-1", "scene-2", "scene-3", "scene-01"),
      by: fc.constantFrom(-1, 1, -0, 2),
      on: anyValue,
    }),
    fc.record({
      type: fc.constantFrom("sceneCurtain", "markReady"),
      id: fc.constantFrom("scene-1", "scene-2"),
      curtain: fc.oneof(
        anyValue,
        fc.record({
          kind: fc.constantFrom("black", "title", "picture", "scene", "x"),
          text: fc.string(),
          id: fc.constantFrom("pic-0123abcd", "x", "scene-1", "scene-2"),
        }),
      ),
    }),
    fc.record({
      type: fc.constantFrom("resetScene", "saveSpot", "goToSpot", "removeSpot"),
      name: fc.oneof(fc.string(), anyValue),
      id: anyValue,
    }),
    fc.record({ type: fc.constant("linkPin"), id: fc.constantFrom(1, 2, -0), scene: fc.constantFrom("scene-1", "scene-2", null, "x") }),
    fc.record({
      type: fc.constant("door"),
      key: fc.constantFrom("d:2.00,1.00,3.00,1.00", "s:-0.00,1.00,0.00,2.00", "d:2,1,3,1", "__proto__"),
      open: fc.oneof(fc.boolean(), anyValue),
    }),
    fc.record({
      type: fc.constant("sceneSight"),
      id: fc.constantFrom("scene-1", "scene-2", "x"),
      sight: fc.constantFrom("off", "on", "dark", "x"),
    }),
    fc.record({ type: fc.constant("party"), at: fc.oneof(fc.constant(null), anyValue, fc.record({ x: anyValue, y: anyValue })) }),
    fc.record({
      type: fc.constantFrom("addHandout", "renameHandout", "removeHandout", "showHandout", "closeHandout"),
      scene: fc.constantFrom("scene-1", "scene-2", "x"),
      id: fc.constantFrom("h-1", "h-2", "h-01", "x"),
      name: fc.oneof(fc.string(), anyValue),
      picture: fc.constantFrom("pic-0123abcd", "pic-x"),
    }),
    fc.record({ type: fc.constant("turnHandout"), turn: fc.oneof(anyValue, fc.constantFrom(-0, 1, 3, 4)) }),
    fc.record({
      type: fc.constant("fog"),
      op: fc.oneof(
        anyValue,
        fc.record({ kind: fc.constantFrom("revealAll", "dimSeen", "coverAll") }),
        fc.record({
          kind: fc.constant("brush"),
          mode: fc.constantFrom("reveal", "hide"),
          r: fc.oneof(fc.constant(1), anyValue),
          points: fc.array(fc.record({ x: anyValue, y: anyValue }), { minLength: 1, maxLength: 4 }),
        }),
      ),
    }),
  );
  fc.assert(
    fc.property(fc.array(command, { maxLength: 40 }), (commands: unknown[]) => {
      const s = run(commands);
      assert.deepEqual(run(commands), s);
      // A restart starts with no handout showing (D-050); everything else loads back unchanged.
      assert.deepEqual(parseSave(serialize(s)), { ok: true, state: { ...s, handout: null } });
    }),
  );
});

test("older saves upgrade; unreadable or unknown saves are reported, not guessed", () => {
  const v1 = { version: 1, curtain: true, testGrid: false, playerDisplayId: 3 };
  assert.deepEqual(parseSave(JSON.stringify(v1)), {
    ok: true,
    state: { ...defaultState(), curtain: true, testGrid: false, playerDisplayId: 3 },
  });
  const v2 = { version: 2, curtain: false, calibrating: false, testGrid: true, playerDisplayId: null, calibrations: { window: cal } };
  assert.deepEqual(parseSave(JSON.stringify(v2)), { ok: true, state: { ...defaultState(), calibrations: { window: cal } } });
  assert.equal(parseSave("{oops").ok, false);
  assert.equal(parseSave("[]").ok, false);
  // A version 3 map has no fog: it loads all black.
  const v3 = { ...v2, version: 3, map: { id: "map-1", name: map.name, bounds: map.bounds, x: 4, y: 5, turns: 0 } };
  // A save from before the lock loads its map locked, as a newly placed map is (D-032).
  assert.deepEqual(parseSave(JSON.stringify(v3)), {
    ok: true,
    state: { ...defaultState(), calibrations: { window: cal }, map, mapLocked: true },
  });
  assert.equal(parseSave(JSON.stringify({ version: 20, curtain: true })).ok, false);
  assert.equal(parseSave(JSON.stringify({ curtain: true })).ok, false);
});

test("pins (D-034): placed in map inches, moved with the map, only table pins reach the players, removed and cleared", () => {
  const s = run([
    { type: "placeMap", map },
    { type: "lockMap", on: false },
    { type: "placePin", x: 1.234, y: 2, table: true },
    { type: "placePin", x: 3, y: 1, table: false },
    { type: "moveMap", dx: 1, dy: 0 },
  ]);
  assert.deepEqual(s.map!.pins, [
    { id: 1, x: 1.23, y: 2, table: true, link: null },
    { id: 2, x: 3, y: 1, table: false, link: null },
  ]);
  // The DM's own pin never goes to the table; the table pin moved with the map.
  assert.deepEqual(playerViewOf(s, "window").pins, [{ x: map.x + 1 + 1.23, y: map.y + 2 }]);
  assert.ok(["placePin", "removePin", "clearPins"].every((t) => UNDOABLE.has(t as Command["type"])));
  const removed = run([{ type: "removePin", id: 1 }], s);
  assert.deepEqual(
    removed.map!.pins.map((p) => p.id),
    [2],
  );
  // A removed pin's id isn't reused while a higher one stands; removing a missing pin changes nothing.
  assert.equal(run([{ type: "placePin", x: 0, y: 0, table: true }], removed).map!.pins[1]!.id, 3);
  assert.equal(run([{ type: "removePin", id: 9 }], s), s);
  assert.deepEqual(run([{ type: "clearPins" }], s).map!.pins, []);
  // No map, no pin; and never more than MAX_PINS.
  assert.equal(run([{ type: "placePin", x: 0, y: 0, table: true }]).map, null);
  const full = run(
    Array.from({ length: MAX_PINS + 3 }, () => ({ type: "placePin", x: 0, y: 0, table: false })),
    s,
  );
  assert.equal(full.map!.pins.length, MAX_PINS);
  assert.equal(parseCommand({ type: "placePin", x: 0, y: 0 }), null);
  // Pins save and load; a version 7 save (no pins) loads with none; a bad pin list keeps the file aside.
  assert.deepEqual(parseSave(serialize(s)), { ok: true, state: s });
  const v7 = JSON.parse(serialize(s));
  v7.version = 7;
  delete v7.map.pins;
  assert.deepEqual((parseSave(JSON.stringify(v7)) as { state: TableState }).state.map!.pins, []);
  v7.map.pins = [
    { id: 1, x: 0, y: 0, table: true },
    { id: 1, x: 1, y: 1, table: true },
  ];
  assert.equal(parseSave(JSON.stringify(v7)).ok, false);
});

test("lasting drawings (D-035): kept in map inches, only the players' lines reach the table, removed, cleared and saved", () => {
  const line = [
    { x: 0, y: 0 },
    { x: 1.234, y: 1 },
  ];
  const s = run([
    { type: "placeMap", map },
    { type: "draw", ink: "cyan", table: true, points: line },
    { type: "draw", ink: "white", table: false, points: line },
  ]);
  assert.deepEqual(
    s.map!.drawings.map((d) => [d.id, d.ink, d.table, d.points[1]]),
    [
      [1, "cyan", true, { x: 1.23, y: 1 }],
      [2, "white", false, { x: 1.23, y: 1 }],
    ],
  );
  assert.deepEqual(playerViewOf(s, "window").drawings, [
    {
      ink: "cyan",
      points: [
        { x: map.x, y: map.y },
        { x: map.x + 1.23, y: map.y + 1 },
      ],
    },
  ]);
  assert.ok(["draw", "removeDrawing", "clearDrawings"].every((t) => UNDOABLE.has(t as Command["type"])));
  assert.deepEqual(
    run([{ type: "removeDrawing", id: 1 }], s).map!.drawings.map((d) => d.id),
    [2],
  );
  assert.deepEqual(run([{ type: "clearDrawings" }], s).map!.drawings, []);
  // The Eraser (D-048): one swipe takes lines and pins together; ids already gone are skipped.
  const pinned = run([{ type: "placePin", x: 2, y: 2, table: true }], s);
  const erased = run([{ type: "erase", drawings: [2, 7], pins: [1] }], pinned);
  assert.deepEqual(
    erased.map!.drawings.map((d) => d.id),
    [1],
  );
  assert.deepEqual(erased.map!.pins, []);
  assert.ok(UNDOABLE.has("erase"));
  assert.equal(run([{ type: "erase", drawings: [9], pins: [] }], s), s, "nothing it names is there");
  assert.equal(parseCommand({ type: "erase", drawings: [], pins: [] }), null);
  assert.equal(parseCommand({ type: "erase", drawings: [0], pins: [] }), null);
  assert.equal(parseCommand({ type: "erase", drawings: Array(MAX_DRAWINGS + 1).fill(1), pins: [] }), null);
  assert.deepEqual(parseCommand({ type: "erase", drawings: [1], pins: [3] }), { type: "erase", drawings: [1], pins: [3] });
  // Bad lines are refused: one point, too many points, a disc colour as ink.
  assert.equal(parseCommand({ type: "draw", ink: "white", table: true, points: [line[0]] }), null);
  assert.equal(parseCommand({ type: "draw", ink: "white", table: true, points: Array(MAX_LINE_POINTS + 1).fill(line[0]) }), null);
  assert.equal(parseCommand({ type: "draw", ink: "red", table: true, points: line }), null);
  const full = run(
    Array.from({ length: MAX_DRAWINGS + 2 }, () => ({ type: "draw", ink: "white", table: true, points: line })),
    s,
  );
  assert.equal(full.map!.drawings.length, MAX_DRAWINGS);
  // Saves: drawings round-trip; a version 8 save loads with none.
  assert.deepEqual(parseSave(serialize(s)), { ok: true, state: s });
  const v8 = JSON.parse(serialize(s));
  v8.version = 8;
  delete v8.map.drawings;
  assert.deepEqual((parseSave(JSON.stringify(v8)) as { state: TableState }).state.map!.drawings, []);
});

test("feet per square (D-036): stored with the map, 5 ft for older saves, anything else refused", () => {
  const s = run([{ type: "placeMap", map: { ...map, feetPerSquare: 10 } }]);
  assert.equal(s.map!.feetPerSquare, 10);
  assert.deepEqual(parseSave(serialize(s)), { ok: true, state: s });
  const v9 = JSON.parse(serialize(s));
  v9.version = 9;
  delete v9.map.feetPerSquare;
  assert.equal((parseSave(JSON.stringify(v9)) as { state: TableState }).state.map!.feetPerSquare, 5);
  for (const bad of [7, "10", 0, null]) assert.equal(parsePlacedMap({ ...map, feetPerSquare: bad }), null);
});

test("revealed tokens (D-036): the table gets a group's symbol only after Reveal, never its name; Mini on it moves the letter", () => {
  const zombies = { ...blankGroup(), name: "Secret zombies", symbol: creatureTypeOf("Medium Undead, Neutral Evil") };
  const s = run([
    { type: "placeMap", map },
    { type: "group", colour: "yellow", info: zombies },
    { type: "placeDisc", colour: "yellow", x: 1, y: 1, size: 1 },
    { type: "showDiscs", colour: "yellow", letter: null, on: true },
  ]);
  const disc = (st: TableState) => playerViewOf(st, "window").discs[0]!;
  assert.deepEqual([disc(s).symbol, disc(s).mini], [null, false]);
  const s2 = run(
    [
      { type: "group", colour: "yellow", info: { ...zombies, revealed: true } },
      { type: "discMini", colour: "yellow", letter: "A", on: true },
    ],
    s,
  );
  assert.deepEqual([disc(s2).symbol, disc(s2).mini], ["undead", true]);
  assert.ok(!JSON.stringify(playerViewOf(s2, "window")).includes("Secret"));
  // Portraits: on 2-inch tokens once the linked creature has one; on 1-inch tokens only when the DM asks.
  const linked = { ...zombies, revealed: true, creature: "MM2024:zombie", hasPortrait: true };
  const s3 = run(
    [
      { type: "group", colour: "yellow", info: linked },
      { type: "placeDisc", colour: "yellow", x: 5, y: 5, size: 2 },
      { type: "showDiscs", colour: "yellow", letter: null, on: true },
    ],
    s2,
  );
  const [small, big] = playerViewOf(s3, "window").discs;
  assert.equal(small!.portrait, null);
  assert.match(big!.portrait!, /^yellow\/[a-z0-9]+$/);
  assert.ok(!big!.portrait!.includes("zombie"));
  const s4 = run([{ type: "group", colour: "yellow", info: { ...linked, smallPortrait: true } }], s3);
  assert.equal(playerViewOf(s4, "window").discs[0]!.portrait, big!.portrait);
  assert.equal(parseCommand({ type: "group", colour: "yellow", info: { ...zombies, symbol: "zombie" } }), null);
  assert.deepEqual(parseSave(serialize(s2)), { ok: true, state: s2 });
});

test("scenes (D-039): each keeps its own map, discs and paused fight; switching drops the curtain", () => {
  const cave = run([
    { type: "placeMap", map },
    { type: "placeDisc", colour: "red", x: 1, y: 1, size: 1 },
    { type: "placePin", x: 2, y: 2, table: true },
    { type: "addCharacter", character: { name: "Ash", ac: 15, hp: 20, hpMax: 20, passive: 12, speed: 30 } },
    { type: "startFight" },
    { type: "initiative", who: "pc-1", init: 14 },
    { type: "initiative", who: "red", init: 9 },
    { type: "nextTurn" },
  ]);
  const s = run([{ type: "addScene", name: "Road" }], cave);
  // A new scene is empty and on the table, behind the curtain; the cave waits with everything in it.
  assert.equal(s.scene, "scene-2");
  assert.deepEqual([s.map, s.fight, s.mapLocked, s.curtain], [null, null, false, true]);
  assert.deepEqual(s.scenes[0]!.parked, { map: cave.map, fight: cave.fight, mapLocked: true, testGrid: false });
  // The party is shared: HP changed on the road is the same Ash back in the cave.
  const back = run(
    [
      { type: "characterHp", id: "pc-1", change: -5 },
      { type: "curtain", on: false },
      { type: "switchScene", id: "scene-1" },
    ],
    s,
  );
  assert.deepEqual([back.map, back.fight, back.curtain, back.party[0]!.hp], [cave.map, cave.fight, true, 15]);
  assert.deepEqual(back.scenes[1]!.parked, { map: null, fight: null, mapLocked: false, testGrid: false });
  // A character removed while the fight waits leaves its turn order on the way back (D-027).
  const gone = run(
    [
      { type: "removeCharacter", id: "pc-1" },
      { type: "switchScene", id: "scene-1" },
    ],
    s,
  );
  assert.deepEqual(
    gone.fight!.entries.map((e) => e.who),
    ["red"],
  );
  // Nothing from a waiting scene reaches the table window (D-002).
  const road = run(
    [
      { type: "renameScene", id: "scene-1", name: "Goblin ambush" },
      { type: "curtain", on: false },
    ],
    s,
  );
  const view = JSON.stringify(playerViewOf(road, "window"));
  assert.ok(!view.includes("map-1") && !view.includes("Goblin") && !view.includes("Secret"));
  assert.deepEqual([playerViewOf(road, "window").discs, playerViewOf(road, "window").pins], [[], []]);
});

test("Batch 2 (D-046): a turn ring for the colour whose turn it is, each scene's own grid, and the map's brightness", () => {
  let s = run([
    { type: "placeMap", map },
    { type: "placeDisc", colour: "red", x: 1, y: 1, size: 1 },
    { type: "placeDisc", colour: "blue", x: 3, y: 1, size: 3 },
    { type: "showDiscs", colour: "red", letter: null, on: true },
    { type: "showDiscs", colour: "blue", letter: null, on: true },
    { type: "startFight" },
    { type: "initiative", who: "red", init: 14 },
    { type: "initiative", who: "blue", init: 9 },
  ]);
  const turns = (t: TableState) => playerViewOf(t, "window").discs.map((d) => [d.colour, d.turn]);
  // Before the first turn nobody has the ring; then only the colour whose turn it is.
  assert.deepEqual(turns(s), [
    ["red", false],
    ["blue", false],
  ]);
  s = run([{ type: "nextTurn" }], s);
  assert.deepEqual(turns(s), [
    ["red", true],
    ["blue", false],
  ]);
  // The grid: on in this scene, off in a new one, back on when this one returns, and kept by a save.
  s = run([{ type: "testGrid", on: true }], s);
  const road = run([{ type: "addScene", name: "Road" }], s);
  assert.equal(road.testGrid, false);
  const back = run([{ type: "switchScene", id: "scene-1" }], road);
  assert.equal(back.testGrid, true);
  const saved = parseSave(serialize(road));
  assert.ok(saved.ok && saved.state.scenes[0]!.parked!.testGrid === true);
  // Brightness: whole percent from 50 to 150, sent to the table as a factor; outside that it is refused.
  assert.equal(playerViewOf(s, "window").brightness, 1);
  const dim = run([{ type: "brightness", value: 80 }], s);
  assert.equal(playerViewOf(dim, "window").brightness, 0.8);
  assert.equal(parseCommand({ type: "brightness", value: 45 }), null);
  assert.equal(parseCommand({ type: "brightness", value: 80.5 }), null);
  const kept = parseSave(serialize(dim));
  assert.ok(kept.ok && kept.state.brightness === 80);
  // A save from before brightness and per-scene grids loads at 100% with waiting scenes' grids off.
  const old = JSON.parse(serialize(road));
  delete old.brightness;
  delete old.scenes[0].parked.testGrid;
  const upgraded = parseSave(JSON.stringify({ ...old, version: 16 }));
  assert.ok(upgraded.ok && upgraded.state.brightness === 100 && upgraded.state.scenes[0]!.parked!.testGrid === false);
});

test("Batch 3 (D-046): a group moves as one, the party lands in a row, legendary actions refill on the group's turn", () => {
  let s = run([
    { type: "placeMap", map },
    { type: "lockMap", on: false },
    { type: "placeDisc", colour: "red", x: 1, y: 1, size: 1 },
    { type: "placeDisc", colour: "red", x: 3, y: 2, size: 2 },
    { type: "placeDisc", colour: "blue", x: 6, y: 6, size: 1 },
    { type: "addCharacter", character: { name: "Ash", ac: 15, hp: 20, hpMax: 20, passive: 12, speed: 30 } },
    { type: "addCharacter", character: { name: "Bryn", ac: 15, hp: 20, hpMax: 20, passive: 12, speed: 30 } },
  ]);
  const at = (t: TableState) => t.map!.discs.map((d) => `${d.colour}${d.letter}:${d.x},${d.y}`);
  const moved = run([{ type: "moveGroup", colour: "red", dx: 2, dy: -1 }], s);
  assert.deepEqual(at(moved), ["redA:3.5,0.5", "redB:5,1", "blueA:6.5,6.5"]);
  assert.ok(UNDOABLE.has("moveGroup") && UNDOABLE.has("placeParty") && UNDOABLE.has("legendary"));
  // Place party: with no tokens anywhere yet, the whole party in roster order, left to right from the tapped square.
  const party = run([{ type: "placeParty", x: 2.2, y: 4.8 }], s);
  assert.deepEqual(
    party.map!.tokens.map((t) => [t.id, t.x, t.y]),
    [
      ["pc-1", 2.5, 4.5],
      ["pc-2", 3.5, 4.5],
    ],
  );
  // In the next scene, only those who had a token in the last one: Bryn stayed behind.
  const onlyAsh = run([{ type: "token", id: "pc-2", at: null }], party);
  const next = run(
    [
      { type: "addScene", name: "Road" },
      { type: "placeMap", map },
    ],
    onlyAsh,
  );
  assert.deepEqual(partyToPlace(next), ["pc-1"]);
  assert.deepEqual(
    run([{ type: "placeParty", x: 0, y: 0 }], next).map!.tokens.map((t) => t.id),
    ["pc-1"],
  );
  // Legendary actions: only for a group that has them; used ones come back when its turn starts, not before.
  s = run(
    [
      { type: "group", colour: "red", info: { ...blankGroup(), name: "Dragon", legendary: 3 } },
      { type: "startFight" },
      { type: "initiative", who: "pc-1", init: 15 },
      { type: "initiative", who: "red", init: 10 },
      { type: "nextTurn" },
      { type: "legendary", colour: "red", spent: 2 },
      { type: "legendary", colour: "blue", spent: 1 },
    ],
    s,
  );
  assert.equal(s.map!.groups.red!.spent, 2);
  assert.equal(s.map!.groups.blue, undefined);
  assert.equal(run([{ type: "legendary", colour: "red", spent: 7 }], s).map!.groups.red!.spent, 3);
  const redTurn = run([{ type: "nextTurn" }], s);
  assert.deepEqual([redTurn.fight!.current, redTurn.map!.groups.red!.spent], ["red", 0]);
  // Never on the table (D-002).
  assert.ok(!JSON.stringify(playerViewOf(s, "window")).includes("spent"));
});

test("scene list (D-039): names, order, copies and the Removed list", () => {
  const s = run([
    { type: "placeMap", map },
    { type: "addScene", name: "" },
    { type: "addScene", name: "Road" },
  ]);
  // An unnamed scene goes by its map's name, or says it is empty.
  assert.deepEqual(
    s.scenes.map((sc) => sceneTitle(s, sc)),
    [map.name, "Empty scene", "Road"],
  );
  const copied = run(
    [
      { type: "copyScene", id: "scene-1" },
      { type: "moveScene", id: "scene-3", by: -1 },
    ],
    s,
  );
  assert.deepEqual(
    copied.scenes.map((sc) => sc.id),
    ["scene-1", "scene-4", "scene-3", "scene-2"],
  );
  assert.equal(sceneTitle(copied, copied.scenes[1]!), `${map.name} copy`);
  assert.deepEqual(copied.scenes[1]!.parked!.map, map);
  // The scene on the table can't be removed; others go to the Removed list and come back, or are emptied for good.
  assert.equal(run([{ type: "removeScene", id: "scene-3", on: true }], copied), copied);
  const removed = run([{ type: "removeScene", id: "scene-1", on: true }], copied);
  assert.equal(run([{ type: "switchScene", id: "scene-1" }], removed), removed);
  assert.deepEqual(run([{ type: "removeScene", id: "scene-1", on: false }], removed), copied);
  const emptied = run([{ type: "emptyRemoved" }], removed);
  assert.deepEqual(
    emptied.scenes.map((sc) => sc.id),
    ["scene-4", "scene-3", "scene-2"],
  );
  // Ids are never reused, so a scene's undo steps can't land in another.
  assert.equal(run([{ type: "addScene", name: "" }], emptied).scene, "scene-5");
});

test("saves before scenes upgrade to one scene; a damaged scene list keeps the file aside", () => {
  const v12 = { ...defaultState(), version: 12, map, scenes: undefined, scene: undefined, lastScene: undefined };
  const parsed = parseSave(JSON.stringify(v12));
  assert.ok(parsed.ok);
  assert.deepEqual(parsed.state.scenes, [
    { id: "scene-1", name: "", removed: false, parked: null, curtain: { kind: "black" }, ready: null, sight: "off", handouts: [] },
  ]);
  const two = run([
    { type: "placeMap", map },
    { type: "addScene", name: "Road" },
  ]);
  const bad = (change: (raw: Record<string, unknown>) => void) => {
    const raw = JSON.parse(serialize(two)) as Record<string, unknown>;
    change(raw);
    return parseSave(JSON.stringify(raw)).ok;
  };
  assert.equal(
    bad(() => {}),
    true,
  );
  assert.equal(
    bad((r) => (r.scene = "scene-1")),
    false,
  );
  assert.equal(
    bad((r) => ((r.scenes as { parked: unknown }[])[0]!.parked = null)),
    false,
  );
  assert.equal(
    bad((r) => ((r.scenes as { parked: { map: unknown } }[])[0]!.parked.map = { id: "nope" })),
    false,
  );
});

test("a scene's own curtain (D-039): shown after a switch, never under B; title and picture only, never the name", () => {
  const s = run([
    { type: "renameScene", id: "scene-1", name: "Goblin ambush" },
    { type: "sceneCurtain", id: "scene-1", curtain: { kind: "title", text: "The forest road" } },
    { type: "addScene", name: "Mill" },
    { type: "sceneCurtain", id: "scene-2", curtain: { kind: "picture", id: "pic-0123abcd" } },
    { type: "switchScene", id: "scene-1" },
  ]);
  assert.deepEqual(playerViewOf(s, "window").cover, { title: "The forest road" });
  assert.ok(!JSON.stringify(playerViewOf(s, "window")).includes("Goblin"));
  assert.deepEqual(coverOf(run([{ type: "switchScene", id: "scene-2" }], s)), { picture: "pic-0123abcd" });
  // Lifting it ends the scene's curtain; B brings back plain black.
  assert.equal(
    coverOf(
      run(
        [
          { type: "curtain", on: false },
          { type: "curtain", on: true },
        ],
        s,
      ),
    ),
    null,
  );
  assert.equal(coverOf(run([{ type: "curtain", on: true }], s)), null);
  assert.equal(run([{ type: "sceneCurtain", id: "scene-1", curtain: { kind: "title", text: "x".repeat(81) } }], s), s);
});

test("saved spots (D-039) slide even a locked map, on whole inches; Mark ready and Reset put a scene back", () => {
  const s = run([
    { type: "placeMap", map },
    { type: "saveSpot", name: "Gate" },
    { type: "lockMap", on: false },
    { type: "moveMap", dx: 20, dy: 0 },
    { type: "turnMap" },
    { type: "lockMap", on: true },
    { type: "saveSpot", name: "Tower" },
  ]);
  assert.deepEqual(s.map!.spots, [
    { id: 1, name: "Gate", x: 4, y: 5, turns: 0 },
    { id: 2, name: "Tower", x: 44, y: -1, turns: 1 },
  ]);
  const gate = run([{ type: "goToSpot", id: 1 }], s);
  assert.deepEqual([gate.map!.x, gate.map!.y, gate.map!.turns, gate.mapLocked], [4, 5, 0, true]);
  assert.deepEqual(
    run([{ type: "removeSpot", id: 1 }], s).map!.spots.map((p) => p.name),
    ["Tower"],
  );
  // Reset goes back to the copy kept at Mark ready, fight and all.
  const ready = run([{ type: "markReady", id: "scene-1" }], s);
  const played = run(
    [{ type: "placeDisc", colour: "red", x: 1, y: 1, size: 1 }, { type: "startFight" }, { type: "fog", op: { kind: "revealAll" } }],
    ready,
  );
  const reset = run([{ type: "resetScene" }], played);
  assert.deepEqual([reset.map, reset.fight], [s.map, null]);
  assert.equal(run([{ type: "resetScene" }], s), s);
  // The DM window gets waiting scenes and ready copies without their contents.
  const away = dmStateOf(run([{ type: "addScene", name: "" }], played));
  assert.deepEqual([away.scenes[0]!.parked!.map!.discs, away.scenes[0]!.ready!.map!.spots], [[], []]);
});

test("the world map (D-039): link pins, the party marker, and the world map as another scene's curtain", () => {
  const world = { ...map, id: "map-world", name: "The region (DM)" };
  const s = run([
    { type: "placeMap", map: world },
    { type: "renameScene", id: "scene-1", name: "World" },
    { type: "fog", op: { kind: "revealAll" } },
    { type: "placePin", x: 3, y: 3, table: true },
    { type: "placePin", x: 6, y: 3, table: true },
    { type: "linkPin", id: 1, scene: "scene-2" },
    { type: "party", at: { x: 1.234, y: 2 } },
    { type: "addScene", name: "Secret cave" },
    { type: "placeMap", map },
    { type: "sceneCurtain", id: "scene-2", curtain: { kind: "scene", id: "scene-1" } },
    { type: "switchScene", id: "scene-1" },
    { type: "switchScene", id: "scene-2" },
  ]);
  // A linked pin is the DM's own until they say otherwise; the link never reaches the table.
  const pins = s.scenes[0]!.parked!.map!.pins;
  assert.deepEqual(
    pins.map((p) => [p.link, p.table]),
    [
      ["scene-2", false],
      [null, true],
    ],
  );
  // Behind the cave's curtain, the table shows the world as the players know it, party marker and all.
  const view = playerViewOf(s, "window");
  assert.deepEqual([view.view, view.map?.id, view.party, view.pins.length, view.strip], ["map", "map-world", { x: 5.23, y: 7 }, 1, null]);
  assert.ok(!JSON.stringify(view).includes("Secret") && !JSON.stringify(view).includes("scene-"));
  // Lifting the curtain shows the cave; B is plain black.
  assert.equal(playerViewOf(run([{ type: "curtain", on: false }], s), "window").map?.id, "map-1");
  assert.equal(playerViewOf(run([{ type: "curtain", on: true }], s), "window").view, "curtain");
  // A removed world map can't be shown.
  assert.equal(playerViewOf(run([{ type: "removeScene", id: "scene-1", on: true }], s), "window").view, "curtain");
  assert.equal(run([{ type: "party", at: null }], s).map!.party, null);
  // The DM window's thumbnail draws the same: the world comes whole while it is the curtain.
  assert.deepEqual(playerViewOf(dmStateOf(s), "window"), view);
});

// ---- Hidden enemies (Sight S3, D-047 item 3) ----

/** A fog op over a map-inch rectangle, as an outline: boxes take whole inches only. Asserts that it parses. */
const box = (mode: "reveal" | "hide", x: number, y: number, width: number, height: number) => {
  const c = {
    type: "fog",
    op: {
      kind: "outline",
      mode,
      points: [
        { x, y },
        { x: x + width, y },
        { x: x + width, y: y + height },
        { x, y: y + height },
      ],
    },
  };
  assert.ok(parseCommand(c));
  return c;
};
/** The table's discs and enemy chips as `colour letter` pairs. */
const seenOnTable = (s: TableState) => {
  const v = playerViewOf(s, "window");
  const chips = (v.strip?.chips ?? []).flatMap((c) => (c.kind === "enemy" ? [`${c.colour} ${c.letter}`] : []));
  return { discs: v.discs.map((d) => `${d.colour} ${d.letter}`), chips };
};

test("playerViewOf: with Sight on, discs and strip chips show only where the disc centre is seen", () => {
  const fight = (sight: string) =>
    run([
      { type: "placeMap", map },
      { type: "sceneSight", id: "scene-1", sight },
      { type: "placeDisc", colour: "red", x: 5.5, y: 5.5, size: 1 },
      { type: "showDiscs", colour: "red", letter: "A", on: true },
      { type: "startFight" },
      { type: "initiative", who: "red", init: 12 },
    ]);
  const shown = { discs: ["red A"], chips: ["red A"] };
  const none = { discs: [], chips: [] };
  // Sight Off is today's Terra: On table is enough, whatever the fog (J5).
  assert.deepEqual(seenOnTable(fight("off")), shown);
  for (const sight of ["on", "dark"]) {
    const s = fight(sight);
    // Unexplored: neither the disc nor its chip reaches the table window (D-002).
    assert.deepEqual(seenOnTable(s), none, sight);
    // Seen at its centre: both appear. A reveal that stops short of the centre isn't enough.
    assert.deepEqual(seenOnTable(run([box("reveal", 4, 4, 1.4, 3)], s)), none, sight);
    const seen = run([box("reveal", 4, 4, 3, 3)], s);
    assert.deepEqual(seenOnTable(seen), shown, sight);
    // The party moves on: explored but not seen hides it again, as does a hand-painted hide.
    assert.deepEqual(seenOnTable(run([{ type: "fog", op: { kind: "dimSeen" } }], seen)), none, sight);
    assert.deepEqual(seenOnTable(run([box("hide", 5, 5, 1, 1)], seen)), none, sight);
    // Off table stays off, seen or not.
    assert.deepEqual(seenOnTable(run([{ type: "showDiscs", colour: "red", letter: "A", on: false }], seen)), none, sight);
  }
});

test("a size-3 disc shows when only an edge square's centre is seen, and hides when none is", () => {
  const s = run([
    { type: "placeMap", map },
    { type: "sceneSight", id: "scene-1", sight: "on" },
    { type: "placeDisc", colour: "blue", x: 10.5, y: 6.5, size: 3 },
    { type: "showDiscs", colour: "blue", letter: "A", on: true },
  ]);
  const d = s.map!.discs[0]!;
  assert.deepEqual([d.x, d.y], [10.5, 6.5]);
  const discs = (t: TableState) => playerViewOf(t, "window").discs.length;
  assert.equal(discs(s), 0);
  // Only the right-hand edge square's centre (11.5, 6.5) is seen.
  assert.equal(discs(run([box("reveal", 11.4, 6.4, 0.2, 0.2)], s)), 1);
  // Only a corner square's centre (9.5, 7.5).
  assert.equal(discs(run([box("reveal", 9.4, 7.4, 0.2, 0.2)], s)), 1);
  // Seen inside the disc but between square centres, and right beside it: still hidden.
  assert.equal(discs(run([box("reveal", 10.8, 6.8, 0.4, 0.4), box("reveal", 12.1, 5, 2, 3)], s)), 0);
  // A Large disc sits on a grid corner; its four square centres are half an inch from it.
  const large = run([
    { type: "placeMap", map },
    { type: "sceneSight", id: "scene-1", sight: "on" },
    { type: "placeDisc", colour: "blue", x: 10, y: 6, size: 2 },
    { type: "showDiscs", colour: "blue", letter: "A", on: true },
  ]);
  assert.deepEqual([large.map!.discs[0]!.x, large.map!.discs[0]!.y], [10, 6]);
  assert.equal(discs(run([box("reveal", 9.9, 5.9, 0.2, 0.2)], large)), 0);
  assert.equal(discs(run([box("reveal", 10.4, 6.4, 0.2, 0.2)], large)), 1);
  // Odd sizes round: a Tiny disc (0.5) uses its own centre; 1.5 counts as 2 × 2. Off the map nothing is seen.
  const at = (size: number, x: number, y: number) => ({ ...map, discs: [{ ...s.map!.discs[0]!, size, x, y }] });
  const seenAt = (m: PlacedMap, fog: FogOp[]) => discSeen({ ...m, fog }, m.discs[0]!, "on");
  const spot = (x: number, y: number): FogOp[] => [
    {
      kind: "outline",
      mode: "reveal",
      points: [
        { x: x - 0.1, y: y - 0.1 },
        { x: x + 0.1, y: y - 0.1 },
        { x: x + 0.1, y: y + 0.1 },
        { x: x - 0.1, y: y + 0.1 },
      ],
    },
  ];
  assert.deepEqual([seenAt(at(0.5, 3.25, 3.25), spot(3.25, 3.25)), seenAt(at(0.5, 3.25, 3.25), [])], [true, false]);
  assert.deepEqual([seenAt(at(1.5, 4, 4), spot(4.5, 4.5)), seenAt(at(1.5, 4, 4), spot(4, 4))], [true, false]);
  assert.equal(seenAt(at(1, -40.5, 2.5), [{ kind: "revealAll" }]), true);
  assert.equal(seenAt(at(1, -40.5, 2.5), spot(3, 3)), false);
});

test("a curtain scene with Sight on hides its unseen discs", () => {
  // Scene 1 holds the world map with a shown disc; scene 2's curtain shows scene 1 as its players last saw it.
  const world = (sight: string, fog: unknown[]) =>
    run([
      { type: "placeMap", map: { ...map, id: "map-world" } },
      { type: "sceneSight", id: "scene-1", sight },
      { type: "placeDisc", colour: "red", x: 5.5, y: 5.5, size: 1 },
      { type: "showDiscs", colour: "red", letter: "A", on: true },
      ...fog,
      { type: "addScene", name: "Cave" },
      { type: "placeMap", map },
      { type: "sceneSight", id: "scene-2", sight: "off" },
      { type: "sceneCurtain", id: "scene-2", curtain: { kind: "scene", id: "scene-1" } },
      { type: "switchScene", id: "scene-1" },
      { type: "switchScene", id: "scene-2" },
    ]);
  const discs = (s: TableState) => {
    const v = playerViewOf(s, "window");
    assert.equal(v.map?.id, "map-world");
    return v.discs.length;
  };
  // The shown scene's Sight decides, not the current scene's (Off here).
  assert.equal(discs(world("on", [])), 0);
  assert.equal(discs(world("on", [box("reveal", 4, 4, 3, 3)])), 1);
  assert.equal(discs(world("off", [])), 1);
  // The DM window's thumbnail draws the same.
  const s = world("on", []);
  assert.deepEqual(playerViewOf(dmStateOf(s), "window"), playerViewOf(s, "window"));
});

/** A fog list of `n` small reveals and hides over the map, different enough that baking matters. */
const fogList = (n: number): FogOp[] =>
  Array.from({ length: n }, (_, k) => ({
    kind: "box" as const,
    mode: k % 3 ? ("reveal" as const) : ("hide" as const),
    x: ((k * 7) % 26) - 2,
    y: ((k * 3) % 16) - 3,
    width: 2 + (k % 3),
    height: 1 + (k % 2),
  }));
const withFog = (fog: FogOp[]) => run([{ type: "placeMap", map: { ...map, fog } }]);
const packOf = (s: TableState, count: number) => ({
  type: "packFog",
  scene: s.scene,
  count,
  check: fogCheck(s.map!.fog.slice(0, count)),
  base: bake(s.map!.fog.slice(0, count), s.map!.bounds),
});

test("packFog replaces the first count ops with the base, and fogAt gives the same level at every cell centre inside the bounds", () => {
  const s = withFog(fogList(40));
  const c = parseCommand(JSON.parse(JSON.stringify(packOf(s, 30))));
  assert.ok(c);
  assert.equal(UNDOABLE.has(c.type), false);
  const next = apply(s, c);
  assert.equal(next.map!.fog.length, 11);
  assert.equal(next.map!.fog[0]!.kind, "base");
  assert.deepEqual(next.map!.fog.slice(1), s.map!.fog.slice(30));
  const b = s.map!.bounds;
  for (let y = b.y + 0.5; y < b.y + b.height; y++)
    for (let x = b.x + 0.5; x < b.x + b.width; x++)
      assert.equal(fogAt(next.map!.fog, { x, y }), fogAt(s.map!.fog, { x, y }), `at ${x}, ${y}`);
  // Bad parts are refused.
  const good = packOf(s, 30);
  for (const bad of [
    { ...good, scene: "" },
    { ...good, scene: "x".repeat(81) },
    { ...good, count: 0 },
    { ...good, count: 2001 },
    { ...good, count: 1.5 },
    { ...good, check: "ABCDEF12" },
    { ...good, check: "abc" },
    { ...good, base: { kind: "dimSeen" } },
  ])
    assert.equal(parseCommand(bad), null);
});

test("packFog is ignored after the ops changed, on another scene, past the list, or with other bounds", () => {
  const s = withFog(fogList(40));
  const pack = parseCommand(packOf(s, 30))!;
  // The ops changed meanwhile: Reveal all, or an undo to a different list.
  const changed = run([{ type: "fog", op: { kind: "revealAll" } }], s);
  assert.equal(apply(changed, pack), changed);
  const other = withFog(fogList(41).slice(1));
  assert.equal(apply(other, pack), other);
  // Another scene is on the table.
  const away = run(
    [
      { type: "addScene", name: "Elsewhere" },
      { type: "placeMap", map: { ...map, fog: fogList(40) } },
    ],
    s,
  );
  assert.equal(apply(away, pack), away);
  // Past the end of the list: the check matches the 20 ops there, so only the length guard refuses it.
  const short = withFog(fogList(20));
  const long = parseCommand({ ...packOf(short, 20), count: 30 })!;
  assert.equal(apply(short, long), short);
  // Bounds that differ from the map's.
  const moved = parseCommand({ ...packOf(s, 30), base: bake(s.map!.fog.slice(0, 30), { ...s.map!.bounds, width: 31 }) })!;
  assert.equal(apply(s, moved), s);
});

test("Sight setting (D-047): Off by default, kept per scene, outside Reset and undo, copied with the scene", () => {
  let s = run([
    { type: "placeMap", map },
    { type: "markReady", id: "scene-1" },
  ]);
  assert.equal(s.scenes[0]!.sight, "off");
  s = run([{ type: "sceneSight", id: "scene-1", sight: "on" }], s);
  assert.equal(s.scenes[0]!.sight, "on");
  assert.equal(UNDOABLE.has("sceneSight"), false);
  assert.equal(run([{ type: "resetScene" }], s).scenes[0]!.sight, "on");
  const copied = run([{ type: "copyScene", id: "scene-1" }], s);
  assert.equal(copied.scenes[1]!.sight, "on");
  assert.equal(run([{ type: "addScene", name: "New" }], s).scenes[1]!.sight, "off");
  assert.equal(parseCommand({ type: "sceneSight", id: "scene-1", sight: "bright" }), null);
  // Saves before Sight read Off.
  const old = JSON.parse(serialize(s));
  delete old.scenes[0].sight;
  const back = parseSave(JSON.stringify(old));
  assert.ok(back.ok);
  assert.equal(back.state.scenes[0]!.sight, "off");
});

// ---- Handouts (D-050) ----

const PIC = "pic-0123abcd";
const prepared = () =>
  run([
    { type: "placeMap", map },
    { type: "addScene", name: "Inn" },
    { type: "addHandout", scene: "scene-1", name: "  Letter from Iarno  ", picture: PIC },
    { type: "addHandout", scene: "scene-1", name: " ", picture: "pic-89abcdef" },
    { type: "addHandout", scene: "scene-2", name: "Map scrap", picture: "pic-feedface" },
    { type: "curtain", on: false },
  ]);

test("handouts (D-050): added per scene with new ids, renamed, removed; names trimmed and kept DM-only", () => {
  let s = prepared();
  assert.deepEqual(s.scenes[0]!.handouts, [
    { id: "h-1", name: "Letter from Iarno", picture: PIC },
    { id: "h-2", name: "Handout", picture: "pic-89abcdef" },
  ]);
  assert.equal(s.lastHandout, 3);
  assert.equal(parseCommand({ type: "addHandout", scene: "scene-1", name: "x", picture: "../secret" }), null);
  assert.equal(parseCommand({ type: "addHandout", scene: "scene-1", name: "x".repeat(99), picture: PIC })!.type, "addHandout");
  s = run([{ type: "renameHandout", scene: "scene-1", id: "h-2", name: " Wanted poster " }], s);
  assert.equal(s.scenes[0]!.handouts[1]!.name, "Wanted poster");
  // A blank rename keeps the old name; a wrong scene changes nothing.
  assert.equal(run([{ type: "renameHandout", scene: "scene-1", id: "h-2", name: "  " }], s), s);
  assert.equal(run([{ type: "renameHandout", scene: "scene-2", id: "h-2", name: "x" }], s), s);
  s = run([{ type: "removeHandout", scene: "scene-1", id: "h-1" }], s);
  assert.deepEqual(
    s.scenes[0]!.handouts.map((h) => h.id),
    ["h-2"],
  );
  // Ids are never reused, also after a save and load that lost the removed one.
  const back = parseSave(serialize({ ...s, lastHandout: 0 }));
  assert.ok(back.ok && back.state.lastHandout === 3);
  s = run([{ type: "addHandout", scene: "scene-1", name: "Note", picture: PIC }], s);
  assert.equal(s.scenes[0]!.handouts[1]!.id, "h-4");
  // At most MAX_HANDOUTS per scene; none for a removed scene.
  const full = run(
    Array.from({ length: MAX_HANDOUTS + 2 }, () => ({ type: "addHandout", scene: "scene-2", name: "n", picture: PIC })),
    s,
  );
  assert.equal(full.scenes[1]!.handouts.length, MAX_HANDOUTS);
  const gone = run(
    [
      { type: "switchScene", id: "scene-1" },
      { type: "removeScene", id: "scene-2", on: true },
      { type: "addHandout", scene: "scene-2", name: "n", picture: PIC },
    ],
    s,
  );
  assert.equal(gone.scenes[1]!.handouts.length, 1);
  // A copied scene gets the same pictures under new ids.
  const copied = run([{ type: "copyScene", id: "scene-1" }], s);
  assert.deepEqual(
    copied.scenes[1]!.handouts.map((h) => [h.id, h.picture]),
    [
      ["h-5", "pic-89abcdef"],
      ["h-6", PIC],
    ],
  );
  assert.equal(copied.lastHandout, 6);
  // None of it is undoable, and Reset leaves the list alone.
  for (const t of ["addHandout", "renameHandout", "removeHandout", "showHandout", "closeHandout", "turnHandout"] as const)
    assert.equal(UNDOABLE.has(t), false);
});

test("handouts (D-050): shown from any scene, closed by Close, a switch, removal; Flip and Turn step the facing", () => {
  let s = run([{ type: "showHandout", scene: "scene-2", id: "h-3" }], prepared());
  assert.deepEqual(s.handout, { scene: "scene-2", id: "h-3" });
  assert.deepEqual(playerViewOf(s, "window").handout, { picture: "pic-feedface", turn: 0 });
  // Flip sends (turn + 2) % 4, Turn (turn + 1) % 4; anything else is refused.
  s = run([{ type: "turnHandout", turn: 2 }], s);
  s = run([{ type: "turnHandout", turn: (s.handoutTurn + 1) % 4 }], s);
  assert.equal(handoutOf(s)!.turn, 3);
  assert.equal(parseCommand({ type: "turnHandout", turn: 4 }), null);
  assert.equal(parseCommand({ type: "turnHandout", turn: -0 })!.type, "turnHandout");
  assert.equal(run([{ type: "showHandout", scene: "scene-1", id: "h-3" }], s).handout!.scene, "scene-2");
  assert.equal(run([{ type: "closeHandout" }], s).handout, null);
  // A switch closes it and keeps the facing, also after a save round trip.
  const switched = run([{ type: "switchScene", id: "scene-1" }], s);
  assert.equal(switched.handout, null);
  assert.equal(switched.handoutTurn, 3);
  const back = parseSave(serialize(s));
  assert.ok(back.ok && back.state.handout === null && back.state.handoutTurn === 3);
  // Removing the shown handout, or its scene, closes it.
  assert.equal(run([{ type: "removeHandout", scene: "scene-2", id: "h-3" }], s).handout, null);
  const other = run(
    [
      { type: "switchScene", id: "scene-1" },
      { type: "showHandout", scene: "scene-2", id: "h-3" },
    ],
    s,
  );
  assert.ok(other.handout);
  assert.equal(run([{ type: "removeScene", id: "scene-2", on: true }], other).handout, null);
  assert.equal(run([{ type: "removeHandout", scene: "scene-1", id: "h-1" }], other).handout!.id, "h-3");
});

test("handouts on the table (D-050, D-002): nothing before Show, only the picture id, hidden by B and calibration only", () => {
  const s = prepared();
  const before = playerViewOf(s, "window");
  assert.equal(before.handout, null);
  assert.ok(!JSON.stringify(before).includes("Iarno"));
  const shown = run([{ type: "showHandout", scene: "scene-1", id: "h-1" }], s);
  assert.deepEqual(playerViewOf(shown, "window").handout, { picture: PIC, turn: 0 });
  assert.ok(!JSON.stringify(playerViewOf(shown, "window")).includes("Iarno"));
  // B's black curtain hides it and lifting brings it back; Show is allowed under it.
  const b = run([{ type: "curtain", on: true }], shown);
  assert.equal(playerViewOf(b, "window").handout, null);
  assert.ok(run([{ type: "showHandout", scene: "scene-1", id: "h-2" }], b).handout);
  assert.deepEqual(playerViewOf(run([{ type: "curtain", on: false }], b), "window").handout, { picture: PIC, turn: 0 });
  assert.equal(playerViewOf(run([{ type: "calibrating", on: true }], shown), "window").handout, null);
  // Over a scene's own curtain of every kind, the other-scene kind included.
  const curtains = [{ kind: "black" }, { kind: "title", text: "Inn" }, { kind: "picture", id: PIC }, { kind: "scene", id: "scene-2" }];
  for (const curtain of curtains) {
    const c = run(
      [
        { type: "sceneCurtain", id: "scene-1", curtain },
        { type: "addScene", name: "" },
        { type: "switchScene", id: "scene-1" },
        { type: "showHandout", scene: "scene-2", id: "h-3" },
      ],
      shown,
    );
    assert.ok(c.curtain && c.cover, curtain.kind);
    assert.deepEqual(playerViewOf(c, "window").handout, { picture: "pic-feedface", turn: 0 }, curtain.kind);
  }
});

test("handout saves (D-050): version 18 reads none; a bad list keeps the file aside", () => {
  const s = prepared();
  const old = JSON.parse(serialize(s));
  old.version = 18;
  for (const sc of old.scenes) delete sc.handouts;
  delete old.handoutTurn;
  delete old.lastHandout;
  const back = parseSave(JSON.stringify(old));
  assert.ok(back.ok);
  assert.deepEqual(
    back.state.scenes.map((x) => x.handouts),
    [[], []],
  );
  assert.equal(back.state.handoutTurn, 0);
  assert.equal(back.state.lastHandout, 0);
  const bad = (edit: (h: Record<string, unknown>[]) => unknown) => {
    const raw = JSON.parse(serialize(s));
    raw.scenes[0].handouts = edit(raw.scenes[0].handouts);
    return parseSave(JSON.stringify(raw)).ok;
  };
  assert.equal(
    bad((h) => h),
    true,
  );
  assert.equal(
    bad((h) => [h[0], h[0]]),
    false,
  );
  assert.equal(
    bad((h) => [{ ...h[0], picture: "../x" }]),
    false,
  );
  assert.equal(
    bad((h) => [{ ...h[0], id: "h-0" }]),
    false,
  );
  assert.equal(
    bad(() => "x"),
    false,
  );
  assert.equal(
    bad((h) => Array.from({ length: MAX_HANDOUTS + 1 }, (_, i) => ({ ...h[0], id: `h-${i + 1}` }))),
    false,
  );
});
