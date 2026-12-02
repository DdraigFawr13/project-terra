// Line of sight and light reach for the web demo. The ray cast and visibility polygon follow src/core/light.ts
// (which keeps them private); the walls, closed doors and solid objects that block come from its `blockers`.
import type { Point } from "../../src/core/homography.ts";
import type { Segment } from "../../src/core/mapgen.ts";

/** Where a ray from `o` along (dx, dy) first meets a segment, as a distance; `max` if it meets none sooner. */
function cast(o: Point, dx: number, dy: number, segs: readonly Segment[], max: number): number {
  let best = max;
  for (const s of segs) {
    const ex = s.b.x - s.a.x;
    const ey = s.b.y - s.a.y;
    const den = dx * ey - dy * ex;
    if (Math.abs(den) < 1e-12) continue;
    const ax = s.a.x - o.x;
    const ay = s.a.y - o.y;
    const t = (ax * ey - ay * ex) / den;
    const u = (ax * dy - ay * dx) / den;
    if (t > 1e-9 && t < best && u >= 0 && u <= 1) best = t;
  }
  return best;
}

/** The area seen or lit from `o` within `radius` inches, as a polygon in angle order. */
export function visibility(o: Point, segs: readonly Segment[], radius: number): Point[] {
  const near = segs.filter((s) => Math.min(Math.hypot(s.a.x - o.x, s.a.y - o.y), Math.hypot(s.b.x - o.x, s.b.y - o.y)) < radius * 2 + 1);
  const angles: number[] = [];
  for (let i = 0; i < 240; i++) angles.push((i / 240) * Math.PI * 2 - Math.PI);
  // Rays just either side of every corner, so the shadow edges are exact.
  for (const s of near)
    for (const p of [s.a, s.b]) {
      const a = Math.atan2(p.y - o.y, p.x - o.x);
      angles.push(a - 1e-5, a + 1e-5);
    }
  angles.sort((a, b) => a - b);
  return angles.map((a) => {
    const [dx, dy] = [Math.cos(a), Math.sin(a)];
    const d = cast(o, dx, dy, near, radius);
    return { x: o.x + dx * d, y: o.y + dy * d };
  });
}

/** Whether nothing blocks the straight line from `a` to `b`. */
export function clearLine(a: Point, b: Point, segs: readonly Segment[]): boolean {
  const d = Math.hypot(b.x - a.x, b.y - a.y);
  if (d < 1e-9) return true;
  return cast(a, (b.x - a.x) / d, (b.y - a.y) / d, segs, d) >= d - 1e-6;
}
