import { places, dist, street, type XY } from "../../packages/map-data";
import { body } from "../../packages/physics";
import type { Driver } from "./driver";
type Race = {
  id: number;
  start: number;
  end: number;
  grid: number;
  go: number;
  drivers: Driver[];
  bonus?: number;
  rank: number;
  total: number;
};
// Squared metres. Allow for subtracting kilometre-scale city coordinates
// at the boundary (about 5e-12 m radially at the 10 m finish radius).
const boundaryError = 1e-10;
const timeLimit = 60 * 300;
// Order finishers by the first intersection with the finish disk within a tick.
export function arrival(x: number, y: number, to: XY, end: XY) {
  const dx = to.x - x,
    dy = to.y - y;
  x -= end.x;
  y -= end.y;
  const c = x * x + y * y - 100;
  if (c <= boundaryError) return 0;
  const a = dx * dx + dy * dy,
    b = x * dx + y * dy;
  if (b >= 0) return; // Stationary or moving away.
  // Test the closest point on the segment, not the infinite line.
  const u = Math.min(1, -b / a);
  const gap = (x + u * dx) ** 2 + (y + u * dy) ** 2 - 100;
  if (gap > boundaryError) return;
  if (Math.abs(gap) <= boundaryError) return u;
  const discriminant = 100 * a - (x * dy - y * dx) ** 2;
  const f = c / (-b + Math.sqrt(Math.max(0, discriminant)));
  if (Number.isFinite(f)) return Math.min(1, f);
}
export type RaceStep = { p: Driver; x: number; y: number };
export function gridSlot(start: XY, dir: number, i: number) {
  return {
    x: start.x - Math.floor(i / 2) * 5.5 * dir,
    y: start.y + (i % 2 ? 2 : -2),
    a: dir === 1 ? 0 : Math.PI,
  };
}
const starts = [3, 4, 5, 6, 7];
const pools: Record<number, number[]> = {
  3: [4, 5, 7, 6, 10],
  4: [3, 9, 5, 7],
  5: [10, 6, 3, 7],
  6: [7, 4, 5],
  7: [9, 11, 6, 3],
};
export class Races {
  active = new Map<number, Race>();
  seq = 0;
  private broadcast?: {
    start: number;
    end: number;
    closes: number;
    bonus: number;
    race?: Race;
  };
  spotlight(t: number) {
    const f = this.broadcast;
    if (!f || t >= f.closes || (f.race && !this.active.has(f.race.id))) return;
    const { start, end, closes, bonus } = f;
    return { start, end, closes, bonus, count: f.race?.drivers.length ?? 0 };
  }
  private radio(t: number, users: Driver[]) {
    const interval = 18000;
    if (t % interval !== 900) return;
    const turn = Math.floor(t / interval);
    const start = starts
      .map((_, i) => starts[(turn + i) % starts.length])
      .find(
        (id) =>
          ![...this.active.values()].some(
            (r) => r.start === id && r.go + 180 > t,
          ),
      );
    if (!start) return;
    const pool = pools[start],
      end = pool[Math.floor(turn / starts.length) % pool.length];
    this.broadcast = { start, end, closes: t + 5400, bonus: 200 };
    for (const p of users)
      if (!p.offline && !p.race && !p.law)
        p.notify(
          "星港电台 98.6   限时加奖 +200 CR\n" +
            places[start].name +
            "  >  " +
            places[end].name +
            "   到场报名",
        );
  }
  events() {
    return [...this.active.values()]
      .filter((r) => r.drivers[0]?.race?.phase === "集合")
      .map((r) => r.start);
  }
  leave(p: Driver, t: number) {
    const r = this.active.get(p.raceId);
    if (r) {
      r.drivers = r.drivers.filter((v) => v !== p);
      if (!r.drivers.length) this.active.delete(r.id);
    }
    p.race = undefined;
    p.raceId = 0;
    p.trace = [];
    p.resetAt = Math.max(p.resetAt, t + 480);
    const { x, y, a } = p.car;
    if (street(p.car)) p.safe = { x, y, a };
  }
  add(r: Race, p: Driver) {
    p.invite = undefined;
    p.raceId = r.id;
    r.drivers.push(p);
    r.total = r.drivers.length;
    p.race = {
      start: r.start,
      end: r.end,
      t: 0,
      place: 1,
      count: r.total,
      phase: "集合",
    };
  }
  make(t: number, start: number, drivers: Driver[], delay: number) {
    const feature =
      delay > 0 && this.spotlight(t)?.start === start
        ? this.broadcast
        : undefined;
    const pool = pools[start],
      end = feature?.end ?? pool[this.seq % pool.length];
    const r: Race = {
      id: ++this.seq,
      start,
      end,
      grid: t + delay,
      go: t + delay + 180,
      drivers: [],
      rank: 0,
      total: 0,
    };
    if (feature) {
      r.bonus = feature.bonus;
      feature.race = r;
      feature.closes = r.grid;
    }
    this.active.set(r.id, r);
    for (let p of drivers) this.add(r, p);
    return r;
  }
  command(p: Driver, kind: string, t: number, all: Driver[]) {
    if (kind === "no") {
      p.invite?.from.notify("对方婉拒了约战");
      p.invite = undefined;
      return;
    }
    if (kind === "leave" && p.race) {
      this.leave(p, t);
      p.notify("已退出本场赛事");
      return;
    }
    if (p.race || p.law) return;
    if (kind === "duel") {
      p.blink = t + 124;
      if (t < p.cool) return p.notify("约战冷却中");
      p.cool = t + 600;
      const b = all
        .filter(
          (o) =>
            o !== p &&
            !o.offline &&
            !o.race &&
            !o.law &&
            !o.invite &&
            o.user.settings.invite &&
            dist(p.car, o.car) < 22,
        )
        .sort((a, b) => dist(a.car, p.car) - dist(b.car, p.car))[0];
      if (!b) return p.notify("附近暂无可约战车手");
      b.invite = { from: p, until: t + 600 };
      p.notify("双闪约战已发给 " + b.user.name);
    } else if (kind === "accept" && p.invite && p.user.settings.invite) {
      const b = p.invite.from;
      p.invite = undefined;
      if (b.race || b.offline || b.law || dist(p.car, b.car) > 110)
        return p.notify("约战已失效");
      const start = starts
        .slice()
        .sort((a, b) => dist(places[a], p.car) - dist(places[b], p.car))[0];
      if (
        [...this.active.values()].some(
          (r) => r.start === start && r.go + 180 > t,
        )
      )
        return p.notify("发车线正在使用");
      this.make(t, start, [p, b], 0);
    } else if (kind === "join") {
      const start = starts.find((i) => dist(places[i], p.car) < 11);
      if (!start) return p.notify("请驶入地图上的公共发车线");
      let r = [...this.active.values()].find(
        (r) => r.start === start && r.go + 180 > t,
      );
      if (!r) this.make(t, start, [p], 900);
      else if (r.grid > t && r.drivers.length < 8) this.add(r, p);
      else p.notify("此轮已封闭报名");
    }
  }
  update(t: number, all: Driver[]) {
    this.radio(t, all);
    for (let r of this.active.values()) {
      let start = places[r.start],
        end = places[r.end];
      if (t < r.grid)
        for (let p of [...r.drivers])
          if (dist(start, p.car) > 22 || p.law) {
            this.leave(p, t);
            p.notify("已离开发车区");
          }
      if (t === r.grid || t === r.grid + 1) {
        if (!r.drivers.length) continue;
        let dir = end.x > start.x ? 1 : -1;
        r.total = r.drivers.length;
        r.drivers.forEach((p, i) => {
          if (p.race!.phase !== "集合") return;
          p.safe = gridSlot(start, dir, i);
          Object.assign(p.car, body(p.safe, p.safe.a));
          p.trace = [];
          p.meters = 0;
          p.peak = 0;
          p.send({
            sound: "ready",
            ghost:
              r.total === 1 && p.user.settings.ghost
                ? (p.store.replay(p.id, r.start + "-" + r.end) ?? null)
                : null,
          });
        });
      }
      if (t >= r.go && (t - r.go) % 10 === 0)
        for (let { car, trace } of r.drivers)
          trace.push([
            Math.round(car.x * 100),
            Math.round(car.y * 100),
            Math.round(car.a * 1000),
          ]);
      let order = [...r.drivers].sort(
        (a, b) => dist(a.car, end) - dist(b.car, end),
      );
      for (let p of [...r.drivers]) {
        if (t > r.go + timeLimit) {
          this.leave(p, t);
          p.notify("赛事超时");
          continue;
        }
        let phase = t < r.grid ? "集合" : t < r.go ? "发车" : "竞速";
        p.race = {
          start: r.start,
          end: r.end,
          phase,
          t: t - (phase === "集合" ? r.grid : r.go),
          place: r.rank + order.indexOf(p) + 1,
          count: r.total,
          bonus: r.bonus,
        };
        if (t === r.go) p.send({ sound: "go" });
      }
    }
  }
  finish(t: number, steps: RaceStep[]) {
    const hits: { p: Driver; r: Race; f: number; slot: number }[] = [];
    for (const { p, x, y } of steps) {
      const r = this.active.get(p.raceId);
      if (!r || t < r.go || p.race?.phase !== "竞速") continue;
      const segment = Math.hypot(p.car.x - x, p.car.y - y);
      const f = arrival(x, y, p.car, places[r.end]);
      if (f === undefined) {
        p.meters += segment;
        continue;
      }
      const time = t - r.go + f;
      const minimum = dist(places[r.start], places[r.end]) - 25;
      if (
        p.meters + segment * f >= minimum &&
        time / 60 >= minimum / 94 &&
        time <= timeLimit
      ) {
        p.meters += segment * f;
        hits.push({ p, r, f, slot: r.drivers.indexOf(p) });
      } else p.meters += segment;
    }
    // Compare fractions before adding the world tick. Capture grid order
    // before any finisher is removed from the race.
    hits.sort((a, b) => a.f - b.f || a.slot - b.slot);
    for (const { p, r, f } of hits)
      if (p.raceId === r.id) this.settle(p, r, t, f);
  }
  private settle(p: Driver, r: Race, t: number, f: number) {
    const time = t - r.go + f,
      d = dist(places[r.start], places[r.end]);
    const u = p.user,
      key = r.start + "-" + r.end,
      old = u.best[key],
      best = !old || old > time,
      place = ++r.rank;
    const paid = u.paid[key] || 0,
      fresh = Date.now() - paid > 90000;
    const amount = fresh
        ? Math.round(
            240 +
              (r.bonus ?? 0) +
              d * 0.53 +
              (r.total > 1 ? 360 / place : 0) +
              (best ? 120 : 0),
          )
        : 0,
      rep = fresh ? Math.round(amount / 15) : 0;
    if (fresh) u.paid[key] = Date.now();
    if (best) {
      u.best[key] = time;
      p.store.saveReplay(p.id, key, {
        car: p.car.car,
        m: p.car.m,
        frames: p.trace,
      });
    }
    u.cash += amount;
    u.rep += rep;
    u.stats.races++;
    if (place === 1 && r.total > 1) u.stats.wins++;
    p.save();
    p.send({
      sound: "win",
      notice:
        (r.total === 1 ? "个人计时" : "第 " + place + " 名") +
        "  " +
        (time / 60).toFixed(2) +
        " s   " +
        Math.round(p.meters) +
        " m   " +
        Math.round(p.peak * 3.6) +
        " km/h\n+" +
        amount +
        " CR   +" +
        rep +
        " REP  " +
        (best
          ? "新纪录 " + (old ? "-" + ((old - time) / 60).toFixed(2) + " s" : "")
          : "") +
        (fresh
          ? r.bonus
            ? "  含电台加奖 " + r.bonus
            : ""
          : "  同路线奖励冷却"),
    });
    this.leave(p, t);
  }
}
