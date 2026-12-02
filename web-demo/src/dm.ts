// The DM screen: the whole map, drag any token, open and close doors, light and snuff torches. The players' view is
// drawn here and sent as a picture to the player window, so no hidden monster or note ever reaches it (as in Terra, D-002).
import type { Point } from "../../src/core/homography.ts";
import { onFloor, PPI, Renderer, type World } from "./render.ts";
import { ICONS } from "./icons.ts";
import { setupCalibration, type CalMessage } from "./calibrate.ts";
import { CARRY_FEET, MAP, startTokens, type Carry, type Token } from "./scene.ts";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const renderer = new Renderer(MAP);
const view = $<HTMLCanvasElement>("map");
const playerFrame = Object.assign(document.createElement("canvas"), { width: renderer.w, height: renderer.h });
view.width = renderer.w;
view.height = renderer.h;

const fresh = (): World => ({
  map: MAP,
  doors: MAP.doors.map((d) => ({ ...d, a: { ...d.a }, b: { ...d.b }, open: false })),
  lit: MAP.lights.map(() => true),
  tokens: startTokens(),
  daylight: false,
  sightOn: true,
});
let world = fresh();
let selected: string | null = null;
let mode: "dm" | "players" = "dm";
let tool: "move" | "reveal" | "cover" = "move";
const BRUSH_IN = 1.5;
const opts = { showLight: true, showSight: false, showFog: true };
let hover: Point | null = null;
let popup: Window | null = null;
let last: ReturnType<Renderer["update"]> | null = null;

// ---- drawing, at most once per frame ----
let queued = false;
function redraw(): void {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => {
    queued = false;
    last = renderer.update(world);
    renderer.drawPlayer(playerFrame, world, last.seen);
    if (mode === "dm")
      renderer.drawDm(
        view,
        world,
        last.seen,
        { ...opts, selected, brush: tool !== "move" && hover ? { at: hover, r: BRUSH_IN, reveal: tool === "reveal" } : null },
        last.sights,
      );
    else view.getContext("2d")?.drawImage(playerFrame, 0, 0);
    sendFrame();
    calibration.refresh();
    renderPanel();
  });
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
    calibration.resend();
    redraw();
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
  redraw();
}

// ---- pointer: drag tokens, tap doors and lights ----
function toMap(e: PointerEvent): Point {
  const r = view.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / r.width) * (renderer.w / PPI), y: ((e.clientY - r.top) / r.height) * (renderer.h / PPI) };
}

function tokenAt(p: Point): Token | undefined {
  const visible = (t: Token) => mode === "dm" || t.side === "party" || (last?.seen.has(t.id) ?? false);
  return [...world.tokens].reverse().find((t) => visible(t) && Math.hypot(t.at.x - p.x, t.at.y - p.y) <= t.r);
}

let drag: { id: string; dx: number; dy: number; moved: boolean; start: Point; from: Point } | null = null;

let painting = false;
view.addEventListener("pointerdown", (e) => {
  const p = toMap(e);
  if (tool !== "move") {
    painting = true;
    view.setPointerCapture(e.pointerId);
    renderer.brush(p, BRUSH_IN, tool === "reveal");
    redraw();
    return;
  }
  const t = tokenAt(p);
  if (t) {
    selected = t.id;
    drag = { id: t.id, dx: t.at.x - p.x, dy: t.at.y - p.y, moved: false, start: p, from: t.at };
    view.setPointerCapture(e.pointerId);
    redraw();
    return;
  }
  if (mode !== "dm") return;
  // A door: tap near its middle.
  const door = world.doors.find((d) => Math.hypot((d.a.x + d.b.x) / 2 - p.x, (d.a.y + d.b.y) / 2 - p.y) < 0.75);
  if (door) {
    door.open = !door.open;
    redraw();
    return;
  }
  const li = MAP.lights.findIndex((l) => Math.hypot(l.at.x - p.x, l.at.y - p.y) < 0.5);
  if (li >= 0) {
    world.lit[li] = !world.lit[li];
    redraw();
    return;
  }
  selected = null;
  redraw();
});

view.addEventListener("pointermove", (e) => {
  if (tool !== "move") {
    hover = toMap(e);
    if (!painting) redraw();
  }
  if (painting) {
    renderer.brush(toMap(e), BRUSH_IN, tool === "reveal");
    redraw();
    return;
  }
  if (!drag) return;
  const p = toMap(e);
  const t = world.tokens.find((x) => x.id === drag?.id);
  if (!t) return;
  if (!drag.moved && Math.hypot(p.x - drag.start.x, p.y - drag.start.y) < 0.1) return;
  drag.moved = true;
  const maxX = renderer.w / PPI - t.r;
  const maxY = renderer.h / PPI - t.r;
  t.at = { x: Math.min(maxX, Math.max(t.r, p.x + drag.dx)), y: Math.min(maxY, Math.max(t.r, p.y + drag.dy)) };
  redraw();
});

const endDrag = () => {
  painting = false;
  if (!drag) return;
  const t = world.tokens.find((x) => x.id === drag?.id);
  // Drop onto the square, as minis sit on a grid (Large tokens cover 2 × 2 squares, so their centre sits on a corner).
  if (t && drag.moved) {
    const snap = (v: number) => (t.r >= 1 ? Math.round(v) : Math.floor(v) + 0.5);
    t.at = { x: snap(t.at.x), y: snap(t.at.y) };
    // Dropped into solid rock: back to where it was picked up.
    if (!onFloor(world, t)) {
      t.at = drag.from;
      toast("That's solid rock, so the token went back.");
    }
  }
  drag = null;
  redraw();
};
view.addEventListener("pointerup", endDrag);
view.addEventListener("pointercancel", endDrag);
view.addEventListener("pointerleave", () => {
  hover = null;
  redraw();
});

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
  const key = t ? `${t.id}|${t.carry}|${t.hidden}|${t.darkvisionFt}` : "";
  if (box.dataset.key === key) return;
  box.dataset.key = key;
  if (!t) {
    box.innerHTML = `<p class="hint">Select a token to change its light or hide it.</p>`;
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
      redraw();
    };
    $<HTMLSelectElement>("dv").onchange = (e) => {
      t.darkvisionFt = Number((e.target as HTMLSelectElement).value);
      redraw();
    };
  } else {
    box.innerHTML = `<h3>${t.name}</h3><label class="check"><input type="checkbox" id="hide" ${t.hidden ? "checked" : ""}> Hidden from players</label><p class="hint">Players see a monster only when one of the party has a clear line to it and it is in light or in their darkvision.</p>`;
    $<HTMLInputElement>("hide").onchange = (e) => {
      t.hidden = (e.target as HTMLInputElement).checked;
      redraw();
    };
  }
}

$("tokens").addEventListener("click", (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>("[data-id]");
  if (!b) return;
  selected = b.dataset.id ?? null;
  redraw();
});

// ---- toolbar ----
$("open-players").onclick = openPlayers;
$("mode-dm").onclick = () => setMode("dm");
$("mode-players").onclick = () => setMode("players");
const toggle = (id: string, get: () => boolean, set: (v: boolean) => void) => {
  const el = $<HTMLInputElement>(id);
  el.checked = get();
  el.onchange = () => {
    set(el.checked);
    redraw();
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
  renderer.resetFog();
  redraw();
  toast("Fog reset: everything you revealed is hidden again, and the players' memory is cleared.");
};
$("reset-all").onclick = () => {
  world = { ...fresh(), daylight: world.daylight, sightOn: world.sightOn };
  selected = null;
  renderer.resetFog();
  redraw();
};

function setTool(t: typeof tool): void {
  tool = t;
  for (const k of ["move", "reveal", "cover"] as const) $(`tool-${k}`).classList.toggle("on", k === t);
  view.classList.toggle("paint", t !== "move");
  if (t !== "move" && mode !== "dm") setMode("dm");
}
$("tool-move").onclick = () => setTool("move");
$("tool-reveal").onclick = () => setTool("reveal");
$("tool-cover").onclick = () => setTool("cover");

const calibration = setupCalibration({
  mapCanvas: () => playerFrame,
  mapPpi: PPI,
  onApply: (msg: CalMessage) => {
    if (popup && !popup.closed) popup.postMessage(msg, location.origin);
  },
});

let toastTimer = 0;
function toast(text: string): void {
  const el = $("toast");
  el.textContent = text;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el.classList.remove("show"), 5000);
}

window.addEventListener("beforeunload", () => popup?.close());
redraw();
