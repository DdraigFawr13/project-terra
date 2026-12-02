// The player window: what the players would see. It only ever receives finished pictures of what the party sees
// (D-002). It opens on calibration of the 3D table, then shows the game projected on that table; a toggle shows the
// projector's own output instead.
import { createTableScene, PROJECTOR_PX, warpCss } from "./calibrate.ts";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const scene = createTableScene($("scene"));
const flat = $("flat");
const flatFrame = $("flat-frame");
const flatCanvas = $<HTMLCanvasElement>("flat-canvas");
const card = $("cal-card");
const status = $("cal-status");
const wait = $("wait");

/** The players' picture of the map: 40 pixels per inch (web-demo/src/render.ts PPI). */
const PPI = 40;
const picture = document.createElement("canvas");
let havePicture = false;
let calibrating = true;
let view: "table" | "plain" | "proj" = "table";

function show(): void {
  scene.setCalibrating(calibrating);
  card.hidden = !calibrating;
  wait.hidden = calibrating || havePicture;
  if (calibrating || !havePicture) scene.showGrid();
  else scene.setPicture(picture, PPI);
  $("scene").hidden = view !== "table";
  flat.hidden = view !== "proj";
  $("plain").hidden = view !== "plain";
  $("v-plain").classList.toggle("on", view === "plain");
  $("v-table").classList.toggle("on", view === "table");
  $("v-proj").classList.toggle("on", view === "proj");
  $("p-view").hidden = view !== "table";
  drawFlat();
  drawPlain();
}

/** The players' picture as it is, fitted to the window (the canvas keeps the picture's own pixels; CSS fits it). */
function drawPlain(): void {
  if (view !== "plain" || !havePicture) return;
  const c = $<HTMLCanvasElement>("plain-canvas");
  if (c.width !== picture.width || c.height !== picture.height) Object.assign(c, { width: picture.width, height: picture.height });
  (c.getContext("2d") as CanvasRenderingContext2D).drawImage(picture, 0, 0);
}

/** The projector's output: its 1280 × 720 frame, scaled to fit the window, the picture warped inside it. */
function drawFlat(): void {
  if (view !== "proj") return;
  const s = Math.min(window.innerWidth / PROJECTOR_PX.width, window.innerHeight / PROJECTOR_PX.height);
  flatFrame.style.transform = `translate(${(window.innerWidth - PROJECTOR_PX.width * s) / 2}px, ${(window.innerHeight - PROJECTOR_PX.height * s) / 2}px) scale(${s})`;
  if (!havePicture || calibrating) {
    flatCanvas.style.transform = "";
    Object.assign(flatCanvas, { width: 1, height: 1 });
    return;
  }
  if (flatCanvas.width !== picture.width) Object.assign(flatCanvas, { width: picture.width, height: picture.height });
  (flatCanvas.getContext("2d") as CanvasRenderingContext2D).drawImage(picture, 0, 0);
  flatCanvas.style.transform = warpCss(scene.calibration(), PROJECTOR_PX, PPI);
}

scene.onChange((ok, offIn) => {
  status.textContent = ok ? "✓ Lined up: every square is 1 inch on the table" : `Corners off the tape by up to ${offIn.toFixed(1)} in`;
  status.classList.toggle("ok", ok);
  $("c-done").textContent = ok ? "Done ✓" : "Done anyway";
});

window.addEventListener("message", (e) => {
  if (e.origin !== location.origin) return;
  const d = e.data as { type?: string; bmp?: ImageBitmap };
  if (d?.type === "calibrate") {
    calibrating = true;
    view = "table";
    show();
    return;
  }
  if (d?.type !== "frame" || !d.bmp) return;
  if (picture.width !== d.bmp.width || picture.height !== d.bmp.height)
    Object.assign(picture, { width: d.bmp.width, height: d.bmp.height });
  (picture.getContext("2d") as CanvasRenderingContext2D).drawImage(d.bmp, 0, 0);
  d.bmp.close();
  const first = !havePicture;
  havePicture = true;
  if (first) show();
  else if (!calibrating) {
    if (view === "table") scene.setPicture(picture, PPI);
    else if (view === "plain") drawPlain();
    else drawFlat();
  }
});

$("c-snap").onclick = () => scene.snap();
$("c-move").onclick = () => scene.moveProjector();
$("c-done").onclick = () => {
  calibrating = false;
  show();
};
$("p-recal").onclick = () => {
  calibrating = true;
  view = "table";
  show();
};
$("v-table").onclick = () => {
  view = "table";
  show();
  scene.redraw();
};
$("v-plain").onclick = () => {
  view = "plain";
  show();
};
$("v-proj").onclick = () => {
  view = "proj";
  show();
};
$("p-view").onclick = () => scene.resetView();
$("p-full").onclick = () => {
  if (document.fullscreenElement) void document.exitFullscreen();
  else void document.documentElement.requestFullscreen();
};
window.addEventListener("resize", drawFlat);

if (window.opener) (window.opener as Window).postMessage({ type: "ready" }, location.origin);
else wait.textContent = "Open this window from the DM screen (the “Open player window” button).";
show();
