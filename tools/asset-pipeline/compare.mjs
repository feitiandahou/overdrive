// Compose full, uncropped Chrome captures of matching camera positions.
import { readFileSync, mkdirSync, existsSync } from "node:fs";
import { chromium } from "playwright-core";
if (!process.argv[2])
  throw Error("Pass the previous screenshots directory as argument 1");
const old = process.argv[2],
  current = "test-results/art";
const labels = [process.argv[3] || "参考图", process.argv[4] || "当前构建"];
const b = await chromium.launch({ channel: process.env.BROWSER || "chrome" });
const font = readFileSync("apps/client/public/fonts/fusion.woff2").toString(
  "base64",
);
mkdirSync("test-results/comparison", { recursive: true });
try {
  const page = await b.newPage({ viewport: { width: 1944, height: 1080 } });
  const sections = [
    ["coast", "潮声灯塔"],
    ["quay", "海关起重机"],
    ["bridge", "星港大桥"],
    ["city", "商业中心"],
    ["night", "老城夜市"],
    ["port", "海关仓库"],
  ];
  for (let j = 0; j < sections.length; j += 2) {
    const rows = sections
      .slice(j, j + 2)
      .map(([name, title]) =>
        [old, current]
          .map((dir) => {
            const src = readFileSync(dir + "/" + name + ".png").toString(
              "base64",
            );
            return (
              "<section><div><b></b>　" +
              title +
              "<span>STARPORT CITY　/　" +
              String(j + 1 + Number(name === sections[j + 1][0])).padStart(
                2,
                "0",
              ) +
              '</span></div><img src="data:image/png;base64,' +
              src +
              '"></section>'
            );
          })
          .join(""),
      )
      .join("");
    await page.setContent(
      "<style>@font-face{font-family:fusion;src:url(data:font/woff2;base64," +
        font +
        ")}body{margin:0;background:#0c1226;color:#f9ebcb;padding:8px;display:grid;grid-template-columns:960px 960px;gap:8px;font:24px/48px fusion}img{display:block;width:960px}div{padding:0 18px;background:#1d2946}b{color:#faba65;font-weight:normal}section:nth-child(even) b{color:#70efcc}span{float:right;font-size:16px;color:#acbccc}</style>" +
        rows,
    );
    await page.evaluate(async (labels) => {
      document.querySelectorAll("section b").forEach((b, i) => {
        b.textContent = labels[i % 2];
      });
      await document.fonts.ready;
      await Promise.all([...document.images].map((i) => i.decode()));
    }, labels);
    await page.screenshot({
      path:
        "test-results/comparison/" +
        ["shore", "skyline", "blocks"][j / 2] +
        "-compare.png",
      fullPage: true,
    });
  }
  // Optional matching detail crops, exactly one capture pixel per output pixel.
  const details = {
    street: [
      ["coast", 259, 99, 216],
      ["docks", 356, 69, 370],
      ["store", 155, 90, 276],
      ["night", 99, 54, 292],
    ],
    waterfront: [
      ["waterfront", 520, 285, 430],
      ["basement", 183, 5, 304],
      ["city-radio", 39, 44, 275],
      ["at-speed", 231, 142, 229],
    ],
  };
  for (const [topic, crops] of Object.entries(details))
    if (crops.every(([name]) => existsSync(old + "/" + name + ".png"))) {
      const rows = crops
        .map(([name, x, y, h]) =>
          [old, current]
            .map((dir) => {
              const data = readFileSync(dir + "/" + name + ".png").toString(
                "base64",
              );
              return (
                '<section style="height:' +
                h +
                'px"><img src="data:image/png;base64,' +
                data +
                '" style="margin:-' +
                y +
                "px 0 0 -" +
                x +
                'px"></section>'
              );
            })
            .join(""),
        )
        .join("");
      await page.setViewportSize({ width: 1392, height: 720 });
      await page.setContent(
        "<style>@font-face{font-family:fusion;src:url(data:font/woff2;base64," +
          font +
          ")}body{margin:0;display:grid;grid-template-columns:684px 684px;gap:8px;padding:8px;background:#10182c;font:24px/50px fusion}header{background:#263753;color:#ffc476;padding:0 18px}header+header{color:#70efcc}span{float:right;font-size:18px;color:#bacbe0}section{overflow:hidden}img{display:block}</style><header><span>OVERDRIVE　/　01</span></header><header><span>OVERDRIVE　/　02</span></header>" +
          rows,
      );
      await page.evaluate(async (labels) => {
        document
          .querySelectorAll("header")
          .forEach((el, i) => el.prepend(labels[i]));
        await document.fonts.ready;
        await Promise.all([...document.images].map((i) => i.decode()));
      }, labels);
      await page.screenshot({
        path: "test-results/comparison/" + topic + "-compare.png",
        fullPage: true,
      });
    }
} finally {
  await b.close();
}
