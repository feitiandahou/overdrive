import {
  roads,
  spawn,
  terrain,
  graph,
  key,
  dist,
  offset,
  network,
  clamp,
  rng,
  type XY,
  type Road,
} from "../../packages/map-data";
import { setup, cars } from "../../packages/game-data";
import { type Actor } from "../../packages/protocol";
import { body, speed, collide, step, wrap } from "../../packages/physics";
import { type Driver } from "./driver";
import { Lanes, type Bot } from "./lanes";
import { heatAt, pursuitTier, wave } from "../../packages/game-data/pursuit";
export const lawConfig = {
  fast: 154,
  extreme: 202,
  wrong: 106,
  decay: 7,
  warn: 48,
  pursue: 89,
  detect: 126,
  lose: 98,
  severeBonus: 0.28,
  capture: 4.3,
  grace: 900,
  penalty: 180,
  lostTicks: 120,
  warningTicks: 60,
  handoffRadius: 46,
  impactBonus: 90,
  controlSpeed: 10,
  controlRadius: 5,
  pincerRadius: 7.4,
  pincerTime: 3.55,
};
// Buildings occlude the camera ray between two in-game actors.
export function visible(a: XY, b: XY) {
  const dx = b.x - a.x,
    dy = b.y - a.y;
  const centre = { x: (a.x + b.x) * 0.5, y: (a.y + b.y) * 0.5 };
  for (const box of terrain.near(
    centre,
    Math.max(Math.abs(dx), Math.abs(dy)) * 0.5,
  )) {
    if (box.h < 2 || box.w < 2 || box.d < 2) continue;
    let lo = 0,
      hi = 1;
    const slab = (p: number, d: number, s: number) => {
      if (Math.abs(d) < 1e-6) return Math.abs(p) < s;
      const u = (-s - p) / d,
        v = (s - p) / d;
      lo = Math.max(lo, Math.min(u, v));
      hi = Math.min(hi, Math.max(u, v));
      return hi > lo;
    };
    if (
      slab(a.x - box.x, dx, box.w * 0.5) &&
      slab(a.y - box.y, dy, box.d * 0.5)
    )
      return false;
  }
  return true;
}
const tune = lawConfig;
function nearest(p: XY) {
  let best = Infinity,
    r = roads[0];
  for (let e of network.near(p, 84)) {
    let d = offset(p, e);
    if (d < best) {
      r = e;
      best = d;
    }
  }
  return r;
}
// Shortest travel distance over public roads. Cache per destination junction.
const routing = new Map<string, Map<string, number>>();
function costs(target: XY) {
  const cached = routing.get(key(target));
  if (cached) return cached;
  const cost = new Map<string, number>([[key(target), 0]]);
  const open = [target];
  while (open.length) {
    open.sort((l, r) => cost.get(key(r))! - cost.get(key(l))!);
    const p = open.pop()!;
    for (const next of graph.get(key(p)) || []) {
      let value = cost.get(key(p))! + dist(p, next);
      if (value < (cost.get(key(next)) ?? Infinity)) {
        cost.set(key(next), value);
        open.push(next);
      }
    }
  }
  routing.set(key(target), cost);
  return cost;
}
function pursue(b: Bot, target: XY) {
  const r = nearest(b),
    end = nearest(target);
  if (r === end) return target;
  let a = costs(end.a),
    z = costs(end.b);
  const estimate = (node: XY) =>
    Math.min(
      a.get(key(node))! + dist(end.a, target),
      z.get(key(node))! + dist(end.b, target),
    );
  const score = (node: XY) => dist(b, node) + estimate(node);
  let next = score(r.a) < score(r.b) ? r.a : r.b;
  if (dist(b, next) < Math.min(16, 5 + speed(b) * 0.22)) {
    if (key(next) === key(end.a) || key(next) === key(end.b)) return target;
    const turn = next;
    const candidates = [...graph.get(key(turn))!];
    candidates.sort(
      (x, y) => dist(x, turn) + estimate(x) - dist(y, turn) - estimate(y),
    );
    next = candidates[0];
  }
  return next;
}
// Prefer existing patrols ahead of the sighting. No unit teleports or
// queries the hidden driver position when dispatched.
export function dispatch(free: Bot[], p: Driver, slot: number) {
  const m = p.sight,
    v = Math.hypot(m.vx, m.vy);
  const score = (b: Bot) => {
    const distance = dist(b, m);
    if (slot < 3 || v < 10) return distance;
    const ahead = ((b.x - m.x) * m.vx + (b.y - m.y) * m.vy) / v;
    return distance + Math.max(0, Math.min(150, 1.65 * (v - ahead)));
  };
  return free.reduce((best, b) => (score(b) < score(best) ? b : best));
}
export function boxPressure(c: XY, visible: XY[]) {
  for (let i = 0; i < visible.length; i++)
    for (let j = i + 1; j < visible.length; j++) {
      const a = visible[i],
        b = visible[j];
      if (
        (a.x - c.x) * (b.x - c.x) + (a.y - c.y) * (b.y - c.y) <
        -0.28 * dist(a, c) * dist(b, c)
      )
        return true;
    }
  return false;
}
// Predict the next junction solely from the shared last visual observation.
// Interceptors follow the graph and must physically drive there.
export function assignment(b: Bot, p: Driver, d: number) {
  const m = p.sight,
    unit = b.unit ?? 0,
    v = Math.hypot(m.vx, m.vy);
  if (p.law === "搜索" || v < 2) return m;
  if (p.heat >= 4 && (unit === 1 || unit === 2) && d < 50 && v > 7) {
    const side = unit === 1 ? 1 : -1,
      phase = wave(p.heat, p.elapsed);
    const flank = phase === side;
    const r = nearest(m),
      lateral = (m.y - r.a.y) * r.dx - (m.x - r.a.x) * r.dy;
    const sign = m.vx * r.dx + m.vy * r.dy > 0 ? 1 : -1;
    // No side-by-side manoeuvre in alleys or against a kerb.
    const space = r.w / 2 - 1.23 - side * sign * lateral;
    const spread = space >= 2.65 ? side * 2.8 : 0;
    const forward =
      spread && flank ? Math.min(8, v * 0.24) : -(unit === 1 ? 5.8 : 10.6);
    return {
      x: m.x + (m.vx * forward - m.vy * spread) / v,
      y: m.y + (m.vy * forward + m.vx * spread) / v,
    };
  }
  if (p.heat >= 4 && unit >= 3 && d > 19 && v > 10) {
    const r = nearest(m);
    const ahead = m.vx * r.dx + m.vy * r.dy > 0 ? r.b : r.a;
    const gap = dist(ahead, m);
    if (
      gap > 7 &&
      gap < v * 3.2 &&
      (ahead.x - m.x) * m.vx + (ahead.y - m.y) * m.vy > 0
    ) {
      if (unit === 3) return ahead;
      const side = (graph.get(key(ahead)) ?? [])
        .filter(
          (node) =>
            key(node) !== key(r.a) &&
            key(node) !== key(r.b) &&
            Math.abs((node.x - ahead.x) * r.dx + (node.y - ahead.y) * r.dy) <
              dist(node, ahead) * 0.82,
        )
        .sort((a, c) => dist(a, b) - dist(c, b))[0];
      if (side) {
        const k = Math.min(0.5, 13 / Math.max(1, dist(ahead, side)));
        return {
          x: ahead.x + (side.x - ahead.x) * k,
          y: ahead.y + (side.y - ahead.y) * k,
        };
      }
    }
  }
  const offset = unit === 0 ? 0 : (unit % 2 ? 1 : -1) * Math.min(2.7, d * 0.16);
  const prediction =
    clamp(d / 110, 0.07, 0.46) + (unit ? Math.min(d / 80, 0.42) : 0);
  return {
    x: m.x + m.vx * prediction - (m.vy / v) * offset,
    y: m.y + m.vy * prediction + (m.vx / v) * offset,
  };
}
function align(b: Bot, r: Road) {
  b.unit = undefined;
  b.m[0] = 0;
  b.bypass = b.shoulder = 0;
  b.prev = b.next = undefined;
  b.reverse = b.stuck = b.wait = 0;
  b.keys = 0;
  b.a0 = r.a;
  b.b0 = r.b;
  b.u = clamp((b.x - r.a.x) * r.dx + (b.y - r.a.y) * r.dy, 0, r.len);
}
function plain(b: Bot): Actor {
  const {
    a0,
    b0,
    u,
    cruise,
    wait,
    target,
    stuck,
    prev,
    next,
    reverse,
    unit,
    shoulder,
    bypass,
    ...c
  } = b;
  return c;
}
export class Traffic {
  bots: Bot[] = [];
  private rand = rng(337);
  private lanes = new Lanes(this.rand);
  get cars() {
    return this.bots.map(plain);
  }
  constructor() {
    const rand = this.rand;
    for (let i = 0; i < 110; i++) {
      const police = i % 6 === 0,
        car = police ? 9 : [1, 6, 5, 0, 7, 10, 3, 8, 1][i % 9];
      let r =
        i === 0
          ? roads.find((e) => e.a.x === -205 && e.a.y === -1010)!
          : i === 1
            ? roads[6]
            : i === 6
              ? roads[7]
              : roads[Math.floor(rand() * roads.length)];
      let b: Bot = {
        ...body(r.a, Math.atan2(r.dy, r.dx)),
        id: "n" + i,
        name: "",
        keys: 0,
        car,
        m: setup(Math.floor(rand() * 8)),
        police,
        a0: r.a,
        b0: r.b,
        u: i === 0 ? 0 : i === 1 ? 34 : rand() * r.len,
        cruise: 8 + rand() * 6,
        wait: 0,
        stuck: 0,
      };
      b.x = r.a.x + r.dx * b.u - r.dy * 2;
      b.y = r.a.y + r.dy * b.u + r.dx * 2;
      if (b.police) b.m[0] = 0;
      this.bots.push(b);
    }
  }
  step(t: number, all: Driver[], wet = false) {
    this.lanes.advance(
      t,
      this.bots,
      all
        .filter((p) => p.race?.phase === "集合" || p.race?.phase === "发车")
        .map((p) => p.car),
      all
        .filter((p) => p.race?.phase !== "集合" && p.race?.phase !== "发车")
        .map((p) => p.car),
    );
    for (let b of this.bots) {
      if (b.target) {
        let p = all.find((p) => p.id === b.target);
        if (!p || !p.law) {
          b.target = undefined;
          b.siren = false;
          align(b, nearest(b));
          continue;
        }
        const search = p.law === "搜索",
          memory = p.sight;
        const d = dist(b, memory),
          tier = pursuitTier(p.heat);
        b.m[0] = p.heat >= 3 ? 6 : 0;
        const dest = assignment(b, p, d);
        const goal = d > 27 || !visible(b, dest) ? pursue(b, dest) : dest;
        const wing =
          !search &&
          p.heat >= 4 &&
          (b.unit === 1 || b.unit === 2) &&
          d < 50 &&
          Math.hypot(memory.vx, memory.vy) > 7;
        // A support car must not turn back across traffic after passing
        // its formation target. Fall in parallel until space opens up.
        const trailing =
          wing &&
          dist(dest, memory) > 4 &&
          (memory.x - dest.x) * memory.vx + (memory.y - dest.y) * memory.vy > 0;
        const overshot =
          trailing &&
          (dest.x - b.x) * memory.vx + (dest.y - b.y) * memory.vy < 0;
        const da = wrap(
          (overshot
            ? Math.atan2(memory.vy, memory.vx)
            : Math.atan2(goal.y - b.y, goal.x - b.x)) - b.a,
        );
        const cap = search ? 17 : p.law === "警告" ? 29 : tier.cap;
        let want = Math.min(
          cap,
          Math.max(6, cap / (1 + Math.abs(da) * 3.9)),
          search ? Math.max(0, (d - 2) * 1.35) : cap,
        );
        // Approach a slowing driver with a stopping envelope, otherwise
        // cruisers can push a surrendering car through the intersection.
        if (!search) {
          const projected = Math.max(
            0,
            memory.vx * Math.cos(b.a) + memory.vy * Math.sin(b.a),
          );
          const margin = p.law === "警告" ? 8.5 : !b.unit ? 4.42 : 4.8;
          const room = Math.max(0, d - margin);
          want = Math.min(
            want,
            Math.sqrt(projected * projected + 21 * room),
            Math.max(0, projected + (d - margin) * 1.8),
          );
        }
        if (wing) {
          const pace = Math.hypot(memory.vx, memory.vy);
          const delta =
            ((dest.x - b.x) * memory.vx + (dest.y - b.y) * memory.vy) / pace;
          want = Math.min(want, Math.max(0, pace + delta * 0.88));
        }
        // Leave braking room to the unit already on this line.
        for (const other of this.bots) {
          if (!other.target || other === b) continue;
          const x = other.x - b.x,
            y = other.y - b.y;
          if (Math.abs(x) > 16 || Math.abs(y) > 16) continue;
          const c = Math.cos(b.a),
            s = Math.sin(b.a),
            gap = x * c + y * s;
          if (
            gap > 0 &&
            Math.abs(y * c - x * s) < 2.15 &&
            Math.cos(b.a - other.a) > 0.42
          )
            want = Math.min(want, Math.max(0, speed(other) + (gap - 5.3) * 2));
        }
        const v = speed(b);
        const backwards = b.vx * Math.cos(b.a) + b.vy * Math.sin(b.a) < -0.15;
        let k = backwards
          ? 1
          : v > want + (want < 2 ? 0.22 : 0.75)
            ? 2
            : v < want - 0.3
              ? 1
              : 0;
        if (v < 1.4 && want > 3) b.stuck++;
        else b.stuck = 0;
        if (b.stuck > 70) {
          b.reverse = 48;
          b.stuck = 0;
        }
        const reverse = (b.reverse || 0) > 0;
        if (reverse) {
          b.reverse!--;
          k = 2;
        }
        if (Math.abs(da) > 0.052) k |= da > 0 !== reverse ? 8 : 4;
        b.keys = k;
        step(
          b,
          k,
          {
            ...cars[p.heat >= 3 ? 4 : 2],
            acc: tier.acc,
            turn: tier.turn,
            brake: 19,
            top: 285,
          },
          wet,
        );
        b.siren = !search;
      }
    }
  }
  enforce(t: number, p: Driver, onBusted: () => void) {
    let c = p.car,
      v = speed(c) * 3.6,
      near = Infinity,
      police: Bot[] = [],
      assigned: Bot[] = [],
      close: Bot[] = [],
      contact = Infinity;
    for (let b of this.bots) {
      let d = dist(b, c);
      if (b.police) {
        if (b.target === p.id) {
          assigned.push(b);
          if (d < tune.detect && visible(b, c)) {
            contact = Math.min(contact, d);
            if (d < tune.pincerRadius) close.push(b);
          }
        } else if (!b.target) {
          police.push(b);
          if (d < tune.detect && d < near && visible(b, c)) near = d;
        }
      }
      if (d < 5.8 && p.race?.phase !== "发车") {
        let impact = collide(c, b, c.car, b.car, !b.target);
        if (!b.police && impact > 18 && p.crashAt < t && v > 75) {
          p.crashAt = t + 90;
          p.danger += 32;
          if (p.law === "追逐" && t - p.lastSeen < 30)
            p.elapsed += tune.impactBonus;
        }
      }
    }
    if (t < p.grace || p.race?.phase === "发车") return;
    let rate = v > tune.extreme ? 30 : v > tune.fast ? 17 : 0;
    if (v > tune.wrong) {
      const r = nearest(c),
        lane = (c.y - r.a.y) * r.dx - (c.x - r.a.x) * r.dy;
      if (Math.abs(lane) < r.w / 2 && lane * (c.vx * r.dx + c.vy * r.dy) < -32)
        rate += 11;
    }
    p.danger = clamp(p.danger + (rate || -tune.decay) / 60, 0, 150);
    if (!p.law && p.danger >= tune.warn && near < tune.detect) {
      p.law = "警告";
      p.warn = t;
      p.notify("警告  请减速行驶");
      p.send({ sound: "warn" });
    }
    if (!p.law) return;
    if (
      contact < tune.lose ||
      (p.law === "警告" && Math.min(near, contact) < tune.detect)
    ) {
      p.sight = { x: c.x, y: c.y, vx: c.vx, vy: c.vy };
    }
    if (p.law === "警告") {
      if (
        p.danger < 32 ||
        (t - p.warn > 480 && (!rate || Math.min(near, contact) >= tune.detect))
      ) {
        this.clear(p, t);
        return;
      }
      if (
        p.danger >= tune.pursue &&
        rate &&
        t - p.warn >= tune.warningTicks &&
        (Math.min(near, contact) < tune.detect ||
          t - p.warn <= tune.warningTicks + 3)
      ) {
        p.law = "追逐";
        p.heat = 1;
        p.elapsed = 0;
        p.lastSeen = t;
        p.notify(
          "被通缉  停车长按 " +
            p.user.settings.keys.give.replace(/^Key/, "") +
            " 可主动认罚",
        );
      }
    }
    if (
      assigned.length < pursuitTier(p.heat).units &&
      police.length &&
      p.law !== "搜索"
    ) {
      let b = dispatch(police, p, assigned.length);
      b.target = p.id;
      b.unit = assigned.length;
    }
    if (!p.heat) return;
    if (p.law === "追逐" && contact < tune.lose) {
      p.elapsed += 1 + (rate > 0 ? tune.severeBonus : 0);
      const heat = heatAt(p.elapsed);
      if (heat > p.heat) {
        p.heat = heat;
        p.notify(heat + " 星  " + pursuitTier(heat).title);
        p.send({ sound: "warn" });
      }
    }
    p.give = v < 4 && p.keys & 256 ? p.give + 1 : 0;
    // A nearby free patrol can resume the search only on direct visual contact.
    if (p.law === "搜索" && contact >= tune.lose && near < tune.handoffRadius) {
      const local = police.find(
        (o) => dist(o, c) <= near + 0.01 && visible(o, c),
      );
      if (local) {
        local.unit = assigned.length;
        if (assigned.length >= pursuitTier(p.heat).units) {
          const retired = assigned.sort((a, b) => dist(b, c) - dist(a, c))[0];
          local.unit = retired.unit;
          retired.target = undefined;
          retired.siren = false;
          align(retired, nearest(retired));
        }
        local.target = p.id;
        contact = near;
        p.sight = { x: c.x, y: c.y, vx: c.vx, vy: c.vy };
        p.notify("巡警重新发现了你");
      }
    }
    if (contact < tune.lose) {
      p.lastSeen = t;
      p.law = "追逐";
      p.search = 0;
    } else if (t - p.lastSeen > tune.lostTicks) {
      p.law = "搜索";
      p.search =
        pursuitTier(p.heat).seconds * 60 - (t - p.lastSeen - tune.lostTicks);
      if (p.search <= 0) {
        let amount = p.heat * 360;
        p.user.stats.escaped++;
        p.user.cash += amount;
        p.user.rep += p.heat * 24;
        p.notify("摆脱追逐   +" + amount + " CR   +" + p.heat * 24 + " REP");
        p.save();
        this.clear(p, t);
        return;
      }
    }
    p.boxed =
      p.heat >= 4 &&
      p.law === "追逐" &&
      contact < tune.controlRadius &&
      v < tune.controlSpeed &&
      boxPressure(c, close);
    p.control = clamp(
      p.control +
        (contact < tune.controlRadius && v < tune.controlSpeed
          ? 100 / (p.boxed ? tune.pincerTime : tune.capture)
          : -32) /
          60,
      0,
      100,
    );
    if (p.give > 120 || p.control >= 100) {
      let fine = Math.min(p.user.cash, 800, tune.penalty * p.heat);
      p.user.cash -= fine;
      p.user.stats.busted++;
      p.notify((p.give > 120 ? "主动认罚" : "被捕") + "   −" + fine + " CR");
      onBusted();
      Object.assign(c, body());
      p.safe = { ...spawn };
      p.save();
      this.clear(p, t);
    }
  }
  clear(p: Driver, t: number) {
    p.law = "";
    p.control = p.give = p.search = p.elapsed = p.heat = p.danger = 0;
    p.boxed = false;
    p.grace = t + tune.grace;
    for (let b of this.bots)
      if (b.target === p.id) {
        b.target = undefined;
        b.siren = false;
        align(b, nearest(b));
      }
  }
}
