import WebSocket from "ws";
import assert from "node:assert/strict";
import { start } from "./fixture.mjs";
import { approach } from "./meet.ts";
import { dist, places } from "../packages/map-data/index.ts";
import { setTimeout as wait } from "node:timers/promises";
// No position injection. Drive from each assigned parking bay via the public protocol.
const { url, stop, folder } = await start(17428);
console.log(folder);
let browser, page;
const errors = [];
const cars = [];
let origin;
try {
  for (let i = 0; i < 8; i++) {
    const ws = new WebSocket(url.replace("http", "ws") + "/city");
    const send = (m) => ws.send(JSON.stringify(m));
    const car = { ws, n: 0, notices: [] };
    cars.push(car);
    await new Promise((resolve, reject) => {
      ws.on("error", reject);
      ws.on("open", () =>
        send({
          kind: "enter",
          name: [
            "夜行",
            "潮声",
            "海风",
            "薄荷",
            "飞鸟",
            "流星",
            "星河",
            "赤木",
          ][i],
          token: "",
          car: process.env.MIXED === "1" ? [2, 2, 2, 5, 2, 0, 0, 5][i] : 2,
        }),
      );
      ws.on("message", (msg) => {
        const m = JSON.parse(msg);
        if (m.user) {
          car.u = m.user;
          resolve();
        }
        if (m.notice) car.notices.push(m.notice);
        if (!m.delta) return;
        const s = m.delta.base;
        car.s = s;
        if (!origin || s.tick < origin) return;
        if (s.race?.phase === "发车" && !car.grid)
          car.grid = { x: s.me.x, y: s.me.y, n: s.race.count };
        const scored = car.u.stats.races;
        if (!scored && !s.race && dist(s.me, places[3]) < 10.8)
          send({ kind: "join" });
        const value = scored ? 0 : approach({ ...s, tick: s.tick - origin }, i);
        send({ kind: "input", id: ++car.n, value });
      });
    });
  }
  for (let i = 0; i < 300 && !cars.every((o) => o.s?.online === 8); i++)
    await wait(15);
  assert(cars.every((o) => o.s?.online === 8));
  origin = cars[0].s.tick + 6;
  for (let i = 0; i < 420; i++) {
    await wait(100);
    if (i === 64 && process.env.WATCH === "1") {
      const { chromium } = await import("playwright-core");
      browser = await chromium.launch({
        channel: process.env.BROWSER || "chrome",
      });
      page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
      page.on("pageerror", (err) => errors.push(err.message));
      await page.goto(url);
      await page.getByLabel("车手昵称").fill("南堤观赛");
      await page.keyboard.press("Enter");
      await page.locator(".hud").waitFor();
    }
    if (page && i === 105)
      await page.screenshot({ path: folder + "/21-meet.png" });
    if (page && cars.every((c) => c.grid) && !page.taken) {
      page.taken = true;
      await wait(540);
      await page.screenshot({ path: folder + "/22-eight.png" });
    }
    if (i % 60 === 0)
      console.log(
        "t",
        cars[0].s.tick,
        cars
          .map((o) =>
            [
              Math.round(o.s.me.x),
              Math.round(o.s.me.y),
              o.s.race?.phase ?? o.u.stats.races,
            ].join("/"),
          )
          .join(" "),
      );
    if (cars.every((o) => o.u.stats.races === 1)) break;
  }
  console.log(
    "grid",
    cars.map((c) => c.grid),
  );
  const order = cars.map(
    (c) => c.notices.find((n) => n.includes("km/h"))?.split("\n")[0],
  );
  console.log("results", order);
  assert(cars.every((c) => c.grid?.n === 8 && c.u.stats.races === 1));
  assert.equal(
    cars.reduce((s, c) => s + c.u.stats.wins, 0),
    1,
  );
  assert.equal(new Set(order.map((o) => o.match(/第 (\d) 名/)[1])).size, 8);
  cars.forEach(({ u, notices }, i) => {
    const place = Number(order[i].match(/第 (\d) 名/)[1]);
    assert(place >= 1 && place <= 8);
    assert.equal(notices.filter((n) => n.includes("km/h")).length, 1);
    const prize = Math.round(240 + 221 * 0.53 + 360 / place + 120);
    assert.equal(u.cash, 5200 + prize + 120 * u.found.length);
    assert.equal(u.rep, Math.round(prize / 15) + 5 * u.found.length);
  });
  assert.deepEqual(errors, []);
  console.log("CONVOY PASS");
} finally {
  for (const { ws } of cars) ws.close();
  await browser?.close();
  stop();
}
