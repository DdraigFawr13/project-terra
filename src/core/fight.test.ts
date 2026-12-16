import { test } from "node:test";
import assert from "node:assert/strict";
import { defaultCalibration } from "./calibration.ts";
import { blankGroup, conditionFromHp, conditionOf, hpFraction, parseCharacterFields, type Disc } from "./fight.ts";
import {
  apply,
  defaultState,
  dropMissingCharacters,
  parseCommand,
  parseSave,
  playerViewOf,
  serialize,
  type PlacedMap,
  type TableState,
} from "./table.ts";

const map: PlacedMap = {
  id: "map-1",
  name: "Ruins",
  bounds: { x: 0, y: 0, width: 20, height: 10 },
  x: 2,
  y: 3,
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
    assert.ok(c, JSON.stringify(raw));
    return apply(s, c);
  }, from);
const card = { ac: 16, hp: 20, hpMax: 24, passive: 13, speed: 30 };
const yellowB = (t: TableState) => t.map!.discs.find((d) => d.colour === "yellow" && d.letter === "B")!;

test("discs snap to squares, take the next letter, start hidden, and reach the table only when shown and not down", () => {
  const s = run([
    { type: "placeMap", map },
    { type: "lockMap", on: false },
    { type: "placeDisc", colour: "yellow", x: 4.2, y: 1.9, size: 1 },
    { type: "placeDisc", colour: "yellow", x: 6, y: 6, size: 2 },
    { type: "placeDisc", colour: "red", x: 0.1, y: 0.1, size: 1 },
    { type: "group", colour: "yellow", info: { ...blankGroup(), name: "Zombies" } },
  ]);
  assert.deepEqual(
    s.map!.discs.map((d) => [d.colour, d.letter, d.x, d.y, d.size, d.shown]),
    [
      ["yellow", "A", 4.5, 1.5, 1, false],
      ["yellow", "B", 6, 6, 2, false],
      ["red", "A", 0.5, 0.5, 1, false],
    ],
  );
  assert.deepEqual(playerViewOf(s, "window").discs, []);
  // One tap shows a whole colour; a down disc leaves the table; the table gets table inches.
  const shown = run(
    [
      { type: "showDiscs", colour: "yellow", letter: null, on: true },
      { type: "condition", colour: "yellow", letter: "B", condition: "down" },
      // Turned about the map's middle (D-042).
      { type: "turnMap" },
    ],
    s,
  );
  assert.deepEqual(playerViewOf(shown, "window").discs, [
    { colour: "yellow", letter: "A", x: 15.5, y: 2.5, size: 1, symbol: null, portrait: null, mini: false, turn: false },
  ]);
  // A removed letter is given out again.
  const again = run(
    [
      { type: "removeDisc", colour: "yellow", letter: "A" },
      { type: "placeDisc", colour: "yellow", x: 1, y: 1, size: 1 },
    ],
    s,
  );
  assert.deepEqual(
    again.map!.discs.map((d) => d.colour + d.letter),
    ["yellowB", "redA", "yellowA"],
  );
});

test("initiative: ties keep typed order, arrows swap only ties, turns skip the down and count rounds", () => {
  let s = run([
    { type: "placeMap", map },
    { type: "lockMap", on: false },
    { type: "addCharacter", character: { name: "Ash", ...card } },
    { type: "addCharacter", character: { name: "Bryn", ...card } },
    { type: "placeDisc", colour: "yellow", x: 1, y: 1, size: 1 },
    { type: "placeDisc", colour: "red", x: 3, y: 1, size: 1 },
    { type: "startFight" },
    { type: "initiative", who: "pc-1", init: 12 },
    { type: "initiative", who: "yellow", init: 15 },
    { type: "initiative", who: "pc-2", init: 12 },
    { type: "initiative", who: "red", init: 4 },
  ]);
  const order = (t: TableState) => t.fight!.entries.map((e) => e.who);
  assert.deepEqual(order(s), ["yellow", "pc-1", "pc-2", "red"]);
  assert.deepEqual(order(run([{ type: "swapTie", who: "pc-1", by: -1 }], s)), order(s));
  s = run([{ type: "swapTie", who: "pc-1", by: 1 }], s);
  assert.deepEqual(order(s), ["yellow", "pc-2", "pc-1", "red"]);

  const turns = (t: TableState, n: number) => {
    const seen: string[] = [];
    for (let i = 0; i < n; i++) {
      t = run([{ type: "nextTurn" }], t);
      seen.push(`${t.fight!.round}:${t.fight!.current}`);
    }
    return seen;
  };
  assert.deepEqual(turns(s, 5), ["1:yellow", "1:pc-2", "1:pc-1", "1:red", "2:yellow"]);
  // Red is down: its turn is skipped. A character removed from the party leaves the fight.
  s = run(
    [
      { type: "condition", colour: "red", letter: "A", condition: "down" },
      { type: "removeCharacter", id: "pc-2" },
    ],
    s,
  );
  assert.deepEqual(turns(s, 3), ["1:yellow", "1:pc-1", "2:yellow"]);
});

test("retyping the current turn lower hands it on, so Next turn reaches everyone it jumped (a held turn)", () => {
  let s = run([
    { type: "placeMap", map },
    { type: "lockMap", on: false },
    { type: "addCharacter", character: { name: "Ash", ...card } },
    { type: "addCharacter", character: { name: "Bryn", ...card } },
    { type: "placeDisc", colour: "yellow", x: 1, y: 1, size: 1 },
    { type: "placeDisc", colour: "red", x: 3, y: 1, size: 1 },
    { type: "startFight" },
    { type: "initiative", who: "yellow", init: 18 },
    { type: "initiative", who: "pc-1", init: 14 },
    { type: "initiative", who: "red", init: 10 },
    { type: "initiative", who: "pc-2", init: 6 },
    { type: "nextTurn" },
  ]);
  const at = (t: TableState) => `${t.fight!.round}:${t.fight!.current}`;
  assert.equal(at(s), "1:yellow");
  // Yellow holds until after red: Ash acts now, then red, then yellow, then Bryn.
  s = run([{ type: "initiative", who: "yellow", init: 9 }], s);
  const seen = [at(s)];
  for (let i = 0; i < 4; i++) seen.push(at((s = run([{ type: "nextTurn" }], s))));
  assert.deepEqual(seen, ["1:pc-1", "1:red", "1:yellow", "1:pc-2", "2:pc-1"]);
  // Retyped higher, or lower without passing anyone, the turn stays put. Handing on skips a colour that is all down.
  assert.equal(at(run([{ type: "initiative", who: "pc-1", init: 20 }], s)), "2:pc-1");
  assert.equal(at(run([{ type: "initiative", who: "pc-1", init: 11 }], s)), "2:pc-1");
  const redDown = run([{ type: "condition", colour: "red", letter: "A", condition: "down" }], s);
  assert.equal(at(run([{ type: "initiative", who: "pc-1", init: 1 }], redDown)), "2:yellow");
});

test("the turn strip starts at the current turn and holds only what players may see (D-002, D-026)", () => {
  const s = run([
    { type: "placeMap", map },
    { type: "lockMap", on: false },
    // Darkvision and light are DM-only (Sight S4): her token reaches the table without them.
    { type: "addCharacter", character: { name: "Ash", ...card, darkvision: 60, light: "torch" } },
    { type: "token", id: "pc-1", at: { x: 7.5, y: 5.5 } },
    { type: "placeDisc", colour: "yellow", x: 1, y: 1, size: 1 },
    { type: "placeDisc", colour: "yellow", x: 3, y: 1, size: 1 },
    { type: "placeDisc", colour: "red", x: 5, y: 1, size: 1 },
    { type: "group", colour: "yellow", info: { ...blankGroup(), name: "Secret cultists", creature: "MM2024:cultist", ac: 12, hpMax: 9 } },
    { type: "showDiscs", colour: "yellow", letter: "B", on: true },
    { type: "discHp", colour: "yellow", letter: "B", change: -5 },
    { type: "startFight" },
    { type: "initiative", who: "yellow", init: 15 },
    { type: "initiative", who: "pc-1", init: 10 },
    { type: "initiative", who: "red", init: 8 },
    { type: "nextTurn" },
    { type: "nextTurn" },
  ]);
  const view = playerViewOf(s, "window");
  // Red is still hidden, so it isn't on the strip; hidden yellow A isn't either.
  assert.deepEqual(view.strip, {
    round: 1,
    chips: [
      { kind: "pc", name: "Ash", current: true },
      { kind: "enemy", colour: "yellow", letter: "B", condition: "bloodied", current: false },
    ],
  });
  // The token view carries "initials", so it is checked for the S4 fields on its own.
  assert.equal(view.tokens.length, 1);
  for (const secret of ["darkvision", "light", "torch", "60"]) assert.ok(!JSON.stringify(view.tokens).includes(secret), secret);
  const json = JSON.stringify({ ...view, tokens: [] });
  for (const secret of [
    "Secret",
    "Ruins",
    "cultist",
    "MM2024",
    "hp",
    "ac",
    "passive",
    "speed",
    "init",
    "shown",
    "notes",
    "darkvision",
    "torch",
  ])
    assert.ok(!json.includes(secret), secret);
});

test("the table view carries only approved fields: a new one fails here until D-002 is checked for it", () => {
  // Every DM-only thing a state can hold, so a field that copies one across shows up as a new path.
  const s = run([
    { type: "calibrations", value: { window: defaultCalibration({ width: 1536, height: 864, scale: 1.25 }) } },
    { type: "placeMap", map },
    { type: "lockMap", on: false },
    { type: "addCharacter", character: { name: "Ash Vale", ...card, notes: "Owes the Redbrands", darkvision: 60, light: "torch" } },
    { type: "token", id: "pc-1", at: { x: 7.5, y: 5.5 } },
    { type: "placeDisc", colour: "yellow", x: 1, y: 1, size: 1 },
    { type: "placeDisc", colour: "red", x: 5, y: 1, size: 2 },
    { type: "group", colour: "yellow", info: { ...blankGroup(), name: "Secret cultists", creature: "MM2024:cultist", ac: 12, hpMax: 9 } },
    { type: "showDiscs", colour: "yellow", letter: "A", on: true },
    { type: "discHp", colour: "yellow", letter: "A", change: -5 },
    { type: "fog", op: { kind: "box", mode: "reveal", x: 0, y: 0, width: 4, height: 4 } },
    { type: "placePin", x: 2, y: 2, table: true },
    { type: "placePin", x: 3, y: 3, table: false },
    {
      type: "draw",
      ink: "cyan",
      table: true,
      points: [
        { x: 1, y: 1 },
        { x: 2, y: 2 },
      ],
    },
    {
      type: "draw",
      ink: "pink",
      table: false,
      points: [
        { x: 3, y: 1 },
        { x: 4, y: 2 },
      ],
    },
    { type: "party", at: { x: 6, y: 6 } },
    // A handout shown (D-050), with its DM-only name.
    { type: "addHandout", scene: "scene-1", name: "Secret letter", picture: "pic-0123abcd" },
    { type: "showHandout", scene: "scene-1", id: "h-1" },
    { type: "startFight" },
    { type: "initiative", who: "yellow", init: 15 },
    { type: "initiative", who: "pc-1", init: 10 },
    { type: "nextTurn" },
  ]);
  const paths = new Set<string>();
  const walk = (v: unknown, at: string) => {
    if (Array.isArray(v)) v.forEach((item) => walk(item, `${at}[]`));
    else if (typeof v === "object" && v !== null)
      for (const [k, inner] of Object.entries(v)) {
        paths.add(at ? `${at}.${k}` : k);
        walk(inner, at ? `${at}.${k}` : k);
      }
  };
  const view = playerViewOf(s, "window");
  // Each list must hold an item, or its fields go unchecked.
  for (const list of [view.discs, view.tokens, view.pins, view.drawings, view.map?.fog, view.strip?.chips]) assert.ok(list?.length);
  assert.ok(view.handout);
  walk(view, "");
  // Approved for the table (D-002). Adding a path here means checking it shows players nothing DM-only.
  const approved = [
    "view",
    "calibration",
    "calibration.widthIn",
    "calibration.heightIn",
    "calibration.corners",
    "calibration.corners[].x",
    "calibration.corners[].y",
    "map",
    "map.id",
    "map.bounds",
    "map.bounds.x",
    "map.bounds.y",
    "map.bounds.width",
    "map.bounds.height",
    "map.x",
    "map.y",
    "map.turns",
    "map.fog",
    "map.fog[].kind",
    "map.fog[].mode",
    "map.fog[].x",
    "map.fog[].y",
    "map.fog[].width",
    "map.fog[].height",
    "discs",
    "discs[].colour",
    "discs[].letter",
    "discs[].x",
    "discs[].y",
    "discs[].size",
    "discs[].symbol",
    "discs[].portrait",
    "discs[].mini",
    "discs[].turn",
    "tokens",
    "tokens[].initials",
    "tokens[].x",
    "tokens[].y",
    "tokens[].tint",
    "tokens[].picture",
    "tokens[].farSide",
    "tokens[].mini",
    "tokens[].turn",
    "tokens[].down",
    "tokens[].conditions",
    "strip",
    "strip.round",
    "strip.chips",
    "strip.chips[].kind",
    "strip.chips[].name",
    "strip.chips[].current",
    "strip.chips[].colour",
    "strip.chips[].letter",
    "strip.chips[].condition",
    "flipLetters",
    "grid",
    "brightness",
    "pins",
    "pins[].x",
    "pins[].y",
    "drawings",
    "drawings[].ink",
    "drawings[].points",
    "drawings[].points[].x",
    "drawings[].points[].y",
    "cover",
    // Only the shown picture's id and facing, never its name (D-050).
    "handout",
    "handout.picture",
    "handout.turn",
    "party",
    "party.x",
    "party.y",
  ];
  assert.deepEqual([...paths].sort(), approved.sort());
  // The DM's own pin and line stay off the table.
  assert.equal(view.pins.length, 1);
  assert.equal(view.drawings.length, 1);
});

test("cards and the fight save and load; a hand-edited party or fight that doesn't read keeps the file aside", () => {
  const s = run([
    { type: "addCharacter", character: { name: "Ash", ...card, hp: 99 } },
    { type: "startFight" },
    { type: "initiative", who: "pc-1", init: -0 },
  ]);
  assert.equal(s.party[0]!.hp, 24);
  assert.ok(Object.is(s.fight!.entries[0]!.init, 0));
  assert.deepEqual(parseSave(serialize(s)), { ok: true, state: s });
  const bad = {
    ...s,
    fight: {
      entries: [
        { who: "pc-1", init: 1 },
        { who: "red", init: 5 },
      ],
      current: null,
      round: 0,
    },
  };
  assert.equal(parseSave(JSON.stringify(bad)).ok, false);
  assert.equal(parseSave(JSON.stringify({ ...s, party: [{ ...s.party[0], ac: 99 }] })).ok, false);
});

test("HP: the condition word follows HP once there is an HP max; damage takes temp HP first (D-028)", () => {
  let s = run([
    { type: "placeMap", map },
    { type: "lockMap", on: false },
    { type: "placeDisc", colour: "yellow", x: 1, y: 1, size: 1 },
    { type: "placeDisc", colour: "yellow", x: 3, y: 1, size: 1 },
    { type: "discHp", colour: "yellow", letter: "B", change: -5 },
    { type: "condition", colour: "yellow", letter: "A", condition: "bloodied" },
  ]);
  // No HP max yet: damage changes nothing and the hand-set word stands.
  assert.equal(yellowB(s).hp, null);
  assert.equal(conditionOf(s.map!.discs[0]!, s.map!.groups), "bloodied");
  s = run(
    [
      { type: "group", colour: "yellow", info: { ...blankGroup(), hpMax: 20 } },
      { type: "discMax", colour: "yellow", letter: "B", hpMax: 40 },
    ],
    s,
  );
  const word = (t: TableState) => conditionOf(yellowB(t), t.map!.groups);
  assert.equal(conditionOf(s.map!.discs[0]!, s.map!.groups), "fine");
  const steps: [number, string][] = [
    [-20, "bloodied"],
    [-10, "nearDeath"],
    [-999, "down"],
    [999, "fine"],
  ];
  for (const [change, expected] of steps) {
    s = run([{ type: "discHp", colour: "yellow", letter: "B", change }], s);
    assert.equal(word(s), expected, String(change));
  }
  // Back to full is stored as "full", so the disc follows a later change to its HP max.
  assert.equal(yellowB(s).hp, null);

  let pc = run([
    { type: "addCharacter", character: { name: "Ash", ...card } },
    { type: "tempHp", id: "pc-1", tempHp: 5 },
  ]);
  pc = run([{ type: "characterHp", id: "pc-1", change: -8 }], pc);
  assert.deepEqual([pc.party[0]!.tempHp, pc.party[0]!.hp], [0, 17]);
  pc = run([{ type: "characterHp", id: "pc-1", change: 100 }], pc);
  assert.deepEqual([pc.party[0]!.tempHp, pc.party[0]!.hp], [0, 24]);
  // A removed character's id is never given out again, and an undo that brings back their roll drops it.
  pc = run([{ type: "startFight" }, { type: "initiative", who: "pc-1", init: 12 }], pc);
  const rolled = pc;
  pc = run(
    [
      { type: "removeCharacter", id: "pc-1" },
      { type: "addCharacter", character: { name: "Bryn", ...card } },
    ],
    pc,
  );
  assert.equal(pc.party[0]!.id, "pc-2");
  const undone = dropMissingCharacters({ ...rolled, party: pc.party, lastCharacter: pc.lastCharacter });
  assert.deepEqual(undone.fight!.entries, []);
});

test("a version 5 save upgrades: group names become group info, discs and cards gain their new fields", () => {
  const disc = { colour: "yellow", letter: "A", x: 0.5, y: 0.5, size: 1, shown: true, condition: "fine" };
  const v5 = {
    version: 5,
    map: { ...map, discs: [disc], groups: { yellow: "Zombies" } },
    party: [{ id: "pc-1", name: "Ash", ...card }],
    fight: null,
  };
  const loaded = parseSave(JSON.stringify(v5));
  assert.ok(loaded.ok);
  assert.deepEqual(loaded.state.map!.groups, { yellow: { ...blankGroup(), name: "Zombies" } });
  assert.deepEqual(loaded.state.map!.discs, [{ ...disc, hp: null, hpMax: null, mini: false }]);
  assert.deepEqual(loaded.state.party[0], {
    id: "pc-1",
    name: "Ash",
    ...card,
    tempHp: 0,
    insight: null,
    investigation: null,
    spellDc: null,
    notes: "",
    picture: null,
    farSide: false,
    mini: false,
    conditions: [],
    darkvision: 0,
    light: "none",
  });
});

test("the condition word from HP: Bloodied at half, Near death at a quarter, Down at 0; the HP ring's fill", () => {
  assert.deepEqual(
    [31, 16, 15, 8, 7, 1, 0].map((hp) => conditionFromHp(hp, 31)),
    ["fine", "fine", "bloodied", "bloodied", "nearDeath", "nearDeath", "down"],
  );
  // The ring (D-036): full at null HP, a fraction of the disc's own max over the group's, none without a max.
  const d: Disc = {
    colour: "yellow",
    letter: "A",
    x: 0.5,
    y: 0.5,
    size: 1,
    shown: true,
    condition: "fine",
    hp: null,
    hpMax: null,
    mini: false,
  };
  const groups = { yellow: { ...blankGroup(), hpMax: 20 } };
  assert.deepEqual(
    [hpFraction(d, groups), hpFraction({ ...d, hp: 5 }, groups), hpFraction({ ...d, hp: 5, hpMax: 40 }, groups), hpFraction(d, {})],
    [1, 0.25, 0.125, null],
  );
});

test("parse: darkvision and light", () => {
  const read = (extra: Record<string, unknown>) => parseCharacterFields({ name: "Ash", ...card, ...extra });
  // Missing: darkvision 0 and no light, as on every card saved before S4.
  assert.deepEqual([read({})?.darkvision, read({})?.light], [0, "none"]);
  // Feet, rounded to the nearest 5 and kept within 0–300; -0 is stored as 0 (LESSONS).
  for (const [v, want] of [
    [60, 60],
    [62, 60],
    [63, 65],
    [2.5, 5],
    [-0, 0],
    [-10, 0],
    [301, 300],
    [1000, 300],
  ] as const) {
    const got = read({ darkvision: v })?.darkvision;
    assert.ok(Object.is(got, want), `${v} reads as ${want}, got ${got}`);
  }
  for (const light of ["none", "torch", "lantern"]) assert.equal(read({ light })?.light, light);
  // Anything else doesn't read, like the other fields.
  for (const bad of [
    { darkvision: "60" },
    { darkvision: NaN },
    { darkvision: Infinity },
    { darkvision: null },
    { light: "candle" },
    { light: 1 },
  ])
    assert.equal(read(bad), null, JSON.stringify(bad));
  // Through a command and a save.
  const s = run([{ type: "addCharacter", character: { name: "Ash", ...card, darkvision: 60, light: "torch" } }]);
  assert.deepEqual([s.party[0]!.darkvision, s.party[0]!.light], [60, "torch"]);
  assert.deepEqual(parseSave(serialize(s)), { ok: true, state: s });
});

test("an old save reads darkvision 0 and light none", () => {
  const s = run([{ type: "addCharacter", character: { name: "Ash", ...card, darkvision: 60, light: "lantern" } }]);
  const old = JSON.parse(serialize(s));
  delete old.party[0].darkvision;
  delete old.party[0].light;
  const loaded = parseSave(JSON.stringify({ ...old, version: 17 }));
  assert.ok(loaded.ok);
  assert.deepEqual([loaded.state.party[0]!.darkvision, loaded.state.party[0]!.light], [0, "none"]);
});
