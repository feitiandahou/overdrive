import { test } from "node:test";
import assert from "node:assert/strict";
import { World } from "../apps/server/world";
import { Store } from "../apps/server/store";
import { places, dist, graph, key, roads, water } from "../packages/map-data";
import { body, step, speed } from "../packages/physics";
import { cars } from "../packages/game-data";
import { Decoder, Encoder } from "../packages/protocol/delta";
function city(n = 1) {
  const store = new Store(":memory:"),
    w = new World(store),
    inbox: any[][] = [];
  const players = Array.from({ length: n }, (_, i) => {
    inbox[i] = [];
    return w.enter("", "车手" + i, 2, (m) => inbox[i].push(m));
  });
  const [a, b] = players;
  return { w, store, a, b, players, inbox };
}
test("the street graph is connected, bridge centre lines remain dry", () => {
  const seen = new Set<string>(),
    queue = [roads[0].a];
  while (queue.length) {
    const x = key(queue.pop()!);
    if (!seen.has(x)) {
      seen.add(x);
      queue.push(...graph.get(x)!);
    }
  }
  assert.equal(seen.size, graph.size);
  for (let r of roads)
    for (let i = 0; i < r.len; i += 1)
      assert(!water(r.a.x + i * r.dx, r.a.y + i * r.dy));
});
test("turn-in, lateral grip, drift recovery, reverse and high-speed guard rail", () => {
  const a = body({ x: 50, y: 12 }, 0);
  a.vx = 23;
  const b = { ...a };
  for (let i = 0; i < 16; i++) {
    step(a, 9, cars[2]);
    step(b, 25, cars[2]);
  }
  assert(b.slip > a.slip);
  let slip = b.slip;
  for (let i = 0; i < 30; i++) step(b, 0, cars[2]);
  assert(b.slip < slip);
  const c = body({ x: 40, y: 11 }, Math.PI / 2);
  c.vy = 77;
  for (let i = 0; i < 60; i++) step(c, 1, cars[4]);
  assert(c.y < 23 && speed(c) < 22);
  const d = body({ x: 80, y: 12 }, 0);
  for (let i = 0; i < 60; i++) step(d, 2, cars[0]);
  assert(d.vx < 0);
});
test("server rejects a forged wallet, position, vehicle and out-of-range trade", () => {
  const { w, a } = city();
  w.command(a, { kind: "input", x: 50, cash: 5000000, value: 2048, id: 1 });
  w.command(a, { kind: "buy", id: 3, value: 1 });
  assert.equal(a.user.cash, 5200);
  assert.equal(a.car.x, 0);
  assert.equal(a.keys, 0);
  Object.assign(a.car, places[1]);
  w.command(a, { kind: "buy", id: 4, value: 2 });
  assert.equal(a.user.car, 2);
});
test("purchase, tune, switch, reconnect and persist through SQLite readback", () => {
  const { w, a, store, inbox } = city();
  const token = inbox[0][0].token;
  Object.assign(a.car, body(places[1]));
  w.command(a, { kind: "buy", id: 1, value: 3 });
  assert.equal(a.user.cash, 1700);
  assert.equal(a.user.car, 1);
  Object.assign(a.car, body(places[2]));
  w.command(a, { kind: "tune", id: 6, value: 1 });
  w.command(a, { kind: "tune", id: 6, value: 1 });
  assert.equal(a.user.cash, 800);
  assert(a.config.acc > cars[1].acc);
  const profile = store.open(token, "", 0).profile;
  assert.equal(profile.garage[1][0], 3);
  assert.equal(profile.garage[1][6], 1);
  assert.equal(profile.cash, 800);
  assert.equal(w.enter(token, "", 0, () => {}).id, a.id);
  assert.throws(() => store.open("wrong", "", 0));
});
test("invite opt-out, decline, expiry, cooldown and simultaneous events", () => {
  const { w, a, b, players } = city(4);
  for (let p of players.slice(2)) Object.assign(p.car, body(places[6]));
  w.command(a, { kind: "duel" });
  assert.equal(b.invite?.from.id, a.id);
  w.command(b, { kind: "no" });
  w.command(a, { kind: "duel" });
  assert(!b.invite);
  w.tick = 801;
  w.command(a, { kind: "duel" });
  assert(b.invite);
  w.tick += 601;
  w.advance();
  assert(!b.invite);
  w.command(b, { kind: "settings", value: { invite: false } });
  w.command(a, { kind: "duel" });
  assert(!b.invite);
  w.races.make(w.tick, 3, [a, b], 0);
  w.command(players[2], { kind: "join" });
  assert.equal(w.races.active.size, 2);
});
test("public starts cap at eight and switch to time trial without a second driver", () => {
  const { w, a, players } = city(9);
  for (let p of players) {
    Object.assign(p.car, body(places[3]));
    w.command(p, { kind: "join" });
  }
  assert(!players[8].race);
  for (let p of players.slice(1)) w.races.leave(p, w.tick);
  w.races.update(900, players);
  assert.equal(a.race?.phase, "发车");
  w.races.update(1080, players);
  assert.equal(a.race?.phase, "竞速");
  assert.equal(a.race.count, 1);
  const before = { ...a.car };
  w.command(a, { kind: "reset" });
  assert.deepEqual(a.car, before);
});
test("both directions can finish without waypoints, one payout per route window, heat survives", () => {
  const { w, a, b } = city(2);
  for (let i = 0; i < 2; i++) {
    w.races.seq = 0;
    let r = w.races.make(0, 3, [a, b], 0);
    w.races.update(1, [a, b]);
    w.races.update(181, [a, b]);
    a.heat = 2;
    a.law = "追逐";
    for (let [index, p] of [a, b].entries()) {
      Object.assign(p.car, body(places[r.end]));
      p.car.x += index ? -7 : 7;
      const cash = p.user.cash;
      const steps = [{ p, x: p.car.x, y: p.car.y }];
      w.races.finish(182, steps);
      assert(p.race);
      p.meters = 245;
      w.races.finish(720 + index, steps);
      w.races.finish(750, steps);
      assert(!p.race);
      if (i === 0) assert(p.user.cash > cash);
      else assert.equal(p.user.cash, cash);
    }
    assert.equal(a.heat, 2);
    assert.equal(a.law, "追逐");
  }
  assert.equal(a.user.stats.wins, 2);
  assert.equal(b.user.stats.wins, 0);
});
test("a brief speed burst, drift, horn or flash alone will not trigger a pursuit", () => {
  const { w, a } = city();
  Object.assign(a.car, body(places[3], 0));
  a.car.keys = 16 | 128 | 64;
  a.car.vx = 48;
  for (let t = 1; t <= 60; t++) w.traffic.enforce(t, a, () => {});
  a.car.vx = 12;
  for (let t = 61; t < 900; t++) w.traffic.enforce(t, a, () => {});
  assert(!a.law);
  assert.equal(a.danger, 0);
});
test("sustained speed with nearby patrol causes warning and search, contact resumes chase then escape pays", () => {
  const { w, a } = city(),
    law = w.traffic,
    patrol = law.bots.find((b) => b.police)!;
  law.bots = [patrol];
  Object.assign(patrol, { x: 40, y: 0 });
  a.car.vx = 60;
  let tick = 1,
    run = (n: number) => {
      while (n--) law.enforce(tick++, a, () => {});
    };
  run(105);
  assert.equal(a.law, "警告");
  run(93);
  assert.equal(a.law, "追逐");
  patrol.x = 250;
  run(150);
  assert.equal(a.law, "搜索");
  patrol.x = 40;
  run(5);
  assert.equal(a.law, "追逐");
  patrol.x = 250;
  run(730);
  assert.equal(a.law, "");
  assert.equal(a.user.stats.escaped, 1);
  assert(a.user.cash > 5200);
});
test("one police contact does not arrest, prolonged containment and yielding incur capped fines", () => {
  for (let yieldNow of [false, true]) {
    const { w, a } = city(),
      law = w.traffic,
      b = law.bots[0];
    law.bots = [b];
    b.target = a.id;
    Object.assign(b, { x: 0, y: 4, vx: 0, vy: 0 });
    a.heat = 1;
    a.law = "追逐";
    a.keys = yieldNow ? 256 : 0;
    let count = 0;
    for (let t = 1; t <= 300; t++) {
      law.enforce(t, a, () => count++);
      if (t === 3) assert.equal(count, 0);
    }
    assert.equal(count, 1);
    assert.equal(a.user.stats.busted, 1);
    assert(a.user.cash >= 4400 && a.user.cash < 5200);
    assert(a.user.garage[2]);
  }
});
test("ordered interest deltas join, skip static, update, leave and recover on full frame", () => {
  const { w, a, b, inbox } = city(2);
  const enc = new Encoder(),
    dec = new Decoder();
  function read(t: number) {
    w.tick = t;
    w.sync();
    let pkt = enc.pack(inbox[0].at(-1).state);
    return { pkt, state: dec.unpack(pkt) };
  }
  assert(read(3).state.others.some((c) => c.id === b.id));
  assert.equal(read(6).pkt.rows.length, 0);
  b.car.x += 1;
  assert.equal(read(9).pkt.rows.length, 1);
  b.car.x = 500;
  assert(!read(12).state.others.some((c) => c.id === b.id));
  assert(read(90).pkt.full);
});
