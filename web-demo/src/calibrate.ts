// The calibration demo: Terra's corner-pin warp (src/core/calibration.ts, D-004) on a pretend table. Yellow tape marks
// a 24 × 16 inch rectangle where a crooked projector happens to land it; the DM drags four corners onto the tape, and
// the projected image is warped so each square is 1 inch on the table.
import { moveCorner, tableToScreen, type Calibration } from "../../src/core/calibration.ts";
import { cssMatrix3d, multiply, type Matrix, type Point, type Quad } from "../../src/core/homography.ts";

export const TAPE_IN = { width: 24, height: 16 };
/** Where the taped rectangle sits on the map, in inches: the map's top-left corner is at (-6, -4) in tape inches. */
export const MAP_OFFSET_IN = { x: -6, y: -4 };

export type CalMessage = { type: "cal"; cal: Calibration | null; ppi: number };

/** The CSS transform that draws a canvas of the map (at `ppi` pixels per inch) onto a surface with this calibration. */
export function warpCss(cal: Calibration, surface: { width: number; height: number }, ppi: number): string {
  const layerToTable: Matrix = [1 / ppi, 0, MAP_OFFSET_IN.x, 0, 1 / ppi, MAP_OFFSET_IN.y, 0, 0, 1];
  const m = multiply(tableToScreen(cal, { ...surface, scale: 1 }), layerToTable);
  return `matrix3d(${cssMatrix3d(m).join(",")})`;
}

const square = (): Calibration => ({
  widthIn: TAPE_IN.width,
  heightIn: TAPE_IN.height,
  corners: [
    { x: 0.3, y: 0.28 },
    { x: 0.7, y: 0.28 },
    { x: 0.7, y: 0.72 },
    { x: 0.3, y: 0.72 },
  ],
});

/** A tape outline as a crooked projector would see it: off centre, keystoned and turned a little. */
function crookedTape(prev?: Quad): Quad {
  for (;;) {
    const j = (s: number) => (Math.random() - 0.5) * s;
    const cx = 0.5 + j(0.12);
    const cy = 0.5 + j(0.1);
    const w = 0.45 + j(0.08);
    const h = 0.3 + j(0.06);
    const key = j(0.12);
    const turn = j(0.25);
    const raw: Point[] = [
      { x: -w - key, y: -h },
      { x: w + key, y: -h },
      { x: w - key, y: h },
      { x: -w + key, y: h },
    ];
    const q = raw.map((p) => ({
      x: cx + (p.x * Math.cos(turn) - p.y * Math.sin(turn)) * (9 / 16) + j(0.03),
      y: cy + (p.x * Math.sin(turn) + p.y * Math.cos(turn)) + j(0.03),
    })) as Quad;
    if (q.every((p) => p.x > 0.06 && p.x < 0.94 && p.y > 0.06 && p.y < 0.94) && q !== prev) return q;
  }
}

export function setupCalibration(opts: { mapCanvas: () => HTMLCanvasElement; mapPpi: number; onApply: (msg: CalMessage) => void }): {
  refresh: () => void;
  resend: () => void;
} {
  const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
  const dialog = $<HTMLDialogElement>("cal");
  const frame = $("projector");
  const tapeSvg = $("tape") as unknown as SVGSVGElement;
  const warp = $<HTMLCanvasElement>("warp");
  const handles = [...frame.querySelectorAll<HTMLElement>(".handle")];
  const status = $("cal-status");
  const apply = $<HTMLInputElement>("cal-apply");
  let cal = square();
  let tape = crookedTape();
  let content: "grid" | "map" = "grid";

  // The test grid: 1 inch squares over the whole map area, 5 inch lines bolder, the tape rectangle outlined.
  const GRID_PPI = 16;
  const grid = document.createElement("canvas");
  const mapIn = { w: 36, h: 24 };
  grid.width = mapIn.w * GRID_PPI;
  grid.height = mapIn.h * GRID_PPI;
  {
    const c = grid.getContext("2d") as CanvasRenderingContext2D;
    c.fillStyle = "#0b1020";
    c.fillRect(0, 0, grid.width, grid.height);
    for (let i = 0; i <= mapIn.w; i++) {
      c.strokeStyle = i % 5 === 1 ? "#60a5fa" : "#334155";
      c.lineWidth = i % 5 === 1 ? 2 : 1;
      c.beginPath();
      c.moveTo(i * GRID_PPI, 0);
      c.lineTo(i * GRID_PPI, grid.height);
      c.stroke();
    }
    for (let i = 0; i <= mapIn.h; i++) {
      c.strokeStyle = i % 5 === 1 ? "#60a5fa" : "#334155";
      c.lineWidth = i % 5 === 1 ? 2 : 1;
      c.beginPath();
      c.moveTo(0, i * GRID_PPI);
      c.lineTo(grid.width, i * GRID_PPI);
      c.stroke();
    }
    c.strokeStyle = "#f8fafc";
    c.lineWidth = 3;
    c.strokeRect(-MAP_OFFSET_IN.x * GRID_PPI, -MAP_OFFSET_IN.y * GRID_PPI, TAPE_IN.width * GRID_PPI, TAPE_IN.height * GRID_PPI);
    c.fillStyle = "#f8fafc";
    c.font = `700 ${GRID_PPI * 1.4}px system-ui, sans-serif`;
    c.textAlign = "center";
    c.fillText("▲ TOP", (mapIn.w / 2) * GRID_PPI, (-MAP_OFFSET_IN.y + 2) * GRID_PPI);
    c.font = `${GRID_PPI * 0.9}px system-ui, sans-serif`;
    c.fillText("each square = 1 inch on the table", (mapIn.w / 2) * GRID_PPI, (-MAP_OFFSET_IN.y + TAPE_IN.height - 1) * GRID_PPI);
    c.beginPath();
    c.arc((mapIn.w / 2) * GRID_PPI, (mapIn.h / 2) * GRID_PPI, 3 * GRID_PPI, 0, Math.PI * 2);
    c.stroke();
  }

  const size = () => ({ width: frame.clientWidth, height: frame.clientHeight });
  const px = (p: Point) => ({ x: p.x * size().width, y: p.y * size().height });
  const off = () => cal.corners.map((p, i) => Math.hypot(px(p).x - px(tape[i] as Point).x, px(p).y - px(tape[i] as Point).y));

  function draw(): void {
    const s = size();
    if (!s.width) return;
    const src = content === "grid" ? grid : opts.mapCanvas();
    const ppi = content === "grid" ? GRID_PPI : opts.mapPpi;
    if (warp.width !== src.width || warp.height !== src.height) Object.assign(warp, { width: src.width, height: src.height });
    (warp.getContext("2d") as CanvasRenderingContext2D).drawImage(src, 0, 0);
    warp.style.transform = warpCss(cal, s, ppi);
    tapeSvg.setAttribute("viewBox", `0 0 ${s.width} ${s.height}`);
    const pts = tape.map(px);
    tapeSvg.innerHTML = `<polygon points="${pts.map((p) => `${p.x},${p.y}`).join(" ")}" fill="none" stroke="#facc15" stroke-width="7" stroke-linejoin="miter" opacity="0.85"/>`;
    const d = off();
    handles.forEach((h, i) => {
      const p = px(cal.corners[i] as Point);
      h.style.left = `${p.x}px`;
      h.style.top = `${p.y}px`;
      h.classList.toggle("ok", (d[i] as number) < 8);
    });
    const ok = d.every((v) => v < 8);
    status.textContent = ok
      ? "Lined up: every square is now 1 inch on the table."
      : `Corners off the tape by up to ${Math.round(Math.max(...d))} px`;
    status.classList.toggle("ok", ok);
  }

  function send(): void {
    opts.onApply({ type: "cal", cal: apply.checked ? cal : null, ppi: opts.mapPpi });
  }

  handles.forEach((h, i) => {
    h.addEventListener("pointerdown", (e) => {
      h.setPointerCapture(e.pointerId);
      const move = (ev: PointerEvent) => {
        const r = frame.getBoundingClientRect();
        cal = moveCorner(cal, i, { x: (ev.clientX - r.left) / r.width, y: (ev.clientY - r.top) / r.height });
        draw();
        send();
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

  const setContent = (c: "grid" | "map") => {
    content = c;
    $("cal-grid").classList.toggle("on", c === "grid");
    $("cal-map").classList.toggle("on", c === "map");
    draw();
  };
  $("cal-grid").onclick = () => setContent("grid");
  $("cal-map").onclick = () => setContent("map");
  $("cal-crooked").onclick = () => {
    tape = crookedTape(tape);
    draw();
  };
  $("cal-snap").onclick = () => {
    const start = cal.corners.map((p) => ({ ...p }));
    const t0 = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / 500);
      const e = 1 - (1 - k) ** 3;
      cal = {
        ...cal,
        corners: start.map((p, i) => ({ x: p.x + ((tape[i] as Point).x - p.x) * e, y: p.y + ((tape[i] as Point).y - p.y) * e })) as Quad,
      };
      draw();
      send();
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  apply.onchange = send;
  $("open-cal").onclick = () => {
    dialog.showModal();
    requestAnimationFrame(draw);
  };
  $("cal-close").onclick = () => dialog.close();
  window.addEventListener("resize", () => dialog.open && draw());
  return {
    refresh: () => {
      if (dialog.open && content === "map") draw();
    },
    resend: send,
  };
}
