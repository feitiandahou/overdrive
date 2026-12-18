// Repeatable on-screen GPU/CPU workload using the real renderer, not a capacity test.
import { chromium } from "playwright-core";
import { createServer } from "vite";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
const root = resolve(process.argv[2] || ".");
const server = await createServer({
  root: resolve(root, "apps/client"),
  configFile: false,
  // This harness imports only the renderer. Old portable bundles intentionally
  // omit Vite and Vue dev dependencies, so do not crawl their app entry.
  optimizeDeps: { noDiscovery: true, include: [] },
  server: {
    fs: { allow: [root] },
    host: "127.0.0.1",
    port: 17525,
    strictPort: true,
  },
});
await server.listen();
const b = await chromium.launch({ channel: process.env.BROWSER || "chrome" });
const dir = process.argv[2]
  ? "test-results/render-before"
  : "test-results/render";
mkdirSync(dir, { recursive: true });
try {
  const page = await b.newPage({ viewport: { width: 1440, height: 810 } });
  page.on("pageerror", (e) => console.error(e));
  await page.route("**/measure", (r) =>
    r.fulfill({
      contentType: "text/html",
      body: "<style>@font-face{font-family:fusion;src:url(/fonts/fusion.woff2)}body{margin:0}canvas{width:100vw;height:100vh;image-rendering:pixelated}</style><canvas></canvas>",
    }),
  );
  await page.goto(server.resolvedUrls.local[0] + "measure");
  const metrics = [];
  const turning = process.env.TURNING === "1";
  const moving = !turning && process.env.MOVING === "1";
  for (const n of turning ? [1] : moving ? [32] : [1, 8, 16, 32]) {
    const data = await page.evaluate(
      async ({ n, moving, turning }) => {
        const { Scene } = await import("/scene.ts");
        const { preload } = await import("/art/stack.ts");
        if (!window.pre) {
          await Promise.all([preload(), document.fonts.load("12px fusion")]);
          window.pre = true;
        }
        const el = document.querySelector("canvas"),
          scene = new Scene(el);
        const fleet = Array.from({ length: n }, (_, i) => ({
          x: 0,
          y: 0,
          a: 0,
          steer: 0,
          vx: 0,
          vy: 0,
          slip: 0,
          tank: 1,
          keys: 1,
          hit: 0,
          car: i % 6,
          m: [i % 8, i % 3, i % 3, 0, 0, 0, 0, 0, 0, 0, 0, 0],
          id: String(i),
          name: "T" + i,
        }));
        const state = {
          me: fleet[0],
          others: fleet.slice(1),
          tick: 0,
          hour: 21.5,
          rain: true,
        };
        const draw = (t) => {
          for (const [i, o] of fleet.entries()) {
            const slot = i % 8,
              lane = i % 4,
              dir = lane < 2 ? 1 : -1;
            const x =
              i === 0
                ? 0
                : ((((slot % 2) + Math.floor(i / 4) * 0.5) * 10 +
                    dir * t * 4.8 +
                    24) %
                    48) -
                  24;
            o.x = x;
            o.y = i === 0 ? 1 : 6.9 + lane * 3.25 + Math.sin(t * 3 + i) * 0.7;
            o.a =
              i === 0
                ? 0.32 + Math.sin(t * 2) * 0.46
                : (dir < 0 ? Math.PI : 0) + Math.cos(t * 3 + i) * 0.36;
            o.vx = i === 0 ? 0 : dir * 5;
            o.vy = i === 0 ? 0 : 2.1 * Math.cos(t * 3 + i);
            o.steer = Math.sin(i + 3 * t) * 0.61;
          }
          if (moving) {
            // Four staggered lanes in a 32-car convoy. Hold model count constant
            // during the waterfront run to isolate tile streaming and local lights.
            for (let i = 0; i < n; i++) {
              const o = fleet[i],
                row = Math.floor(i / 4),
                lane = i % 4;
              o.x = (row - 3) * 5.8 + 60 * t + lane * 0.48;
              o.y = 7.3 + lane * 3.1 + Math.sin(t * 3 + i) * 0.31;
              o.a = Math.sin(i + t * 2) * 0.17;
              o.vx = 60;
              o.vy = Math.cos(t * 3 + i) * 0.93;
            }
            scene.x = fleet[0].x + 9;
            scene.y = 12;
          }
          if (turning) {
            // One orbit per four seconds through the trees, quay and fishing boat.
            fleet[0].x = 274;
            fleet[0].y = 12;
            fleet[0].a = -Math.PI / 2 + (t * Math.PI) / 2;
            scene.x = 274;
            scene.y = 12;
          }
          state.tick = Math.round(t * 60);
          scene.draw(state, fleet[0], {
            zoom: 0.89,
            follow: turning,
            low: false,
          });
          if ("visiblePlayers" in scene && scene.visiblePlayers !== n)
            throw Error("out of frame " + scene.visiblePlayers + "/" + n);
        };
        let frames = [],
          cost = [],
          prev = 0,
          start = 0;
        for (let i = 0; i < 22; i++) {
          await new Promise((r) => requestAnimationFrame(r));
          draw(moving || turning ? 0 : i * 0.015);
        }
        while (
          !start ||
          prev - start < (turning ? 8000 : moving ? 11000 : 3300)
        ) {
          const now = await new Promise((r) => requestAnimationFrame(r));
          if (prev) frames.push(now - prev);
          else start = now;
          prev = now;
          const t0 = performance.now();
          draw((now - start) / 1000);
          cost.push(performance.now() - t0);
        }
        const p95 = (a) =>
          +a.sort((a, b) => a - b)[Math.floor(a.length * 0.95)].toFixed(2);
        return {
          cars: n,
          fps: +((frames.length * 1000) / (prev - start)).toFixed(1),
          frameP95: p95(frames),
          frameP99: +frames[Math.floor(frames.length * 0.99)].toFixed(1),
          submitP95: p95(cost),
          long: frames.filter((dt) => dt > 34).length,
        };
      },
      { n, moving, turning },
    );
    metrics.push(data);
    console.log(data);
    if (n === 8 || n === 32)
      await page.screenshot({
        path: dir + (moving ? "/moving-" : "/") + n + ".png",
      });
  }
  writeFileSync(
    dir +
      (turning ? "/turning.json" : moving ? "/moving.json" : "/metrics.json"),
    JSON.stringify(metrics, null, 2),
  );
} finally {
  await b.close();
  await server.close();
}
