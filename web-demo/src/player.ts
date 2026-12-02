// The player window: it only ever receives finished pictures of what the party sees.
const view = document.getElementById("view") as HTMLCanvasElement;
const ctx = view.getContext("2d") as CanvasRenderingContext2D;
const wait = document.getElementById("wait") as HTMLElement;

import { warpCss, type CalMessage } from "./calibrate.ts";

let cal: CalMessage | null = null;
function place(): void {
  if (cal?.cal) {
    document.body.classList.add("warped");
    view.style.transform = warpCss(cal.cal, { width: window.innerWidth, height: window.innerHeight }, cal.ppi);
  } else {
    document.body.classList.remove("warped");
    view.style.transform = "";
  }
}
window.addEventListener("resize", place);

window.addEventListener("message", (e) => {
  if (e.origin !== location.origin) return;
  if ((e.data as { type?: string })?.type === "cal") {
    cal = e.data as CalMessage;
    place();
    return;
  }
  const d = e.data as { type?: string; bmp?: ImageBitmap };
  if (d?.type !== "frame" || !d.bmp) return;
  if (view.width !== d.bmp.width || view.height !== d.bmp.height) Object.assign(view, { width: d.bmp.width, height: d.bmp.height });
  ctx.drawImage(d.bmp, 0, 0);
  d.bmp.close();
  wait.hidden = true;
});

if (window.opener) (window.opener as Window).postMessage({ type: "ready" }, location.origin);
else wait.textContent = "Open this window from the DM screen (the “Open player window” button).";

document.getElementById("full")?.addEventListener("click", () => {
  if (document.fullscreenElement) void document.exitFullscreen();
  else void document.documentElement.requestFullscreen();
});
