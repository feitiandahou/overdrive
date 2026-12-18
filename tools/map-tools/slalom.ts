import { body, step, speed } from "../../packages/physics";
import { cars, builds, spec, setup } from "../../packages/game-data";
import assert from "node:assert/strict";
// Keep the skidpad on uniform asphalt. Recenter the test surface and
// normalize speed before each step, preserving heading and lateral slip.
function radius(c: ReturnType<typeof spec>, wet: boolean) {
  const p = { ...body({ x: -342, y: 10 }, 0), vx: 16 };
  for (let i = 0; i < 240; i++) {
    const scale = 16 / speed(p);
    p.x = -342;
    p.y = 10;
    p.vx *= scale;
    p.vy *= scale;
    step(p, 8, c, wet);
    assert.equal(p.hit, 0);
  }
  return +(speed(p) / Math.abs(p.yaw)).toFixed(2);
}
function stopDistance(c: ReturnType<typeof spec>, wet: boolean) {
  const p = { ...body({ x: -342, y: 10 }, 0), vx: 29 };
  for (let i = 0; i < 240 && p.vx > 0; i++) {
    const before = p.x;
    step(p, 2, c, wet);
    assert.equal(p.hit, 0);
    if (p.vx <= 0) return +(before + 342).toFixed(2);
  }
  throw Error("did not stop within four seconds");
}
// Fixed open-road steering trace. Count time until the rear changes sides,
// and check exit energy and stability across stock tyres and both road states.
const metrics = [];
for (const kit of [builds[3], ...builds.slice(0, 3)])
  for (const wet of [false, true])
    for (const id of cars.keys()) {
      const c = spec(id, [...setup().slice(0, 6), ...kit.values]);
      const p = { ...body({ x: -342, y: 10 }, 0), vx: 29 };
      const lateral = () => p.vy * Math.cos(p.a) - p.vx * Math.sin(p.a);
      let hit = 0,
        maxSlip = 0;
      const drive = (keys: number) => {
        step(p, keys, c, wet);
        hit = Math.max(hit, p.hit);
        maxSlip = Math.max(
          maxSlip,
          Math.abs(
            Math.atan2(lateral(), p.vx * Math.cos(p.a) + p.vy * Math.sin(p.a)),
          ),
        );
      };
      for (let i = 0; i < 19; i++) drive(25);
      const swaps = [];
      for (const turn of [4, 8]) {
        let i = 0;
        while (i < 40 && lateral() * (turn === 4 ? 1 : -1) < 5) {
          drive(17 | turn);
          i++;
        }
        swaps.push(i);
      }
      const exit = speed(p);
      for (let i = 0; i < 25; i++) drive(i < 5 ? 5 : 1);
      const residual = Math.abs(lateral());
      metrics.push({
        wet,
        car: c.name.split("  ")[0],
        kit: kit === builds[3] ? "原厂" : kit.name,
        radius: radius(c, wet),
        brake: stopDistance(c, wet),
        swaps: swaps.join("/"),
        exit: +exit.toFixed(2),
        residual: +residual.toFixed(2),
        maxSlip: +maxSlip.toFixed(2),
        hit,
      });
    }
console.table(metrics);
assert.equal(metrics.length, cars.length * builds.length * 2);
for (const m of metrics)
  assert(
    m.hit === 0 &&
      m.residual < 1.5 &&
      m.maxSlip < 0.8 &&
      m.radius > 0 &&
      Number.isFinite(m.radius) &&
      m.brake > 0 &&
      !m.swaps.includes("40"),
    JSON.stringify(m),
  );
