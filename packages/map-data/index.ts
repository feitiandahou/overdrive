export type XY = { x: number; y: number };
export type Point = [number, number];
export const dist = (a: XY, b: XY) => Math.hypot(a.x - b.x, a.y - b.y);
export const clamp = (n: number, a = 0, b = 1) => Math.min(b, Math.max(a, n));
export const spawn = { x: 0, y: 0, a: 0.56 };
export const places = [
  { name: "滨海便利店", x: 0, y: 0, kind: "garage" },
  { name: "星港车行", x: 96, y: 0, kind: "dealer" },
  { name: "东岸改装厂", x: -104, y: 0, kind: "tune" },
  { name: "南堤出发线", x: 24, y: 12, kind: "start" },
  { name: "潮声灯塔", x: 245, y: 12, kind: "start" },
  { name: "老城夜市", x: -402, y: -408, kind: "start" },
  { name: "中央广场", x: 170, y: -620, kind: "start" },
  { name: "海关仓库", x: 808, y: -406, kind: "start" },
  { name: "北岸警署", x: -205, y: -1010, kind: "station" },
  { name: "星港大桥", x: 398, y: -406, kind: "view" },
  { name: "落日码头", x: -696, y: 12, kind: "view" },
  { name: "集装箱场", x: 904, y: -851, kind: "view" },
];
export function district(p: XY) {
  if (p.x > 329 && p.x < 466) return "跨江大桥";
  return p.x >= 466
    ? "工业港口"
    : p.y > -140
      ? "滨海大道"
      : p.x < -139
        ? "老城区"
        : "商业中心";
}
export type Road = {
  a: XY;
  b: XY;
  w: number;
  len: number;
  dx: number;
  dy: number;
};
export type Obj = XY & {
  type: string;
  w: number;
  d: number;
  h: number;
  n: number;
};
export const roads: Road[] = [],
  objects: Obj[] = [],
  lights: XY[] = [];
export const graph = new Map<string, XY[]>();
export const key = (p: XY) => p.x + "," + p.y;
const link = (p: XY, b: XY) => {
  let arr = graph.get(key(p)) || [];
  arr.push(b);
  graph.set(key(p), arr);
};
function path(w: number, ...pts: Point[]) {
  for (let i = 1; i < pts.length; i++) {
    const [x, y] = pts[i - 1],
      a = { x, y },
      b = { x: pts[i][0], y: pts[i][1] },
      len = dist(a, b);
    roads.push({ a, b, w, len, dx: (b.x - x) / len, dy: (b.y - y) / len });
    link(a, b);
    link(b, a);
  }
}
path(
  13,
  ...[
    -737, -696, -419, -205, -104, -29, 24, 96, 170, 245, 310, 486, 620, 808,
    970,
  ].map((x) => [x, 12] as Point),
);
path(
  14,
  [-737, 12],
  [-774, -52],
  [-774, -222],
  [-740, -408],
  [-740, -700],
  [-692, -961],
  [-630, -1010],
  [-405, -1010],
  [-205, -1010],
  [0, -1010],
  [310, -1010],
  [486, -1010],
  [780, -1010],
  [920, -966],
  [970, -851],
  [970, -620],
  [970, -406],
  [970, -142],
  [970, 12],
);
path(
  10,
  [-774, -222],
  [-560, -222],
  [-419, -222],
  [-205, -222],
  [-29, -222],
  [24, -222],
  [170, -222],
  [310, -222],
);
path(
  14,
  [-740, -408],
  [-560, -408],
  [-402, -408],
  [-205, -408],
  [0, -406],
  [170, -406],
  [310, -406],
  [486, -406],
  [620, -406],
  [808, -406],
  [970, -406],
);
path(
  12,
  [-740, -700],
  [-580, -620],
  [-405, -620],
  [-205, -620],
  [0, -620],
  [170, -620],
  [310, -620],
);
path(
  15,
  [310, 12],
  [310, -88],
  [310, -222],
  [310, -406],
  [310, -620],
  [310, -1010],
);
path(
  12,
  [170, 12],
  [170, -88],
  [170, -222],
  [170, -406],
  [170, -620],
  [242, -826],
  [310, -1010],
);
path(9, [24, 12], [24, -88], [24, -222], [0, -406], [0, -620], [0, -1010]);
path(
  9,
  [-29, 12],
  [-29, -88],
  [-29, -222],
  [-205, -408],
  [-205, -620],
  [-205, -810],
  [-205, -1010],
);
path(8, [-205, 12], [-205, -88], [-205, -222], [-205, -315], [-205, -408]);
path(
  9,
  [-419, 12],
  [-419, -222],
  [-410.5, -315],
  [-402, -408],
  [-405, -620],
  [-405, -810],
  [-405, -1010],
);
path(8, [-560, -222], [-560, -315], [-560, -408], [-580, -620], [-692, -961]);
path(6, [-419, -222], [-205, -88], [-29, -88], [24, -88], [170, -222]);
path(6, [-580, -620], [-405, -810], [-205, -810], [0, -620]);
path(5, [-560, -408], [-405, -620], [-205, -810]);
path(12, [486, 12], [486, -406], [486, -1010]);
path(
  11,
  [620, 12],
  [620, -145],
  [689, -206],
  [682, -274],
  [620, -334],
  [620, -406],
  [671, -608],
  [780, -1010],
);
path(
  10,
  [808, 12],
  [839, -129],
  [776, -293],
  [808, -406],
  [892, -544],
  [970, -620],
);
path(12, [486, -406], [671, -608], [784, -726], [904, -851], [970, -851]);
path(10, [780, -1010], [904, -851]);
// Rear access for the waterfront lots and a narrow old-town cross street.
path(8, [24, -88], [170, -88], [310, -88]);
path(6, [-560, -315], [-410.5, -315], [-205, -315]);
export const bridges = [12, -406, -1010];
export const river = (x: number) => x > 329 && x < 466;
export const water = (x: number, y: number) =>
  x < -797 ||
  y < -1032 ||
  x > 992 ||
  y > 24 ||
  (river(x) && !bridges.some((v) => Math.abs(y - v) < 8));
export function offset(p: XY, r: Road) {
  let t = clamp((p.x - r.a.x) * r.dx + (p.y - r.a.y) * r.dy, 0, r.len);
  return Math.hypot(r.a.x + r.dx * t - p.x, r.a.y + r.dy * t - p.y);
}
export class Grid<T> {
  data = new Map<number, T[]>();
  add(v: T, x: number, y: number, w: number, d: number) {
    for (
      let i = Math.floor((x - w / 2) / 48);
      i <= Math.floor((x + w / 2) / 48);
      i++
    )
      for (
        let j = Math.floor((y - d / 2) / 48);
        j <= Math.floor((y + d / 2) / 48);
        j++
      ) {
        let k = i * 10000 + j,
          list = this.data.get(k) || [];
        list.push(v);
        this.data.set(k, list);
      }
  }
  at(p: XY) {
    return (
      this.data.get(Math.floor(p.x / 48) * 10000 + Math.floor(p.y / 48)) || []
    );
  }
  near(p: XY, s: number) {
    const result = new Set<T>();
    for (
      let x = Math.floor((p.x - s) / 48);
      x <= Math.floor((p.x + s) / 48);
      x++
    )
      for (
        let y = Math.floor((p.y - s) / 48);
        y <= Math.floor((p.y + s) / 48);
        y++
      )
        for (const v of this.data.get(x * 10000 + y) || []) result.add(v);
    return [...result];
  }
}
export const terrain = new Grid<Obj>(),
  network = new Grid<Road>();
for (let r of roads)
  network.add(
    r,
    (r.a.x + r.b.x) / 2,
    (r.a.y + r.b.y) / 2,
    Math.abs(r.b.x - r.a.x) + 32,
    Math.abs(r.b.y - r.a.y) + 32,
  );
export const street = (p: XY) =>
  network.at(p).some((r) => offset(p, r) < r.w / 2 + 0.2);
export function rng(n: number) {
  return () =>
    ((n = (Math.imul(n, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
}
const roll = rng(905);
function obj(
  type: string,
  x: number,
  y: number,
  w: number,
  d: number,
  h: number,
  n = 0,
) {
  let o = { type, x, y, w, d, h, n };
  objects.push(o);
  terrain.add(o, x, y, w + 7, d + 7);
}
for (let [i, l] of places.slice(0, 3).entries()) {
  obj(["mart", "dealer", "tune"][i], l.x - 2, -10, 18, 8, 5.8, i);
  obj("sign", l.x + 8.8, -4.6, 0.55, 0.55, 7.8, i);
  obj("vend", l.x - 12, -6.65, 1.4, 1.25, 2.3, i);
  obj("vend", l.x - 13.5, -6.65, 1.4, 1.25, 2.3, i + 1);
  obj("parked", l.x - 7, -1.3, 2, 4.15, 1.6, 2 + i);
  obj("parked", l.x - 10, -1.3, 2, 4.16, 1.7, 5 - i);
  obj("shop", l.x + 14.75, -12, 8, 10, 10.5, 3 + i);
  obj("shop", l.x - 18, -12.5, 8, 10, 9, 6 + i);
  for (let k of [-14.8, 11.4])
    obj("tree", l.x + k, -4.2, 0.68, 0.68, 6, k < 0 ? 3 : 1);
  for (let k of [-15.65, 8.6]) obj("lamp", l.x + k, 4.45, 0.42, 0.42, 6);
}
obj("tower", 245, 1.1, 5.3, 5.3, 11.75);
obj("shop", 227, -8, 13, 9, 7.4, 5);
obj("shop", 264, -8, 13, 9, 6.5, 7);
for (const s of [-1, 1]) {
  obj("palm", 245 + 10 * s, 0.2, 0.5, 0.5, 7);
  obj("lamp", 245 + 15 * s, 4, 0.44, 0.44, 6);
  obj("tree", 245 + 7 * s, -6, 0.5, 0.5, 6, 3);
}
obj("shop", -205, -1023, 19, 8, 8, 9);
// Hand-placed landmarks and street furniture take precedence over fill lots.
for (const s of [-1, 1]) {
  obj("shop", -402 + 17 * s, -424, 14, 9, 9, s > 0 ? 1 : 4);
  obj("market", -402 + 16 * s, -417, 11, 2, 3, s > 0 ? 1 : 0);
  obj("lamp", -402 + 10 * s, -400, 0.4, 0.4, 6);
  obj("tree", -402 + 21 * s, -400, 0.45, 0.45, 5, 3);
  obj(
    "office",
    170 + (s > 0 ? 27 : 20) * s,
    -640,
    18,
    11,
    s > 0 ? 21 : 13,
    s > 0 ? 3 : 1,
  );
  if (s < 0) obj("board", 151, -630, 12, 1.7, 8, 1);
  else obj("orbit", 189, -630, 7.9, 7.9, 8.8);
  obj("lamp", 170 + 12 * s, -610, 0.4, 0.4, 6);
  obj("tree", 170 + 19 * s, -610, 0.6, 0.6, 6, 4);
  const dockX = s > 0 ? 848 : 791;
  for (let i = 0; i < 2; i++)
    obj("cargo", dockX, -417 - i * 3.7, 12, 3, i ? 5.2 : 2.7, s + i + 1);
  obj("lamp", 808 + 11 * s, -397, 0.4, 0.4, 7);
}
obj("shed", 786, -429, 19, 9, 8.5, 3);
obj("crane", 834, -418, 4.9, 4.4, 12);
obj("cargo", 824.5, -417, 9, 3, 2.7, 2);
obj("cargo", 827, -421, 8, 3, 5.1, 1);
obj("tree", 218, 1, 0.5, 0.5, 6, 3);
for (let i = 0; i < 6; i++) obj("crane", 473, -900 + i * 132, 5, 4.4, 12, i);
for (let r of roads) {
  const { a, dx, dy, w, len } = r;
  if (
    (graph.get(key(a))?.length || 0) > 2 &&
    !lights.some((l) => dist(l, a) < 1)
  ) {
    lights.push(a);
    // Test all four verges, including the diagonal roads of the freight terminal.
    const sign = [
      [8.25, -7.6],
      [-8.25, -7.6],
      [8.25, 7.6],
      [-8.25, 7.6],
      [10, -9.5],
      [-10, -9.5],
      [10, 9.5],
      [-10, 9.5],
    ]
      .map(([x, y]) => ({ x: a.x + x, y: a.y + y }))
      .find(
        (p) =>
          !water(p.x, p.y) &&
          network.near(p, 10).every((r) => offset(p, r) > r.w * 0.5 + 0.15) &&
          terrain
            .at(p)
            .every(
              (o) =>
                Math.abs(p.x - o.x) > o.w / 2 + 0.62 ||
                Math.abs(p.y - o.y) > o.d / 2 + 0.62,
            ),
      );
    if (sign) obj("signal", sign.x, sign.y, 0.38, 0.38, 4.7);
  }
  // Opposing lights aligned on each block. Keep the quay clear of tree canopies.
  const sections = Math.max(1, Math.floor(len / 24));
  for (let i = 0; i < sections; i++)
    for (const side of [-1, 1]) {
      const t = ((i + 0.5) * len) / sections,
        gap = w / 2 + 1.4;
      const x = a.x + t * dx - dy * side * gap,
        y = a.y + t * dy + dx * side * gap;
      const p = { x, y },
        tree = side !== (i % 2 ? -1 : 1);
      if (
        water(x, y) ||
        river(x) ||
        y >= 19 ||
        (tree && (x > 466 || w < 7)) ||
        places.some((l) => dist(p, l) < (l.y === 0 ? 24 : 20)) ||
        network.at(p).some((r) => offset(p, r) < r.w / 2 + 1) ||
        terrain
          .at(p)
          .some(
            (o) =>
              Math.abs(o.x - x) < o.w / 2 + 2.6 &&
              Math.abs(o.y - y) < o.d / 2 + 2.6,
          )
      )
        continue;
      obj(
        tree ? (y > -110 ? "palm" : "tree") : "lamp",
        x,
        y,
        0.44,
        0.44,
        6,
        i % 5,
      );
    }
}
for (let x = -795; x < 990; x += 4) {
  if (river(x)) continue;
  obj("rail", x, 23, 4, 0.23, 1.15);
  if (x % 24 === -3 || x % 24 === 21) obj("palm", x, 21, 0.48, 0.48, 7);
}
for (let y of bridges)
  for (let s of [-1, 1])
    for (let x = 331; x < 466; x += 4) {
      if (x === 347 || x === 447) obj("pylon", x, y + 7.61 * s, 1.9, 1.2, 14.8);
      else {
        obj("rail", x, y + 7.84 * s, 4, 0.28, 1.4);
        if ((x - 331) % 24 === 0 && x !== 451)
          obj("lamp", x, y + 7.36 * s, 0.4, 0.4, 6);
      }
    }
// Reserve civic forecourts, align street walls to actual kerbs, then fill
// interior parcels on a coarser grid with service alleys at regular intervals.
obj("ramp", 150, -606, 10, 4.8, 3.9);
for (const side of [-1, 1]) obj("post", -402 + side * 7, -420, 1.1, 1.1, 6.2);
function available(x: number, y: number, w: number, d: number) {
  const p = { x, y },
    u = w / 2 + 0.75,
    v = d / 2 + 0.75;
  if (
    x - u < -797 ||
    x + u > 992 ||
    y - v < -1032 ||
    y + v > 4 ||
    (x + u > 329 && x - u < 466)
  )
    return false;
  if (
    places.some(
      (l) =>
        Math.abs(x - l.x) < u + (l.y === 0 ? 22 : l.x === 808 ? 42 : 23) &&
        Math.abs(y - l.y) < v + (l.y === 0 ? 18 : 22),
    )
  )
    return false;
  if (
    terrain
      .near(p, Math.max(u, v))
      .some(
        (o) =>
          Math.abs(o.x - x) < o.w / 2 + u && Math.abs(o.y - y) < o.d / 2 + v,
      )
  )
    return false;
  return network.near(p, 12).every((r) => {
    // Separating axes of the expanded parcel and the road corridor.
    const margin = r.w / 2 + 1.15;
    return (
      Math.abs((x - r.a.x) * r.dy - (y - r.a.y) * r.dx) >
        u * Math.abs(r.dy) + v * Math.abs(r.dx) + margin ||
      x + u < Math.min(r.a.x, r.b.x) - margin ||
      x - u > Math.max(r.a.x, r.b.x) + margin ||
      y + v < Math.min(r.a.y, r.b.y) - margin ||
      y - v > Math.max(r.a.y, r.b.y) + margin
    );
  });
}
function parcel(
  x: number,
  y: number,
  w: number,
  d: number,
  i: number,
  front: boolean,
) {
  if (!available(x, y, w, d)) return;
  const zone = district({ x, y }),
    n = front
      ? (i * 4 + Math.round(Math.abs(y) * 0.1 + Math.abs(x) * 0.12)) % 9
      : Math.floor(roll() * 9);
  if (zone === "工业港口") {
    if (i % 5 === 0) return;
    if (i % 5 <= 2)
      for (let row = -1; row <= 1; row++)
        obj(
          "cargo",
          x,
          y + row * 3.45,
          12,
          3,
          row === 1 ? 2.7 : 5.4,
          (n + row + 1) % 4,
        );
    else obj("shed", x, y, w, d, 7 + (i % 2), n);
  } else if (front ? i % 8 === 6 : i % 4 === 1) {
    for (const s of [-1, 1])
      for (const t of [-1, 1])
        obj("tree", x + 3 * s, y + 3 * t, 0.52, 0.52, 6, n);
  } else if (zone === "商业中心")
    obj("office", x, y, w, d, front ? 10 + (i % 3) * 3 : 16 + n, n);
  else
    obj(
      "shop",
      x,
      y,
      w,
      d,
      zone === "老城区" ? 7 + (i % 4) * 1.45 : 6 + (i % 3),
      n,
    );
}
for (const r of roads) {
  if (r.dx * r.dy !== 0) continue;
  const horizontal = r.dy === 0;
  for (const side of [-1, 1]) {
    const port = r.a.x >= 466,
      old = r.a.x < -139 && r.a.y < -140;
    const pitch = port ? 22 : old ? 13 : 17;
    const count = Math.floor((r.len - 20) / pitch);
    for (let i = 0; i < count; i++) {
      const t = r.len / 2 + (i - (count - 1) / 2) * pitch;
      const depth = port ? 12 : 10,
        width = pitch - (i % 4 === 3 ? 4 : 1.5);
      const curb = side * (r.w / 2 + 3.75 + depth / 2);
      parcel(
        r.a.x + r.dx * t + (horizontal ? 0 : curb),
        r.a.y + r.dy * t + (horizontal ? curb : 0),
        horizontal ? width : port ? 14 : depth,
        horizontal ? depth : width,
        i,
        true,
      );
    }
  }
}
for (let y = -1022; y < 0; y += 18)
  for (let x = -783; x < 988; x += 19)
    parcel(
      x,
      y,
      15,
      13,
      Math.round((x + 800) / 19) + Math.floor((y + 1040) / 54),
      false,
    );
// Small visual props use a separate index. Poles, the garage and carts remain solid.
export const details = new Grid<Obj>();
function detail(
  type: string,
  x: number,
  y: number,
  n = 0,
  w = 1,
  d = 0.54,
  h = 2,
) {
  // Decorative footprints drive shadows and camera fading only.
  if (type === "bench") [w, d, h] = [2.42, 0.92, 1.23];
  if (type === "planter") [w, d, h] = [2.4, 0.87, 1.16];
  if (type === "crate") [w, d, h] = [2.24, 1.05, 2.31];
  if (type === "bollard") [w, d, h] = [0.42, 0.42, 1.16];
  if (type === "bicycle") [w, d, h] = [2.12, 0.49, 1.24];
  if (type === "streetfood") [w, d, h] = [2.35, 1.22, 3.23];
  if (type === "banner") [w, d, h] = [1.4, 0.42, 4.92];
  if (type === "parasol") [w, d, h] = [3.2, 3.2, 3.56];
  details.add({ type, x, y, n, w, d, h }, x, y, w, d);
}
// Collision belongs to the two piers; the arch itself is drive-through.
detail("gate", -402, -420, 0, 16, 1.5, 8.1);
for (let { x } of places.slice(0, 3)) {
  for (const dx of [-10.3, -4.35, 1.25, 6])
    detail("planter", x + dx, -5.3, Math.trunc(dx));
  detail("bicycle", x + 3.6, -5.04);
  detail("banner", x + 12.8, -5, 2);
  detail("streetfood", x + 17.25, -5.6);
  detail("bicycle", x - 18.7, -5.95);
  detail("crate", x - 16.45, -6.1);
  detail("banner", x - 20.4, -4.45, 3);
  for (const dx of [-20, -17.5, -13.6, 10.35, 12.1])
    detail("bollard", x + dx, 4.7);
  for (const dx of [-21.8, 10.1]) obj("pole", x + dx, -4.65, 0.34, 0.34, 7.4);
}
for (let side of [-1, 1]) {
  detail("lanterns", -402 + 17.9 * side, -416, 0, 14, 0.5, 4.7);
  detail("banner", -402 + 9.8 * side, -415.5, side === 1 ? 1 : 0);
  detail("bicycle", -402 + 23 * side, -415.8);
  detail("parasol", -402 + 15 * side, -398);
  detail("streetfood", -402 + 20 * side, -415);
  detail("planter", 170 + 11 * side, -629, side);
  detail("bench", 170 + 15 * side, -610, 1);
  detail("crate", 808 + 22 * side, -415);
  if (side < 0) detail("crate", 808 + 12 * side, -415);
  for (let i = 0; i < 4; i++)
    detail("bollard", 808 + ((side > 0 ? 13 : 11) + i * 2.4) * side, -414);
}
for (const side of [-1, 1]) {
  detail("bench", 245 + 8 * side, 2.15);
  detail("planter", 245 + 5.05 * side, 2.15, 1);
  detail("planter", 245 + 10.95 * side, 2.15, 3);
  detail("bicycle", 245 + 12.3 * side, -0.05);
  for (let i = 0; i < 5; i++)
    detail("bollard", 245 + (4.5 + i * 2) * side, 4.7);
}
for (let x = -791; x < 990; x += 36)
  if (
    !river(x) &&
    !terrain
      .at({ x, y: 21 })
      .some((o) => o.type === "palm" && Math.abs(o.x - x - 1.5) < 3)
  ) {
    detail("bench", x, 21);
    detail("planter", x + 3, 21, x);
  }
for (let o of objects) {
  if (o.type === "shop" && o.y < -120) {
    const x = o.x,
      y = o.y + o.d / 2 + 0.45;
    detail("planter", x - 2, y, o.n);
    if (o.n % 3 === 0) detail("banner", x + 4, y, o.n);
    else detail("bicycle", x + 2.5, y);
  } else if (o.type === "shed") detail("crate", o.x, o.y + o.d / 2 + 0.48);
}
for (let x = -750; x < 990; x += 68) {
  detail("buoy", x, 29, Math.round(x / 68));
  if (x % 3 === 0) detail("boat", x + 21, 32, Math.abs(x) % 5, 9, 3, 4);
}
for (const y of bridges) {
  for (const x of [356, 395, 439]) {
    detail("buoy", x + 6, y - 14, 2);
    if (x === 395) detail("boat", x, y - 17, 1, 9, 3, 4);
  }
}
// Measured from a junction to the near edge of the pedestrian crossing.
// Both the lane planner and the painted stop line consume the same inset.
const stopLines = new Map<string, number>();
const approach = (a: XY, b: XY) => key(a) + ">" + key(b);
for (const light of lights) {
  const adjacent = roads.filter(
    (r) => key(r.a) === key(light) || key(r.b) === key(light),
  );
  for (const r of adjacent) {
    const start = key(r.a) === key(light) ? r.b : r.a;
    let clear = 4.75;
    for (const cross of adjacent) {
      if (r === cross) continue;
      const near = key(cross.a) === key(light) ? cross.b : cross.a;
      const dot =
        ((near.x - light.x) * (start.x - light.x) +
          (near.y - light.y) * (start.y - light.y)) /
        r.len /
        cross.len;
      const sin = Math.sqrt(Math.max(0.03, 1 - dot * dot));
      if (dot < -0.9) continue;
      const room =
        dot > 0 ? (cross.w / 2 + r.w * 0.5 * dot) / sin : cross.w / 2;
      clear = Math.max(clear, room + 0.6);
    }
    stopLines.set(
      approach(start, light),
      Math.min(22, r.len * 0.36, clear + 2.25),
    );
  }
}
export const stopLine = (from: XY, to: XY) => stopLines.get(approach(from, to));
export const green = (t: number, horizontal: boolean) =>
  (Math.floor(t / 480) % 2 === 0) === horizontal;
