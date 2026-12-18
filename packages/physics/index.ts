import { spawn, clamp, street, water, terrain, type XY } from "../map-data";
import { cars } from "../game-data";
export const body = (p: XY = spawn, a = spawn.a) => ({
  x: p.x,
  y: p.y,
  a,
  vx: 0,
  vy: 0,
  steer: 0,
  drift: 0,
  transfer: 0,
  yaw: 0,
  tank: 1,
  slip: 0,
  hit: 0,
});
export type Body = ReturnType<typeof body>;
export const speed = (p: Body) => Math.hypot(p.vx, p.vy);
export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export function step(
  p: Body,
  k: number,
  c: (typeof cars)[number] & { response?: number; wetGrip?: number },
  wet = false,
) {
  const dt = 1 / 60,
    s = Math.sin(p.a),
    co = Math.cos(p.a),
    asphalt = street(p) || Math.abs(p.y) < 6;
  let f = co * p.vx + s * p.vy,
    l = -s * p.vx + co * p.vy,
    v = Math.abs(f);
  let boost = k & 32 && k & 1 && p.tank > 0.005,
    slide = !!(k & 16);
  p.tank = clamp(p.tank + (boost ? -0.31 : k & 32 ? 0 : 0.088) * dt);
  const target = (k & 8 ? 1 : 0) - (k & 4 ? 1 : 0);
  // Counter-steer transfers grip back sooner. The rear axle releases progressively.
  const counter = target * l > 1.5 && f > 0;
  // Store the direction of load transfer for 150ms after crossing zero slip.
  // Opposite lock with the handbrake released still uses the normal catch.
  const crossing = slide && counter && p.drift > 0.36 && f > 8;
  p.transfer = crossing
    ? 9 * target
    : slide && p.transfer * target > 0
      ? p.transfer - target
      : 0;
  const linked = Math.abs(p.transfer) / 9;
  const turnRate =
    (counter ? 23 : !target ? 17 : 15 / (1 + v * 0.014)) *
    (1 + linked * 0.56) *
    (slide ? (c.response ?? 1) : 1);
  p.steer += (target - p.steer) * (1 - Math.exp(-dt * turnRate));
  const inertia = clamp(c.kg / 1200, 0.78, 1.37);
  const release = slide
    ? clamp((f - 3) / 6) * (counter ? 0.72 + linked * 0.12 : 1)
    : 0;
  p.drift =
    (p.drift || 0) +
    (release - (p.drift || 0)) *
      (1 -
        Math.exp(
          -dt * (release ? 18 / inertia : counter ? 14 : 6.5 / inertia),
        ));
  const angle = Math.atan2(Math.abs(l), Math.max(1, v));
  // Recovery is driven by slip, not a scripted rotation. Heavy cars take
  // longer to load the rear tyres, and need a little more opposite lock.
  const limit = 0.49 + (c.slide - 1) * 0.16 + (wet ? 0.026 : 0);
  const excess = clamp((angle - limit) / 0.32);
  const catchGrip = excess * excess * (3 - 2 * excess);
  const liftOff = !(k & 3) && v > 9 && !counter ? p.drift * 0.12 : 0;
  const antiSpin = counter ? 1 : 1 - 0.81 * catchGrip;
  const yaw =
    ((p.steer * c.turn * clamp(f / 5, -1, 1)) / (1 + v * 0.026)) *
    (1 + p.drift * (c.slide - 1) + liftOff + 0.13 * linked) *
    antiSpin;
  p.yaw =
    (p.yaw || 0) +
    (yaw - (p.yaw || 0)) * (1 - Math.exp(-dt * (counter || v < 4 ? 36 : 21)));
  if (v < 0.2) p.yaw = 0;
  p.a = wrap(p.a + p.yaw * dt);
  const throttle = (k & 1 ? 1 : 0) - (k & 2 ? 1 : 0),
    braking = f * throttle < 0;
  const surfaceGrip = wet ? (c.wetGrip ?? 0.81) : 1;
  const grip =
    c.grip *
    surfaceGrip *
    (asphalt ? 1 : 0.68) *
    (1 - 0.89 * p.drift + p.drift * catchGrip * 0.34) *
    (counter ? 1.19 : 1);
  // Use half the lateral grip loss under braking to keep wet stops predictable.
  const brake = c.brake * (1 + surfaceGrip) * 0.5;
  f +=
    (braking ? brake : throttle < 0 ? 5 : c.acc * (boost ? 1.55 : 1)) *
    throttle *
    dt;
  let cap = (throttle < 0 && f < 0 ? 13 : c.top / 3.6) * (boost ? 1.15 : 1);
  f = clamp(f, -14, Math.max(cap, v - 0.21));
  f *=
    1 -
    dt *
      ((throttle ? 0.012 : 0.42) +
        0.000024 * v * v +
        (slide
          ? 0.35 -
            0.085 * linked -
            0.13 * p.drift * clamp(v / 18) +
            1.8 * clamp(1 - v / 6)
          : 0) +
        (asphalt ? 0 : 0.23));
  if (Math.abs(f) < 0.09 && !throttle) f = 0;
  const lateralBefore = l;
  l *= Math.exp(-grip * dt);
  // Re-align part of the kinetic energy during a successful catch.
  if (f > 3 && counter && !braking && p.drift > 0.05)
    f = Math.min(
      Math.max(f, cap),
      Math.sqrt(
        f * f +
          (0.27 + 0.2 * linked) *
            p.drift *
            (lateralBefore * lateralBefore - l * l),
      ),
    );
  p.slip = Math.abs(l);
  p.vx = f * co - l * s;
  p.vy = f * s + l * co;
  p.hit *= 0.88;
  const n = Math.ceil((speed(p) * dt) / 0.36) || 1,
    r = c.width * 0.48,
    b = c.len / 2 - r;
  const ux = Math.cos(p.a),
    uy = Math.sin(p.a);
  for (let i = 0; i < n; i++) {
    const x = p.x,
      y = p.y;
    p.x += (p.vx * dt) / n;
    p.y += (p.vy * dt) / n;
    for (let t of [b, -b, 0]) {
      const px = p.x + t * ux,
        py = p.y + t * uy;
      if (water(px, py)) {
        p.x = x;
        p.y = y;
        p.hit = speed(p);
        p.vx *= -0.13;
        p.vy *= -0.13;
        break;
      }
      for (let o of terrain.at(p)) {
        let dx = px - clamp(px, o.x - o.w / 2, o.x + o.w / 2),
          dy = py - clamp(py, o.y - o.d / 2, o.y + o.d / 2),
          d = dx * dx + dy * dy;
        if (d >= r * r) continue;
        if (d === 0) {
          const mx = o.w / 2 - Math.abs(px - o.x),
            my = o.d / 2 - Math.abs(py - o.y);
          if (mx < my) {
            dx = px < o.x ? -1 : 1;
            d = -mx;
          } else {
            dy = py < o.y ? -1 : 1;
            d = -my;
          }
        } else {
          d = Math.sqrt(d);
          dx /= d;
          dy /= d;
        }
        let j = Math.min(0, p.vx * dx + p.vy * dy) * 1.18;
        p.hit = Math.max(p.hit, -j);
        p.vx -= dx * j;
        p.vy -= dy * j;
        p.x += dx * (r - d);
        p.y += dy * (r - d);
      }
    }
  }
  return p;
}
export function collide(a: Body, b: Body, ca = 0, cb = 0, solid = false) {
  const A = cars[ca] || cars[1],
    B = cars[cb] || cars[1],
    r = (A.width + B.width) * 0.49;
  let best = r,
    x = 0,
    y = 0;
  for (let u of [-0.26, 0.26])
    for (let v of [-0.26, 0.26]) {
      let dx =
          a.x - b.x + Math.cos(a.a) * A.len * u - Math.cos(b.a) * B.len * v,
        dy = a.y - b.y + Math.sin(a.a) * A.len * u - Math.sin(b.a) * B.len * v,
        d = Math.hypot(dx, dy);
      if (d < best) {
        best = d;
        x = d ? dx / d : 1;
        y = d ? dy / d : 0;
      }
    }
  if (best === r) return 0;
  let f = solid ? 1 : B.kg / (A.kg + B.kg),
    j = Math.max(0, (b.vx - a.vx) * x + (b.vy - a.vy) * y) * 1.05;
  for (const [p, w] of [
    [a, f],
    [b, f - 1],
  ] as const) {
    if (!w) continue;
    p.x += x * (r - best) * w;
    p.y += y * (r - best) * w;
    p.vx += x * j * w;
    p.vy += y * j * w;
    p.hit = Math.max(p.hit, Math.abs(j * w));
  }
  return j;
}
