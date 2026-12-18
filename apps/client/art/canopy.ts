import { rng } from "../../../packages/map-data";
import { Stack, tau } from "./solid";

const bark = 0x684038;
export function tree(m: Stack, blossom: number) {
  const rand = rng(910 + blossom);
  const leaves = blossom
    ? [0x502a50, 0x823455, 0xac4269, 0xcd5479, 0xe97187, 0xff98a0, 0xffc4ab]
    : [0x102a3b, 0x114238, 0x155641, 0x1a714f, 0x359059, 0x73af66, 0xb6cf78];
  // Tapered trunk, root flare and forks. Branches actually reach their clusters.
  for (let z = 0; z < 41; z++)
    m.ring(
      z,
      z < 4 ? 4 - z * 0.45 : z < 22 ? 2.7 : 2.1,
      bark,
      0,
      (-2 * z) / 41,
    );
  for (let j = 0; j < 5; j++) {
    const a = (j * tau) / 5;
    m.rod(0, 0, 9, 5 * Math.cos(a), 5 * Math.sin(a), 0, bark, 2);
  }
  // Small groups of leaves form an ellipsoid shell. Lighting stays in world space.
  for (let i = 0; i < 15; i++) {
    const a = i * 2.4,
      r = i < 9 ? 15 + rand() * 3 : i < 14 ? 9 : 0;
    const x = -2 + Math.cos(a) * r,
      y = Math.sin(a) * r,
      z = (i < 9 ? 45 : i < 14 ? 55 : 62) + rand() * 5;
    const w = 8 + rand() * 4,
      h = w * (0.72 + rand() * 0.29);
    for (let d = -1; d <= 1; d++)
      m.rod(-2 + d, 0, 24 + i * 0.85, x + d, y, z, bark, 2);
    for (let u = -w; u <= w; u += 1.1)
      for (let v = -w; v <= w; v += 1.1) {
        const dd = 1 - (u * u + v * v) / (w * w);
        if (dd < 0) continue;
        const normal = Math.sqrt(dd);
        for (const side of [-1, 1]) {
          const k = side * normal;
          const shade =
            2.2 +
            (z - 55) / 12 +
            k * 1.7 -
            (0.9 * u + 0.45 * v) / w +
            (rand() - 0.5) * 1.5;
          const index = Math.min(6, Math.max(0, Math.round(shade)));
          const height = z + k * h + rand() * 1.4;
          m.dot(x + u, y + v, height, leaves[index]);
          if (k > 0 && rand() < 0.1) {
            const edge = leaves[Math.min(6, index + 1)];
            m.dot(x + u, y + v, height + 1, edge);
            m.dot(x + u + 1, y + v, height + 1, edge);
          }
        }
      }
  }
}

export function palm(m: Stack) {
  const rand = rng(435);
  const trunk = (z: number) => -5 * Math.pow(z / 59, 1.7);
  for (let z = 0; z < 60; z++) {
    const band = z % 5;
    m.ring(
      z,
      (band === 0 ? 3.5 : 2.65) + (z < 7 ? 0.8 : 0),
      band === 0 ? 0x5a3935 : band === 1 ? 0xbb8055 : 0x996347,
      0,
      trunk(z),
    );
  }
  const tones = [0x135047, 0x16725a, 0x2c9061, 0x539f59];
  for (let j = 0; j < 13; j++) {
    const a = j * 2.4,
      C = Math.cos(a),
      S = Math.sin(a);
    const len = j < 8 ? 31 + rand() * 5 : 19 + rand() * 9,
      rise = j < 8 ? 11 : 18;
    const fall = j < 8 ? 18 + rand() * 5 : 3 + rand() * 6;
    const col = tones[j < 8 ? j % 2 : 2 + (j % 2)];
    for (let d = 0; d < len; d++) {
      const f = d / len,
        x = -5 + d * C,
        y = d * S,
        z = 59 + 4 * rise * f * (1 - f) - fall * f * f;
      if (d % 3 === 0)
        for (const side of [-1, 1]) {
          const w = 1 + Math.sin(Math.PI * f) * (2 + rand() * 3);
          const u = x + 4 * C - S * side * w,
            v = y + 4 * S + C * side * w;
          m.rod(x, y, z - 1, u, v, z - w - 3, 0x0e423c);
          m.rod(x, y, z, u, v, z - w - 2, col, 1);
        }
      m.dot(x, y, z + 1, j < 8 ? 0x4a9758 : 0xa6c361);
    }
  }
  for (let j = 0; j < 5; j++)
    for (let k = 0; k < 4; k++)
      m.ring(
        54 + k,
        2,
        0xb1743c,
        0,
        -5 + 4 * Math.cos(j * 1.26),
        4 * Math.sin(j * 1.26),
      );
}
