import assert from "node:assert/strict";
import { test } from "node:test";
import { World } from "../apps/server/world";
import { Store } from "../apps/server/store";
import { arrival } from "../apps/server/races";
import { Traffic, visible } from "../apps/server/traffic";
import { corner } from "../apps/server/lanes";
import {
  dist,
  places,
  roads,
  lights,
  green,
  stopLine,
} from "../packages/map-data";
import { body, speed, step, wrap } from "../packages/physics";
import { cars } from "../packages/game-data";
import { Timeline } from "../packages/protocol/smoothing";
import { Encoder, Decoder } from "../packages/protocol/delta";
import type { State } from "../packages/protocol";
function play(n = 1) {
  const world = new World(new Store(":memory:"));
  const drivers = Array.from({ length: n }, (_, i) =>
    world.enter("", "试跑" + i, 2, () => {}),
  );
  return { world, drivers };
}
test("radio requires arrival, awards a single grid and closes when it starts", () => {
  const {
    world: w,
    drivers: [a, b],
  } = play(2);
  w.traffic.bots = [];
  w.tick = 899;
  w.advance();
  const bulletin = w.races.spotlight(w.tick)!;
  assert.equal(bulletin.start, 3);
  w.command(a, { kind: "join" });
  assert.equal(a.race, undefined);
  for (const p of [a, b]) {
    Object.assign(p.car, body(places[bulletin.start], 0));
    w.command(p, { kind: "join" });
  }
  assert.equal(w.races.spotlight(901)?.count, 2);
  w.tick = 1799;
  w.advance();
  assert.equal(w.races.spotlight(w.tick), undefined);
  assert.equal(b.race?.bonus, 200);
  assert.equal(b.race?.end, bulletin.end);
  w.races.leave(a, w.tick);
  w.races.leave(b, w.tick);
  w.tick += 1000;
  Object.assign(b.car, body(places[3], 0));
  w.command(b, { kind: "join" });
  w.advance();
  assert.equal(b.race?.bonus, undefined);
});
test("warning spans multiple snapshots. A free patrol can take over a visual search", () => {
  const {
    world: w,
    drivers: [p],
  } = play();
  const [a, b] = w.traffic.bots.filter((b) => b.police);
  w.traffic.bots = [a, b];
  Object.assign(a, { x: 30, y: 0 });
  Object.assign(b, { x: 230, y: 0 });
  p.danger = 110;
  p.car.vx = 62;
  for (let t = 1; t <= 60; t++) w.traffic.enforce(t, p, () => {});
  assert.equal(p.law, "警告");
  w.traffic.enforce(61, p, () => {});
  assert.equal(p.law, "追逐");
  a.x = 205;
  for (let t = 62; t <= 185; t++) w.traffic.enforce(t, p, () => {});
  assert.equal(p.law, "搜索");
  b.x = 25;
  w.traffic.enforce(186, p, () => {});
  assert.equal(p.law, "追逐");
  assert.equal(b.target, p.id);
  assert(!a.target);
});
test("the traffic queue yields to waiting drivers at a public grid", () => {
  const {
    world: w,
    drivers: [p],
  } = play();
  const b = w.traffic.bots[1],
    r = roads.find((r) => r.a.x === 24 && r.a.y === 12 && r.dx === 1)!;
  Object.assign(b, body({ x: r.a.x + 6, y: 13.94 }, 0), {
    a0: r.a,
    b0: r.b,
    u: 6,
    vx: 10,
  });
  Object.assign(p.car, body({ x: 52, y: 13.94 }, 0));
  w.traffic.bots = [b];
  w.races.make(0, 3, [p], 900);
  for (let t = 1; t < 350; t++) w.traffic.step(t, [p]);
  assert(b.x < 49 && b.x > 40 && speed(b) < 0.1);
});
test("slip builds progressively, countersteer recovers grip sooner, no rotation at rest", () => {
  const a = body({ x: 67, y: 12 }, 0);
  step(a, 8, cars[2]);
  assert.equal(a.a, 0);
  a.vx = 23;
  step(a, 25, cars[2]);
  assert(a.drift > 0 && a.drift < 0.4);
  for (let i = 1; i < 22; i++) step(a, 25, cars[2]);
  const b = { ...a },
    before = a.slip;
  for (let i = 0; i < 10; i++) {
    step(a, 1, cars[2]);
    step(b, 5, cars[2]);
  }
  assert(b.drift < a.drift);
  assert(b.slip < a.slip && b.slip < before);
});
test("rolling input on dry and wet roads diverges with different vehicle specifications", () => {
  const drive = (car: number, wet: boolean) => {
    const p = body({ x: 46, y: 12 }, 0);
    p.vx = 16;
    for (let i = 0; i < 20; i++) step(p, 5, cars[car], wet);
    return p;
  };
  assert(drive(2, true).slip > drive(2, false).slip);
  assert(Math.abs(drive(1, false).a) > Math.abs(drive(3, false).a));
});
test("snapshots retain lateral velocity and steer, wrap at pi and never predict a long outage", () => {
  const {
    drivers: [d],
  } = play();
  const actor = d.car;
  const enc = new Encoder(),
    dec = new Decoder(),
    t = new Timeline();
  const push = (tick: number, x: number, angle: number, at: number) => {
    Object.assign(actor, { x, a: angle, vx: 10, vy: -3, steer: 0.5 });
    const s = dec.unpack(enc.pack({ tick, others: [actor] } as State));
    t.push(tick, s.others, at);
  };
  push(3, 0, 3.12, 0);
  push(6, 0.5, -3.12, 50);
  push(9, 1, -3.1, 100);
  t.sample(75);
  const p = t.live.get(actor.id)!;
  assert(p.x >= 0 && p.x < 0.5);
  assert(Math.abs(p.a) > 3 && Math.abs(p.vy + 3) < 0.1 && p.steer === 0.5);
  for (let i = 100; i < 900; i += 25) t.sample(i);
  assert(p.x <= 1.34 && p.x >= 1);
  push(63, 75, 0, 900);
  assert.equal(t.live.get(actor.id)?.x, 75);
  t.push(66, [], 950);
  assert.equal(t.live.size, 0);
});
test("same-tick finish awards the earlier crossing regardless of player registration order", () => {
  const {
    world: w,
    drivers: [a, b],
  } = play(2);
  w.traffic.bots = [];
  const [start, end] = [places[3], places[4]];
  w.races.make(0, 3, [a, b], 0);
  w.tick = 720;
  for (const [i, p] of [a, b].entries()) {
    Object.assign(
      p.car,
      body(
        {
          x: end.x - Math.sqrt(96) - (i ? 0.05 : 0.31),
          y: end.y + (i ? 2 : -2),
        },
        0,
      ),
      { vx: 28 },
    );
    p.meters = dist(start, end) - 10;
    p.keys = 1;
    p.inputAt = w.tick;
  }
  w.advance();
  assert.equal(b.user.stats.wins, 1);
  assert.equal(a.user.stats.wins, 0);
  assert(a.user.best["3-4"] > b.user.best["3-4"]);
  assert.equal(arrival(0, 0, { x: 12, y: 0 }, { x: 16, y: 0 }), 0.5);
});
test("two concurrent eight-car grids stay disjoint and a ninth entry is refused", () => {
  const { world: w, drivers } = play(17);
  w.traffic.bots = [];
  drivers.forEach((p, i) => {
    const s = i < 8 || i === 16 ? 3 : 7;
    Object.assign(p.car, body(places[s], 0));
    w.command(p, { kind: "join" });
  });
  assert.equal(w.races.active.size, 2);
  assert.equal(drivers[16].race, undefined);
  drivers[16].car.x = -50;
  w.tick = 899;
  w.advance();
  const grid = drivers.slice(0, 16);
  for (const p of grid) {
    assert.equal(p.race?.count, 8);
    assert(grid.every((q) => q === p || dist(p.car, q.car) >= 4));
    assert(speed(p.car) === 0);
  }
  w.tick = 1079;
  w.advance();
  for (const p of grid) assert.equal(p.race?.phase, "竞速");
});
test("lane tangent is continuous and a red stops traffic before the crossing", () => {
  const src = { x: -10, y: 0 },
    junction = { x: 0, y: 0 },
    out = { x: 0, y: 10 };
  const u = corner(src, junction, out, -0.001),
    v = corner(src, junction, out, 0.001);
  assert(dist(u, v) < 0.003 && Math.abs(wrap(u.a - v.a)) < 0.002);
  const traffic = new Traffic();
  const road = roads.find(
    (r) => r.a.y === 12 && r.dx === 1 && lights.some((l) => !dist(l, r.b)),
  )!;
  const b = traffic.bots[1];
  traffic.bots = [b];
  Object.assign(b, {
    a0: road.a,
    b0: road.b,
    u: road.len - 17,
    x: road.b.x - 17,
    y: 13.94,
    vx: 7,
    vy: 0,
    a: 0,
  });
  for (let t = 480; t < 960; t++) {
    assert(!green(t, true));
    traffic.step(t, []);
  }
  assert(
    speed(b) < 0.01 &&
      road.len - b.u - 2.25 >= stopLine(road.a, road.b)! - 0.04,
  );
  for (let t = 960; t < 1150; t++) traffic.step(t, []);
  assert(!dist(b.a0, road.b));
});
test("buildings break visual contact. Search retains last sighting until reacquisition", () => {
  const {
    world: w,
    drivers: [p],
  } = play();
  const t = w.traffic,
    b = t.bots[0];
  t.bots = [b];
  b.target = p.id;
  p.law = "追逐";
  p.heat = 1;
  Object.assign(b, { x: 3, y: 0 });
  Object.assign(p.car, { x: 16, y: 0 });
  assert(visible(p.car, b));
  t.enforce(1, p, () => {});
  p.car.x = 0;
  p.car.y = -24;
  assert(!visible(p.car, b));
  for (let i = 2; i < 130; i++) t.enforce(i, p, () => {});
  assert.equal(p.law, "搜索");
  assert.equal(p.sight.x, 16);
  assert.equal(p.sight.y, 0);
  p.car.x = 19;
  p.car.y = 0;
  t.enforce(130, p, () => {});
  assert.equal(p.law, "追逐");
  assert.equal(p.sight.x, 19);
});
