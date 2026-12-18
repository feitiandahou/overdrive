import { places } from "../../../packages/map-data";
import type { State } from "../../../packages/protocol";
import { type Pen, lift, squash } from "./base";
import { lettering } from "./lettering";
import { Stack, density } from "./solid";

const navy = 0x151f39,
  steel = 0x596f83;
export function board(m: Stack) {
  for (const x of [-50, 50]) {
    m.box(x - 7, -8, 0, 15, 17, 4, steel);
    m.box(x - 4, -4, 4, 9, 9, 36, navy);
    m.box(x - 4, -4, 8, 3, 9, 28, steel);
    for (const s of [-1, 1]) m.rod(x, 0, 16, x + s * 18, 0, 36, steel, 3);
  }
  m.box(-77, -6, 34, 155, 13, 73, navy);
  m.box(-77, -6, 107, 155, 13, 2, steel);
  for (const s of [-1, 1]) {
    m.box(-74, s * 7, 38, 149, 1, 66, 0x213853);
    m.box(-73, s * 8, 102, 147, 1, 2, 0x40efd0);
    m.box(-73, s * 8, 84, 147, 1, 18, 0x286773);
    for (let j = 0; j < 4; j++) m.box(77 * s, -5, 62 + j * 5, 1, 11, 2, steel);
  }
}

// Only the LED content changes each second. Both faces use a left-to-right
// baseline in screen space, including the north face viewed from behind.
export function broadcast(
  c: Pen,
  a: number,
  tick: number,
  feature?: State["feature"],
) {
  const C = Math.cos(a),
    S = Math.sin(a),
    side = Math.sign(C);
  if (Math.abs(C) < 0.02) return;
  const show = feature && feature.closes > tick ? feature : undefined;
  const white = "#fff9de",
    gold = "#ffdd81",
    aqua = "#54f2c5";
  c.save();
  c.scale(1 / density, 1 / density);
  c.transform(
    Math.abs(C),
    side * S * squash,
    0,
    1,
    -8 * side * S,
    8 * Math.abs(C) * squash - 70 * lift,
  );
  if (show) {
    const seconds = Math.ceil((show.closes - tick) / 60);
    lettering(c, "FM 98.6", -38, -17, 68, 15, white);
    lettering(c, "+" + show.bonus + " CR", 37, -17, 68, 15, gold);
    lettering(
      c,
      places[show.start].name + " > " + places[show.end].name,
      0,
      0,
      143,
      17,
      white,
    );
    for (let i = 0; i < 8; i++) {
      c.fillStyle = i < show.count ? aqua : "#425878";
      c.fillRect(-67 + i * 7, 13, 5, 8);
    }
    lettering(c, show.count + "/8", 8, 17, 34, 15, aqua);
    lettering(
      c,
      seconds + "s",
      47,
      17,
      45,
      15,
      seconds <= 10 ? "#ff956b" : gold,
    );
  } else {
    lettering(c, "STAR FM   /   98.6", 0, -17, 140, 15, white);
    lettering(c, "星港电台", 0, 2, 106, 18, gold);
    c.fillStyle = aqua;
    for (let i = -13; i <= 13; i++) {
      const h = 3 + Math.round(7 * Math.abs(Math.sin(7 * i)));
      c.fillRect(i * 5 - 1, 22 - h, 3, h);
    }
  }
  c.restore();
}
