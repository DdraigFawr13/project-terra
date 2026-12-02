// The DM's marks on the map, as in Terra's tool column (D-032): enemy discs (Marker), pings, pins and a pointer trail
// (Ping), and freehand lines (Draw). Each mark says whether the players see it; the player picture gets only those.
import type { Point } from "../../src/core/homography.ts";
import { PPI } from "./render.ts";

export type Marker = { id: number; at: Point; r: number; color: string; n: number };
export type Pin = { at: Point; table: boolean };
export type Ping = { at: Point; t0: number; table: boolean };
export type Line = { points: Point[]; color: string; table: boolean; fadeAt: number | null };
export type Trail = { points: { at: Point; t: number }[]; table: boolean };

export type Marks = { markers: Marker[]; pins: Pin[]; lines: Line[] };

export const PING_MS = 1600;
export const TRAIL_MS = 900;
export const FADE_MS = 2000;

export const emptyMarks = (): Marks => ({ markers: [], pins: [], lines: [] });
export const copyMarks = (m: Marks): Marks => ({
  markers: m.markers.map((x) => ({ ...x, at: { ...x.at } })),
  pins: m.pins.map((x) => ({ ...x, at: { ...x.at } })),
  lines: m.lines.map((x) => ({ ...x, points: x.points.map((p) => ({ ...p })) })),
});

/** Distance from `p` to the segment a–b. */
export function segDist(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}

export const lineNear = (l: Line, p: Point, r: number): boolean =>
  l.points.length === 1
    ? Math.hypot(l.points[0]!.x - p.x, l.points[0]!.y - p.y) <= r
    : l.points.slice(1).some((b, i) => segDist(p, l.points[i]!, b) <= r);

/** How strongly a fading line still shows: 1 until it starts to fade, then down to 0. */
export const lineAlpha = (l: Line, now: number): number =>
  l.fadeAt === null ? 1 : Math.max(0, Math.min(1, (l.fadeAt + FADE_MS - now) / FADE_MS));

export function drawMarker(c: CanvasRenderingContext2D, m: Marker, dm: boolean, seen: boolean): void {
  const x = m.at.x * PPI;
  const y = m.at.y * PPI;
  const r = m.r * PPI * 0.9;
  c.save();
  if (dm && !seen) c.globalAlpha = 0.6;
  c.shadowColor = "rgba(0,0,0,0.6)";
  c.shadowBlur = 6;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fillStyle = m.color;
  c.fill();
  c.shadowBlur = 0;
  c.lineWidth = 3;
  c.strokeStyle = "rgba(255,255,255,0.9)";
  c.stroke();
  c.beginPath();
  c.arc(x, y, r * 0.62, 0, Math.PI * 2);
  c.lineWidth = 2;
  c.strokeStyle = "rgba(255,255,255,0.45)";
  c.stroke();
  c.fillStyle = "#fff";
  c.font = `800 ${Math.round(r * 0.95)}px system-ui, sans-serif`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText(String(m.n), x, y + 1);
  c.restore();
}

export function drawPin(c: CanvasRenderingContext2D, p: Pin, dm: boolean): void {
  const x = p.at.x * PPI;
  const y = p.at.y * PPI;
  c.save();
  c.translate(x, y);
  c.fillStyle = "#facc15";
  c.strokeStyle = "#1c1917";
  c.lineWidth = 2;
  // A map pin: a round head on a point.
  c.beginPath();
  c.moveTo(0, 0);
  c.bezierCurveTo(-0.08 * PPI, -0.25 * PPI, -0.28 * PPI, -0.32 * PPI, -0.28 * PPI, -0.55 * PPI);
  c.arc(0, -0.55 * PPI, 0.28 * PPI, Math.PI, 0);
  c.bezierCurveTo(0.28 * PPI, -0.32 * PPI, 0.08 * PPI, -0.25 * PPI, 0, 0);
  c.fill();
  c.stroke();
  c.beginPath();
  c.arc(0, -0.55 * PPI, 0.1 * PPI, 0, Math.PI * 2);
  c.fillStyle = "#1c1917";
  c.fill();
  if (dm && !p.table) {
    // Only the DM sees it: a slashed badge.
    c.font = `700 ${Math.round(PPI * 0.3)}px system-ui, sans-serif`;
    c.fillStyle = "#fca5a5";
    c.fillText("DM", 0.2 * PPI, -0.85 * PPI);
  }
  c.restore();
}

export function drawPing(c: CanvasRenderingContext2D, p: Ping, now: number): void {
  const k = (now - p.t0) / PING_MS;
  if (k < 0 || k > 1) return;
  const x = p.at.x * PPI;
  const y = p.at.y * PPI;
  c.save();
  for (const lag of [0, 0.25, 0.5]) {
    const t = k - lag;
    if (t < 0 || t > 0.6) continue;
    const u = t / 0.6;
    c.beginPath();
    c.arc(x, y, (0.3 + u * 2.2) * PPI, 0, Math.PI * 2);
    c.lineWidth = 5 * (1 - u) + 1;
    c.strokeStyle = `rgba(250,204,21,${1 - u})`;
    c.stroke();
  }
  c.beginPath();
  c.arc(x, y, 0.18 * PPI, 0, Math.PI * 2);
  c.fillStyle = `rgba(250,204,21,${1 - k})`;
  c.fill();
  c.restore();
}

export function drawTrail(c: CanvasRenderingContext2D, t: Trail, now: number): void {
  const pts = t.points.filter((p) => now - p.t < TRAIL_MS);
  c.save();
  c.lineCap = "round";
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    const k = 1 - (now - b.t) / TRAIL_MS;
    c.beginPath();
    c.moveTo(a.at.x * PPI, a.at.y * PPI);
    c.lineTo(b.at.x * PPI, b.at.y * PPI);
    c.lineWidth = 2 + 6 * k;
    c.strokeStyle = `rgba(248,113,113,${k})`;
    c.stroke();
  }
  const head = pts[pts.length - 1];
  if (head) {
    c.beginPath();
    c.arc(head.at.x * PPI, head.at.y * PPI, 0.15 * PPI, 0, Math.PI * 2);
    c.fillStyle = "#ef4444";
    c.shadowColor = "#ef4444";
    c.shadowBlur = 14;
    c.fill();
  }
  c.restore();
}

export function drawLine(c: CanvasRenderingContext2D, l: Line, now: number, dm: boolean): void {
  const a = lineAlpha(l, now);
  if (a <= 0 || l.points.length === 0) return;
  c.save();
  c.globalAlpha = a;
  c.lineCap = "round";
  c.lineJoin = "round";
  c.lineWidth = 0.09 * PPI;
  c.strokeStyle = l.color;
  if (dm && !l.table) c.setLineDash([0.18 * PPI, 0.14 * PPI]);
  c.shadowColor = "rgba(0,0,0,0.7)";
  c.shadowBlur = 4;
  c.beginPath();
  l.points.forEach((p, i) => (i ? c.lineTo(p.x * PPI, p.y * PPI) : c.moveTo(p.x * PPI, p.y * PPI)));
  if (l.points.length === 1) c.lineTo(l.points[0]!.x * PPI + 0.01, l.points[0]!.y * PPI);
  c.stroke();
  c.restore();
}
