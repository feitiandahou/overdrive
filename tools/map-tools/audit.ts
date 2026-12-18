import {
  objects,
  roads,
  terrain,
  dist,
  water,
  clamp,
  places,
  graph,
  key,
  type XY,
} from "../../packages/map-data";
import { corner } from "../../apps/server/lanes";
import { Traffic } from "../../apps/server/traffic";
import { wrap } from "../../packages/physics";
import { cars } from "../../packages/game-data";
import { spawnSlots } from "../../apps/server/world";
import { gridSlot } from "../../apps/server/races";

const report = new Map<string, object>();
// Bound all six cars by the longest and widest dimensions. Enclose the
// linear sweep between poses in a box aligned to the midpoint heading.
const halfLength = Math.max(...cars.map((c) => c.len)) / 2;
const halfWidth = Math.max(...cars.map((c) => c.width)) / 2;
type Pose = XY & { a: number };
let envelopes = 0;
function sweep(kind: string, p: Pose, q = p) {
  envelopes++;
  const x = (p.x + q.x) / 2,
    y = (p.y + q.y) / 2;
  const dx = q.x - p.x,
    dy = q.y - p.y;
  const turn = wrap(q.a - p.a) / 2,
    angle = p.a + turn;
  const c = Math.cos(angle),
    s = Math.sin(angle);
  const swing = Math.sin(Math.abs(turn));
  const l = halfLength + halfWidth * swing + Math.abs(dx * c + dy * s) / 2;
  const w = halfWidth + halfLength * swing + Math.abs(dy * c - dx * s) / 2;
  const u = Math.abs(c),
    v = Math.abs(s);
  const pose = { x, y, a: angle };
  for (const a of [-l, l])
    for (const b of [-w, w])
      if (water(x + a * c - b * s, y + a * s + b * c))
        report.set(kind + " water", pose);
  // Separating axes of the swept box and each solid map rectangle.
  for (const o of terrain.near(pose, Math.hypot(l, w))) {
    const X = o.x - x,
      Y = o.y - y,
      h = o.w / 2,
      k = o.d / 2;
    if (
      Math.abs(X) < h + l * u + w * v &&
      Math.abs(Y) < k + l * v + w * u &&
      Math.abs(X * c + Y * s) < l + h * u + k * v &&
      Math.abs(Y * c - X * s) < w + h * v + k * u
    )
      report.set(`${kind} × ${o.type} ${o.x},${o.y}`, pose);
  }
}
const sample = (p: XY, kind: string, r = 1.02) => {
  if (water(p.x, p.y)) report.set(kind + " water", p);
  for (const o of terrain.at(p)) {
    const x = clamp(p.x, o.x - o.w / 2, o.x + o.w / 2),
      y = clamp(p.y, o.y - o.d / 2, o.y + o.d / 2);
    if (Math.hypot(x - p.x, y - p.y) < r)
      report.set(kind + " " + o.type + " " + o.x + " " + o.y, p);
  }
};
// Avoid hiding interpenetrating solid props behind otherwise valid lane samples.
const seen = new Set();
for (const o of objects) {
  seen.add(o);
  for (const a of terrain.at(o)) {
    if (
      !seen.has(a) &&
      Math.abs(a.x - o.x) < (a.w + o.w) * 0.5 - 0.01 &&
      Math.abs(a.y - o.y) < (a.d + o.d) * 0.5 - 0.01
    )
      report.set(o.type + " × " + a.type + " " + o.x + "," + o.y, o);
  }
}
let count = 0,
  turns = 0,
  sections = 0;
for (const r of roads) {
  for (const side of [-1, 1]) {
    const offset = side * Math.min(1.94, r.w * 0.22);
    let last: Pose | undefined;
    for (let i = 0; i < r.len + 0.5; i += 0.5) {
      const at = Math.min(i, r.len);
      const pose = {
        x: r.a.x + r.dx * at - r.dy * offset,
        y: r.a.y + r.dy * at + r.dx * offset,
        a: Math.atan2(r.dy, r.dx),
      };
      sample(pose, "lane");
      if (last) sweep("lane", last, pose);
      last = pose;
      count++;
    }
    const a = side === 1 ? r.a : r.b,
      b = side === 1 ? r.b : r.a;
    for (const c of graph.get(key(b))!) {
      if (dist(a, c) < 0.1) continue;
      let previous = corner(a, b, c, -6);
      sample(previous, "turn");
      for (let s = -5.75; s <= 6; s += 0.25) {
        const next = corner(a, b, c, s);
        sample(next, "turn");
        sweep("turn", previous, next);
        previous = next;
      }
      turns++;
    }
  }
}
for (const start of places.slice(3, 8))
  for (const dir of [-1, 1])
    for (let i = 0; i < 8; i++) {
      const slot = gridSlot(start, dir, i);
      sweep("grid", slot);
      for (const end of [-1.4, 0, 1.4])
        sample({ x: slot.x + end, y: slot.y }, "grid");
      sections++;
    }
for (const slot of spawnSlots) sweep("spawn", slot);
console.log(
  {
    count,
    turns,
    sections,
    slots: spawnSlots.length,
    envelopes,
    obstacles: report.size,
  },
  Array.from(report.entries()).slice(0, 10),
);
const traffic = new Traffic();
let wait = 0,
  jump = 0,
  delta = 0,
  idle = 0,
  overlap = 0;
const blocked = new Set<string>();
const start = performance.now();
for (let t = 1; t <= 60 * 120; t++) {
  const last = traffic.bots.map(({ x, y, a }) => ({ x, y, a }));
  traffic.step(t, []);
  traffic.bots.forEach((v, i) => {
    wait = Math.max(wait, v.wait);
    if (v.wait === 1200) {
      blocked.add(v.id);
      console.log("queue", v.id, v.a0, v.b0, v.next, v.u);
    }
    jump = Math.max(jump, dist(last[i], v));
    delta = Math.max(delta, Math.abs(wrap(v.a - last[i].a)));
    if (t % 60 === 0) {
      if (v.wait > 60) idle++;
      for (let j = i + 1; j < traffic.bots.length; j++)
        if (dist(v, traffic.bots[j]) < 1.9) {
          overlap++;
          if (overlap < 3)
            console.log(
              "pair",
              t,
              v.id,
              traffic.bots[j].id,
              v.x,
              v.y,
              v.u,
              v.b0,
              traffic.bots[j].b0,
            );
        }
    }
  });
}
console.log({
  seconds: 120,
  npcs: traffic.bots.length,
  wait,
  jump,
  delta,
  idle,
  blocked: [...blocked],
  overlap,
  ms: Math.round(performance.now() - start),
});
if (report.size || !isFinite(jump) || blocked.size || overlap || jump > 0.48)
  process.exitCode = 1;
