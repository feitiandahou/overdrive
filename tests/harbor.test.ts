import { test } from "node:test";
import assert from "node:assert/strict";
import { World } from "../apps/server/world";
import { Store } from "../apps/server/store";
import { body, step, speed } from "../packages/physics";
import { places, graph, key, dist, roads, objects } from "../packages/map-data";
import { cars, spec, setup, order, builds } from "../packages/game-data";
import { assignment, dispatch, boxPressure } from "../apps/server/traffic";
import { wave } from "../packages/game-data/pursuit";
function fixture() {
  const store = new Store(":memory:"),
    w = new World(store);
  let token = "";
  const p = w.enter("", "青岚", 2, (m: any) => {
    if (m.token) token = m.token;
  });
  return { store, w, p, token };
}
test("rear collector and old-town bypass have both ends and shared intersections", () => {
  for (const [x, y] of [
    [170, -88],
    [-410.5, -315],
  ])
    assert.equal(graph.get(key({ x, y }))?.length, 4);
  for (const r of roads)
    for (const o of roads) {
      const cross = r.dx * o.dy - r.dy * o.dx;
      if (Math.abs(cross) < 1e-6) continue;
      const x = o.a.x - r.a.x,
        y = o.a.y - r.a.y;
      const t = (x * o.dy - y * o.dx) / cross,
        s = (x * r.dy - y * r.dx) / cross;
      if (s > 0.01 && s < o.len - 0.01 && t > 0.01 && t < r.len - 0.01)
        assert.fail("missing junction " + key(r.a) + " / " + key(o.a));
    }
  const tower = objects.find((o) => o.type === "tower")!;
  assert(tower.h > 10 && dist(places[4], tower) < 12);
});
test("workshop validates position, current vehicle, stock, funds, replay and ownership", () => {
  const { w, p, store, token } = fixture();
  const use = (id: number, value = 2) =>
    w.command(p, { kind: "kit", id, value });
  use(0);
  Object.assign(p.car, body(places[2]));
  use(0, 1);
  use(-1);
  use(99);
  use(1.3);
  w.command(p, { kind: "tune", id: 5, value: 3 });
  assert.equal(p.user.cash, 5200);
  p.law = "搜索";
  use(0);
  p.law = "";
  assert.equal(p.user.cash, 5200);
  use(0);
  use(0);
  assert.equal(p.user.cash, 800);
  assert.deepEqual(p.car.m.slice(6), builds[0].values);
  const snapshot = JSON.stringify(p.user);
  use(2);
  assert.equal(JSON.stringify(p.user), snapshot);
  use(3);
  assert.deepEqual(p.car.m, setup());
  const profile = store.open(token, "", 0).profile;
  assert.equal(profile.cash, 800);
  assert.equal(
    order(profile.garage[2], profile.inventory![2], 0, 2, true)?.cost,
    0,
  );
  assert.equal(order(setup(), profile.inventory![0], 0, 2, true)?.cost, 4400);
});
test("fitted parts in legacy garages remain owned, refitting a prior paint costs nothing", () => {
  const m = setup(3);
  m[6] = 2;
  const restore = order(m, undefined, 3, 2, true)!;
  assert.equal(restore.cost, 0);
  assert.equal(order(restore.next, restore.inventory, 6, 2)?.cost, 0);
  const paint = order(restore.next, restore.inventory, 0, 4)!;
  assert.equal(paint.cost, 240);
  assert.equal(order(paint.next, paint.inventory, 0, 3)?.cost, 0);
});
test("short gear trades terminal speed for launch, wet compound trades dry grip for wet grip", () => {
  const tune = (slot: number, v: number) =>
    spec(2, order(setup(), [], slot, v)!.next);
  assert(
    tune(10, 3).top < tune(10, 2).top && tune(10, 3).acc > tune(10, 2).acc,
  );
  const dry = tune(7, 2),
    rain = tune(7, 3);
  assert(
    dry.grip > rain.grip && dry.grip * dry.wetGrip < rain.grip * rain.wetGrip,
  );
});
test("wet braking respects tyre compound, dry straight braking stays unchanged", () => {
  for (const id of cars.keys()) {
    function stop(tyre: number, wet: boolean) {
      const parts = setup();
      parts[7] = tyre;
      const p = { ...body({ x: -342, y: 10 }, 0), vx: 29 };
      const config = spec(id, parts);
      for (let i = 0; i < 240 && p.vx > 0; i++) step(p, 2, config, wet);
      assert(p.vx <= 0 && !p.hit);
      return p.x;
    }
    const dry = stop(0, false);
    assert.equal(stop(3, false), dry);
    assert.equal(stop(2, false), dry);
    assert(dry < stop(3, true));
    assert(stop(3, true) < stop(0, true));
    assert(stop(0, true) < stop(2, true));
  }
});

test("each kit survives restore and re-entry across all garages including legacy inventory", () => {
  for (const id of cars.keys()) {
    for (const [kit, price] of [4400, 3050, 4350].entries()) {
      const { w, p, store, token } = fixture();
      const paint = setup(3);
      p.user.car = p.car.car = id;
      p.car.m = p.user.garage[id] = paint;
      delete p.user.inventory;
      Object.assign(p.car, body(places[2]));
      w.command(p, { kind: "kit", id: kit, value: id });
      assert.equal(p.user.cash, 5200 - price);
      assert.deepEqual(p.car.m.slice(6), builds[kit].values);
      w.command(p, { kind: "kit", id: 3, value: id });
      const next = new World(store);
      const q = next.enter(token, "", 0, () => {});
      assert.deepEqual(q.car.m, paint);
      Object.assign(q.car, body(places[2]));
      next.command(q, { kind: "kit", id: kit, value: id });
      const saved = store.open(token, "", 0).profile;
      assert.equal(saved.cash, 5200 - price);
      assert.deepEqual(saved.garage[id], [
        ...paint.slice(0, 6),
        ...builds[kit].values,
      ]);
      assert(saved.inventory?.[id]);
    }
  }
});
test("two linked transfers clear in 24 ticks and recover on wet and dry tarmac", () => {
  for (const wet of [true, false])
    for (const id of cars.keys())
      for (const m of [setup(), order(setup(), [], 0, id, true)!.next]) {
        const p = { ...body({ x: -342, y: 10 }, 0), vx: 29 },
          config = spec(id, m);
        const side = () => p.vy * Math.cos(p.a) - p.vx * Math.sin(p.a);
        for (let i = 0; i < 19; i++) step(p, 25, config, wet);
        assert(side() < -5);
        for (const o of [4, 8]) {
          const d = o === 4 ? 1 : -1;
          for (let i = 0; i < 24 && d * side() < 5; i++)
            step(p, 17 | o, config, wet);
          assert(d * side() >= 5);
        }
        for (let i = 0; i < 25; i++) step(p, i < 5 ? 5 : 1, config, wet);
        assert(
          p.hit === 0 &&
            speed(p) > 23 &&
            Math.abs(side()) < 1.5 &&
            p.transfer === 0,
        );
      }
});
test("four and five stars alternate sides, defer at a kerb and never read a hidden target", () => {
  const { p, w } = fixture(),
    bots = w.traffic.bots.filter((b) => b.police);
  const [wing, ahead, tail] = bots;
  Object.assign(p, {
    law: "追逐",
    heat: 4,
    elapsed: 4500,
    sight: { x: 54, y: 12, vx: 28, vy: 0 },
  });
  Object.assign(ahead, { x: 88, y: 12 });
  Object.assign(tail, { x: 47, y: 12 });
  assert.equal(dispatch([ahead, tail], p, 3), ahead);
  assert.equal(dispatch([ahead, tail], p, 0), tail);
  wing.unit = 1;
  const spot = assignment(wing, p, 32);
  assert(spot.x > 54 && spot.y > 12);
  p.elapsed += 420;
  assert(assignment(wing, p, 32).x < 54);
  assert.equal(wave(4, 4780), 0);
  assert.equal(wave(5, 6930), -1);
  p.sight.y = 17;
  assert.equal(assignment(wing, p, 32).y, 17);
  p.law = "搜索";
  p.car.x = 110;
  assert.equal(assignment(wing, p, 32).x, 54);
});
test("extra control pressure requires two visible police on opposite sides at low speed", () => {
  const { p, w } = fixture();
  Object.assign(p, { law: "追逐", heat: 5, elapsed: 6700 });
  Object.assign(p.car, body({ x: 55, y: 12 }, 0));
  const t = w.traffic;
  t.bots = t.bots.filter((b) => b.police).slice(0, 2);
  t.bots.forEach((b, i) =>
    Object.assign(b, body({ x: 55 + (i ? 4.85 : -4.85), y: 12 }, 0), {
      target: p.id,
      unit: i,
    }),
  );
  assert(
    !boxPressure(p.car, [
      { x: 51, y: 12 },
      { x: 50, y: 15 },
    ]),
  );
  t.enforce(1, p, () => assert.fail());
  assert(p.boxed && p.control > 100 / 4.3 / 60);
  p.car.vx = 10;
  t.enforce(2, p, () => assert.fail());
  assert(!p.boxed && p.control === 0);
});
test("simultaneous high heat shares actual patrols without assigning any unit twice", () => {
  const { p, w } = fixture(),
    t = w.traffic;
  const drivers = [
    p,
    ...Array.from({ length: 3 }, (_, i) =>
      w.enter("", "追逐" + i, 0, () => {}),
    ),
  ];
  const pool = t.bots.filter((o) => o.police);
  for (const [i, q] of drivers.entries()) {
    Object.assign(q, { law: "追逐", heat: 5, elapsed: 6700 });
    Object.assign(q.car, body({ x: 50 + i * 50, y: 12 }, 0));
  }
  for (let i = 1; i < 10; i++)
    for (const q of drivers) t.enforce(i, q, () => assert.fail());
  for (const q of drivers) {
    const squad = pool.filter((o) => o.target === q.id);
    assert(squad.length >= 4 && squad.length <= 5);
    assert.equal(new Set(squad.map((b) => b.unit)).size, squad.length);
  }
  assert.equal(pool.filter((b) => b.target).length, 19);
  t.clear(p, 11);
  for (const q of drivers.slice(1)) t.enforce(12, q, () => assert.fail());
  assert.equal(pool.filter((b) => b.target).length, 15);
});
