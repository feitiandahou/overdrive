import { canvas, lift, squash, type Pen } from "./base";
export const density = 13;
export const tau = 2 * Math.PI;
// Local solid samples in art pixels. A single depth buffer resolves the
// front and back faces of all the parts, including thin rails and lamp arms.
function shade(rgb: number, v: number) {
  const channel = (n: number) => Math.max(0, Math.min(255, (n & 255) + v));
  return (
    (255 << 24) |
    (channel(rgb) << 16) |
    (channel(rgb >> 8) << 8) |
    channel(rgb >> 16)
  );
}
export class Stack {
  points: number[] = [];
  dot(x: number, y: number, z: number, color: number, v = 0) {
    this.points.push(x, y, z, shade(color, v));
  }
  // Horizontal sections, in local art pixels. The walls have a lit and a lee side.
  ring(z: number, r: number, color: number, inside = 0, x = 0, y = 0) {
    for (let u = -Math.floor(r); u <= r; u++)
      for (let v = -Math.floor(r); v <= r; v++) {
        const d = Math.hypot(u, v);
        if (d > r || d < inside) continue;
        const side = d > r - 1.5;
        this.dot(
          u + x,
          v + y,
          z,
          color,
          side ? Math.round(((-u * 0.64 - v * 0.56) / r) * 5) * 12 - 20 : 7,
        );
      }
  }
  box(
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    h: number,
    col: number,
  ) {
    for (let u = 0; u < w; u++)
      for (let v = 0; v < d; v++)
        for (let k = 0; k < h; k++)
          if (k === h - 1 || !u || !v || u === w - 1 || v === d - 1)
            this.dot(
              x + u,
              y + v,
              z + k,
              col,
              k === h - 1 ? 18 : !u ? 5 : u === w - 1 ? -51 : !v ? -11 : -25,
            );
  }
  rod(
    x: number,
    y: number,
    z: number,
    X: number,
    Y: number,
    Z: number,
    col: number,
    w = 1,
  ) {
    const n =
      Math.ceil(
        Math.max(Math.abs(x - X), Math.abs(y - Y), Math.abs(z - Z)) * 1.5,
      ) || 1;
    for (let i = 0; i <= n; i++)
      for (let j = 0; j < w; j++)
        this.dot(
          x + ((X - x) * i) / n,
          y + ((Y - y) * i) / n,
          z + ((Z - z) * i) / n + j,
          col,
          j ? 10 : -9,
        );
  }
}

// Only one synchronous projection owns this scratch buffer at a time.
let depth = new Float32Array(0);
export function project(
  m: Stack,
  angle: number,
  radius: number,
  top: number,
  outline = false,
) {
  const w = radius * 2,
    h = top + radius,
    g = canvas(w, h),
    img = g.createImageData(w, h),
    data = new Uint32Array(img.data.buffer);
  if (depth.length < data.length) depth = new Float32Array(data.length);
  depth.fill(-Infinity, 0, data.length);
  const C = Math.cos(angle),
    S = Math.sin(angle),
    p = m.points;
  for (let i = 0; i < p.length; i += 4) {
    const x = p[i],
      y = p[i + 1],
      z = p[i + 2],
      v = x * S + y * C;
    const index =
      Math.round(x * C - y * S) +
      radius +
      (Math.round(v * squash - z * lift) + top) * w;
    // Compare in buffer precision so trim on the same surface wins ties.
    const d = Math.fround(v * lift + z * squash);
    // Four adjacent samples per point. Keep the tie order of the original
    // 2x2 footprint so thin rails and coplanar trim stay unchanged.
    const color = p[i + 3],
      below = index + w;
    if (d >= depth[index]) {
      depth[index] = d;
      data[index] = color;
    }
    if (d >= depth[index + 1]) {
      depth[index + 1] = d;
      data[index + 1] = color;
    }
    if (d >= depth[below]) {
      depth[below] = d;
      data[below] = color;
    }
    if (d >= depth[below + 1]) {
      depth[below + 1] = d;
      data[below + 1] = color;
    }
  }
  if (outline) {
    const ink = shade(0x242237, 0);
    for (let k = w + 1; k < data.length - w - 1; k++) {
      if (
        !data[k] &&
        (depth[k - 1] > -Infinity ||
          depth[k + 1] > -Infinity ||
          depth[k - w] > -Infinity ||
          depth[k + w] > -Infinity)
      )
        data[k] = ink;
    }
  }
  g.putImageData(img, 0, 0);

  return g.canvas;
}
export function drawStack(c: Pen, view: HTMLCanvasElement) {
  const radius = view.width / 2;
  c.drawImage(
    view,
    -radius / density,
    (radius - view.height) / density,
    view.width / density,
    view.height / density,
  );
}
