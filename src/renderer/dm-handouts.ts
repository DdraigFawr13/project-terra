// Handouts (D-050): pictures the DM adds to a scene at prep, from the scene's ⋯ menu, and shows on the table with one
// tap from the Explore tab, where a Handouts section appears once some scene has one. While one shows, the Showing bar
// over the bottom of the table thumbnail has Flip, Turn and Close on every tab. Names are DM-only; the table gets only
// the shown picture's id (D-002). No file picker during play.
import { listedScenes, MAX_HANDOUT_NAME, MAX_HANDOUTS, sceneTitle, type Command, type Scene, type TableState } from "../core/table.ts";
import type { DmApi } from "../main/dm-preload.ts";
import { button, el } from "./dom.ts";
import { popover } from "./popover.ts";

/** Remove takes a hold this long (D-050), as Uncover all does (D-046). */
const HOLD_MS = 500;
const REFUSED = "That picture couldn't be used: pick a PNG, JPEG or WebP under 32 MB.";
const PREP_HINT = "Only you see these names. Show one from the Explore tab; hold the bin to remove one.";

/** A file's name without its extension, as a handout's first name. */
const baseName = (file: string) => file.replace(/\.[^.]*$/, "");

/** Act on a hold of HOLD_MS; a plain tap only says so. Enter or Space on the focused button acts at once. */
function holdToAct(b: HTMLButtonElement, act: () => void): void {
  let timer = 0;
  let held = false;
  const stop = () => {
    window.clearTimeout(timer);
    b.classList.remove("holding");
  };
  b.addEventListener("pointerdown", (e) => {
    if (b.disabled || e.button !== 0) return;
    held = false;
    b.classList.add("holding");
    timer = window.setTimeout(() => {
      held = true;
      stop();
      act();
    }, HOLD_MS);
  });
  for (const ev of ["pointerup", "pointerleave", "pointercancel"]) b.addEventListener(ev, stop);
  b.addEventListener("contextmenu", (e) => e.preventDefault());
  b.addEventListener("click", (e) => {
    stop();
    if (held) return;
    if (e.detail === 0) return act();
    b.title = "Hold to remove";
    b.classList.add("hold-hint");
    window.setTimeout(() => b.classList.remove("hold-hint"), 1500);
  });
}

export function initHandouts(terra: DmApi): { section: HTMLElement; prep: (scene: Scene, from: HTMLElement) => void } {
  let state: TableState | null = null;
  const run = (c: Command) => void terra.apply(c);

  // ---- The Explore tab's Handouts section ----
  const rows = el("ol", { class: "entries", "aria-label": "Handouts in this scene" });
  const others = button("Other scenes…", { id: "handoutOthers" }, () => otherScenes());
  const section = el(
    "section",
    { id: "handoutsPanel", class: "side-sec", "aria-labelledby": "handouts-heading", hidden: true },
    el("h3", { id: "handouts-heading" }, "Handouts"),
    rows,
    others,
  );
  const show = (scene: string, id: string) => run({ type: "showHandout", scene, id });

  function otherScenes(): void {
    const s = state;
    if (!s) return;
    const r = others.getBoundingClientRect();
    const body = el("div", { class: "pop-body scene-pick" });
    const pop = popover({ x: r.left - 300, y: r.top }, [
      el("header", { class: "pop-head" }, el("b", {}, "Handouts in other scenes")),
      body,
    ]);
    for (const scene of listedScenes(s).filter((sc) => sc.id !== s.scene && sc.handouts.length)) {
      body.append(
        el("p", { class: "hint" }, sceneTitle(s, scene)),
        ...scene.handouts.map((h) =>
          button(h.name, { class: "scene-choice", "data-id": h.id }, () => {
            show(scene.id, h.id);
            pop.close();
          }),
        ),
      );
    }
  }

  // ---- The Showing bar, over the bottom of the table thumbnail ----
  const barName = el("span", { class: "handout-name" });
  const barNote = el("small", {});
  const bar = el(
    "div",
    { id: "handoutBar", class: "handout-bar", hidden: true },
    el("b", {}, barNote, barName),
    button("Flip", { id: "handoutFlip", title: "Turn it half round, to face the other long side" }, () =>
      run({ type: "turnHandout", turn: ((state?.handoutTurn ?? 0) + 2) % 4 }),
    ),
    button("Turn", { id: "handoutTurn", title: "Turn it a quarter, clockwise" }, () =>
      run({ type: "turnHandout", turn: ((state?.handoutTurn ?? 0) + 1) % 4 }),
    ),
    button("Close", { id: "handoutClose" }, () => run({ type: "closeHandout" })),
  );
  // A press on the bar mustn't hold the thumbnail big.
  bar.addEventListener("pointerdown", (e) => e.stopPropagation());
  document.getElementById("preview")!.append(bar);
  /** Pictures the DM window couldn't load, so the bar can say so. */
  const missing = new Set<string>();
  const checked = new Set<string>();
  function check(picture: string): void {
    if (checked.has(picture)) return;
    checked.add(picture);
    const img = new Image();
    img.onerror = () => {
      missing.add(picture);
      if (state) render(state);
    };
    img.src = `terra-curtain://${picture}/`;
  }

  // ---- Prep, from a scene's ⋯ menu ----
  let prepOpen: { scene: string; draw: (s: TableState) => void } | null = null;

  function prep(scene: Scene, from: HTMLElement): void {
    const list = el("ol", { id: "handoutList", class: "entries handout-list", "aria-label": "Handouts" });
    const file = el("input", { id: "handoutFile", type: "file", accept: "image/png,image/jpeg,image/webp", hidden: true });
    const add = button("Add handout…", { id: "handoutAdd" }, () => file.click(), "plus");
    const hint = el("p", { class: "hint", role: "status" });
    const title = el("b", {});
    let saving = false;
    let refused = false;
    function draw(s: TableState): void {
      const sc = s.scenes.find((x) => x.id === scene.id);
      if (!sc || sc.removed) return pop.close();
      title.textContent = `Handouts for ${sceneTitle(s, sc)}`;
      const full = sc.handouts.length >= MAX_HANDOUTS;
      add.disabled = saving || full;
      hint.classList.toggle("alert", refused || full);
      hint.textContent = refused
        ? REFUSED
        : full
          ? `${MAX_HANDOUTS} handouts at most`
          : sc.handouts.length
            ? PREP_HINT
            : "None yet. Add a letter, a note or an item's picture: PNG, JPEG or WebP.";
      // Not while a name is being typed: a state echo would take the box away.
      if (list.querySelector("input")) return;
      list.replaceChildren(
        ...sc.handouts.map((h) => {
          const name = el("span", { class: "who" }, el("span", { class: "scene-name" }, h.name));
          const rename = button(
            "",
            { class: "icon handout-rename", "aria-label": `Rename ${h.name}` },
            () => {
              const input = el("input", { type: "text", maxlength: String(MAX_HANDOUT_NAME), "aria-label": "Handout name" });
              input.value = h.name;
              const form = el("form", { class: "who handout-name-form" }, input);
              const save = () => {
                if (!form.isConnected) return;
                form.remove();
                run({ type: "renameHandout", scene: sc.id, id: h.id, name: input.value });
                if (state) draw(state);
              };
              form.addEventListener("submit", (e) => {
                e.preventDefault();
                save();
              });
              input.addEventListener("blur", save);
              name.replaceWith(form);
              input.focus();
              input.select();
            },
            "edit",
          );
          const remove = button("", { class: "icon handout-remove", "aria-label": `Remove ${h.name} (hold)` }, () => {}, "trash");
          holdToAct(remove, () => run({ type: "removeHandout", scene: sc.id, id: h.id }));
          return el("li", { class: "entry", "data-id": h.id }, name, rename, remove);
        }),
      );
    }
    file.addEventListener("change", async () => {
      const f = file.files?.[0];
      file.value = "";
      if (!f) return;
      saving = true;
      refused = false;
      if (state) draw(state);
      try {
        const picture = await terra.savePicture(new Uint8Array(await f.arrayBuffer()));
        run({ type: "addHandout", scene: scene.id, name: baseName(f.name), picture });
      } catch {
        refused = true;
      }
      saving = false;
      if (state) draw(state);
    });
    const r = from.getBoundingClientRect();
    const pop = popover(
      { x: r.left - 300, y: r.top + r.height / 2 },
      [el("header", { class: "pop-head" }, title), el("div", { class: "pop-body scene-actions" }, list, add, file, hint)],
      () => {
        if (prepOpen?.draw === draw) prepOpen = null;
      },
    );
    prepOpen = { scene: scene.id, draw };
    if (state) draw(state);
  }

  function render(s: TableState): void {
    state = s;
    const listed = listedScenes(s);
    const here = s.scenes.find((sc) => sc.id === s.scene)!;
    section.hidden = !listed.some((sc) => sc.handouts.length);
    rows.hidden = here.handouts.length === 0;
    others.hidden = !listed.some((sc) => sc.id !== s.scene && sc.handouts.length);
    rows.replaceChildren(
      ...here.handouts.map((h) => {
        const shown = s.handout?.scene === here.id && s.handout.id === h.id;
        const b = button("", { class: "who", "aria-current": shown ? "true" : undefined }, () => show(here.id, h.id));
        b.append(el("span", { class: "scene-name" }, h.name));
        if (shown) b.append(el("small", {}, "On the table"));
        return el("li", { class: shown ? "entry handout-row shown" : "entry handout-row", "data-id": h.id }, b);
      }),
    );
    const shownScene = s.handout && s.scenes.find((sc) => sc.id === s.handout!.scene);
    const shown = shownScene?.handouts.find((h) => h.id === s.handout!.id);
    bar.hidden = !shown;
    if (shown) {
      check(shown.picture);
      barName.textContent = shown.name;
      const note = s.curtain && !s.cover ? "Hidden by the curtain" : missing.has(shown.picture) ? "Picture missing" : "";
      barNote.textContent = note || "On the table";
      barNote.classList.toggle("alert", !!note);
    }
    prepOpen?.draw(s);
  }

  terra.onState(render);
  void terra.getState().then(render);
  return { section, prep };
}
