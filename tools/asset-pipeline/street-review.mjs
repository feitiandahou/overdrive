// Exercise the same rendering path as Scene, including the rotation cache.
import { writeFileSync } from "node:fs";
export async function reviewStreet(page, dir) {
  const png = await page.evaluate(async () => {
    const { streetModel } = await import("/art/street-models.ts");
    const { lettering } = await import("/art/lettering.ts");
    const { canvas } = await import("/art/base.ts");
    const scratch = canvas(220, 255);
    function sample(type, a, night = 0, feature, tick = 360) {
      scratch.resetTransform();
      scratch.clearRect(0, 0, 220, 255);
      scratch.setTransform(13, 0, 0, 13, 110, 155);
      const ok = streetModel(
        scratch,
        { type, x: 0, y: 0, n: 0 },
        a,
        tick,
        night,
        1,
        feature,
      );
      const data = scratch.getImageData(0, 0, 220, 255).data;
      if (!ok || !data.some((v, i) => i % 4 === 3 && v))
        throw Error("Missing model " + type);
      return scratch.canvas.toDataURL();
    }
    const types = [
      "palm",
      "tree",
      "boat",
      "rail",
      "ramp",
      "buoy",
      "board",
      "lanterns",
      "bench",
      "crate",
      "lamp",
      "signal",
      "bicycle",
      "pole",
      "bollard",
      "planter",
      "parasol",
      "market",
      "streetfood",
      "vend",
      "sign",
      "banner",
    ];
    for (const type of types) {
      const front = sample(type, 0);
      if (front === sample(type, Math.PI / 4))
        throw Error("Fixed view " + type);
      if (front !== sample(type, Math.PI * 2))
        throw Error("Rotation seam " + type);
    }
    if (sample("lamp", 0) === sample("lamp", 0, 1))
      throw Error("Missing lamp switch");
    const event = { start: 3, end: 4, count: 5, bonus: 200, closes: 840 };
    for (const angle of [0, Math.PI]) {
      const idle = sample("board", angle);
      const live = sample("board", angle, 0, event);
      if (
        idle === live ||
        live === sample("board", angle, 0, event, 420) ||
        idle !== sample("board", angle, 0, event, 840)
      )
        throw Error("Radio display did not follow server tick");
    }
    if (sample("signal", 0) === sample("signal", 0, 0, undefined, 480))
      throw Error("Signal phase");
    function glyph(
      x,
      y,
      text = "港",
      width = 30,
      short,
      scaleY = 1,
      height = 21,
      color = "#ffffff",
    ) {
      scratch.resetTransform();
      scratch.clearRect(0, 0, 220, 255);
      scratch.setTransform(x, y, 0, scaleY, 110, 155);
      lettering(scratch, text, 0, 0, width, height, color, short);
      const data = scratch.getImageData(0, 0, 220, 255).data;
      let ink = 0;
      for (let i = 3; i < data.length; i += 4) {
        if (data[i] !== 0 && data[i] !== 255) throw Error("Blurred strokes");
        if (data[i]) ink++;
      }
      if (ink < 15) throw Error("Missing glyph");
      return scratch.canvas.toDataURL();
    }
    if (glyph(1, 0) !== glyph(0.96, -0.16))
      throw Error("Glyph distorted by wall angle");
    // A short row is not the width of the shared atlas. These two
    // plaque widths both fit the whole name at the same native spacing.
    const teaShop = (w) =>
      glyph(1, -0.14, "花见茶屋", w, undefined, 1, 20, "#fff1c7");
    if (teaShop(86) !== teaShop(110))
      throw Error("Atlas changed spacing on a short sign");
    // Stabilized zoom at 44 m/s with the production wall and lettering scales.
    const zoom = 13 / 12 / (1 + 44 * 0.012);
    const short = "星港 MART",
      full = "星港 MART 24H";
    if (glyph(zoom, 0, full, 98, short, 0.83 * zoom) !== glyph(1, 0, short, 98))
      throw Error("High-speed shop lost native strokes");
    if (
      glyph(1, 0, full, 98, short) !== glyph(1, 0, full, 98) ||
      glyph(1, 0, short, 98) === glyph(1, 0, full, 98)
    )
      throw Error("Shop hours missing at full scale");
    if (
      glyph(zoom, 0, "茶", 19, undefined, zoom * 0.83, 20) !==
      glyph(1, 0, "茶", 19)
    )
      throw Error("High-speed vertical sign lost native strokes");
    const w = 456,
      h = 290,
      g = canvas(w, h);
    const text = (s, x, y, col) => {
      g.font = "12px fusion";
      g.fillStyle = col;
      g.fillText(s, x, y);
    };
    g.fillStyle = "#10182c";
    g.fillRect(0, 0, w, h);
    text("OVERDRIVE   /   星港街景", 12, 19, "#ffcd80");
    text("MODEL STUDY   01-03", 297, 19, "#9fb4c8");
    const angles = [0, 45, 90, 135, 180];
    for (const [i, deg] of angles.entries()) {
      const x = 70 + i * 76;
      text(deg + "°", x + 29, 40, "#8aa7c6");
      for (const [j, type] of ["bench", "crate", "lamp"].entries()) {
        const y = [46, 106, 176][j],
          height = [58, 68, 106][j];
        g.fillStyle = (i + j) % 2 ? "#283955" : "#24334d";
        g.fillRect(x, y, 74, height);
        if (i === 0) {
          text(["长椅", "货箱", "路灯"][j], 13, y + height / 2, "#ffebc7");
          text(
            ["BENCH", "CARGO", "LAMP"][j],
            13,
            y + height / 2 + 14,
            "#87acc9",
          );
        }
        g.save();
        g.setTransform(13, 0, 0, 13, x + 37, y + [35, 45, 93][j]);
        streetModel(
          g,
          { type, n: 0, x: 0, y: 0 },
          (deg * Math.PI) / 180,
          360,
          Number(i >= 3),
          1,
        );
        g.restore();
      }
    }
    const sheet = canvas(w * 3, h * 3);
    sheet.drawImage(g.canvas, 0, 0, w * 3, h * 3);
    return sheet.canvas.toDataURL().split(",")[1];
  });
  writeFileSync(dir + "/street-models.png", Buffer.from(png, "base64"));
  console.log(
    "22 rotating models, radio, lamp, signal and high-speed lettering passed",
  );
}
