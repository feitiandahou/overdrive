import { chromium } from "playwright-core";
import { Decoder } from "../packages/protocol/delta.ts";
import { start } from "./fixture.mjs";
import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";
const { url, stop, folder } = await start(17423);
console.log("captures", folder);
const browser = await chromium.launch({
  channel: process.env.BROWSER || "chrome",
  args: [
    "--disable-background-timer-throttling",
    "--disable-renderer-backgrounding",
    "--disable-backgrounding-occluded-windows",
  ],
});
const errors = [];
async function until(fn, label, ms = 5000) {
  for (let i = 0; i < ms; i += 50) {
    if (fn()) return;
    await wait(50);
  }
  throw Error(label);
}
async function client(name, width, height) {
  const context = await browser.newContext({ viewport: { width, height } });
  const decoder = new Decoder(),
    p = await context.newPage(),
    d = { p, context, name, notes: [], frames: 0 };
  d.photo = async (n) => p.screenshot({ path: folder + "/" + n + ".png" });
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  p.on("websocket", (socket) =>
    socket.on("framereceived", ({ payload }) => {
      let msg = JSON.parse(String(payload));
      if (msg.delta) {
        d.s = decoder.unpack(msg.delta);
        d.frames++;
      }
      if (msg.delta && d.s.law !== d.law) {
        d.law = d.s.law;
        console.log(name, "law", d.law, d.s.tick, Math.round(d.s.me.x));
        if (d.law) {
          d.stages ??= new Set();
          d.stages.add(d.law);
          if (name === "潮声" && !d.lock) {
            d.lock = true;
            setTimeout(
              () =>
                d
                  .photo("pursuit-" + d.law)
                  .catch(() => {})
                  .finally(() => (d.lock = false)),
              125,
            );
          }
        }
      }
      if (msg.user) d.u = msg.user;
      if (msg.notice) {
        d.notes.push(msg.notice);
        console.log(name, msg.notice);
      }
    }),
  );
  await p.goto(url);
  await p.locator("input").first().waitFor();
  await wait(430);
  if (width === 1440) await d.photo("01-welcome");
  await p.getByLabel("车手昵称").fill(name);
  await p.keyboard.press("Enter");
  await until(() => d.s, "enter");
  await wait(540);
  return d;
}
let a, b;
try {
  a = await client("潮声", 1440, 810);
  await a.photo("02-drive");
  let perf = await a.p.evaluate(async () => {
    let deltas = [],
      last = performance.now();
    for (let i = 0; i < 180; i++) {
      let now = await new Promise((r) => requestAnimationFrame(r));
      if (i > 0) deltas.push(now - last);
      last = now;
    }
    return {
      average: (1000 * deltas.length) / deltas.reduce((a, b) => a + b),
      p95ms: deltas.sort((a, b) => a - b)[Math.floor(0.95 * deltas.length)],
    };
  });
  console.log("stationary Chrome 1440x810", perf);
  await a.p.keyboard.press("m");
  await wait(300);
  await a.photo("03-map");
  await a.p.keyboard.press("Escape");
  await a.p.keyboard.press("e");
  await wait(220);
  await a.photo("04-garage");
  await a.p.keyboard.press("Escape");
  b = await client("星河", 1280, 720);
  await until(() => a.s.online === 2 && b.s.online === 2, "online");
  for (const [x, y] of [
    [a, b],
    [b, a],
  ])
    assert(x.s.others.some((o) => o.name === y.name));
  await a.photo("05-pair");
  console.log("two players", a.s.tick, b.s.tick, a.s.me.x, b.s.me.x);
  const npc = a.s.others.find(
    (o) => !o.name && b.s.others.some((l) => l.id === o.id),
  );
  if (npc)
    assert(Math.abs(npc.x - b.s.others.find((l) => l.id === npc.id).x) < 4);
  await b.p.keyboard.press("Escape");
  await b.p.getByText("游戏设置", { exact: true }).click();
  await b.p.getByText("接受所有人", { exact: true }).click();
  await until(() => !b.u.settings.invite, "invites off");
  await a.p.keyboard.press("q");
  await wait(320);
  assert(!b.s.invite);
  assert(a.notes.some((n) => n.includes("暂无可约战")));
  await b.p.getByText("完全关闭", { exact: true }).click();
  await b.p.keyboard.press("Escape");
  await until(() => b.u.settings.invite, "invites on");
  await until(
    () => a.s.tick >= 530,
    "align the two production clients to a reproducible traffic cycle",
  );
  await b.p.keyboard.press("q");
  await until(() => a.s.invite, "invite");
  await a.photo("06-invite");
  await a.p.keyboard.press("e");
  await until(() => a.s.race && b.s.race, "countdown");
  await wait(550);
  await b.photo("07-grid");
  await Promise.all([a, b].map((o) => o.p.keyboard.down("w")));
  await until(() => a.s.race?.phase === "竞速", "start");
  // A traffic collision can knock the driver off the boulevard. Correct
  // heading with the same A/D inputs as the player, without touching state.
  let correction = "",
    steering = false;
  if (process.env.CHASE === "1") {
    await a.p.keyboard.down("Shift");
    a.assist = setInterval(async () => {
      if (steering) return;
      steering = true;
      try {
        const car = a.s.me;
        const aim = car.x < 220 ? (car.y < 12 ? 9.4 : 14.6) : 15.7;
        const error =
          Math.atan2(aim - car.y, Math.max(10, car.vx * 0.65)) -
          car.a -
          car.steer * 0.13;
        const key = error < -0.043 ? "a" : error > 0.043 ? "d" : "";
        if (correction !== key) {
          if (correction) await a.p.keyboard.up(correction);
          if (key) await a.p.keyboard.down(key);
          correction = key;
        }
      } catch (e) {
        errors.push(String(e));
      } finally {
        steering = false;
      }
    }, 38);
  }
  const driveFrames = await a.p.evaluate(async () => {
    const times = [];
    let t = await new Promise((r) => requestAnimationFrame(r)),
      start = t;
    while (t - start < 3000) {
      const frame = await new Promise((r) => requestAnimationFrame(r));
      times.push(frame - t);
      t = frame;
    }
    times.sort((a, b) => a - b);
    return {
      fps: Math.round((times.length * 1000) / (t - start)),
      p95: times[Math.floor(times.length * 0.95)],
    };
  });
  console.log("dual Chrome driving", driveFrames);
  console.log("racing positions", a.s.me.x, b.s.me.x, a.s.race, b.s.race);
  await a.photo("08-race");
  await until(() => !a.s.race && !b.s.race, "finish", 18400);
  await b.p.keyboard.up("w");
  if (process.env.CHASE !== "1") await a.p.keyboard.up("w");
  assert.equal(a.u.stats.races, 1);
  assert.equal(b.u.stats.races, 1);
  assert.equal(a.u.stats.wins + b.u.stats.wins, 1);
  for (const { u, notes } of [a, b]) {
    assert.equal(notes.filter((n) => n.includes("km/h")).length, 1);
    assert.equal(
      u.cash,
      5200 + (u.stats.wins ? 837 : 657) + 120 * u.found.length,
    );
    assert.equal(u.rep, (u.stats.wins ? 56 : 44) + 5 * u.found.length);
  }
  await b.photo("09-result");
  if (process.env.CHASE === "1") {
    if (!a.stages?.has("追逐")) {
      await a.p.keyboard.down("w");
      await until(() => a.stages?.has("追逐"), "pursuit", 8000);
    }
    await until(
      () => a.u.stats.busted + a.u.stats.escaped > 0 || a.s.me.x > 798,
      "coast or pursuit settlement",
      23000,
    );
    clearInterval(a.assist);
    while (steering) await wait(5);
    if (correction) await a.p.keyboard.up(correction);
    await a.p.keyboard.up("Shift");
    await a.p.keyboard.up("w");
    if (!a.u.stats.busted) {
      await a.p.keyboard.down("s");
      await until(() => a.s.me.vx < 3, "brake", 6000);
      await a.p.keyboard.up("s");
    }
    await until(
      () => a.u.stats.escaped + a.u.stats.busted === 1,
      "pursuit settlement",
      24000,
    );
    await wait(340);
    const escaped = a.u.stats.escaped === 1;
    await a.photo(escaped ? "15-escape" : "15-busted");
    if (escaped) {
      assert(a.notes.some((n) => n.includes("摆脱追逐")));
      assert(a.u.cash >= 5200 + 657 + 120 + 360);
    } else {
      assert(a.notes.some((n) => n.includes("被捕")));
      assert(
        a.u.cash >= 5200 + 657 + 120 - 800 &&
          a.u.cash <= 5200 + 837 + 120 - 180,
      );
      assert(a.u.garage[2]);
      assert(Math.hypot(a.s.me.x, a.s.me.y) < 8);
    }
    assert.equal(a.u.stats.races, 1);
    assert.equal(a.u.stats.busted + a.u.stats.escaped, 1);
    assert(a.stages.has("警告"));
    if (escaped) assert(a.stages.has("搜索"));
    console.log("PURSUIT PASS", a.u.stats);
  }
  console.log("rewards", a.u.cash, b.u.cash);
  const id = a.s.me.id,
    old = a.frames;
  await a.p.reload();
  await until(() => a.frames > old + 6, "reconnect");
  assert.equal(a.s.me.id, id);
  assert.equal(a.u.stats.races, 1);
  await b.p.keyboard.down("w");
  await b.p.keyboard.down("Space");
  await b.p.keyboard.down("a");
  await wait(690);
  await b.photo("10-drift");
  await b.p.keyboard.up("Space");
  await b.p.keyboard.up("a");
  await b.p.keyboard.up("w");
  await b.p.setViewportSize({ width: 1920, height: 1080 });
  await b.p.keyboard.press("Escape");
  await wait(300);
  await b.photo("11-menu");
  console.log("client errors", errors);
  assert.deepEqual(errors, []);
  console.log("BROWSER PASS");
} finally {
  if (a?.assist) clearInterval(a.assist);
  if (a && b)
    console.log("final", a.s.me.x, a.s.me.y, b.s.me.x, b.s.me.y, errors);
  await browser.close();
  stop();
}
