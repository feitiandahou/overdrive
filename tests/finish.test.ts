import assert from "node:assert/strict";
import { test } from "node:test";
import { arrival } from "../apps/server/races";
import { Store } from "../apps/server/store";
import { World } from "../apps/server/world";
import { Traffic } from "../apps/server/traffic";
import { dist, places, spawn } from "../packages/map-data";
import { body } from "../packages/physics";

test("R1: a short chord enters and leaves the finish disk in one tick", () => {
  const at = arrival(-0.5, 9.99, { x: 0.5, y: 9.99 }, { x: 0, y: 0 });
  assert(at !== undefined);
  assert(Math.abs(at - (0.5 - Math.sqrt(100 - 9.99 ** 2))) < 1e-12);
});

test("first contact includes tangency, either endpoint and an inside start", () => {
  const cross = (x: number, to: number, y = 0) =>
    arrival(x, y, { x: to, y }, { x: 0, y: 0 });
  assert.equal(cross(-1, 1, 10), 0.5);
  assert.equal(cross(-1, 1, 10.000001), undefined);
  assert.equal(cross(-20, 20), 0.25);
  assert.equal(cross(20, -20), 0.25);
  assert.equal(cross(11, 10), 1);
  assert.equal(cross(10, 11), 0);
  assert.equal(cross(0, 11), 0);
  assert.equal(cross(0, 0), 0);
  assert.equal(cross(11, 11), undefined);
  assert.equal(cross(11, 12), undefined);
  assert.equal(cross(12, 11), undefined);
});

test("oblique tangents at city coordinates are stable, near misses stay outside", () => {
  const end = places[11];
  for (let i = 0; i < 360; i++) {
    const c = Math.cos((i * Math.PI) / 180),
      s = Math.sin((i * Math.PI) / 180);
    const cross = (r: number) => {
      const x = end.x + r * c,
        y = end.y + r * s;
      return arrival(
        x - 0.5 * s,
        y + 0.5 * c,
        { x: x + 0.5 * s, y: y - 0.5 * c },
        end,
      );
    };
    const tangent = cross(10);
    assert(tangent !== undefined && Math.abs(tangent - 0.5) < 1e-10);
    assert.equal(cross(10.00000001), undefined);
    assert(cross(9.99999999)! < 0.5);
  }
});

function grid() {
  const w = new World(new Store(":memory:"));
  w.traffic.bots = [];
  let token = "";
  const b = w.enter("", "后车", 0, () => {});
  const a = w.enter("", "头车", 0, (m) => {
    if ("token" in m) token = String(m.token);
  });
  const r = w.races.make(0, 3, [a, b], 0);
  w.tick = 720;
  const end = places[r.end];
  for (const [i, p] of [a, b].entries()) {
    Object.assign(p.car, body({ x: end.x - 10, y: end.y + (i ? 2 : -2) }, 0), {
      vx: 30,
    });
    p.meters = 211;
  }
  return { w, a, b, r, end, token };
}

test("world ranks the short chord first, measures to contact and pays once", () => {
  const { w, a, b, r, end, token } = grid();
  Object.assign(a.car, { x: end.x - 0.5, y: end.y + 9.99, vx: 60 });
  w.advance();
  assert(dist(a.car, end) > 10);
  assert.equal(a.user.stats.wins, 1);
  assert.equal(b.user.stats.wins, 0);
  assert(a.user.best["3-4"] < b.user.best["3-4"]);
  const entry = 0.5 - Math.sqrt(100 - 9.99 ** 2);
  assert(Math.abs(a.meters - 211 - entry) < 1e-8);
  assert(
    Math.abs(
      a.user.best["3-4"] - (w.tick - r.go + entry / (a.car.x - end.x + 0.5)),
    ) < 1e-8,
  );
  w.advance();
  assert.equal(w.races.active.size, 0);
  assert.equal(w.store.open(token, "", 0).profile.cash, 5200 + 837);
  assert.equal(b.user.cash, 5200 + 657);
  assert.equal(a.user.stats.races, 1);
});

test("identical fractions use starting grid order even with reversed login order", () => {
  const { w, a, b } = grid();
  w.advance();
  assert.equal(a.user.best["3-4"], b.user.best["3-4"]);
  assert.equal(a.user.stats.wins, 1);
  assert.equal(b.user.stats.wins, 0);
});

test("concurrent finish batches keep separate winners and route records", () => {
  const { w, a, b } = grid();
  const c = w.enter("", "港湾", 0, () => {});
  const d = w.enter("", "货场", 0, () => {});
  const r = w.races.make(0, 7, [c, d], 0);
  const end = places[r.end];
  for (const [i, p] of [c, d].entries()) {
    Object.assign(
      p.car,
      body({ x: end.x + 10 + (i ? 0 : 0.1), y: end.y + (i ? 2 : -2) }, Math.PI),
      { vx: -30 },
    );
    p.meters = 550;
  }
  w.advance();
  assert.deepEqual(
    [a, b, c, d].map((p) => p.user.stats.wins),
    [1, 0, 0, 1],
  );
  for (const p of [a, b, c, d]) {
    assert.equal(p.user.stats.races, 1);
    assert.deepEqual(Object.keys(p.user.best), [
      p === a || p === b ? "3-4" : "7-11",
    ]);
  }
  assert.equal(w.races.active.size, 0);
});

test("the five minute deadline includes the boundary but not the next fraction", () => {
  const { w, a, b, r, end } = grid();
  a.car.x = end.x - 9;
  w.tick = r.go + 60 * 300 - 1;
  w.advance();
  assert.equal(a.user.best["3-4"], 18000);
  w.advance();
  assert.equal(b.user.stats.races, 0);
  assert.equal(w.races.active.size, 0);
});

test("distance and time checks use first contact, not the end of the step", () => {
  const { w, a, b, r } = grid();
  a.meters = 195.7;
  b.car.x += 0.18;
  w.tick = r.go + 124;
  w.advance();
  assert.equal(r.rank, 0);
  w.advance();
  assert.equal(a.user.stats.races, 1);
  assert.equal(b.user.stats.races, 1);
});

test("a same-tick arrest keeps the win, fines once and replaces the reset point", () => {
  const { w, a, b, end, token } = grid();
  Object.assign(a.car, { x: end.x - 10.005, y: end.y, vx: 1 });
  Object.assign(a, { law: "追逐", heat: 1, control: 99.9, lastSeen: w.tick });
  const unit = new Traffic().bots.find((o) => o.police)!;
  Object.assign(unit, body({ x: a.car.x - 4.7, y: a.car.y }, 0), {
    target: a.id,
    unit: 0,
  });
  w.traffic.bots.push(unit);
  w.advance();
  const profile = w.store.open(token, "", 0).profile;
  assert.equal(profile.stats.busted, 1);
  assert.equal(profile.stats.wins, 1);
  assert.equal(profile.cash, 5200 + 837 - 180);
  assert.equal(b.user.stats.races, 1);
  assert.deepEqual(a.safe, spawn);
  assert.equal(a.resetAt, w.tick + 480);
});

test("offline coasting on the last retained tick counts once and survives re-entry", () => {
  const { w, a, b, token } = grid();
  a.offline = w.tick + 1;
  a.keys = 2;
  b.offline = w.tick;
  assert.equal(w.active().length, 0);
  w.advance();
  assert.equal(a.keys, 0);
  assert.equal(a.user.stats.races, 1);
  assert.equal(b.user.stats.races, 0);
  assert(!w.users.has(b.id));
  assert.equal(w.races.active.size, 0);
  const cash = a.user.cash;
  assert.equal(
    w.enter(token, "", 0, () => {}),
    a,
  );
  w.advance();
  assert.equal(a.user.cash, cash);
  assert.equal(a.user.stats.races, 1);
});

test("reset cooldown begins on leaving even after long input silence", () => {
  const { w, a } = grid();
  w.advance();
  const x = a.car.x;
  a.car.x += 4;
  w.tick += 479;
  w.command(a, { kind: "reset" });
  assert.equal(a.car.x, x + 4);
  w.tick++;
  w.command(a, { kind: "reset" });
  assert.equal(a.car.x, x);
  assert.equal(a.car.vx, 0);
});
