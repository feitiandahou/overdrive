export type Pen = CanvasRenderingContext2D;
export function canvas(
  w: number,
  h: number,
  options?: CanvasRenderingContext2DSettings,
) {
  let e = document.createElement("canvas");
  e.width = Math.ceil(w);
  e.height = Math.ceil(h);
  let c = e.getContext("2d", options)!;
  c.imageSmoothingEnabled = false;
  return c;
}
export function ink(c: Pen) {
  const box = (x: number, y: number, w: number, h: number, color: string) => {
    c.fillStyle = color;
    c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };
  const line = (
    x: number,
    y: number,
    X: number,
    Y: number,
    color: string,
    w = 1,
  ) => {
    c.strokeStyle = color;
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(X, Y);
    c.stroke();
  };
  const label = (
    str: string,
    x: number,
    y: number,
    color: string,
    size = 12,
  ) => {
    c.fillStyle = color;
    c.font = size + "px fusion";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(str, x, y);
  };
  return { box, line, label };
}
export function tint(color: string, v: number) {
  let n = parseInt(color.slice(1), 16);
  return (
    "rgb(" +
    [n >> 16, (n >> 8) & 255, n & 255]
      .map((t) => Math.max(0, Math.min(255, t + v)))
      .join(",") +
    ")"
  );
}
export const squash = 0.81,
  lift = 0.83;
export function bounded<K, T>(m: Map<K, T>, k: K, v: T, limit = 140) {
  if (m.size >= limit) m.delete(m.keys().next().value!);
  m.set(k, v);
  return v;
}
