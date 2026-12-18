import { bounded, canvas, type Pen } from "./base";

// The wall texture and the letters have different sampling requirements.
// Record local anchors and print into the scene while this face is still
// being painted, so roofs, traffic and nearby facades still occlude the text.
type Inscription = {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  short?: string;
};
const labels = new WeakMap<HTMLCanvasElement, Inscription[]>();
export function sign(
  c: Pen,
  text: string,
  x: number,
  y: number,
  width: number,
  height: number,
  color: string,
  short?: string,
) {
  let list = labels.get(c.canvas);
  if (!list) labels.set(c.canvas, (list = []));
  const m = c.getTransform();
  list.push({ text, x: x + m.e, y: y + m.f, width, height, color, short });
}
export function printSigns(c: Pen, face: HTMLCanvasElement) {
  const list = labels.get(face);
  if (!list) return;
  for (const t of list)
    lettering(c, t.text, t.x, t.y, t.width, t.height, t.color, t.short);
}

type Strip = {
  image: HTMLCanvasElement;
  advances: number[];
  width: number;
  row: number;
};
const strips = new Map<string, Strip>();
// Collect recurring names from their owning modules. Wait for the local font
// before rasterizing them together, with just one readback for the entire set.
const pending = new Map<string, { text: string; color: string }>();
export function registerSigns(names: string[], color: string) {
  for (const text of names) pending.set(text + color, { text, color });
}

function layout(text: string, color: string, pen: Pen) {
  const advances = [...text].map(
    (ch) =>
      Math.round(pen.measureText(ch).width) +
      Number(text.length > 1 && /[\u4e00-\u9fff]/.test(ch)),
  );
  return { text, color, advances, width: advances.reduce((a, b) => a + b, 0) };
}

function typeset(text: string, color: string): Strip {
  const key = text + color;
  const cached = strips.get(key);
  if (cached) return cached;
  const ready = document.fonts.check("12px fusion");
  const pen = canvas(1, 1);
  pen.font = "12px fusion";
  const rows = [layout(text, color, pen)];
  if (ready && pending.size) {
    pending.delete(key);
    for (const entry of pending.values())
      rows.push(layout(entry.text, entry.color, pen));
    pending.clear();
  }
  const w = Math.max(...rows.map((r) => r.width)),
    height = rows.length * 14;
  const g = canvas(w, height);
  g.font = pen.font;
  g.textBaseline = "middle";
  for (const [index, line] of rows.entries()) {
    g.fillStyle = line.color;
    let x = 0;
    for (const [i, ch] of [...line.text].entries()) {
      g.fillText(ch, x, index * 14 + 7);
      x += line.advances[i];
    }
  }
  const img = g.getImageData(0, 0, w, height);
  for (let i = 3; i < img.data.length; i += 4)
    img.data[i] = img.data[i] >= 112 ? 255 : 0;
  g.putImageData(img, 0, 0);
  // Never cache a fallback font. Expired atlas entries and live radio
  // messages can still take the single-row path.
  if (!ready)
    return {
      image: g.canvas,
      advances: rows[0].advances,
      width: rows[0].width,
      row: 0,
    };
  for (let i = rows.length - 1; i >= 0; i--) {
    const line = rows[i];
    bounded(
      strips,
      line.text + line.color,
      {
        image: g.canvas,
        advances: line.advances,
        width: line.width,
        row: i * 14,
      },
      160,
    );
  }
  return strips.get(key)!;
}

export function lettering(
  c: Pen,
  text: string,
  x: number,
  y: number,
  width: number,
  height: number,
  color: string,
  short?: string,
) {
  const m = c.getTransform();
  const available = Math.abs(width * m.a),
    tall = Math.abs(height * m.d);
  if (available < 7 || tall < 7 || Math.abs(m.b) > 1.25 * Math.abs(m.a)) return;
  // Drop secondary copy before reducing the size of the shop name.
  let strip = typeset(text, color);
  if (short && available < strip.width) {
    text = short;
    strip = typeset(short, color);
  }
  const { image, advances, row, width: inkWidth } = strip;
  // Reclaim tracking before downsampling the strokes on a short plaque.
  const compact =
    available < inkWidth &&
    available >= inkWidth - advances.length &&
    /^[\u4e00-\u9fff]+$/.test(text) &&
    advances.length > 1;
  const span = inkWidth - (compact ? advances.length : 0);
  // Use the actual pixel grid when only the outer padding would be lost.
  const scale = Math.min(
    1,
    Math.round(available) / span,
    Math.round(tall) / 12,
  );
  if (scale < 0.53) return;
  const left = Math.round(m.e + m.a * x + m.c * y - (span * scale) / 2);
  const center = m.f + m.b * x + m.d * y;
  const slope = m.b / m.a;
  c.save();
  c.resetTransform();
  c.imageSmoothingEnabled = false;
  const h = Math.round(14 * scale);
  // Step the baseline between glyphs. Never shear individual strokes.
  if (!compact && Math.abs(slope) < 0.005) {
    c.drawImage(
      image,
      0,
      row,
      inkWidth,
      14,
      left,
      Math.round(center - h / 2),
      Math.round(inkWidth * scale),
      h,
    );
  } else {
    let u = 0,
      source = 0;
    for (const size of advances) {
      const advance = compact ? size - 1 : size;
      const dx = Math.round(u * scale),
        end = Math.round((u + advance) * scale);
      const dy = (u + advance / 2 - span / 2) * scale * slope;
      c.drawImage(
        image,
        source,
        row,
        advance,
        14,
        left + dx,
        Math.round(center + dy - h / 2),
        end - dx,
        h,
      );
      u += advance;
      source += size;
    }
  }
  c.restore();
}
