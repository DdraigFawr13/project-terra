// The demo's one scene: a generated dungeon from Terra's own map generator, a party of four and some SRD 5.2 monsters.
import type { Point } from "../../src/core/homography.ts";
import { floorAt, generate, type GenMap } from "../../src/core/mapgen.ts";
import type { IconName } from "./icons.ts";

export type Carry = "none" | "torch" | "lantern";
/** Bright radius, then dim for as far again (SRD 5.2 Adventuring Gear: Torch 20 + 20 ft, Hooded Lantern 30 + 30 ft). */
export const CARRY_FEET: Record<Carry, { bright: number; dim: number }> = {
  none: { bright: 0, dim: 0 },
  torch: { bright: 20, dim: 20 },
  lantern: { bright: 30, dim: 30 },
};

export type Token = {
  id: string;
  name: string;
  label: string;
  side: "party" | "monster";
  color: string;
  /** Generic silhouette drawn on the token (game-icons.net, CC BY 3.0). */
  icon: IconName;
  /** Centre, in map inches (1 inch = one 5 ft square). */
  at: Point;
  /** Radius in inches: 0.5 for Medium, 1 for Large. */
  r: number;
  darkvisionFt: number;
  carry: Carry;
  /** Monsters only: the DM keeps it off the players' view even when it could be seen. */
  hidden: boolean;
};

export const SEED = 42;
export const MAP: GenMap = generate("dungeon", SEED);

const PARTY: Omit<Token, "at" | "side" | "hidden" | "r">[] = [
  { id: "p1", name: "Bryn (Human Fighter)", label: "B", icon: "fighter", color: "#2563eb", darkvisionFt: 0, carry: "torch" },
  { id: "p2", name: "Elowen (Elf Wizard)", label: "E", icon: "wizard", color: "#16a34a", darkvisionFt: 60, carry: "none" },
  { id: "p3", name: "Tova (Dwarf Cleric)", label: "T", icon: "cleric", color: "#ca8a04", darkvisionFt: 120, carry: "none" },
  { id: "p4", name: "Pip (Halfling Rogue)", label: "P", icon: "rogue", color: "#9333ea", darkvisionFt: 0, carry: "lantern" },
];

const MONSTERS: { name: string; label: string; r: number; icon: IconName }[] = [
  { name: "Ogre", icon: "ogre", label: "Og", r: 1 },
  { name: "Skeleton", icon: "skeleton", label: "S1", r: 0.5 },
  { name: "Skeleton", icon: "skeleton", label: "S2", r: 0.5 },
  { name: "Skeleton", icon: "skeleton", label: "S3", r: 0.5 },
  { name: "Zombie", icon: "zombie", label: "Z1", r: 0.5 },
  { name: "Zombie", icon: "zombie", label: "Z2", r: 0.5 },
  { name: "Giant Spider", icon: "spider", label: "GS", r: 1 },
];

const centre = (outline: readonly Point[]): Point => ({
  x: outline.reduce((s, p) => s + p.x, 0) / outline.length,
  y: outline.reduce((s, p) => s + p.y, 0) / outline.length,
});

/** Square centres in a room that are floor and clear of objects and of tokens already placed. */
function spots(m: GenMap, outline: readonly Point[], taken: Token[], r: number): Point[] {
  const xs = outline.map((p) => p.x);
  const ys = outline.map((p) => p.y);
  const out: Point[] = [];
  const c = centre(outline);
  for (let y = Math.min(...ys) + r; y <= Math.max(...ys) - r; y += 1)
    for (let x = Math.min(...xs) + r; x <= Math.max(...xs) - r; x += 1) {
      const p = { x, y };
      if (!floorAt(m.ground, p)) continue;
      if (m.things.some((t) => Math.hypot(t.at.x - x, t.at.y - y) < t.r + r + 0.1)) continue;
      if (taken.some((t) => Math.hypot(t.at.x - x, t.at.y - y) < t.r + r)) continue;
      out.push(p);
    }
  return out.sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y));
}

export function startTokens(m: GenMap = MAP): Token[] {
  const rooms = m.areas.filter((a) => a.kind === "room");
  // The party starts in the room nearest the left edge; monsters fill the rooms farthest from it.
  const byX = [...rooms].sort((a, b) => centre(a.outline).x - centre(b.outline).x);
  const start = byX[0];
  const tokens: Token[] = [];
  if (!start) return tokens;
  for (const p of PARTY) {
    const at = spots(m, start.outline, tokens, 0.5)[0] ?? centre(start.outline);
    tokens.push({ ...p, at, side: "party", r: 0.5, hidden: false });
  }
  const s = centre(start.outline);
  const lairs = byX.slice(1).sort((a, b) => {
    const da = Math.hypot(centre(a.outline).x - s.x, centre(a.outline).y - s.y);
    const db = Math.hypot(centre(b.outline).x - s.x, centre(b.outline).y - s.y);
    return db - da;
  });
  MONSTERS.forEach((mon, i) => {
    const room = lairs[i % Math.max(1, Math.min(4, lairs.length))];
    if (!room) return;
    const at = spots(m, room.outline, tokens, mon.r)[0];
    if (!at) return;
    tokens.push({
      id: `m${i + 1}`,
      name: mon.name,
      label: mon.label,
      icon: mon.icon,
      side: "monster",
      color: "#dc2626",
      at,
      r: mon.r,
      darkvisionFt: 60,
      carry: "none",
      hidden: false,
    });
  });
  return tokens;
}
