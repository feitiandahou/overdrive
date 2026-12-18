import { bounded, lift, squash, type Pen } from "./base";
import { Stack, project, drawStack, tau, density } from "./solid";
import { lettering } from "./lettering";

const navy = 0x162037,
  stone = 0x697991,
  ivory = 0xffebc4,
  red = 0xec4b3c,
  gold = 0xffbe56,
  glass = 0x5fdadb,
  teal = 0x126879;
function beacon(m: Stack) {
  for (let z = 0; z <= 152; z++) {
    if (z < 12)
      m.ring(
        z,
        35 - Math.floor(z / 4) * 3,
        [navy, stone, 0xbac3bf, 0x95a2ac][z % 4],
      );
    else if (z < 95) {
      const r = 28 - (z - 12) * 0.136,
        brick = z % 7 === 0;
      m.ring(
        z,
        r,
        z < 17
          ? stone
          : z >= 44 && z < 65
            ? brick
              ? 0xdb4139
              : red
            : brick
              ? 0xf4d9b2
              : ivory,
        r - 2,
      );
      for (let i = 0; i < 4; i++) {
        const a = (i * tau) / 4,
          c = Math.cos(a),
          s = Math.sin(a);
        const win = (z >= 71 && z < 84) || (i && z >= 24 && z < 36);
        if (win)
          for (let u = -4; u <= 4; u++) {
            const pane =
              Math.abs(u) < 3 &&
              u !== 0 &&
              ![71, 72, 82, 83, 24, 25, 34, 35].includes(z);
            m.dot(
              (r + 1) * c - u * s,
              (r + 1) * s + u * c,
              z,
              pane ? (z % 9 < 4 ? glass : teal) : navy,
            );
          }
      }
    } else if (z < 105)
      m.ring(
        z,
        18 + Math.min(7, z - 95),
        z === 104 ? 0xe3b882 : z < 98 ? 0x853839 : navy,
      );
    else if (z < 126) {
      m.ring(
        z,
        14,
        z % 6 === 0 ? 0xffab48 : z > 110 && z < 122 ? 0xfff5a1 : gold,
      );
      if (z === 114 || z === 110) m.ring(z, 25, z === 114 ? ivory : stone, 24);
    } else if (z < 130) m.ring(z, 18, z === 129 ? red : navy);
    else if (z < 144)
      m.ring(
        z,
        Math.sqrt(1 - ((z - 130) / 14) ** 2) * 15,
        z === 130 ? 0x982937 : red,
      );
    else m.ring(z, z < 147 ? 3 : 1, navy);
  }
  for (let i = 0; i < 16; i++) {
    const a = (i * tau) / 16,
      x = Math.cos(a),
      y = Math.sin(a);
    m.rod(25 * x, 25 * y, 104, 25 * x, 25 * y, 114, navy);
    if (i % 2 === 0) {
      m.rod(15 * x, 15 * y, 104, 15 * x, 15 * y, 126, navy, 2);
      m.rod(14 * x, 14 * y, 89, 23 * x, 23 * y, 101, stone, 2);
    }
  }
  for (let i = 0; i < 3; i++)
    m.box(-11, 23 + i * 4, 0, 23, 10, 12 - i * 4, 0xb6b4ad);
  m.box(-9, 24, 12, 19, 5, 24, 0x963e32);
  m.box(-7, 28, 12, 15, 3, 22, navy);
  m.box(-5, 30, 12, 11, 2, 15, teal);
  m.box(-5, 30, 29, 11, 2, 3, gold);
  m.box(3, 32, 19, 2, 1, 2, gold);
  m.box(-10, 23, 35, 21, 10, 3, navy);
  m.rod(-5, 0, 150, 6, 0, 150, gold, 2);
}
function gantry(m: Stack) {
  const orange = 0xf88530,
    metal = 0x445371;
  for (const y of [-22, 19]) {
    for (const s of [-1, 1]) {
      m.box(s * 23 - 9, y - 5, 0, 18, 12, 8, navy);
      m.box(s * 23 - 8, y - 5, 8, 16, 12, 5, gold);
      for (let z = 0; z < 106; z++)
        m.box(
          s * (23 - z * 0.16) - 4,
          y - 4,
          z + 12,
          9,
          9,
          1,
          z < 12 && z % 6 < 3 ? navy : orange,
        );
      m.rod(23 * s, y + 5, 25, -10 * s, y + 5, 92, metal, 3);
      m.rod(s * 30, y, 23, s * 14, y, 115, gold, 2);
      m.rod(0, y, 152, s * 80, y, 117, navy, 2);
      m.rod(0, y, 148, s * 48, y, 117, navy, 2);
    }
    m.box(-105, y - 2, 99, 191, 5, 4, navy);
    m.box(-105, y - 2, 103, 191, 5, 4, orange);
    m.box(-105, y - 2, 116, 191, 5, 3, gold);
    for (let i = -105; i < 85; i += 10)
      m.rod(i, y, 106, i + 10, y, 116, orange, 2);
    m.box(-3, y - 3, 118, 7, 7, 36, red);
    m.box(-2, y - 2, 154, 5, 5, 3, ivory);
  }
  for (const x of [-98, -5, 78]) m.box(x, -23, 104, 6, 45, 14, orange);
  m.box(49, -19, 118, 33, 36, 12, metal);
  for (let x = 50; x < 82; x += 6) m.box(x, -19, 129, 2, 36, 2, stone);
  m.box(-31, 17, 81, 24, 21, 22, gold);
  m.box(-31, 17, 87, 24, 22, 11, teal);
  for (let i = 0; i < 3; i++) m.box(-29 + i * 8, 39, 88, 5, 1, 9, glass);
  m.box(-33, 16, 98, 28, 24, 3, navy);
  for (const x of [-79, -66]) {
    m.rod(x, 0, 99, x, 0, 38, navy, 2);
    m.rod(x, 1, 99, x, 1, 38, stone);
  }
  m.box(-84, -6, 33, 24, 13, 7, gold);
  for (let i = -82; i < -62; i += 6) m.rod(i, 7, 33, i + 3, 7, 39, navy, 3);
  m.box(-76, -1, 26, 8, 4, 7, navy);
}
function span(m: Stack) {
  for (const s of [-1, 1])
    for (const z of [5, 10]) m.rod(9 * s, 0, z, 28 * s, 0, z, navy, 2);
  for (let z = 0; z < 185; z++) {
    const w = z < 18 ? 14 : z < 157 ? 11 - z * 0.024 : 9;
    m.box(
      -w,
      -9,
      z,
      w * 2,
      18,
      1,
      z > 159 && z < 171 ? red : z % 19 === 0 ? stone : 0xb0c4cd,
    );
    for (const s of [-1, 1]) {
      m.dot(-w, 9 * s, z, ivory);
      m.dot(w, 9 * s, z, stone);
      for (let i = -3; i <= 3; i++) m.dot(i, 10 * s, z, navy);
      if (z % 16 < 3) for (let i = -2; i <= 2; i++) m.dot(i, 11 * s, z, gold);
    }
  }
  m.box(-7, -7, 185, 14, 14, 4, navy);
  m.box(-2, -2, 189, 4, 4, 4, red);
  for (const s of [-1, 1])
    for (let i = 1; i <= 4; i++) {
      const x = s * (32 + i * 37);
      m.rod(0, 0, 117 + i * 12, x, 0, 9, navy, 3);
      m.rod(0, 0, 119 + i * 12, x, 0, 11, ivory, 2);
      m.box(x - 3, -4, 0, 7, 9, 12, stone);
    }
}
// Art plaza: two inclined mirrored metal orbits over a stepped reflecting basin.
function orbit(m: Stack) {
  for (let i = 0; i < 12; i++)
    m.ring(i, 51 - i * 0.7, i < 3 ? navy : i < 9 ? stone : ivory);
  m.ring(12, 42, teal);
  m.ring(13, 38, glass, 37);
  for (let i = 0; i < 20; i++)
    m.ring(13 + i, 16 - i * 0.3, i % 8 ? navy : gold);
  for (let i = 0; i < 360; i++) {
    const a = (i * tau) / 360;
    for (const s of [-1, 1])
      for (let k = 0; k < 7; k++)
        m.ring(
          69 + Math.sin(a) * 38 + k,
          3.8,
          k === 6 ? ivory : s === 1 ? 0xfd9741 : 0x20bbc4,
          0,
          Math.cos(a) * 29,
          s * (Math.cos(a) * 21 + Math.sin(a) * 15),
        );
  }
  for (let i = -12; i < 13; i++) m.ring(72 + i, Math.sqrt(158 - i * i), gold);
}
function arch(m: Stack) {
  const wood = 0xb23732,
    tile = 0x245064;
  for (const side of [-1, 1]) {
    const x = 91 * side;
    for (let i = 0; i < 8; i++) m.ring(i, 8, stone, 0, x);
    for (let i = 8; i < 81; i++)
      m.ring(i, 5, i === 10 || i === 63 || i === 70 ? gold : wood, 0, x);
    for (let i = 0; i < 4; i++)
      m.box(
        x - 8 - i * 2,
        -6,
        68 + i * 2,
        17 + i * 4,
        13,
        2,
        i % 2 ? teal : gold,
      );
    m.rod(x, 0, 44, 66 * side, 0, 68, wood, 4);
    m.rod(x, 2, 46, 66 * side, 2, 70, gold, 2);
    for (let i = 0; i < 3; i++) {
      const u = side * (39 + 14 * i);
      m.rod(u, 0, 46, u, 0, 67, navy);
      for (let j = -8; j <= 8; j++)
        m.ring(
          55 + j,
          Math.sqrt(71 - j * j) * 0.72,
          Math.abs(j) >= 7 ? navy : j % 3 === 0 ? 0xff8041 : 0xf63822,
          0,
          u,
        );
      m.rod(u - 2, 6, 51, u - 2, 6, 59, 0xffda60, 1);
      m.rod(u, 0, 41, u, 0, 46, gold, 2);
    }
  }
  m.box(-98, -4, 64, 197, 9, 6, wood);
  m.box(-98, -5, 70, 197, 10, 2, gold);
  m.box(-109, -7, 76, 219, 14, 5, 0x752839);
  for (let x = -109; x <= 109; x++) {
    const kick = Math.round(
      Math.pow(Math.max(0, Math.abs(x) - 72) / 37, 2) * 8,
    );
    const crown = Math.abs(x) < 54 ? Math.round(9 * Math.cos(x / 36)) : 0;
    for (let y = -14; y <= 14; y++) {
      const h = 89 + kick + crown - Math.abs(y) * 0.54;
      m.dot(
        x,
        y,
        h,
        Math.abs(y) === 14
          ? gold
          : x % 6 === 0
            ? 0x7195a1
            : y < 0
              ? 0x54828c
              : tile,
      );
      m.dot(x, y, h - 1, navy);
    }
    m.dot(x, 0, 90 + kick + crown, ivory);
    m.dot(x, 0, 91 + kick + crown, gold);
  }
  // Pixel lettering embedded on both sides of the sign.
  m.box(-34, -12, 54, 69, 25, 29, gold);
  m.box(-32, -13, 56, 65, 27, 25, 0x133440);
}
const recipes: Record<string, (m: Stack) => void> = {
  tower: beacon,
  crane: gantry,
  pylon: span,
  orbit,
  gate: arch,
};
const models = new Map<string, Stack>(),
  views = new Map<string, HTMLCanvasElement>();
export function monument(c: Pen, type: string, a: number) {
  if (!recipes[type]) return false;
  const step = Math.round((a * 256) / tau),
    key = type + ":" + (step & 255);
  let view = views.get(key);
  const radius =
      type === "pylon" ? 190 : type === "crane" || type === "gate" ? 118 : 60,
    top = type === "crane" || type === "gate" ? 212 : 177;
  if (!view) {
    let m = models.get(type);
    if (!m) {
      m = new Stack();
      recipes[type](m);
      models.set(type, m);
    }
    view = bounded(views, key, project(m, (step * tau) / 256, radius, top), 40);
  }
  drawStack(c, view);
  if (type === "gate") {
    const C = Math.cos(a),
      S = Math.sin(a),
      side = Math.sign(C);
    c.save();
    c.scale(1 / density, 1 / density);
    c.transform(
      Math.abs(C),
      S * side * squash,
      0,
      1,
      -14 * S * side,
      14 * Math.abs(C) * squash - 67 * lift,
    );
    lettering(c, "海棠里", 0, 0, 62, 23, "#ffef9e");
    c.restore();
  }
  return true;
}
