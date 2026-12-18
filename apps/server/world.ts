import { Driver, type Send } from "./driver";
import { cleanSettings, Store } from "./store";
import { dist, places, spawn, street, Grid } from "../../packages/map-data";
import { step, speed, body, collide } from "../../packages/physics";
import { type Actor, type State } from "../../packages/protocol";
import { Races, type RaceStep } from "./races";
import { Traffic } from "./traffic";
// Ordered parking bays, then overflow lanes clear of the waterfront junctions.
export const spawnSlots = [spawn];
for (let i = 1; i < 16; i++)
  spawnSlots.push({
    x: [4.9, 12, 17, -17, -21, 7, 14, 19][i % 8],
    y: i < 8 ? 2 : -2,
    a: spawn.a,
  });
for (let ring = 0; ring < 21; ring++)
  for (const side of [1, -1]) {
    const x = (ring + 0.5) * 5.6 * side;
    if (Math.abs(x - 24) < 6 || Math.abs(x + 29) < 6) continue;
    spawnSlots.push({ x, y: 14.65, a: 0 }, { x, y: 9.35, a: Math.PI });
  }

export class World {
  users = new Map<string, Driver>();
  tick = 0;
  races = new Races();
  traffic = new Traffic();
  constructor(public store: Store) {}
  get hour() {
    return (21.5 + this.tick / 3600) % 24;
  }
  get rain() {
    return this.tick % 28800 < 7200;
  }
  enter(token: string, name: string, id: number, send: Send) {
    const acc = this.store.open(token, name, id);
    let p = this.users.get(acc.id);
    if (!p) {
      p = new Driver(acc.id, acc.profile, this.store, send);
      const occupied = [...this.users.values()];
      const best =
        spawnSlots.find((spot) => {
          const road = spot.y > 6;
          return (
            occupied.every((o) => dist(o.car, spot) > (road ? 5 : 4.3)) &&
            (!road || this.traffic.bots.every((o) => dist(o, spot) > 6))
          );
        }) ?? spawn;
      Object.assign(p.car, best);
      p.safe = { ...best };
      this.users.set(p.id, p);
    }
    p.offline = 0;
    p.send = send;
    p.keys = 0;
    p.ack = 0;
    send({ token: acc.token, user: p.user, identity: p.id });
    return p;
  }
  command(p: Driver, msg: any) {
    const t = this.tick;
    if (!msg || typeof msg !== "object") return;
    const { kind, id, value } = msg;
    switch (kind) {
      case "input":
        if (
          Number.isSafeInteger(value) &&
          value >= 0 &&
          value <= 2047 &&
          Number.isSafeInteger(id) &&
          id > p.ack
        ) {
          p.ack = id;
          p.keys = p.user.settings.boost ? value : value & ~32;
          p.inputAt = t;
        }
        break;
      case "settings":
        p.user.settings = cleanSettings(value);
        if (!p.user.settings.invite) p.invite = undefined;
        p.save();
        break;
      case "reset":
        if (p.race || p.law || p.resetAt > t)
          return p.notify("赛事和追逐中不可复位，冷却 8 秒");
        Object.assign(p.car, body(p.safe, p.safe.a));
        p.resetAt = t + 480;
        p.notify("已复位至最近安全路面");
        break;
      case "board":
        p.send({ board: this.store.rank() });
        break;
      case "buy":
      case "equip":
      case "kit":
      case "tune":
        p.trade(kind, id, value);
        break;
      case "say":
        if (p.chatAt <= t && typeof value === "string" && value.trim()) {
          p.chatAt = t + 150;
          for (const o of this.users.values())
            if (dist(o.car, p.car) < 95)
              o.notify(p.user.name + "　" + value.trim().slice(0, 48));
        }
        break;
      default:
        this.races.command(p, kind, t, [...this.users.values()]);
    }
  }
  active() {
    return [...this.users.values()].filter((u) => !u.offline);
  }
  advance() {
    let t = ++this.tick;
    for (const p of this.users.values())
      if (p.offline && p.offline < t) {
        this.races.leave(p, t);
        this.users.delete(p.id);
      }
    const all = [...this.users.values()];
    this.races.update(t, all);
    this.traffic.step(t, all, this.rain);
    const steps: RaceStep[] = [];
    for (const p of all) {
      const c = p.car;
      if (p.offline || t - p.inputAt > 30) p.keys = 0;
      if (
        p.invite &&
        (p.invite.until < t || p.invite.from.offline || p.invite.from.race)
      )
        p.invite = undefined;
      c.keys = p.keys;
      c.hazard = p.blink > t;
      if (p.race?.phase === "发车") continue;
      let x = c.x,
        y = c.y;
      step(c, p.keys, p.config, this.rain);
      if (p.race?.phase === "竞速") {
        p.peak = Math.max(p.peak, speed(c));
        steps.push({ p, x, y });
      }
      if (t % 120 === 0 && street(c) && speed(c) > 3)
        p.safe = { x: c.x, y: c.y, a: c.a };
      if (t % 30 === 0 && !p.offline)
        places.forEach((l, i) => {
          if (i >= 4 && dist(c, l) < 12 && !p.user.found.includes(i)) {
            p.user.found.push(i);
            p.user.cash += 120;
            p.user.rep += 5;
            p.save();
            p.notify("探索 " + l.name + "   +120 CR  +5 REP");
          }
        });
    }
    if (steps.length) this.races.finish(t, steps);
    for (let i = 0; i < all.length; i++) {
      const p = all[i],
        c = p.car;
      if (p.race?.phase === "发车") continue;
      for (let j = i + 1; j < all.length; j++) {
        const b = all[j];
        if (b.race?.phase === "发车" || dist(c, b.car) > 6) continue;
        collide(c, b.car, c.car, b.car.car);
      }
      this.traffic.enforce(t, p, () => this.races.leave(p, t));
    }
  }
  sync() {
    const all = this.active(),
      grid = new Grid<Actor>();
    for (let o of [...this.traffic.cars, ...all.map((p) => p.car)])
      grid.add(o, o.x, o.y, 0, 0);
    for (let p of all) {
      let c = p.car,
        others = grid.near(c, 120).filter((o) => o !== c && dist(c, o) < 117);
      const snap: State = {
        tick: this.tick,
        online: all.length,
        hour: this.hour,
        rain: this.rain,
        me: c,
        others,
        race: p.race,
        law: p.law,
        heat: p.heat,
        control: p.control,
        boxed: p.boxed || undefined,
        danger: p.danger,
        search: p.search,
        give: p.give,
        feature: this.races.spotlight(this.tick),
        invite: p.invite?.from.user.name,
        events: this.races.events(),
        ack: p.ack,
      };
      p.send({ state: snap });
    }
  }
}
