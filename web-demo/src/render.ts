// Drawing for both views. Everything is drawn in map pixels (PPI pixels per inch) on offscreen canvases; the views
// scale the result to fit. The player frame is built here, in the DM page, and only its picture goes to the players.
import type { Point } from "../../src/core/homography.ts";
import { blockers } from "../../src/core/light.ts";
import { drawMap } from "../../src/core/mapdraw.ts";
import { floorAt, type Door, type GenMap, type Segment } from "../../src/core/mapgen.ts";
import { clearLine, visibility } from "./geometry.ts";
import { ICONS, type IconName } from "./icons.ts";
import { CARRY_FEET, type Token } from "./scene.ts";

export const PPI = 40;
/** The pencil drawing is made at this many times PPI, so it stays sharp when a large or high-density screen scales it up. */
const HI = 2;

type Canvas = HTMLCanvasElement;
const canvas = (w: number, h: number): Canvas => Object.assign(document.createElement("canvas"), { width: w, height: h });
const ctx2d = (c: Canvas) => c.getContext("2d") as CanvasRenderingContext2D;

export type Source = { at: Point; brightIn: number; reachIn: number; kind: string };

export type World = {
  map: GenMap;
  doors: Door[];
  /** Map lights by index: whether each is lit. */
  lit: boolean[];
  tokens: Token[];
  daylight: boolean;
  /** Sight follows tokens: the party uncovers what it sees. Off, players see only what the DM reveals by hand. */
  sightOn: boolean;
};

export type FogMode = "reveal" | "dim" | "cover";

/** Cells per inch of the DM's hand-revealed grid. */
const CELLS = 8;

export class Renderer {
  readonly w: number;
  readonly h: number;
  private readonly base: Canvas;
  private readonly memory: Canvas;
  private readonly light = canvas(1, 1);
  private readonly vis = canvas(1, 1);
  private readonly explored = canvas(1, 1);
  private readonly tmp = canvas(1, 1);
  private readonly tmp2 = canvas(1, 1);
  private readonly revealed = canvas(1, 1);
  private readonly cols: number;
  private readonly rows: number;
  private readonly grid: Uint8Array;

  constructor(map: GenMap) {
    // Terra's own pencil drawing of the generated map, without doors: they open and close, so they're drawn live.
    const px = drawMap({ ...map, doors: [] }, PPI * HI);
    this.w = px.width / HI;
    this.h = px.height / HI;
    this.base = canvas(px.width, px.height);
    ctx2d(this.base).putImageData(new ImageData(new Uint8ClampedArray(px.data), px.width, px.height), 0, 0);
    // Remembered areas: the same drawing in grey, darker.
    this.memory = canvas(px.width, px.height);
    const g = new Uint8ClampedArray(px.data);
    for (let i = 0; i < g.length; i += 4) {
      const v = (0.3 * (g[i] as number) + 0.59 * (g[i + 1] as number) + 0.11 * (g[i + 2] as number)) * 0.38;
      g[i] = v;
      g[i + 1] = v * 1.02;
      g[i + 2] = v * 1.12;
    }
    ctx2d(this.memory).putImageData(new ImageData(g, px.width, px.height), 0, 0);
    for (const c of [this.light, this.vis, this.explored, this.tmp, this.tmp2]) Object.assign(c, { width: this.w, height: this.h });
    this.cols = map.width * CELLS;
    this.rows = map.height * CELLS;
    this.grid = new Uint8Array(this.cols * this.rows);
    Object.assign(this.revealed, { width: this.cols, height: this.rows });
    this.resetFog();
  }

  /** Draw on `out` in working pixels (PPI per inch) whatever its real size: a scale, and smooth image scaling. */
  private prep(out: Canvas): CanvasRenderingContext2D {
    const c = ctx2d(out);
    const k = out.width / this.w;
    c.setTransform(k, 0, 0, k, 0, 0);
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = "low";
    return c;
  }

  /** The pencil drawing (or its grey copy) scaled once to a given output size, so each frame draws it 1:1. */
  private readonly fitted = new Map<string, Canvas>();
  private art(which: "base" | "memory", out: Canvas): Canvas {
    const key = `${which}:${out.width}x${out.height}`;
    let c = this.fitted.get(key);
    if (!c) {
      const src = which === "base" ? this.base : this.memory;
      // Halve in steps, then the last step to size: a clean, sharp downscale.
      let cur: Canvas = src;
      while (cur.width / 2 >= out.width) {
        const half = canvas(Math.round(cur.width / 2), Math.round(cur.height / 2));
        const hc = ctx2d(half);
        hc.imageSmoothingQuality = "high";
        hc.drawImage(cur, 0, 0, half.width, half.height);
        cur = half;
      }
      c = canvas(out.width, out.height);
      const cc = ctx2d(c);
      cc.imageSmoothingQuality = "high";
      cc.drawImage(cur, 0, 0, out.width, out.height);
      if (this.fitted.size > 8) this.fitted.clear();
      this.fitted.set(key, c);
    }
    return c;
  }

  /** Draw the map art 1:1 onto a context that `prep` has scaled. */
  private drawArt(c: CanvasRenderingContext2D, which: "base" | "memory", out: Canvas): void {
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(this.art(which, out), 0, 0);
    c.restore();
  }

  /** Scratch canvases the size of the output, for layers that must stay sharp. */
  private readonly oa = canvas(1, 1);
  private readonly ob = canvas(1, 1);
  private scratch(out: Canvas): [CanvasRenderingContext2D, CanvasRenderingContext2D] {
    for (const t of [this.oa, this.ob])
      if (t.width !== out.width || t.height !== out.height) Object.assign(t, { width: out.width, height: out.height });
    return [this.prep(this.oa), this.prep(this.ob)];
  }

  resetFog(): void {
    const c = ctx2d(this.explored);
    c.globalCompositeOperation = "source-over";
    c.fillStyle = "#000";
    c.fillRect(0, 0, this.w, this.h);
    this.grid.fill(0);
    this.paintRevealed();
  }

  /**
   * The DM's fog brush on a disc of radius `r` inches. Uncover shows it to the players; Dim takes it back to grey
   * memory (what they saw before); Cover makes it black again, as if never seen.
   */
  brush(p: Point, r: number, mode: FogMode): void {
    this.paint(mode, (x, y) => Math.hypot(x - p.x, y - p.y) <= r, { x0: p.x - r, y0: p.y - r, x1: p.x + r, y1: p.y + r });
  }

  /** The same, for whole squares from (x0, y0) to (x1, y1) inches. */
  box(x0: number, y0: number, x1: number, y1: number, mode: FogMode): void {
    this.paint(mode, () => true, { x0, y0, x1, y1 });
  }

  private paint(mode: FogMode, inside: (x: number, y: number) => boolean, b: { x0: number; y0: number; x1: number; y1: number }): void {
    const e = ctx2d(this.explored);
    e.globalCompositeOperation = "source-over";
    e.fillStyle = "#000";
    for (let y = Math.max(0, Math.floor(b.y0 * CELLS)); y < Math.min(this.rows, Math.ceil(b.y1 * CELLS)); y++)
      for (let x = Math.max(0, Math.floor(b.x0 * CELLS)); x < Math.min(this.cols, Math.ceil(b.x1 * CELLS)); x++) {
        if (!inside((x + 0.5) / CELLS, (y + 0.5) / CELLS)) continue;
        this.grid[y * this.cols + x] = mode === "reveal" ? 1 : 0;
        if (mode === "cover") e.fillRect((x / CELLS) * PPI, (y / CELLS) * PPI, PPI / CELLS + 0.5, PPI / CELLS + 0.5);
      }
    this.paintRevealed();
  }

  /** Everything the fog holds, for Undo. */
  snapshot(): { grid: Uint8Array; explored: Canvas } {
    const c = canvas(this.w, this.h);
    ctx2d(c).drawImage(this.explored, 0, 0);
    return { grid: this.grid.slice(), explored: c };
  }

  restore(s: { grid: Uint8Array; explored: Canvas }): void {
    this.grid.set(s.grid);
    const e = ctx2d(this.explored);
    e.globalCompositeOperation = "source-over";
    e.drawImage(s.explored, 0, 0);
    this.paintRevealed();
  }

  private isRevealed(p: Point): boolean {
    const x = Math.floor(p.x * CELLS);
    const y = Math.floor(p.y * CELLS);
    return x >= 0 && y >= 0 && x < this.cols && y < this.rows && this.grid[y * this.cols + x] === 1;
  }

  private paintRevealed(): void {
    const c = ctx2d(this.revealed);
    const d = c.createImageData(this.cols, this.rows);
    for (let i = 0; i < this.grid.length; i++) {
      const v = this.grid[i] ? 255 : 0;
      d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = v;
      d.data[i * 4 + 3] = 255;
    }
    c.putImageData(d, 0, 0);
  }

  segments(world: World): Segment[] {
    return blockers({ walls: world.map.walls, doors: world.doors, things: world.map.things });
  }

  sources(world: World): Source[] {
    const fps = world.map.feetPerSquare;
    const fixed = world.map.lights.flatMap((l, i) =>
      world.lit[i] ? [{ at: l.at, brightIn: l.brightFt / fps, reachIn: (l.brightFt + l.dimFt) / fps, kind: l.kind }] : [],
    );
    const carried = world.tokens.flatMap((t) => {
      const f = CARRY_FEET[t.carry];
      return f.bright && onFloor(world, t)
        ? [{ at: t.at, brightIn: f.bright / fps, reachIn: (f.bright + f.dim) / fps, kind: t.carry }]
        : [];
    });
    return [...fixed, ...carried];
  }

  /** Each party token's line of sight polygon (to the walls; light decides what in it is seen). */
  sights(world: World, segs: Segment[]): { token: Token; poly: Point[] }[] {
    const far = Math.hypot(world.map.width, world.map.height);
    if (!world.sightOn) return [];
    return world.tokens
      .filter((t) => t.side === "party" && onFloor(world, t))
      .map((token) => ({ token, poly: visibility(token.at, segs, far) }));
  }

  /** Whether any party token can see the point: a clear line, and the point lit or inside their darkvision. */
  partySees(world: World, segs: Segment[], srcs: Source[], p: Point): boolean {
    if (this.isRevealed(p)) return true;
    if (!world.sightOn) return false;
    const lit = world.daylight || srcs.some((s) => Math.hypot(s.at.x - p.x, s.at.y - p.y) <= s.reachIn && clearLine(s.at, p, segs));
    return world.tokens.some(
      (t) =>
        t.side === "party" &&
        onFloor(world, t) &&
        clearLine(t.at, p, segs) &&
        (lit || Math.hypot(t.at.x - p.x, t.at.y - p.y) <= t.darkvisionFt / world.map.feetPerSquare),
    );
  }

  /** Monsters the players can see now: some part of the token seen, and not hidden by the DM. */
  seenMonsters(world: World, segs: Segment[], srcs: Source[]): Set<string> {
    const seen = new Set<string>();
    for (const t of world.tokens) {
      if (t.side !== "monster" || t.hidden) continue;
      const probes = [
        t.at,
        ...[0, 1, 2, 3].map((i) => ({ x: t.at.x + Math.cos(i * 1.571) * t.r * 0.8, y: t.at.y + Math.sin(i * 1.571) * t.r * 0.8 })),
      ];
      if (probes.some((p) => this.partySees(world, segs, srcs, p))) seen.add(t.id);
    }
    return seen;
  }

  private path(c: CanvasRenderingContext2D, poly: readonly Point[]): void {
    c.beginPath();
    poly.forEach((p, i) => (i ? c.lineTo(p.x * PPI, p.y * PPI) : c.moveTo(p.x * PPI, p.y * PPI)));
    c.closePath();
  }

  /** The light map: white in bright light, grey in dim, black in darkness. */
  private drawLight(world: World, segs: Segment[], srcs: Source[]): void {
    const c = ctx2d(this.light);
    c.globalCompositeOperation = "source-over";
    c.fillStyle = world.daylight ? "#fff" : "#000";
    c.fillRect(0, 0, this.w, this.h);
    if (world.daylight) return;
    c.globalCompositeOperation = "lighten";
    for (const s of srcs) this.glow(c, s.at, s.brightIn, s.reachIn, visibility(s.at, segs, s.reachIn), 255, 128);
  }

  /** A light (or darkvision) filling `poly` out to `reach`: `inner` grey to `bright`, then `outer` grey, fading at the edge. */
  private glow(c: CanvasRenderingContext2D, at: Point, bright: number, reach: number, poly: Point[], inner: number, outer: number): void {
    const g = c.createRadialGradient(at.x * PPI, at.y * PPI, 0, at.x * PPI, at.y * PPI, reach * PPI);
    const k = bright / reach;
    const grey = (v: number) => `rgb(${v},${v},${v})`;
    g.addColorStop(0, grey(inner));
    if (k > 0) {
      g.addColorStop(Math.max(0, k - 0.04), grey(inner));
      g.addColorStop(Math.min(1, k + 0.04), grey(outer));
    }
    g.addColorStop(0.9, grey(outer));
    g.addColorStop(1, grey(0));
    c.save();
    this.path(c, poly);
    c.clip();
    c.fillStyle = g;
    c.fillRect(0, 0, this.w, this.h);
    c.restore();
  }

  /** What the party sees: each token's sight polygon, filled with the light map and its own darkvision. */
  private drawVis(world: World, segs: Segment[], sights: { token: Token; poly: Point[] }[]): void {
    const c = ctx2d(this.vis);
    c.globalCompositeOperation = "source-over";
    c.fillStyle = "#000";
    c.fillRect(0, 0, this.w, this.h);
    c.globalCompositeOperation = "lighten";
    const fps = world.map.feetPerSquare;
    for (const { token, poly } of sights) {
      c.save();
      this.path(c, poly);
      c.clip();
      c.drawImage(this.light, 0, 0);
      c.restore();
      const dv = token.darkvisionFt / fps;
      // Darkvision: darkness within range is seen as if dim light (SRD 5.2), so a mid grey.
      if (dv > 0 && !world.daylight)
        this.glow(
          c,
          token.at,
          0,
          dv,
          poly.map((p) => clampTo(token.at, p, dv)),
          112,
          112,
        );
    }
    // What the DM revealed by hand is shown in full.
    c.imageSmoothingEnabled = true;
    c.drawImage(this.revealed, 0, 0, this.w, this.h);
    const e = ctx2d(this.explored);
    e.globalCompositeOperation = "lighten";
    e.drawImage(this.vis, 0, 0);
  }

  /** Recompute light, sight and memory for the world as it now stands. */
  update(world: World): { segs: Segment[]; srcs: Source[]; seen: Set<string>; sights: { token: Token; poly: Point[] }[] } {
    const segs = this.segments(world);
    const srcs = this.sources(world);
    this.drawLight(world, segs, srcs);
    const sights = this.sights(world, segs);
    this.drawVis(world, segs, sights);
    return { segs, srcs, sights, seen: this.seenMonsters(world, segs, srcs) };
  }

  /** The DM's picture: the whole map, lighting shown but never hiding anything. */
  drawDm(
    out: Canvas,
    world: World,
    seen: Set<string>,
    opts: {
      showLight: boolean;
      showSight: boolean;
      showFog: boolean;
      selected: string | null;
    },
    sights: { token: Token; poly: Point[] }[],
  ): void {
    const c = this.prep(out);
    c.globalCompositeOperation = "source-over";
    this.drawArt(c, "base", out);
    if (opts.showLight) {
      const t = ctx2d(this.tmp);
      t.globalCompositeOperation = "source-over";
      t.fillStyle = "rgb(95,100,125)";
      t.fillRect(0, 0, this.w, this.h);
      t.globalCompositeOperation = "lighten";
      t.drawImage(this.light, 0, 0);
      c.globalCompositeOperation = "multiply";
      c.drawImage(this.tmp, 0, 0);
      c.globalCompositeOperation = "source-over";
    }
    if (opts.showSight) {
      c.save();
      c.setLineDash([8, 6]);
      c.lineWidth = 2;
      for (const s of sights) {
        c.strokeStyle = s.token.color;
        c.globalAlpha = 0.7;
        this.path(c, s.poly);
        c.stroke();
      }
      c.restore();
    }
    if (opts.showFog) {
      // The players' fog on the DM's map: dark stripes where they see nothing, a blue tint where they only remember,
      // clear where they see now.
      const known = this.toAlpha(this.explored, 2.5, this.alphaKnown);
      const now = this.toAlpha(this.vis, 4, this.alphaNow);
      const [hid, mem] = this.scratch(out);
      hid.globalCompositeOperation = "source-over";
      hid.clearRect(0, 0, this.w, this.h);
      const stripes = this.stripes(hid);
      // Keep the stripes the same size on screen whatever the scale.
      if (typeof stripes !== "string") stripes.setTransform(new DOMMatrix().scale(this.w / out.width));
      hid.fillStyle = stripes;
      hid.fillRect(0, 0, this.w, this.h);
      hid.globalCompositeOperation = "destination-out";
      hid.drawImage(known, 0, 0);
      mem.globalCompositeOperation = "source-over";
      mem.clearRect(0, 0, this.w, this.h);
      mem.fillStyle = "rgba(70,110,230,0.32)";
      mem.fillRect(0, 0, this.w, this.h);
      mem.globalCompositeOperation = "destination-out";
      mem.drawImage(now, 0, 0);
      mem.globalCompositeOperation = "destination-in";
      mem.drawImage(known, 0, 0);
      c.drawImage(this.oa, 0, 0, this.w, this.h);
      c.drawImage(this.ob, 0, 0, this.w, this.h);
    }
    this.drawDoors(c, world.doors);
    this.drawLights(c, world);
    drawGrid(c, this.w, this.h, 0.14);
    for (const t of world.tokens) drawToken(c, t, { dm: true, seen: seen.has(t.id), selected: t.id === opts.selected });
  }

  private stripeFill: CanvasPattern | null = null;
  private stripes(c: CanvasRenderingContext2D): CanvasPattern | string {
    if (this.stripeFill) return this.stripeFill;
    const t = canvas(16, 16);
    const x = ctx2d(t);
    x.fillStyle = "rgba(8,10,28,0.62)";
    x.fillRect(0, 0, 16, 16);
    x.strokeStyle = "rgba(8,10,28,0.35)";
    x.lineWidth = 4;
    x.beginPath();
    x.moveTo(-4, 20);
    x.lineTo(20, -4);
    x.stroke();
    this.stripeFill = c.createPattern(t, "repeat");
    return this.stripeFill ?? "rgba(8,10,28,0.7)";
  }

  /** The players' picture: only what the party sees now, plus remembered ground in grey. No hidden data goes in. */
  drawPlayer(out: Canvas, world: World, seen: Set<string>): void {
    // Remembered: the grey drawing, as far as it has been seen.
    const [m, v] = this.scratch(out);
    m.globalCompositeOperation = "source-over";
    this.drawArt(m, "memory", out);
    m.globalCompositeOperation = "multiply";
    m.drawImage(this.explored, 0, 0);
    // Seen now: the drawing in its light, doors and lights on it.
    v.globalCompositeOperation = "source-over";
    this.drawArt(v, "base", out);
    this.drawDoors(v, world.doors);
    this.drawLights(v, world);
    v.globalCompositeOperation = "multiply";
    v.drawImage(this.vis, 0, 0);
    const c = this.prep(out);
    c.globalCompositeOperation = "source-over";
    c.fillStyle = "#000";
    c.fillRect(0, 0, this.w, this.h);
    c.drawImage(this.oa, 0, 0, this.w, this.h);
    c.globalCompositeOperation = "lighten";
    c.drawImage(this.ob, 0, 0, this.w, this.h);
    c.globalCompositeOperation = "source-over";
    // The grid only where the ground is known.
    const g = m;
    g.globalCompositeOperation = "source-over";
    g.clearRect(0, 0, this.w, this.h);
    drawGrid(g, this.w, this.h, 0.22);
    g.globalCompositeOperation = "destination-in";
    g.drawImage(this.toAlpha(this.explored, 2.5, this.alphaKnown), 0, 0);
    c.drawImage(this.oa, 0, 0, this.w, this.h);
    for (const t of world.tokens) if (t.side === "party" || seen.has(t.id)) drawToken(c, t, { dm: false, seen: true, selected: false });
  }

  private readonly alphaKnown = canvas(1, 1);
  private readonly alphaNow = canvas(1, 1);
  /** A grey map as an alpha mask (canvas masks read alpha), built at a quarter size and scaled up smooth. */
  private toAlpha(src: Canvas, gain: number, out: Canvas): Canvas {
    if (out.width !== this.w) Object.assign(out, { width: this.w, height: this.h });
    const small = 4;
    const w = Math.ceil(this.w / small);
    const h = Math.ceil(this.h / small);
    const s = canvas(w, h);
    const sc = ctx2d(s);
    sc.drawImage(src, 0, 0, w, h);
    const d = sc.getImageData(0, 0, w, h);
    for (let i = 0; i < d.data.length; i += 4) {
      d.data[i + 3] = Math.min(255, (d.data[i] as number) * gain);
      d.data[i] = d.data[i + 1] = d.data[i + 2] = 255;
    }
    sc.putImageData(d, 0, 0);
    const a = ctx2d(out);
    a.clearRect(0, 0, this.w, this.h);
    a.drawImage(s, 0, 0, this.w, this.h);
    return out;
  }

  private drawDoors(c: CanvasRenderingContext2D, doors: Door[]): void {
    for (const d of doors) {
      const dx = d.b.x - d.a.x;
      const dy = d.b.y - d.a.y;
      const len = Math.hypot(dx, dy);
      const turn = d.open ? 1.2 : 0;
      const ux = (dx * Math.cos(turn) - dy * Math.sin(turn)) / len;
      const uy = (dx * Math.sin(turn) + dy * Math.cos(turn)) / len;
      c.save();
      c.translate(d.a.x * PPI, d.a.y * PPI);
      c.rotate(Math.atan2(uy, ux));
      c.fillStyle = "#b07a45";
      c.strokeStyle = "#3a2410";
      c.lineWidth = 2;
      c.fillRect(0.06 * PPI, -0.13 * PPI, (len - 0.12) * PPI, 0.26 * PPI);
      c.strokeRect(0.06 * PPI, -0.13 * PPI, (len - 0.12) * PPI, 0.26 * PPI);
      c.restore();
    }
  }

  private drawLights(c: CanvasRenderingContext2D, world: World): void {
    world.map.lights.forEach((l, i) => {
      const x = l.at.x * PPI;
      const y = l.at.y * PPI;
      c.save();
      if (world.lit[i]) {
        const g = c.createRadialGradient(x, y, 0, x, y, 0.35 * PPI);
        g.addColorStop(0, "rgba(255,240,170,1)");
        g.addColorStop(0.45, "rgba(255,170,40,0.95)");
        g.addColorStop(1, "rgba(255,120,0,0)");
        c.fillStyle = g;
        c.beginPath();
        c.arc(x, y, 0.35 * PPI, 0, Math.PI * 2);
        c.fill();
      } else {
        c.fillStyle = "#333";
        c.strokeStyle = "#999";
        c.lineWidth = 1.5;
        c.beginPath();
        c.arc(x, y, 0.12 * PPI, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      }
      c.restore();
    });
  }
}

/** Whether a token stands on open floor; one dragged into solid rock sees nothing and carries no light there. */
export const onFloor = (world: World, t: Token): boolean => floorAt(world.map.ground, t.at);

/** Point `p` moved toward `o` so it is no farther than `r`. */
function clampTo(o: Point, p: Point, r: number): Point {
  const d = Math.hypot(p.x - o.x, p.y - o.y);
  return d <= r ? p : { x: o.x + ((p.x - o.x) * r) / d, y: o.y + ((p.y - o.y) * r) / d };
}

function drawGrid(c: CanvasRenderingContext2D, w: number, h: number, alpha: number): void {
  c.save();
  c.strokeStyle = `rgba(40,60,90,${alpha})`;
  c.lineWidth = 1;
  c.beginPath();
  for (let x = PPI; x < w; x += PPI) (c.moveTo(x + 0.5, 0), c.lineTo(x + 0.5, h));
  for (let y = PPI; y < h; y += PPI) (c.moveTo(0, y + 0.5), c.lineTo(w, y + 0.5));
  c.stroke();
  c.restore();
}

const paths = new Map<IconName, Path2D>();
const iconPath = (name: IconName): Path2D => {
  let p = paths.get(name);
  if (!p) paths.set(name, (p = new Path2D(ICONS[name])));
  return p;
};

function drawToken(c: CanvasRenderingContext2D, t: Token, o: { dm: boolean; seen: boolean; selected: boolean }): void {
  const x = t.at.x * PPI;
  const y = t.at.y * PPI;
  const r = t.r * PPI * 0.88;
  c.save();
  if (o.dm && t.side === "monster" && (t.hidden || !o.seen)) c.globalAlpha = 0.6;
  c.shadowColor = "rgba(0,0,0,0.65)";
  c.shadowBlur = 8;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  const g = c.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
  g.addColorStop(0, shadeHex(t.color, 1.25));
  g.addColorStop(1, shadeHex(t.color, 0.7));
  c.fillStyle = g;
  c.fill();
  c.shadowBlur = 0;
  c.lineWidth = o.selected ? 5 : 3;
  c.strokeStyle = o.selected ? "#fde047" : t.side === "party" ? "#f8fafc" : "#1c0303";
  c.stroke();
  // The silhouette, white, filling about two thirds of the disc.
  const s = (r * 1.36) / 512;
  c.save();
  c.translate(x - 256 * s, y - 256 * s);
  c.scale(s, s);
  c.fillStyle = "rgba(255,255,255,0.95)";
  c.fill(iconPath(t.icon));
  c.restore();
  // A small number badge tells same-kind monsters apart.
  if (t.side === "monster") {
    const bx = x + r * 0.72;
    const by = y + r * 0.72;
    const br = Math.max(7, PPI * 0.2);
    c.beginPath();
    c.arc(bx, by, br, 0, Math.PI * 2);
    c.fillStyle = "#111";
    c.fill();
    c.lineWidth = 1.5;
    c.strokeStyle = "#fff";
    c.stroke();
    c.fillStyle = "#fff";
    c.font = `700 ${Math.round(br * 1.05)}px system-ui, sans-serif`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(t.label.replace(/^\D+/, "") || t.label[0] || "", bx, by + 0.5);
  }
  if (o.dm && t.side === "monster" && (t.hidden || o.seen)) {
    // DM badge: an eye when the players can see it, a slash when the DM hides it.
    c.globalAlpha = 1;
    const bx = x - r * 0.72;
    const by = y - r * 0.72;
    c.beginPath();
    c.arc(bx, by, PPI * 0.2, 0, Math.PI * 2);
    c.fillStyle = t.hidden ? "#7f1d1d" : "#065f46";
    c.fill();
    c.fillStyle = "#fff";
    c.font = `700 ${Math.round(PPI * 0.24)}px system-ui, sans-serif`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(t.hidden ? "⨯" : "◉", bx, by + 0.5);
  }
  c.restore();
}

/** A hex colour lightened (k > 1) or darkened (k < 1). */
function shadeHex(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
  return `rgb(${ch((n >> 16) & 255)},${ch((n >> 8) & 255)},${ch(n & 255)})`;
}
