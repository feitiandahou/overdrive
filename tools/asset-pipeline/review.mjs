import { reviewStreet } from "./street-review.mjs";
import { chromium } from "playwright-core";
import { createServer } from "vite";
import { mkdirSync } from "node:fs";
const vite = await createServer({ server: { host: "127.0.0.1", port: 17522 } });
await vite.listen();
const browser = await chromium.launch({
  channel: process.env.BROWSER || "chrome",
});
const dir = "test-results/art";
mkdirSync(dir, { recursive: true });
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 720 },
  });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error));
  // Vite serves an isolated preview page. No client networking or login.
  await page.route("**/art-review", (r) =>
    r.fulfill({
      contentType: "text/html",
      body: '<style>@font-face{font-family:fusion;src:url(/fonts/fusion.woff2)}body{margin:0}canvas{width:100vw;height:100vh;image-rendering:pixelated}</style><canvas id="stage"></canvas>',
    }),
  );
  await page.goto(vite.resolvedUrls.local[0] + "art-review");
  await page.evaluate(async () => {
    let { Scene } = await import("/scene.ts"),
      { sprite, preload, vehicle } = await import("/art/stack.ts");
    await Promise.all([preload(), document.fonts.load("12px fusion")]);
    const canvas = document.getElementById("stage"),
      g = canvas.getContext("2d", { alpha: false });
    canvas.width = 768;
    canvas.height = 432;
    g.imageSmoothingEnabled = false;
    for (let car = 0; car < 6; car++) {
      let m = [0, 2, 0, 1, 4, 3].map((paint, i) => paint);
      let parts = [m[car], ...Array(11).fill(0)];
      let { sheet, count } = vehicle(car, parts);
      if (sheet.width % count) throw Error("invalid sheet");
      for (let angle = 0; angle < 8; angle++) {
        g.fillStyle = (angle + car) % 2 ? "#252f43" : "#1d273d";
        g.fillRect(angle * 96, car * 72, 96, 72);
        g.drawImage(
          sprite(car, parts, (angle * Math.PI) / 4),
          angle * 96 - 10,
          car * 72 - 22,
        );
      }
    }
    const scene = new Scene(canvas);
    window.place = (
      x,
      y,
      hour,
      rain,
      follow = false,
      bearing = 0.28,
      feature,
      zoom = 1,
      velocity = 0,
    ) => {
      const p = {
        id: "sample",
        name: "",
        keys: 0,
        m: Array(12).fill(0),
        car: 2,
        x,
        y,
        a: bearing,
        steer: 0,
        tank: 1,
        slip: 0,
        vx: velocity,
        vy: 0,
        hit: 0,
      };
      scene.x = x;
      scene.y = y;
      scene.a = follow ? -bearing - Math.PI / 2 : -0.17;
      scene.scale = zoom / (1 + velocity * 0.012);
      scene.x += velocity * (0.22 + 0.003 * velocity);
      scene.draw({ hour, rain, tick: 360, others: [], feature }, p, {
        zoom,
        follow,
      });
    };
  });
  await page.screenshot({ path: dir + "/cars.png" });
  for (let [name, ...args] of [
    ["waterfront", 278, 16, 16.6, false, false, 0.28, undefined, 1.15],
    ["launch", 282, 16, 20, false, true, -1.04, undefined, 1.1],
    ["basement", 149, -617, 21, false, true, 1.98, undefined, 1.24],
    ["avenue", 229, 7, 14, false, true, -1.13, undefined, 1.25],
    ["at-speed", -14, 1, 21, true, false, 0, undefined, 1, 44],
    ["store", 0, 0, 22, true],
    ["night", -402, -408, 21, false],
    ["balcony", -420, -414, 17.4, false],
    ["docks", 781, -415, 22, true],
    ["headlights", 1, 0, 22, true, false, -1.36],
    ["quay", 825, -413, 18.4, true],
    ["terrace", 150, -627, 20.5, true],
    ["oldtown", -411, -456, 14, false],
    ["coast", 245, 12, 12, false],
    ["beacon", 245, 12, 21, true],
    ["keeper", 239, 11, 17.45, false, true],
    ["arch", -402, -413, 21, false],
    ["backstreet", -438, -315, 19, false],
    ["canal", 118, -88, 15, false],
    ["harbour", 395, 9, 22, true],
    ["sunset", 0, 2, 17.55, false],
    ["midday", 0, 2, 12, false],
    ["bridge", 350, -406, 18.2, false],
    ["city", 170, -620, 18, false],
    [
      "city-radio",
      170,
      -620,
      18,
      false,
      false,
      0.28,
      { start: 3, end: 4, count: 5, bonus: 200, closes: 840 },
    ],
    ["port", 808, -406, 22, true],
    ["tune", -104, 1, 15, false],
    ["dealer", 96, 0, 20, false],
    ["rotate", 0, 1, 23, true, true],
  ]) {
    await page.evaluate((params) => window.place(...params), args);
    const sanity = await page.evaluate(() => {
      const el = document.querySelector("#stage"),
        g = el.getContext("2d"),
        data = g.getImageData(0, 0, el.width, el.height).data;
      let lit = 0,
        bright = 0;
      for (let i = 0; i < data.length; i += 64) {
        if (data[i + 1] > 38) lit++;
        if (data[i + 1] > 142) bright++;
      }
      return { lit, bright };
    });
    if (sanity.lit < 1000 || sanity.bright < 20)
      throw Error("Blank scene " + name + JSON.stringify(sanity));
    await page.screenshot({ path: dir + "/" + name + ".png" });
  }
  await reviewStreet(page, dir);
  if (errors.length) throw errors[0];
} finally {
  await browser.close();
  await vite.close();
}
