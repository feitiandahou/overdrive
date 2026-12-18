import { Stack, density } from "./solid";
import { type Pen, lift, squash } from "./base";
import { lettering, registerSigns } from "./lettering";
import { pool } from "./lighting";
import type { Obj } from "../../../packages/map-data";

const navy = 0x18233e,
  steel = 0x63758a,
  cream = 0xffedc1,
  red = 0xe24942;
const flags = ["关东煮", "海鲜饭", "拉面屋", "冰汽水"];
registerSigns([...flags.join("")], "#fff5c5");
const stores = ["24H", "CAR", "PIT"];
registerSigns(stores, "#0d2847");
export function vend(m: Stack, n: number) {
  const color = n ? 0xce353e : 0x3269aa;
  m.box(-8, -6, 0, 17, 13, 3, navy);
  m.box(-8, -7, 3, 17, 15, 26, color);
  m.box(-8, -7, 29, 17, 15, 1, steel);
  m.box(-7, -6, 30, 15, 13, 1, 0xbec9d0);
  m.box(-7, 7, 13, 15, 2, 15, cream);
  for (let j = 0; j < 2; j++) {
    m.box(-7, 9, 13 + j * 7, 15, 1, 2, navy);
    for (let i = 0; i < 4; i++) {
      const x = -6 + i * 3;
      m.box(
        x,
        9,
        15 + j * 7,
        2,
        1,
        4,
        [red, 0x249d8e, 0x447dac, 0xffae40][(i + j + n) % 4],
      );
      m.dot(x, 10, 18 + j * 7, cream);
    }
  }
  m.box(-6, 8, 5, 9, 1, 4, navy);
  m.box(5, 8, 8, 2, 1, 3, 0xffd64a);
  for (let z = 6; z < 12; z += 2) m.box(-5, -8, z, 11, 1, 1, navy);
}

export function sign(m: Stack) {
  m.box(-5, -4, 0, 11, 9, 3, navy);
  m.box(-2, -2, 3, 5, 5, 71, steel);
  m.box(-17, -4, 54, 35, 9, 42, navy);
  m.box(-13, -3, 31, 27, 7, 19, navy);
  for (const side of [-1, 1]) {
    m.box(-15, side * 5, 56, 31, 1, 38, 0xfff7d9);
    for (const z of [59, 87]) m.box(-15, side * 6, z, 31, 1, 4, 0x1bc4b0);
    m.box(-15, side * 6, 83, 31, 1, 2, red);
  }
}

export function banner(m: Stack, n: number) {
  m.box(-7, -4, 0, 14, 9, 2, navy);
  m.box(-10, -1, 1, 2, 3, 63, steel);
  m.box(-11, -2, 62, 22, 4, 2, cream);
  m.box(-8, -1, 7, 18, 3, 54, navy);
  m.box(-7, -2, 8, 16, 5, 52, n ? 0x146466 : 0xb63935);
  m.box(-7, -2, 9, 16, 5, 1, cream);
}

function awning(m: Stack, half: number, height: number, n: number) {
  for (const x of [-half + 3, half - 3]) {
    m.box(x - 1, -3, 0, 3, 3, height, 0x643832);
    m.rod(x, 0, height - 14, x, 9, height - 3, navy, 2);
  }
  for (let x = -half; x < half; x++) {
    const color =
      Math.floor((x + half) / 7) % 2 === 0 ? cream : n ? red : 0x239990;
    for (let y = -7; y <= 10; y++)
      m.dot(x, y, height - Math.abs(y) * 0.48, color);
    m.box(x, 10, height - 10, 1, 1, 6, color);
  }
}

// Sagging cable with ribbed paper lanterns. Keep the bulbs off the shop flags.
const bulbs = Array.from({ length: 10 }, (_, i) => {
  const u = (i + 0.5) / 10;
  return { x: (u - 0.5) * 182, z: 60 - 12 * Math.sin(Math.PI * u) };
});
export function lanterns(m: Stack) {
  for (let x = -91; x <= 91; x++)
    m.dot(x, 0, 60 - 12 * Math.cos((Math.PI * x) / 182), navy);
  for (const [i, { x, z }] of bulbs.entries()) {
    m.ring(z - 1, 1.5, navy, 0, x);
    for (let k = 2; k <= 8; k++)
      m.ring(
        z - k,
        k === 2 || k === 8 ? 2 : 3,
        k === 5 ? 0xffe69c : i % 2 ? 0xffb140 : 0xf74c31,
        0,
        x,
      );
    m.ring(z - 9, 1.4, navy, 0, x);
    m.dot(x, 0, z - 10, red);
  }
}
export function lanternLight(c: Pen, a: number, night: number) {
  if (!night) return;
  for (const { x, z } of bulbs)
    pool(
      c,
      (x * Math.cos(a)) / density,
      (x * Math.sin(a) * squash - (z - 5) * lift) / density,
      0.91,
      "#ff7d42",
      night * 0.52,
      1,
    );
}

export function market(m: Stack, n: number) {
  m.box(-62, -9, 0, 125, 18, 16, 0x703d3c);
  for (let x = -61; x < 60; x += 6) m.box(x, 9, 2, 5, 2, 14, 0xb96d46);
  m.box(-63, -10, 16, 127, 23, 3, 0xe9ac66);
  for (let x = -56; x < 60; x += 14) {
    m.box(x, -1, 19, 12, 10, 2, navy);
    for (let j = 0; j < 3; j++)
      m.box(x + 1 + j * 3, 1, 21, 3, 7, 2, [0xff9d53, cream, 0x53c8b4][j]);
  }
  awning(m, 64, 48, n);
  for (const x of [-55, -41, 41, 55]) {
    m.rod(x, 9, 26, x, 9, 40, navy, 2);
    for (let z = 28; z < 38; z++)
      m.ring(
        z,
        z === 28 || z === 37 ? 2 : 4,
        z % 3 === 0 ? red : 0xff972f,
        0,
        x,
        10,
      );
  }
  m.box(-34, -2, 47, 69, 6, 23, 0xd69550);
  m.box(-33, -3, 48, 67, 8, 21, navy);
}

export function streetfood(m: Stack) {
  m.box(-12, -5, 0, 25, 12, 14, 0x7a3530);
  for (const x of [-11, 1]) m.box(x, 7, 2, 10, 1, 11, 0xc4674c);
  m.box(-13, -6, 14, 27, 16, 3, cream);
  m.box(-10, 0, 17, 11, 8, 6, steel);
  m.box(-10, 0, 23, 11, 8, 1, 0xf9bb6a);
  for (let z = 18; z < 31; z++)
    m.ring(
      z,
      z === 30 || z === 18 ? 2 : 3,
      z % 4 === 0 ? red : 0xffab45,
      0,
      8,
      6,
    );
  awning(m, 16, 42, 1);
}

// Paint the lettering on the visible enamel face. Both sides of the
// freestanding signs carry the inscription, with the far side reversed.
export function stallDetails(c: Pen, o: Obj, a: number, time: number) {
  const C = Math.cos(a),
    S = Math.sin(a),
    side = Math.sign(C);
  c.save();
  c.scale(1 / density, 1 / density);
  if (o.type === "streetfood") {
    for (let i = 0; i < 5; i++) {
      const phase = (time * 0.65 + i * 0.2) % 1;
      c.fillStyle = "rgba(255,228,195," + (0.57 - phase * 0.54) + ")";
      c.fillRect(
        -5 * C - 4 * S + 3 * Math.sin(phase * 7 + time),
        (-5 * S + 4 * C) * squash - 21 - 24 * phase,
        2,
        2 + phase * 2,
      );
    }
    pool(
      c,
      8 * C - 6 * S,
      (8 * S + 6 * C) * squash - 24 * lift,
      17,
      "#fe9247",
      0.42,
    );
  } else {
    const face = o.type === "market" ? 4 : o.type === "sign" ? 5 : 2;
    c.transform(
      Math.abs(C),
      S * side * squash,
      0,
      1,
      -face * S * side,
      face * Math.abs(C) * squash,
    );
    if (o.type === "market") {
      lettering(
        c,
        o.n ? "海鲜烧烤" : "星港夜市",
        0,
        -58 * lift,
        64,
        16,
        "#ffe898",
      );
    } else if (o.type === "banner") {
      const name = flags[o.n % 4];
      for (let i = 0; i < 3; i++)
        lettering(c, name[i], 1, -(51 - 17 * i) * lift, 15, 14, "#fff5c5");
    } else if (o.type === "sign") {
      lettering(c, stores[o.n], 0, -73 * lift, 29, 14, "#0d2847");
      lettering(c, "P >", 0, -41 * lift, 25, 14, "#7bffda");
    }
  }
  c.restore();
}
