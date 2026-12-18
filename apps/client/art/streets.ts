import type { Obj } from "../../../packages/map-data";
import { lift, squash, type Pen } from "./base";
import { pool } from "./lighting";
import { lettering } from "./lettering";
import { density, Stack, drawStack } from "./solid";

const navy = 0x18223d,
  steel = 0x647595,
  cream = 0xffe9c2,
  red = 0xf45741,
  mint = 0x6af0d1;

export function rail(m: Stack) {
  m.box(-26, -1, 0, 3, 3, 14, navy);
  m.box(-27, -2, 0, 5, 5, 2, steel);
  m.box(-26, -1, 14, 3, 3, 1, 0xffc165);
  for (const z of [5, 12]) {
    m.box(-26, -1, z, 53, 2, 2, navy);
    m.box(-26, -1, z + 2, 53, 2, 1, z === 12 ? 0x9cb8b5 : 0x405265);
  }
}

export function buoy(m: Stack) {
  for (let z = 0; z < 7; z++)
    m.ring(z, z < 2 ? 8 : 7 - z * 0.34, z < 2 ? navy : red);
  for (let z = 7; z < 21; z++) m.ring(z, 2.5, z > 11 && z < 16 ? red : cream);
  m.ring(21, 4, navy);
  m.box(-1, -1, 22, 3, 3, 3, 0xff764b);
  m.rod(-4, 0, 21, -4, 0, 26, steel);
  m.rod(-4, 0, 26, 3, 0, 26, steel);
  m.rod(3, 0, 26, 3, 0, 21, steel);
}

const paints = [0xd84d3f, 0x3783a2, 0xe0963e, 0x3b9c89, 0xc84658];
export function boat(m: Stack, n: number) {
  const paint = paints[n];
  // Flared hull, cut transom and raised, tapered bow.
  for (let x = -51; x <= 53; x++) {
    const tip = Math.max(0, (x - 24) / 30);
    const beam = 18 - 15 * tip * tip - Math.max(0, -x - 42) * 0.27;
    const edge = 14 + Math.round(tip * tip * 5);
    for (let z = 0; z <= edge; z++) {
      const width = Math.max(
        1,
        Math.round(beam * (0.77 + 0.23 * Math.min(1, z / 11))),
      );
      const color = z < 4 ? navy : z < 9 ? paint : z < 12 ? cream : navy;
      for (const side of [-1, 1])
        m.dot(x, width * side, z, color, side < 0 ? -8 : -28);
      if (z === 12 || z === edge) {
        for (let y = -width; y <= width; y++) {
          const rim = Math.abs(y) > width - 2;
          if (rim || z === 12)
            m.dot(x, y, z, rim ? cream : y % 5 === 0 ? 0x996a51 : 0xce9363);
        }
      }
    }
  }
  m.box(-51, -15, 1, 2, 31, 13, navy);
  m.box(-52, -15, 11, 3, 31, 3, cream);
  // Wheelhouse, glazed windows, hatch and rub rails on both sides.
  m.box(-14, -11, 12, 31, 23, 20, 0xc4d5cb);
  for (const s of [-1, 1]) {
    for (let x = -12; x < 14; x += 7) {
      m.box(x, s * 12, 20, 6, 1, 10, navy);
      m.box(x + 1, s * 12, 22, 4, 1, 7, 0xffbd64);
      m.box(x + 1, s * 12, 27, 4, 1, 2, 0x7dbab5);
    }
    for (const x of [-35, -9, 15]) {
      const y = 19 * s;
      m.rod(x, y, 15, x, y, 7, steel);
      for (let k = 0; k < 32; k++) {
        const a = (k * Math.PI) / 16;
        m.dot(x + 4 * Math.cos(a), y, 9 + 4 * Math.sin(a), navy);
        m.dot(x + 3 * Math.cos(a), y, 9 + 3 * Math.sin(a), navy);
      }
    }
    for (let j = 0; j < 3; j++)
      m.box(s * 16 + 1, -9 + j * 7, 21, 1, 5, 9, navy);
    for (let k = 0; k < 4; k++)
      m.rod(24 + k * 7, 16 * s, 13, 24 + k * 7, 16 * s, 18, steel);
    m.rod(24, 16 * s, 18, 45, 16 * s, 18, cream);
    m.rod(45, 16 * s, 18, 53, 0, 20, cream);
  }
  m.box(-16, -13, 32, 35, 27, 3, navy);
  m.box(-16, -13, 35, 35, 27, 2, paint);
  m.box(6, -6, 37, 9, 13, 2, cream);
  for (const y of [-9, 1]) {
    m.box(-44, y, 12, 14, 9, 7, 0x81523f);
    m.box(-44, y, 19, 14, 9, 1, 0xe1a359);
    for (let d = 1; d <= 11; d += 5) m.box(-44 + d, y, 20, 1, 9, 1, 0x663931);
  }
  m.rod(-4, 0, 55, 42, 0, 15, steel);
  m.box(-5, -1, 36, 3, 3, 24, navy);
  m.box(-5, -8, 52, 2, 17, 1, cream);
  m.box(-6, -2, 60, 5, 5, 3, red);
  m.rod(-4, 0, 57, -16, 0, 55, red, 4);
  m.ring(14, 6, navy, 0, 32);
  m.ring(15, 5, cream, 3, 32);
}

// The reflection is on the water plane. Only the solid and its two lights bob.
export function afloat(
  c: Pen,
  o: Obj,
  view: HTMLCanvasElement,
  a: number,
  night: number,
  t: number,
) {
  const big = o.type === "boat",
    C = Math.cos(a),
    S = Math.sin(a);
  const flick = 0.6 + 0.4 * Math.sin(t * 3 + o.x);
  const x = big ? (-4 * C) / density : 0,
    y = big ? (-4 * S * squash) / density : 0;
  c.save();
  c.fillStyle = "#09233c8c";
  c.beginPath();
  c.ellipse(0, 0.12, big ? 4.2 : 0.7, big ? 1.35 : 0.44, a, 0, 2 * Math.PI);
  c.fill();
  for (let i = 0; i < 22; i++) {
    const k = Math.sin(t * 2 + i * 35 + o.n);
    const u = big ? k * 4.1 : k * 0.64,
      v = (i % 2 ? 1 : -1) * (big ? 1.38 : 0.52);
    c.fillStyle = i % 2 ? "#bae1ec66" : "#82bfd470";
    c.fillRect(
      u * C - v * S,
      (u * S + v * C) * squash,
      0.19 + Math.abs(k) * 0.43,
      0.075,
    );
    c.fillStyle = big ? "#ffba6169" : "#ff64558a";
    c.fillRect(
      x + k * 0.38 - 0.28,
      y + i * 0.19,
      0.16 + 0.4 * flick + (i % 4) * 0.12,
      0.087,
    );
  }
  c.translate(0, Math.sin(t * 1.7 + o.x) * 0.088);
  drawStack(c, view);
  pool(
    c,
    x,
    y - ((big ? 61 : 23) * lift) / density,
    1.4,
    "#ff453c",
    night * flick,
  );
  if (big) pool(c, 0, (-25 * lift) / density, 2.3, "#f9a558", 0.34 * night);
  c.restore();
}

export function ramp(m: Stack) {
  // Recessed shutter faces north. A service bay and parking sign face the road.
  m.box(-64, -6, 0, 129, 37, 43, 0x414f68);
  m.box(-60, -7, 0, 75, 1, 35, 0x10172e);
  for (let j = 0; j < 8; j++) m.box(-58, -8, 3 + j * 4, 71, 1, 2, 0x344665);
  m.box(-63, -31, 0, 128, 25, 1, navy);
  for (const x of [-63, 14, 58]) {
    m.box(x, -31, 0, 6, 26, 42, steel);
    for (let z = 1; z < 34; z += 8) m.box(x, -32, z, 6, 1, 4, 0xffbd4e);
  }
  m.box(20, -30, 1, 38, 24, 36, 0x253752);
  for (const z of [8, 14, 20, 26]) m.box(23, -31, z, 31, 1, 3, steel);
  m.box(-65, -32, 37, 131, 64, 7, navy);
  m.box(-65, -32, 44, 131, 64, 2, 0x8394a4);
  m.box(-61, -29, 46, 123, 58, 1, 0x4e6079);
  for (let x = -56; x <= 56; x += 14) m.box(x, -25, 47, 1, 51, 1, 0x687b93);
  // Roof extractors over the enclosed plant room.
  for (const x of [22, 44]) {
    m.box(x - 9, -8, 47, 19, 24, 4, navy);
    m.box(x - 8, -7, 51, 17, 22, 2, steel);
    for (let y = -4; y <= 12; y += 3) m.box(x - 6, y, 53, 13, 1, 1, navy);
  }
  for (const y of [-33, 32]) {
    m.box(-62, y, 38, 125, 1, 3, mint);
    m.box(-59, y - 1, 36, 48, 3, 21, navy);
  }
  for (const x of [-49, 5]) m.box(x, -32, 33, 8, 2, 3, cream);
  for (const x of [-44, -5, 34]) {
    m.box(x, 31, 7, 25, 1, 21, navy);
    for (let z = 9; z < 28; z += 4) m.box(x, 32, z, 25, 1, 1, steel);
  }
}
export function parkingLabel(c: Pen, a: number) {
  const C = Math.cos(a),
    S = Math.sin(a),
    side = Math.sign(C);
  c.save();
  c.scale(1 / density, 1 / density);
  c.transform(
    Math.abs(C),
    side * S * squash,
    0,
    1,
    -35 * C - 34 * side * S,
    (-35 * S + 34 * Math.abs(C)) * squash - 46 * lift,
  );
  lettering(c, "P  B1", 0, 0, 44, 17, "#80f2da");
  c.restore();
}
