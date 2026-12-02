// The DM screen: the whole map and Terra's tool column (D-032). The players' view is drawn here and sent as a picture
// to the player window, so no hidden monster or DM-only mark ever reaches it (as in Terra, D-002).
import type { Point } from "../../src/core/homography.ts";
import { icon, type IconName } from "../../src/renderer/icons.ts";
import {
  copyMarks,
  drawLine,
  drawMarker,
  drawPin,
  drawPing,
  drawTrail,
  emptyMarks,
  FADE_MS,
  lineAlpha,
  lineNear,
  PING_MS,
  TRAIL_MS,
  type Line,
  type Marks,
  type Ping,
  type Trail,
} from "./annotate.ts";
import { ICONS } from "./icons.ts";
import { floorAt } from "../../src/core/mapgen.ts";
import { PPI, Renderer, type FogMode, type World } from "./render.ts";
import { CARRY_FEET, MAP, startTokens, type Carry, type Token } from "./scene.ts";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = (w: number, h: number) => Object.assign(document.createElement("canvas"), { width: w, height: h });

const renderer = new Renderer(MAP);
const W = renderer.w;
const H = renderer.h;
const view = $<HTMLCanvasElement>("map");
Object.assign(view, { width: W, height: H });
const vctx = view.getContext("2d") as CanvasRenderingContext2D;
/** The scene as last computed (map, light, fog, tokens), for each view; marks are drawn over them every frame. */
const dmScene = canvas(W, H);
/** The players' picture at the screen's own resolution, for the DM's Players' view. */
const playerHi = canvas(W, H);
const playerScene = canvas(W, H);
const playerFrame = canvas(W, H);
const pctx = playerFrame.getContext("2d") as CanvasRenderingContext2D;

const fresh = (): World => ({
  map: MAP,
  doors: MAP.doors.map((d) => ({ ...d, a: { ...d.a }, b: { ...d.b }, open: false })),
  lit: MAP.lights.map(() => true),
  tokens: startTokens(),
  daylight: false,
  sightOn: true,
});
let world = fresh();
let marks: Marks = emptyMarks();
const pings: Ping[] = [];
const trails: Trail[] = [];
let selected: string | null = null;
/** The enemy disc picked with Select, for Delete or the panel's Remove. */
let selectedMarker: number | null = null;
let mode: "dm" | "players" = "dm";
const opts = { showLight: true, showSight: false, showFog: true };
let popup: Window | null = null;
let last: ReturnType<Renderer["update"]> | null = null;

// ---- tools and their options ----
type Tool = "select" | "reveal" | "dim" | "cover" | "marker" | "ping" | "draw" | "erase";
let tool: Tool = "select";
const set = {
  shape: "brush" as "brush" | "box",
  size: 2,
  mcolor: "#dc2626",
  msize: 0.5,
  pinTable: true,
  inkTable: true,
  inkFade: false,
  ink: "#f8fafc",
};
const FOG: Partial<Record<Tool, FogMode>> = { reveal: "reveal", dim: "dim", cover: "cover" };
const HINTS: Record<Tool, string> = {
  select:
    "<b>Select</b>: drag tokens and enemy discs (tap a disc, then <kbd>Delete</kbd> removes it). Tap a door to open or close it, a torch flame to light or snuff it.",
  reveal: "<b>Uncover</b>: paint to show the players an area. <kbd>S</kbd> switches brush and box.",
  dim: "<b>Dim</b>: paint to grey an area back to what the players remember (no monsters, no light).",
  cover: "<b>Cover</b>: paint black again, as if the players never saw it.",
  marker: "<b>Marker</b>: tap to place a numbered enemy disc; tap a disc to take it away. Move discs with Select.",
  ping: "<b>Ping</b>: tap to ping the table, hold to leave a pin, drag to point with a fading trail. Tap a pin to take it away.",
  draw: "<b>Draw</b>: freehand lines. Pick who sees them, whether they stay or fade, and the colour.",
  erase: "<b>Eraser</b>: rub over lines, pins and enemy discs to take them away. Undo brings a whole swipe back.",
};

// ---- undo: a snapshot before each change ----
type Snap = { tokens: Point[]; doors: boolean[]; lit: boolean[]; marks: Marks; fog: ReturnType<Renderer["snapshot"]> };
const undoStack: Snap[] = [];
function pushUndo(): void {
  undoStack.push({
    tokens: world.tokens.map((t) => ({ ...t.at })),
    doors: world.doors.map((d) => d.open),
    lit: [...world.lit],
    marks: copyMarks(marks),
    fog: renderer.snapshot(),
  });
  if (undoStack.length > 12) undoStack.shift();
  updateUndo();
}
function undo(): void {
  const s = undoStack.pop();
  if (!s) return;
  world.tokens.forEach((t, i) => (t.at = s.tokens[i] ?? t.at));
  world.doors.forEach((d, i) => (d.open = s.doors[i] ?? d.open));
  world.lit = s.lit;
  marks = s.marks;
  renderer.restore(s.fog);
  updateUndo();
  dirty();
}
function updateUndo(): void {
  $<HTMLButtonElement>("undo").disabled = undoStack.length === 0;
}

// ---- drawing: the scene when it changes, the marks every frame while anything moves ----
let sceneDirty = true;
let queued = false;
let hover: Point | null = null;
let boxFrom: Point | null = null;
const dirty = (): void => {
  sceneDirty = true;
  frame();
};

function frame(): void {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => {
    queued = false;
    const now = performance.now();
    if (sceneDirty) {
      sceneDirty = false;
      last = renderer.update(world);
      renderer.drawPlayer(playerScene, world, last.seen);
      renderer.drawDm(dmScene, world, last.seen, { ...opts, selected }, last.sights);
      if (mode === "players") renderer.drawPlayer(playerHi, world, last.seen);
      renderPanel();
    }
    // Old marks go: finished pings, faded lines, spent trails.
    while (pings.length && now - (pings[0] as Ping).t0 > PING_MS) pings.shift();
    for (const t of trails) t.points = t.points.filter((p) => now - p.t < TRAIL_MS);
    for (let i = trails.length - 1; i >= 0; i--) if (!trails[i]?.points.length && trails[i] !== liveTrail) trails.splice(i, 1);
    const before = marks.lines.length;
    marks.lines = marks.lines.filter((l) => lineAlpha(l, now) > 0);
    if (marks.lines.length !== before) updateUndo();

    pctx.drawImage(playerScene, 0, 0);
    drawMarks(pctx, false, now);
    // The screen canvas is at the monitor's own pixel density; marks are drawn in map pixels, scaled to it.
    const k = view.width / W;
    vctx.setTransform(1, 0, 0, 1, 0, 0);
    vctx.drawImage(mode === "dm" ? dmScene : playerHi, 0, 0);
    vctx.setTransform(k, 0, 0, k, 0, 0);
    drawMarks(vctx, mode === "dm", now);
    if (mode === "dm") drawCursor(vctx);
    sendFrame();
    const moving = pings.length > 0 || trails.length > 0 || marks.lines.some((l) => l.fadeAt !== null);
    if (moving) frame();
  });
}

function drawMarks(c: CanvasRenderingContext2D, dm: boolean, now: number): void {
  for (const l of marks.lines) if (dm || l.table) drawLine(c, l, now, dm);
  for (const m of marks.markers) {
    const seen = !!last && renderer.partySees(world, last.segs, last.srcs, m.at);
    if (dm || seen) drawMarker(c, m, dm, seen);
    if (dm && m.id === selectedMarker) {
      c.save();
      c.beginPath();
      c.arc(m.at.x * PPI, m.at.y * PPI, m.r * PPI * 0.9 + 5, 0, Math.PI * 2);
      c.lineWidth = 4;
      c.strokeStyle = "#fde047";
      c.stroke();
      c.restore();
    }
  }
  for (const p of marks.pins) if (dm || p.table) drawPin(c, p, dm);
  for (const t of trails) if (dm || t.table) drawTrail(c, t, now);
  for (const p of pings) if (dm || p.table) drawPing(c, p, now);
}

function drawCursor(c: CanvasRenderingContext2D): void {
  const fog = FOG[tool];
  c.save();
  if (fog && set.shape === "box" && boxFrom && hover) {
    const b = squares(boxFrom, hover);
    c.fillStyle = fog === "reveal" ? "rgba(250,204,21,0.2)" : "rgba(30,30,60,0.35)";
    c.fillRect(b.x0 * PPI, b.y0 * PPI, (b.x1 - b.x0) * PPI, (b.y1 - b.y0) * PPI);
    c.setLineDash([6, 5]);
    c.lineWidth = 2.5;
    c.strokeStyle = fog === "reveal" ? "#facc15" : "#e2e8f0";
    c.strokeRect(b.x0 * PPI, b.y0 * PPI, (b.x1 - b.x0) * PPI, (b.y1 - b.y0) * PPI);
  } else if (hover && ((fog && set.shape === "brush") || tool === "erase")) {
    const r = tool === "erase" ? ERASE_IN : set.size / 2;
    c.beginPath();
    c.arc(hover.x * PPI, hover.y * PPI, r * PPI, 0, Math.PI * 2);
    c.fillStyle = fog === "reveal" ? "rgba(250,204,21,0.18)" : "rgba(30,30,60,0.3)";
    c.fill();
    c.setLineDash([6, 5]);
    c.lineWidth = 2.5;
    c.strokeStyle = fog === "reveal" ? "#facc15" : "#e2e8f0";
    c.stroke();
  } else if (hover && tool === "marker") {
    const at = snapDisc(hover, set.msize);
    c.globalAlpha = 0.45;
    c.beginPath();
    c.arc(at.x * PPI, at.y * PPI, set.msize * PPI * 0.9, 0, Math.PI * 2);
    c.fillStyle = set.mcolor;
    c.fill();
  }
  c.restore();
}

function sendFrame(): void {
  if (!popup || popup.closed) return;
  const target = popup;
  void createImageBitmap(playerFrame).then((bmp) => target.postMessage({ type: "frame", bmp }, location.origin, [bmp]));
}

window.addEventListener("message", (e) => {
  if (e.origin !== location.origin) return;
  if ((e.data as { type?: string })?.type === "ready") {
    popup = e.source as Window;
    updatePopupState();
    frame();
  }
});

function openPlayers(): void {
  if (popup && !popup.closed) {
    popup.focus();
    return;
  }
  popup = window.open("player.html", "terra-players", "popup,width=1200,height=820");
  if (!popup) {
    // Pop-ups blocked: show the players' view here instead.
    setMode("players");
    toast("Pop-up blocked, so the players' view is shown here. Allow pop-ups to get a separate window.");
  }
  updatePopupState();
}

function updatePopupState(): void {
  $("open-players").textContent = popup && !popup.closed ? "Player window open ✓" : "Open player window";
}
setInterval(updatePopupState, 1500);

function setMode(m: "dm" | "players"): void {
  mode = m;
  $("mode-dm").classList.toggle("on", m === "dm");
  $("mode-players").classList.toggle("on", m === "players");
  dirty();
}

// ---- geometry helpers ----
const ERASE_IN = 0.4;
const mapW = W / PPI;
const mapH = H / PPI;
function toMap(e: PointerEvent): Point {
  const r = view.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / r.width) * mapW, y: ((e.clientY - r.top) / r.height) * mapH };
}
/** Whole squares covering the drag from a to b. */
function squares(a: Point, b: Point) {
  return {
    x0: Math.max(0, Math.floor(Math.min(a.x, b.x))),
    y0: Math.max(0, Math.floor(Math.min(a.y, b.y))),
    x1: Math.min(mapW, Math.ceil(Math.max(a.x, b.x))),
    y1: Math.min(mapH, Math.ceil(Math.max(a.y, b.y))),
  };
}
/** A disc's centre on the grid: Medium and Huge sit in a square's middle, Large on a corner. */
function snapDisc(p: Point, r: number): Point {
  const snap = (v: number) => (Math.round(r * 2) % 2 === 0 ? Math.round(v) : Math.floor(v) + 0.5);
  return { x: Math.min(mapW - r, Math.max(r, snap(p.x))), y: Math.min(mapH - r, Math.max(r, snap(p.y))) };
}
const near = (a: Point, b: Point, r: number) => Math.hypot(a.x - b.x, a.y - b.y) <= r;

function tokenAt(p: Point): Token | undefined {
  const visible = (t: Token) => mode === "dm" || t.side === "party" || (last?.seen.has(t.id) ?? false);
  return [...world.tokens].reverse().find((t) => visible(t) && near(t.at, p, t.r));
}

// ---- pointer ----
type Gesture =
  | { kind: "token"; id: string; dx: number; dy: number; moved: boolean; start: Point; from: Point }
  | { kind: "marker"; id: number; dx: number; dy: number; moved: boolean; start: Point }
  | { kind: "fog" }
  | { kind: "box" }
  | { kind: "ping"; start: Point; held: boolean; trail: Trail | null; timer: number }
  | { kind: "draw"; line: Line }
  | { kind: "erase"; removed: boolean };
let g: Gesture | null = null;
let liveTrail: Trail | null = null;

function erase(p: Point): boolean {
  const lines = marks.lines.filter((l) => !lineNear(l, p, ERASE_IN));
  const pins = marks.pins.filter((x) => !near(x.at, p, ERASE_IN + 0.3));
  const markers = marks.markers.filter((m) => !near(m.at, p, ERASE_IN + m.r));
  const changed = lines.length !== marks.lines.length || pins.length !== marks.pins.length || markers.length !== marks.markers.length;
  marks.lines = lines;
  marks.pins = pins;
  if (markers.length !== marks.markers.length) {
    marks.markers = markers;
    if (!markers.some((m) => m.id === selectedMarker)) selectedMarker = null;
    sceneDirty = true;
  }
  return changed;
}

view.addEventListener("pointerdown", (e) => {
  if (mode !== "dm" && tool !== "select") setMode("dm");
  const p = toMap(e);
  hover = p;
  view.setPointerCapture(e.pointerId);
  const fog = FOG[tool];
  if (fog) {
    pushUndo();
    if (set.shape === "box") {
      boxFrom = p;
      g = { kind: "box" };
    } else {
      renderer.brush(p, set.size / 2, fog);
      g = { kind: "fog" };
      dirty();
    }
    return;
  }
  if (tool === "marker") {
    pushUndo();
    const hit = [...marks.markers].reverse().find((m) => near(m.at, p, m.r));
    if (hit) {
      marks.markers = marks.markers.filter((m) => m !== hit);
      if (hit.id === selectedMarker) selectedMarker = null;
      sceneDirty = true;
    } else {
      const n = Math.max(0, ...marks.markers.filter((m) => m.color === set.mcolor).map((m) => m.n)) + 1;
      marks.markers.push({ id: Date.now(), at: snapDisc(p, set.msize), r: set.msize, color: set.mcolor, n });
    }
    frame();
    return;
  }
  if (tool === "ping") {
    const gp: Gesture = { kind: "ping", start: p, held: false, trail: null, timer: 0 };
    gp.timer = window.setTimeout(() => {
      // Held still: leave a pin.
      if (g !== gp || gp.trail) return;
      gp.held = true;
      pushUndo();
      marks.pins.push({ at: p, table: set.pinTable });
      frame();
    }, 450);
    g = gp;
    return;
  }
  if (tool === "draw") {
    pushUndo();
    const line: Line = { points: [p], color: set.ink, table: set.inkTable, fadeAt: null };
    marks.lines.push(line);
    g = { kind: "draw", line };
    frame();
    return;
  }
  if (tool === "erase") {
    pushUndo();
    g = { kind: "erase", removed: erase(p) };
    frame();
    return;
  }
  // Select.
  const t = tokenAt(p);
  if (t) {
    selected = t.id;
    selectedMarker = null;
    g = { kind: "token", id: t.id, dx: t.at.x - p.x, dy: t.at.y - p.y, moved: false, start: p, from: t.at };
    dirty();
    return;
  }
  const m = mode === "dm" ? [...marks.markers].reverse().find((x) => near(x.at, p, x.r)) : undefined;
  if (m) {
    g = { kind: "marker", id: m.id, dx: m.at.x - p.x, dy: m.at.y - p.y, moved: false, start: p };
    selectedMarker = m.id;
    selected = null;
    dirty();
    return;
  }
  if (mode !== "dm") return;
  const door = world.doors.find((d) => near({ x: (d.a.x + d.b.x) / 2, y: (d.a.y + d.b.y) / 2 }, p, 0.75));
  if (door) {
    pushUndo();
    door.open = !door.open;
    dirty();
    return;
  }
  const li = MAP.lights.findIndex((l) => near(l.at, p, 0.5));
  if (li >= 0) {
    pushUndo();
    world.lit[li] = !world.lit[li];
    dirty();
    return;
  }
  selected = null;
  selectedMarker = null;
  dirty();
});

view.addEventListener("pointermove", (e) => {
  const p = toMap(e);
  hover = p;
  if (!g) {
    if (tool !== "select") frame();
    return;
  }
  const fog = FOG[tool];
  if (g.kind === "fog" && fog) {
    renderer.brush(p, set.size / 2, fog);
    dirty();
  } else if (g.kind === "box") frame();
  else if (g.kind === "ping") {
    if (!g.trail && !g.held && !near(p, g.start, 0.3)) {
      // Dragged: point with a fading trail instead.
      g.trail = { points: [{ at: g.start, t: performance.now() }], table: set.pinTable };
      liveTrail = g.trail;
      trails.push(g.trail);
    }
    g.trail?.points.push({ at: p, t: performance.now() });
    frame();
  } else if (g.kind === "draw") {
    const lastPt = g.line.points[g.line.points.length - 1] as Point;
    if (!near(lastPt, p, 0.05)) g.line.points.push(p);
    frame();
  } else if (g.kind === "erase") {
    if (erase(p)) g.removed = true;
    frame();
  } else if (g.kind === "token") {
    const t = world.tokens.find((x) => x.id === (g as { id: string }).id);
    if (!t) return;
    if (!g.moved) {
      if (near(p, g.start, 0.1)) return;
      g.moved = true;
      pushUndo();
    }
    t.at = { x: Math.min(mapW - t.r, Math.max(t.r, p.x + g.dx)), y: Math.min(mapH - t.r, Math.max(t.r, p.y + g.dy)) };
    dirty();
  } else if (g.kind === "marker") {
    const m = marks.markers.find((x) => x.id === (g as { id: number }).id);
    if (!m) return;
    if (!g.moved) {
      if (near(p, g.start, 0.1)) return;
      g.moved = true;
      pushUndo();
    }
    m.at = { x: p.x + g.dx, y: p.y + g.dy };
    frame();
  }
});

/** Ease a token or disc into place over a few frames, as a mini settles into its square. */
function glide(o: { at: Point }, to: Point, step: () => void): void {
  const from = { ...o.at };
  const t0 = performance.now();
  const tick = (now: number) => {
    const k = Math.min(1, (now - t0) / 140);
    const e = 1 - (1 - k) ** 3;
    o.at = { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e };
    step();
    if (k < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

function endGesture(): void {
  const done = g;
  g = null;
  if (!done) return;
  const fog = FOG[tool];
  if (done.kind === "box" && fog && boxFrom && hover) {
    const b = squares(boxFrom, hover);
    if (b.x1 > b.x0 && b.y1 > b.y0) renderer.box(b.x0, b.y0, b.x1, b.y1, fog);
    boxFrom = null;
    dirty();
  } else if (done.kind === "ping") {
    clearTimeout(done.timer);
    liveTrail = null;
    if (!done.trail && !done.held) {
      // A tap: take away a pin under it, or ping.
      const pin = marks.pins.find((x) => near(x.at, done.start, 0.5));
      if (pin) {
        pushUndo();
        marks.pins = marks.pins.filter((x) => x !== pin);
      } else pings.push({ at: done.start, t0: performance.now(), table: set.pinTable });
    }
    frame();
  } else if (done.kind === "draw") {
    if (set.inkFade) done.line.fadeAt = performance.now() + 10000 - FADE_MS;
    frame();
  } else if (done.kind === "erase" && !done.removed) (undoStack.pop(), updateUndo());
  else if (done.kind === "token") {
    const t = world.tokens.find((x) => x.id === done.id);
    // Drop onto the square, as minis sit on a grid (Large tokens cover 2 × 2 squares, so their centre sits on a corner).
    if (t && done.moved) {
      const to = snapDisc(t.at, t.r);
      if (floorAt(MAP.ground, to)) glide(t, to, dirty);
      else {
        glide(t, done.from, dirty);
        toast("That's solid rock, so the token went back.");
      }
    }
    dirty();
  } else if (done.kind === "marker") {
    const m = marks.markers.find((x) => x.id === done.id);
    if (m && done.moved) glide(m, snapDisc(m.at, m.r), frame);
    frame();
  }
}
view.addEventListener("pointerup", endGesture);
view.addEventListener("pointercancel", endGesture);
view.addEventListener("pointerleave", () => {
  if (g) return;
  hover = null;
  frame();
});

// ---- tool column ----
for (const el of document.querySelectorAll<HTMLElement>("[data-icon]"))
  el.insertAdjacentHTML("afterbegin", icon(el.dataset.icon as IconName));

function setTool(t: Tool): void {
  tool = t;
  for (const b of document.querySelectorAll<HTMLElement>("[data-tool]")) b.classList.toggle("on", b.dataset.tool === t);
  $("opt-fog").hidden = !FOG[t];
  $("opt-marker").hidden = t !== "marker";
  $("opt-ping").hidden = t !== "ping";
  $("opt-draw").hidden = t !== "draw";
  $("hint").innerHTML = HINTS[t];
  view.style.cursor = t === "select" ? "grab" : "crosshair";
  if (t !== "select" && mode !== "dm") setMode("dm");
  frame();
}

/** Wire a group of option buttons that share a data key, and mark the picked one. */
function optionGroup(key: string, get: () => string, put: (v: string) => void): void {
  const buttons = [...document.querySelectorAll<HTMLElement>(`[data-${key}]`)];
  const attr = key.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
  const show = () => buttons.forEach((b) => b.classList.toggle("on", b.dataset[attr] === get()));
  for (const b of buttons)
    b.addEventListener("click", () => {
      put(b.dataset[attr] ?? "");
      show();
      frame();
    });
  show();
}
optionGroup(
  "shape",
  () => set.shape,
  (v) => (set.shape = v as "brush" | "box"),
);
optionGroup(
  "size",
  () => String(set.size),
  (v) => (set.size = Number(v)),
);
optionGroup(
  "mcolor",
  () => set.mcolor,
  (v) => (set.mcolor = v),
);
optionGroup(
  "msize",
  () => String(set.msize),
  (v) => (set.msize = Number(v)),
);
optionGroup(
  "pin-table",
  () => String(set.pinTable),
  (v) => (set.pinTable = v === "true"),
);
optionGroup(
  "ink-table",
  () => String(set.inkTable),
  (v) => (set.inkTable = v === "true"),
);
optionGroup(
  "ink-fade",
  () => String(set.inkFade),
  (v) => (set.inkFade = v === "true"),
);
optionGroup(
  "ink",
  () => set.ink,
  (v) => (set.ink = v),
);
for (const b of document.querySelectorAll<HTMLElement>("[data-tool]")) b.addEventListener("click", () => setTool(b.dataset.tool as Tool));
$("undo").onclick = undo;

const KEYS: Record<string, Tool> = { v: "select", u: "reveal", g: "dim", c: "cover", m: "marker", p: "ping", d: "draw", e: "erase" };
window.addEventListener("keydown", (e) => {
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || document.querySelector("dialog[open]")) return;
  const k = e.key.toLowerCase();
  if ((e.ctrlKey || e.metaKey) && k === "z") {
    e.preventDefault();
    undo();
    return;
  }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if ((e.key === "Delete" || e.key === "Backspace") && selectedMarker !== null) {
    e.preventDefault();
    removeMarker(selectedMarker);
    return;
  }
  if (k === "s" && FOG[tool]) {
    set.shape = set.shape === "brush" ? "box" : "brush";
    document.querySelectorAll<HTMLElement>("[data-shape]").forEach((b) => b.classList.toggle("on", b.dataset.shape === set.shape));
    frame();
    return;
  }
  const t = KEYS[k];
  if (t) setTool(t);
});

// ---- fit the map to the screen ----
const stage = $("stage");
function fit(): void {
  let cssW: number;
  if (window.innerWidth <= 900) {
    view.style.width = "";
    view.style.height = "";
    cssW = view.clientWidth;
  } else {
    const s = Math.min(stage.clientWidth / W, stage.clientHeight / H);
    cssW = Math.floor(W * s);
    view.style.width = `${cssW}px`;
    view.style.height = `${Math.floor(H * s)}px`;
  }
  // Draw at the monitor's real pixels (2 per CSS pixel on a high-density screen), so nothing is stretched.
  const pxW = Math.max(W / 2, Math.min(2600, Math.round(cssW * (window.devicePixelRatio || 1))));
  const pxH = Math.round((pxW * H) / W);
  if (view.width === pxW && view.height === pxH) return;
  for (const c of [view, dmScene, playerHi]) Object.assign(c, { width: pxW, height: pxH });
  dirty();
}
new ResizeObserver(fit).observe(stage);
window.addEventListener("resize", fit);

function removeMarker(id: number): void {
  pushUndo();
  marks.markers = marks.markers.filter((m) => m.id !== id);
  if (selectedMarker === id) selectedMarker = null;
  dirty();
}

// ---- side panel ----
function renderPanel(): void {
  const list = $("tokens");
  const rows = world.tokens.map((t) => {
    const seen = t.side === "party" ? "" : t.hidden ? " · hidden" : last?.seen.has(t.id) ? " · seen" : "";
    const extra =
      t.side === "party"
        ? `${t.darkvisionFt ? `darkvision ${t.darkvisionFt} ft` : "no darkvision"}${t.carry !== "none" ? ` · ${t.carry}` : ""}`
        : `SRD monster${seen}`;
    return `<button class="tok ${t.id === selected ? "sel" : ""}" data-id="${t.id}"><span class="dot" style="background:${t.color}"><svg viewBox="0 0 512 512" aria-hidden="true"><path fill="#fff" d="${ICONS[t.icon]}"/></svg></span><span><b>${t.name}</b><small>${extra}</small></span></button>`;
  });
  const html = rows.join("");
  if (list.dataset.html !== html) {
    list.innerHTML = html;
    list.dataset.html = html;
  }
  const t = world.tokens.find((x) => x.id === selected);
  const box = $("detail");
  const mk = marks.markers.find((m) => m.id === selectedMarker);
  const key = mk ? `m${mk.id}` : t ? `${t.id}|${t.carry}|${t.hidden}|${t.darkvisionFt}` : "";
  if (box.dataset.key === key) return;
  box.dataset.key = key;
  if (mk) {
    box.innerHTML = `<h3><span class="swatch" style="background:${mk.color};display:inline-block;vertical-align:-3px"></span> Enemy disc ${mk.n}</h3><p class="hint">Drag it with Select. Players see it only where the party can see.</p><div class="row"><button id="remove-marker">🗑 Remove disc</button></div>`;
    $("remove-marker").onclick = () => removeMarker(mk.id);
    return;
  }
  if (!t) {
    box.innerHTML = `<p class="hint">Select a token to change its light or hide it, or an enemy disc to remove it.</p>`;
    return;
  }
  if (t.side === "party") {
    const carry = (Object.keys(CARRY_FEET) as Carry[])
      .map(
        (c) =>
          `<option value="${c}" ${c === t.carry ? "selected" : ""}>${c === "none" ? "No light" : c === "torch" ? "Torch (20 + 20 ft)" : "Lantern (30 + 30 ft)"}</option>`,
      )
      .join("");
    const dv = [0, 60, 120]
      .map((v) => `<option value="${v}" ${v === t.darkvisionFt ? "selected" : ""}>${v ? `${v} ft` : "None"}</option>`)
      .join("");
    box.innerHTML = `<h3>${t.name}</h3><label>Carrying <select id="carry">${carry}</select></label><label>Darkvision <select id="dv">${dv}</select></label>`;
    $<HTMLSelectElement>("carry").onchange = (e) => {
      t.carry = (e.target as HTMLSelectElement).value as Carry;
      dirty();
    };
    $<HTMLSelectElement>("dv").onchange = (e) => {
      t.darkvisionFt = Number((e.target as HTMLSelectElement).value);
      dirty();
    };
  } else {
    box.innerHTML = `<h3>${t.name}</h3><label class="check"><input type="checkbox" id="hide" ${t.hidden ? "checked" : ""}> Hidden from players</label><p class="hint">Players see a monster only when one of the party has a clear line to it and it is in light or in their darkvision.</p>`;
    $<HTMLInputElement>("hide").onchange = (e) => {
      t.hidden = (e.target as HTMLInputElement).checked;
      dirty();
    };
  }
}

$("tokens").addEventListener("click", (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>("[data-id]");
  if (!b) return;
  selected = b.dataset.id ?? null;
  dirty();
});

// ---- header and table options ----
$("open-players").onclick = openPlayers;
$("mode-dm").onclick = () => setMode("dm");
$("mode-players").onclick = () => setMode("players");
const toggle = (id: string, get: () => boolean, put: (v: boolean) => void) => {
  const el = $<HTMLInputElement>(id);
  el.checked = get();
  el.onchange = () => {
    put(el.checked);
    dirty();
  };
};
toggle(
  "sight-on",
  () => world.sightOn,
  (v) => (world.sightOn = v),
);
toggle(
  "daylight",
  () => world.daylight,
  (v) => (world.daylight = v),
);
toggle(
  "show-light",
  () => opts.showLight,
  (v) => (opts.showLight = v),
);
toggle(
  "show-fog",
  () => opts.showFog,
  (v) => (opts.showFog = v),
);
toggle(
  "show-sight",
  () => opts.showSight,
  (v) => (opts.showSight = v),
);
$("reset-fog").onclick = () => {
  pushUndo();
  renderer.resetFog();
  dirty();
  toast("Fog reset: everything you uncovered is hidden again, and the players' memory is cleared. Undo brings it back.");
};
$("reset-all").onclick = () => {
  world = { ...fresh(), daylight: world.daylight, sightOn: world.sightOn };
  marks = emptyMarks();
  selectedMarker = null;
  undoStack.length = 0;
  updateUndo();
  selected = null;
  renderer.resetFog();
  dirty();
};

$("open-cal").onclick = () => {
  // Calibration lives in the player window, over its 3D table.
  if (popup && !popup.closed) {
    popup.postMessage({ type: "calibrate" }, location.origin);
    popup.focus();
  } else openPlayers();
};

let toastTimer = 0;
function toast(text: string): void {
  const el = $("toast");
  el.textContent = text;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el.classList.remove("show"), 5000);
}

window.addEventListener("beforeunload", () => popup?.close());
setTool("select");
updateUndo();
fit();
dirty();
