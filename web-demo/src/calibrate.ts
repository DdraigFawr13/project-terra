// The calibration demo: Terra's corner-pin warp (src/core/calibration.ts, D-004) in a 3D scene. A ceiling projector,
// mounted a little crooked, throws its picture onto a table where a 24 × 16 inch rectangle is taped on the mat. The DM
// drags the four corners of the projected rectangle onto the tape; the picture is then warped so each square is 1 inch
// on the table. The table, projector and seat are real geometry: the projector's picture lands on the table through
// one homography and the table reaches the eye through another, so what you see is what the table would show.
import { moveCorner, tableToScreen, type Calibration } from "../../src/core/calibration.ts";
import { apply, cssMatrix3d, invert, multiply, rectToQuad, type Matrix, type Point, type Quad } from "../../src/core/homography.ts";

export const TAPE_IN = { width: 24, height: 16 };
/** Where the taped rectangle sits on the map, in inches: the map's top-left corner is at (-6, -4) in tape inches. */
export const MAP_OFFSET_IN = { x: -6, y: -4 };

/** The CSS transform that draws a canvas of the map (at `ppi` pixels per inch) onto a surface with this calibration. */
export function warpCss(cal: Calibration, surface: { width: number; height: number }, ppi: number): string {
  return css(mapToSurface(cal, surface, ppi));
}

function mapToSurface(cal: Calibration, surface: { width: number; height: number }, ppi: number): Matrix {
  const layerToTable: Matrix = [1 / ppi, 0, MAP_OFFSET_IN.x, 0, 1 / ppi, MAP_OFFSET_IN.y, 0, 0, 1];
  return multiply(tableToScreen(cal, { ...surface, scale: 1 }), layerToTable);
}

const css = (m: Matrix) => `matrix3d(${cssMatrix3d(m).join(",")})`;

// ---- a little 3D: world in inches, z up, the table top at z = 0, the DM's seat on the -y side ----
type V3 = [number, number, number];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V3): V3 => mul(a, 1 / Math.hypot(...a));

type Cam = { pos: V3; right: V3; up: V3; fwd: V3; f: number; cx: number; cy: number };
function lookAt(pos: V3, target: V3, f: number, cx: number, cy: number): Cam {
  const fwd = unit(sub(target, pos));
  const right = unit(cross(fwd, [0, 0, 1]));
  return { pos, fwd, right, up: cross(right, fwd), f, cx, cy };
}
function see(c: Cam, p: V3): Point {
  const d = sub(p, c.pos);
  const z = dot(d, c.fwd);
  return { x: c.cx + (c.f * dot(d, c.right)) / z, y: c.cy - (c.f * dot(d, c.up)) / z };
}

/** The table, in inches: its top is TW × TH; table coordinates run from its far-left corner, y towards the DM. */
const TW = 48;
const TH = 30;
const MAT = { x: 4, y: 2.5, w: 40, h: 25 };
const TAPE_AT = { x: (TW - TAPE_IN.width) / 2, y: (TH - TAPE_IN.height) / 2 };
const tapeCorners: Point[] = [
  { x: TAPE_AT.x, y: TAPE_AT.y },
  { x: TAPE_AT.x + TAPE_IN.width, y: TAPE_AT.y },
  { x: TAPE_AT.x + TAPE_IN.width, y: TAPE_AT.y + TAPE_IN.height },
  { x: TAPE_AT.x, y: TAPE_AT.y + TAPE_IN.height },
];
const world = (t: Point, z = 0): V3 => [t.x - TW / 2, TH / 2 - t.y, z];

/** The projector's own picture, in its pixels. */
const PW = 1280;
const PH = 720;
const PROJ_H = 46;

type Projector = { pos: V3; right: V3; up: V3; fwd: V3; f: number };
function rot(v: V3, axis: V3, a: number): V3 {
  // Rodrigues' rotation.
  const k = unit(axis);
  return add(add(mul(v, Math.cos(a)), mul(cross(k, v), Math.sin(a))), mul(k, dot(k, v) * (1 - Math.cos(a))));
}
function projector(yaw: number, pitch: number, roll: number, dx: number, dy: number): Projector {
  let fwd: V3 = [0, 0, -1];
  let right: V3 = [1, 0, 0];
  let up: V3 = [0, 1, 0];
  const turn = (axis: V3, a: number) => {
    fwd = rot(fwd, axis, a);
    right = rot(right, axis, a);
    up = rot(up, axis, a);
  };
  turn([1, 0, 0], pitch);
  turn([0, 1, 0], roll);
  turn([0, 0, 1], yaw);
  // About 41 inches wide at the table: a short-throw projector hung this high.
  return { pos: [dx, dy, PROJ_H], fwd, right, up, f: (PW * PROJ_H) / 41 };
}
/** Where a projector pixel lands on the table (table coordinates). */
function land(p: Projector, u: number, v: number): Point {
  const d = add(add(p.fwd, mul(p.right, (u - PW / 2) / p.f)), mul(p.up, -(v - PH / 2) / p.f));
  const t = -p.pos[2] / d[2];
  const w = add(p.pos, mul(d, t));
  return { x: w[0] + TW / 2, y: TH / 2 - w[1] };
}
/** Projector pixels → table inches. */
const projToTable = (p: Projector): Matrix => rectToQuad(PW, PH, [land(p, 0, 0), land(p, PW, 0), land(p, PW, PH), land(p, 0, PH)] as Quad);

function randomProjector(): Projector {
  for (;;) {
    const j = (s: number) => (Math.random() - 0.5) * 2 * s;
    const deg = Math.PI / 180;
    const p = projector(j(9) * deg, j(13) * deg, j(10) * deg, j(3.5), j(2.5));
    // The tape must sit well inside the picture, as it would after setting the projector up roughly.
    const inv = invert(projToTable(p));
    const ok = tapeCorners.every((c) => {
      const q = apply(inv, c);
      return q.x > PW * 0.12 && q.x < PW * 0.88 && q.y > PH * 0.12 && q.y < PH * 0.88;
    });
    if (ok) return p;
  }
}

/** The mat on the table: wood round a grey vinyl mat, and the yellow masking tape. */
function tableTexture(px: number): HTMLCanvasElement {
  const c = Object.assign(document.createElement("canvas"), { width: TW * px, height: TH * px });
  const g = c.getContext("2d") as CanvasRenderingContext2D;
  // Planks running across the table, with grain.
  const plank = 6;
  for (let i = 0; i * plank < TH; i++) {
    const tone = 70 + ((i * 37) % 17);
    g.fillStyle = `rgb(${tone + 38},${tone + 10},${tone - 25})`;
    g.fillRect(0, i * plank * px, c.width, plank * px);
    for (let k = 0; k < 40; k++) {
      const y = (i * plank + Math.random() * plank) * px;
      g.strokeStyle = `rgba(40,20,5,${0.06 + Math.random() * 0.1})`;
      g.lineWidth = 0.5 + Math.random() * 1.5;
      g.beginPath();
      g.moveTo(0, y);
      for (let x = 0; x <= c.width; x += 24) g.lineTo(x, y + Math.sin(x / 90 + k) * 2.5);
      g.stroke();
    }
    g.fillStyle = "rgba(20,10,0,0.55)";
    g.fillRect(0, i * plank * px - 1, c.width, 2);
  }
  // The mat, a little worn.
  g.fillStyle = "#8d8f95";
  g.fillRect(MAT.x * px, MAT.y * px, MAT.w * px, MAT.h * px);
  const img = g.getImageData(MAT.x * px, MAT.y * px, MAT.w * px, MAT.h * px);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 10;
    img.data[i] = (img.data[i] as number) + n;
    img.data[i + 1] = (img.data[i + 1] as number) + n;
    img.data[i + 2] = (img.data[i + 2] as number) + n;
  }
  g.putImageData(img, MAT.x * px, MAT.y * px);
  // Masking tape: strips a little wider than the line, overlapping at the corners.
  const w = 0.75 * px;
  const strip = (x: number, y: number, ww: number, hh: number) => {
    g.fillStyle = "rgba(236,200,92,0.92)";
    g.fillRect(x, y, ww, hh);
    g.fillStyle = "rgba(255,255,255,0.12)";
    g.fillRect(x, y, ww, Math.min(hh, 2));
  };
  const [x0, y0, x1, y1] = [TAPE_AT.x * px, TAPE_AT.y * px, (TAPE_AT.x + TAPE_IN.width) * px, (TAPE_AT.y + TAPE_IN.height) * px];
  strip(x0 - w / 2 - 6, y0 - w / 2, x1 - x0 + w + 12, w);
  strip(x0 - w / 2 - 4, y1 - w / 2, x1 - x0 + w + 9, w);
  strip(x0 - w / 2, y0 - w / 2 - 5, w, y1 - y0 + w + 11);
  strip(x1 - w / 2, y0 - w / 2 - 7, w, y1 - y0 + w + 12);
  return c;
}

const clampDist = (d: number) => Math.min(120, Math.max(32, d));

/** The projector's own picture size, for a flat view of what it puts out. */
export const PROJECTOR_PX = { width: PW, height: PH };

export type TableScene = {
  /** Show this picture of the map (at `ppi` pixels per inch) through the projector. */
  setPicture(src: HTMLCanvasElement | ImageBitmap, ppi: number): void;
  /** Show the calibration test grid through the projector. */
  showGrid(): void;
  /** Show the corner handles to drag onto the tape. */
  setCalibrating(on: boolean): void;
  moveProjector(): void;
  snap(): void;
  resetView(): void;
  calibration(): Calibration;
  /** Called whenever the corners move: whether they sit on the tape, and the worst miss in inches. */
  onChange(cb: (ok: boolean, offIn: number) => void): void;
  redraw(): void;
};

/** The 3D table, the crooked projector and Terra's warp, built inside `stage` (which sets the size). */
export function createTableScene(stage: HTMLElement): TableScene {
  stage.classList.add("projector");
  stage.innerHTML = `<svg class="cal-svg cal-under"></svg><div class="cal-top"></div><div class="cal-beam"><div class="cal-frame"><canvas class="warp"></canvas></div></div><svg class="cal-svg cal-over"></svg>${[0, 1, 2, 3].map((i) => `<div class="handle" data-i="${i}"></div>`).join("")}`;
  const q = <T extends Element>(sel: string) => stage.querySelector(sel) as T;
  const under = q<SVGSVGElement>(".cal-under");
  const over = q<SVGSVGElement>(".cal-over");
  const top = q<HTMLElement>(".cal-top");
  const beam = q<HTMLElement>(".cal-beam");
  const frame = q<HTMLElement>(".cal-frame");
  const warp = q<HTMLCanvasElement>(".warp");
  const handles = [...stage.querySelectorAll<HTMLElement>(".handle")];
  const TEX_PX = 28;
  top.appendChild(tableTexture(TEX_PX));

  let proj = randomProjector();
  let P = projToTable(proj);
  // Before calibration: a square in the middle of the projector's picture, as Terra starts.
  let cal: Calibration = {
    widthIn: TAPE_IN.width,
    heightIn: TAPE_IN.height,
    corners: [
      { x: 0.3, y: 0.26 },
      { x: 0.7, y: 0.26 },
      { x: 0.7, y: 0.74 },
      { x: 0.3, y: 0.74 },
    ],
  };
  /** Where the eye is, round the table: turn (radians, 0 = the DM's seat), height angle, and distance in inches. */
  const SEAT = { yaw: 0, pitch: 0.575, dist: 53.5 };
  const orbit = { ...SEAT };
  let cam: Cam | null = null;
  let C: Matrix = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  let listener: (ok: boolean, offIn: number) => void = () => {};

  // The test grid: 1 inch squares over the whole map area, 5 inch lines bolder, the tape rectangle outlined.
  const GRID_PPI = 16;
  const grid = document.createElement("canvas");
  const mapIn = { w: 36, h: 24 };
  grid.width = mapIn.w * GRID_PPI;
  grid.height = mapIn.h * GRID_PPI;
  {
    const c = grid.getContext("2d") as CanvasRenderingContext2D;
    c.fillStyle = "#000";
    c.fillRect(0, 0, grid.width, grid.height);
    for (let i = 0; i <= Math.max(mapIn.w, mapIn.h); i++) {
      const bold = (i - 1) % 5 === 0;
      c.strokeStyle = bold ? "#7cc4ff" : "#3b5b85";
      c.lineWidth = bold ? 2 : 1;
      c.beginPath();
      c.moveTo(i * GRID_PPI, 0);
      c.lineTo(i * GRID_PPI, grid.height);
      c.moveTo(0, i * GRID_PPI);
      c.lineTo(grid.width, i * GRID_PPI);
      c.stroke();
    }
    c.strokeStyle = "#ffffff";
    c.lineWidth = 3;
    c.strokeRect(-MAP_OFFSET_IN.x * GRID_PPI, -MAP_OFFSET_IN.y * GRID_PPI, TAPE_IN.width * GRID_PPI, TAPE_IN.height * GRID_PPI);
    c.fillStyle = "#ffffff";
    c.font = `700 ${GRID_PPI * 1.4}px system-ui, sans-serif`;
    c.textAlign = "center";
    c.fillText("▲ TOP", (mapIn.w / 2) * GRID_PPI, (-MAP_OFFSET_IN.y + 2) * GRID_PPI);
    c.font = `${GRID_PPI * 0.9}px system-ui, sans-serif`;
    c.fillText("each square = 1 inch on the table", (mapIn.w / 2) * GRID_PPI, (-MAP_OFFSET_IN.y + TAPE_IN.height - 1) * GRID_PPI);
    c.beginPath();
    c.arc((mapIn.w / 2) * GRID_PPI, (mapIn.h / 2) * GRID_PPI, 3 * GRID_PPI, 0, Math.PI * 2);
    c.stroke();
  }
  let picture: { src: HTMLCanvasElement | ImageBitmap; ppi: number } = { src: grid, ppi: GRID_PPI };

  /** Where each calibration corner lands on the table, in table inches. */
  const landed = () => cal.corners.map((p) => apply(P, { x: p.x * PW, y: p.y * PH }));
  const off = () => landed().map((p, i) => Math.hypot(p.x - (tapeCorners[i] as Point).x, p.y - (tapeCorners[i] as Point).y));

  function layout(): void {
    const w = stage.clientWidth;
    const h = stage.clientHeight;
    if (!w || !h) return;
    // An orbit round the table: by default seated at the near long side, eyes about 2 ft above the table.
    const target: V3 = [0, 2, -2];
    const cp = Math.cos(orbit.pitch);
    const pos: V3 = add(target, mul([Math.sin(orbit.yaw) * cp, -Math.cos(orbit.yaw) * cp, Math.sin(orbit.pitch)], orbit.dist));
    // Fit the table to whichever is tighter, the width or the height.
    cam = lookAt(pos, target, Math.min(w * 0.9, h * 1.6), w / 2, h / 2);
    const tq = [world({ x: 0, y: 0 }), world({ x: TW, y: 0 }), world({ x: TW, y: TH }), world({ x: 0, y: TH })].map((p) =>
      see(cam as Cam, p),
    ) as Quad;
    C = rectToQuad(TW, TH, tq);
    top.style.transform = css(multiply(C, [1 / TEX_PX, 0, 0, 0, 1 / TEX_PX, 0, 0, 0, 1]));
    // The projector's light reaches only the table top (beyond it, it falls on the floor, far below).
    beam.style.clipPath = `polygon(${tq.map((p) => `${p.x}px ${p.y}px`).join(",")})`;
    under.setAttribute("viewBox", `0 0 ${w} ${h}`);
    over.setAttribute("viewBox", `0 0 ${w} ${h}`);
    drawSolids();
  }

  /** The table's edge and legs as flat-shaded boxes, faces turned away from the eye left out, far ones first. */
  function drawSolids(): void {
    if (!cam) return;
    const c = cam;
    const pts = (ps: V3[]) =>
      ps
        .map((p) => see(c, p))
        .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
        .join(" ");
    const light = unit([0.3, -0.5, 1]);
    const shade = (rgb: [number, number, number], n: V3) => {
      const k = 0.45 + 0.55 * Math.max(0, dot(n, light));
      return `rgb(${rgb.map((v) => Math.round(v * k)).join(",")})`;
    };
    /** The visible sides (not top or bottom) of an axis-aligned box, as SVG. */
    const box = (lo: V3, hi: V3, rgb: [number, number, number]): { depth: number; svg: string } => {
      const [x0, y0, z0] = lo;
      const [x1, y1, z1] = hi;
      const faces: { n: V3; q: V3[] }[] = [
        {
          n: [0, -1, 0],
          q: [
            [x0, y0, z1],
            [x1, y0, z1],
            [x1, y0, z0],
            [x0, y0, z0],
          ],
        },
        {
          n: [0, 1, 0],
          q: [
            [x1, y1, z1],
            [x0, y1, z1],
            [x0, y1, z0],
            [x1, y1, z0],
          ],
        },
        {
          n: [-1, 0, 0],
          q: [
            [x0, y1, z1],
            [x0, y0, z1],
            [x0, y0, z0],
            [x0, y1, z0],
          ],
        },
        {
          n: [1, 0, 0],
          q: [
            [x1, y0, z1],
            [x1, y1, z1],
            [x1, y1, z0],
            [x1, y0, z0],
          ],
        },
      ];
      const centre: V3 = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2];
      const svg = faces
        .filter((f) => dot(f.n, sub(c.pos, f.q[0] as V3)) > 0 && f.q.every((v) => dot(sub(v, c.pos), c.fwd) > 2))
        .map((f) => `<polygon points="${pts(f.q)}" fill="${shade(rgb, f.n)}"/>`)
        .join("");
      return { depth: dot(sub(centre, c.pos), c.fwd), svg };
    };
    const T = 1.6;
    const hx = TW / 2;
    const hy = TH / 2;
    const LEG = 2.6;
    const floorZ = -29;
    let s = `<polygon points="${pts([
      [-hx - 3, -hy - 3, floorZ],
      [hx + 3, -hy - 3, floorZ],
      [hx + 3, hy + 3, floorZ],
      [-hx - 3, hy + 3, floorZ],
    ])}" fill="rgba(0,0,0,0.45)" filter="url(#soft)"/>`;
    const legs = [
      [-hx + 2, -hy + 2],
      [hx - 2 - LEG, -hy + 2],
      [-hx + 2, hy - 2 - LEG],
      [hx - 2 - LEG, hy - 2 - LEG],
    ].map(([x, y]) => box([x as number, y as number, floorZ], [(x as number) + LEG, (y as number) + LEG, -T], [92, 58, 30]));
    s += legs
      .sort((a, b) => b.depth - a.depth)
      .map((l) => l.svg)
      .join("");
    s += box([-hx, -hy, -T], [hx, hy, 0], [120, 78, 40]).svg;
    under.innerHTML = `<defs><filter id="soft"><feGaussianBlur stdDeviation="14"/></filter></defs>${s}`;
    drawProjector();
  }

  /** The projector: a box on the ceiling, its lens, and a faint cone of light to the corners of its picture. */
  function drawProjector(): void {
    if (!cam) return;
    const c = cam;
    const p = proj;
    const pt = (a: number, b: number, d: number): V3 => add(add(add(p.pos, mul(p.right, a)), mul(p.up, b)), mul(p.fwd, d));
    const box: V3[] = [];
    for (const d of [-4, 0])
      for (const [a, b] of [
        [-6, -4.5],
        [6, -4.5],
        [6, 4.5],
        [-6, 4.5],
      ] as const)
        box.push(pt(a, b, d));
    const faces = [
      [0, 1, 2, 3],
      [4, 5, 6, 7],
      [0, 1, 5, 4],
      [1, 2, 6, 5],
      [2, 3, 7, 6],
      [3, 0, 4, 7],
    ];
    const shades = ["#2b2f36", "#4b515c", "#3b414b", "#353a43", "#454b55", "#30353d"];
    const depth = (f: number[]) => f.reduce((sum, i) => sum + dot(sub(box[i] as V3, c.pos), c.fwd), 0) / f.length;
    const order = faces.map((f, i) => ({ f, i })).sort((a, b) => depth(b.f) - depth(a.f));
    const lens = pt(0, -1.8, 0.05);
    const corners = [land(p, 0, 0), land(p, PW, 0), land(p, PW, PH), land(p, 0, PH)].map((q) => world(q));
    // A point behind the eye (or almost at it) has no place on the screen: drawn anyway it flips into a huge shape.
    const ahead = (v: V3) => dot(sub(v, c.pos), c.fwd) > 2;
    if (!ahead(lens) || !corners.every(ahead)) {
      over.innerHTML = "";
      return;
    }
    const l = see(c, lens);
    let s = corners
      .map((w) => see(c, w))
      .map((q) => `<line x1="${l.x}" y1="${l.y}" x2="${q.x}" y2="${q.y}" stroke="rgba(190,215,255,0.12)" stroke-width="1"/>`)
      .join("");
    const cone = [0, 1, 2, 3].map((i) => {
      const a = see(c, corners[i] as V3);
      const b = see(c, corners[(i + 1) % 4] as V3);
      return `<polygon points="${l.x},${l.y} ${a.x},${a.y} ${b.x},${b.y}" fill="rgba(180,205,255,0.025)"/>`;
    });
    s = cone.join("") + s;
    // The projector's body only while the eye is below it and the whole box is in front of the eye.
    const showBox = c.pos[2] < p.pos[2] - 6 && box.every(ahead);
    if (showBox)
      for (const { f, i } of order)
        s += `<polygon points="${f
          .map((k) => see(c, box[k] as V3))
          .map((q) => `${q.x},${q.y}`)
          .join(" ")}" fill="${shades[i]}" stroke="#15181d" stroke-width="1"/>`;
    s += `<circle cx="${l.x}" cy="${l.y}" r="6" fill="#cfe3ff" opacity="0.9"/><circle cx="${l.x}" cy="${l.y}" r="14" fill="rgba(200,225,255,0.25)"/>`;
    over.innerHTML = s;
  }

  function draw(): void {
    if (!cam) return;
    const { src, ppi } = picture;
    if (warp.width !== src.width || warp.height !== src.height) Object.assign(warp, { width: src.width, height: src.height });
    (warp.getContext("2d") as CanvasRenderingContext2D).drawImage(src, 0, 0);
    // The projector's picture: Terra's warp inside it; the picture lands on the table (P) and the table reaches the eye (C).
    frame.style.transform = css(multiply(C, P));
    warp.style.transform = warpCss(cal, { width: PW, height: PH }, ppi);
    const d = off();
    landed().forEach((t, i) => {
      const at = apply(C, t);
      const h = handles[i] as HTMLElement;
      h.style.left = `${at.x}px`;
      h.style.top = `${at.y}px`;
      h.classList.toggle("ok", (d[i] as number) < 0.25);
    });
    listener(
      d.every((v) => v < 0.25),
      Math.max(...d),
    );
  }

  // Drag a corner: from the screen to the table (C⁻¹), then to the projector's picture (P⁻¹).
  handles.forEach((h, i) => {
    h.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      e.stopPropagation();
      h.setPointerCapture(e.pointerId);
      const r0 = stage.getBoundingClientRect();
      const start = { x: parseFloat(h.style.left), y: parseFloat(h.style.top) };
      const grab = { x: e.clientX - r0.left - start.x, y: e.clientY - r0.top - start.y };
      const move = (ev: PointerEvent) => {
        const r = stage.getBoundingClientRect();
        const s = { x: ev.clientX - r.left - grab.x, y: ev.clientY - r.top - grab.y };
        const px = apply(invert(P), apply(invert(C), s));
        cal = moveCorner(cal, i, { x: px.x / PW, y: px.y / PH });
        draw();
      };
      const up = () => {
        h.removeEventListener("pointermove", move);
        h.removeEventListener("pointerup", up);
        h.removeEventListener("pointercancel", up);
      };
      h.addEventListener("pointermove", move);
      h.addEventListener("pointerup", up);
      h.addEventListener("pointercancel", up);
    });
  });

  // Look round the table: drag the scene to turn and tilt, scroll or pinch to come closer or go back.
  const pointers = new Map<number, Point>();
  let pinch = 0;
  const relayout = () => {
    layout();
    draw();
  };
  stage.addEventListener("pointerdown", (e) => {
    if ((e.target as HTMLElement).classList.contains("handle")) return;
    stage.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()] as [Point, Point];
      pinch = Math.hypot(a.x - b.x, a.y - b.y);
    }
    stage.classList.add("turning");
  });
  stage.addEventListener("pointermove", (e) => {
    const was = pointers.get(e.pointerId);
    if (!was) return;
    const now = { x: e.clientX, y: e.clientY };
    pointers.set(e.pointerId, now);
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()] as [Point, Point];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch > 0) orbit.dist = clampDist(orbit.dist * (pinch / d));
      pinch = d;
    } else {
      orbit.yaw -= (now.x - was.x) * 0.006;
      orbit.pitch = Math.min(1.45, Math.max(0.17, orbit.pitch + (now.y - was.y) * 0.005));
    }
    relayout();
  });
  const release = (e: PointerEvent) => {
    pointers.delete(e.pointerId);
    pinch = 0;
    if (pointers.size === 0) stage.classList.remove("turning");
  };
  stage.addEventListener("pointerup", release);
  stage.addEventListener("pointercancel", release);
  stage.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      orbit.dist = clampDist(orbit.dist * Math.exp(e.deltaY * 0.0012));
      relayout();
    },
    { passive: false },
  );
  new ResizeObserver(relayout).observe(stage);

  return {
    setPicture(src, ppi) {
      picture = { src, ppi };
      draw();
    },
    showGrid() {
      picture = { src: grid, ppi: GRID_PPI };
      draw();
    },
    setCalibrating(on) {
      stage.classList.toggle("calibrating", on);
    },
    moveProjector() {
      // Someone knocked the projector: the corners stay where they were in its picture, so they land somewhere new.
      proj = randomProjector();
      P = projToTable(proj);
      drawProjector();
      draw();
    },
    snap() {
      const start = cal.corners.map((p) => ({ ...p }));
      const inv = invert(P);
      const goal = tapeCorners.map((t) => {
        const g = apply(inv, t);
        return { x: g.x / PW, y: g.y / PH };
      });
      const t0 = performance.now();
      const step = (now: number) => {
        const k = Math.min(1, (now - t0) / 600);
        const e = 1 - (1 - k) ** 3;
        cal = {
          ...cal,
          corners: start.map((p, i) => ({ x: p.x + ((goal[i] as Point).x - p.x) * e, y: p.y + ((goal[i] as Point).y - p.y) * e })) as Quad,
        };
        draw();
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    },
    resetView() {
      Object.assign(orbit, SEAT);
      relayout();
    },
    calibration: () => cal,
    onChange(cb) {
      listener = cb;
    },
    redraw: relayout,
  };
}
