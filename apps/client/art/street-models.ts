import { type State } from "../../../packages/protocol";
import { board, broadcast } from "./props";
import { tree, palm } from "./canopy";
import { boat, buoy, rail, ramp, afloat, parkingLabel } from "./streets";
import {
  lanterns,
  lanternLight,
  streetfood,
  market,
  sign,
  vend,
  banner,
  stallDetails,
} from "./stalls";
import {
  type Obj,
  network,
  clamp,
  green,
  rng,
} from "../../../packages/map-data";
import { Stack, project, drawStack, density, tau } from "./solid";
import { type Pen, bounded, lift, squash } from "./base";

const iron = 0x222d46,
  steel = 0x62718a,
  zinc = 0xb4c4c9,
  brass = 0xffba54,
  cream = 0xffe7ac,
  timber = 0xb2623d;

// Each recipe builds one assembly, with its origin on the pavement.
function bench(m: Stack) {
  for (const x of [-12, 12]) {
    m.box(x - 1, -5, 0, 3, 11, 2, iron);
    for (const y of [-4, 4]) m.box(x - 1, y - 1, 1, 2, 2, 6, steel);
    m.box(x - 1, -5, 5, 3, 11, 2, iron);
    m.rod(x, -4, 5, x, -6, 15, iron, 2);
    m.rod(x, 4, 6, x, 4, 10, iron);
    m.rod(x, -5, 10, x, 4, 10, steel, 2);
    m.rod(x, -4, 11, x, 3, 11, zinc);
  }
  for (let i = 0; i < 3; i++) {
    m.box(-15, -3 + 3 * i, 6, 31, 2, 2, i === 1 ? 0x683831 : 0x924830);
    m.rod(-15, -3 + 3 * i, 8, 15, -3 + 3 * i, 8, 0xe9a564);
  }
  for (let i = 0; i < 2; i++) {
    const y = -5 - i,
      z = 9 + i * 4;
    m.box(-15, y, z, 31, 2, 3, timber);
    m.rod(-15, y + 1, z + 2, 15, y + 1, z + 2, 0xf7af62);
    for (const x of [-12, 12]) m.dot(x, y + 2, z + 1, 0x593e38);
  }
}

function crates(m: Stack) {
  // Two fork slots, three runners and cross-deck planks.
  for (const x of [-13, -1, 11]) m.box(x, -6, 0, 3, 13, 2, 0x633e35);
  for (let y = -6; y <= 6; y += 4) m.box(-14, y, 2, 29, 3, 1, 0xbf8255);
  for (const [x, y, z, wood] of [
    [-7, 0, 3, 0x985036],
    [7, -1, 3, 0xc27a44],
    [1, 0, 16, 0xae5a33],
  ]) {
    m.box(x - 6, y - 5, z, 13, 11, 12, 0x70432e);
    for (let i = 0; i < 3; i++) {
      m.box(x - 5, y - 4 + i * 3, z + 12, 11, 2, 1, wood);
      for (const s of [-1, 1]) {
        m.box(x - 5, y + 5 * s, z + 1 + i * 3, 11, 1, 3, wood);
        m.box(x + 6 * s, y - 4, z + 1 + i * 3, 1, 9, 3, wood);
      }
    }
    for (const s of [-1, 1]) {
      m.box(x + s * 6, y - 4, z + 3, 1, 9, 1, 0x673733);
      m.box(x + s * 6, y - 4, z + 7, 1, 9, 1, 0x673733);
      m.rod(x - 5, y + s * 6, z + 1, x + 5, y + s * 6, z + 10, 0xffc17a, 2);
      m.rod(x + s * 6, y - 5, z + 12, x + s * 6, y + 5, z + 12, cream);
      for (const t of [-1, 1]) {
        m.box(x + s * 6, y + t * 5, z, 1, 1, 13, 0xeab073);
        m.dot(x + s * 6, y + t * 5, z + 13, iron);
      }
      for (const k of [0, 11])
        m.rod(x - 6, y + s * 6, z + k, x + 6, y + s * 6, z + k, 0xda9557);
    }
    m.rod(x - 5, y - 4, z + 13, x + 5, y + 4, z + 13, 0x703f35);
    m.box(x - 4, y + 6, z + 7, 4, 1, 3, cream);
    m.box(x - 3, y + 7, z + 8, 2, 1, 1, 0xbe4d36);
    m.box(x + 1, y - 3, z + 13, 3, 3, 1, 0xffdf9c);
  }
}

function base(m: Stack, height: number) {
  m.box(-3, -3, 0, 7, 7, 2, iron);
  m.box(-2, -2, 2, 5, 5, 7, steel);
  m.box(-2, -2, 8, 5, 5, 2, iron);
  m.box(-1, -1, 9, 3, 3, height - 9, 0x657690);
  m.rod(-1, 1, 10, -1, 1, height - 1, 0x9fb3c3);
  for (const z of [11, 16]) m.box(-1, -1, z, 3, 3, 2, brass);
}
const lampReach = 19;
function lamp(m: Stack, on: number) {
  base(m, 72);
  m.box(-2, -2, 56, 5, 5, 3, iron);
  m.box(-2, -2, 69, 5, 5, 4, steel);
  m.rod(1, 0, 56, 14, 0, 72, steel, 2);
  m.rod(1, 0, 58, 13, 0, 72, zinc);
  m.box(0, -1, 71, 20, 3, 3, 0x4b5f78);
  m.box(1, -1, 74, 17, 1, 1, zinc);
  m.box(12, -4, 70, 15, 9, 3, iron);
  m.box(13, -3, 73, 13, 7, 2, steel);
  for (let x = 15; x < 26; x += 3) m.box(x, -2, 75, 1, 5, 1, 0x93a8b5);
  m.box(13, -4, 67, 13, 9, 3, on ? 0xffbb60 : 0x9cb4bf);
  m.box(14, -3, 66, 11, 7, 2, on ? 0xffefb0 : 0xd7dfda);
  for (const y of [-5, 5])
    m.rod(14, y, 69, 25, y, 69, on ? 0xfffbd2 : 0xb8c8ce, 2);
  m.box(26, -3, 68, 1, 7, 3, on ? 0xffe198 : 0xa8b7c5);
}

function signal(m: Stack, go: number) {
  base(m, 42);
  m.box(-5, -4, 38, 11, 9, 24, iron);
  m.box(-5, -4, 62, 11, 9, 1, steel);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const z = 43 + i * 7;
      m.box(-4, side * 5 - 1, z + 3, 9, 3, 1, 0x2c3953);
      const color = i === (go ? 0 : 2) ? (go ? 0x51ffd3 : 0xff4e47) : 0x3d5261;
      m.box(-2, side * 5, z - 2, 5, 1, 5, color);
    }
  }
}

function planter(m: Stack, variant: number) {
  const rand = rng(91 + variant);
  m.box(-14, -4, 0, 29, 9, 2, iron);
  m.box(-15, -5, 2, 31, 11, 5, 0xa56050);
  for (const s of [-1, 1]) {
    m.box(-15, s * 5, 7, 31, 1, 2, 0xe7aa71);
    m.box(s * 15, -4, 7, 1, 9, 2, 0xf0bc87);
    for (let x = -12; x <= 12; x += 6) m.box(x, s * 5, 3, 1, 1, 4, 0x754343);
  }
  m.box(-14, -4, 7, 29, 9, 1, 0x433442);
  for (let i = 0; i < 28; i++) {
    const x = rand() * 25 - 12,
      y = rand() * 6 - 3,
      z = 10 + Math.floor(rand() * 5);
    m.rod(x, y, 8, x, y, z, 0x225849);
    m.rod(
      x,
      y,
      z - 2,
      x + (i % 2 ? 2 : -2),
      y + 1,
      z,
      [0x408956, 0x76be66, 0x31806d][i % 3],
      2,
    );
    if (i % 3 === 0) {
      m.box(x - 1, y - 1, z, 3, 3, 2, [0xe95469, 0xffc363, 0xff99af][variant]);
      m.dot(x, y, z + 2, cream);
    }
  }
}
function bollard(m: Stack) {
  m.box(-3, -3, 0, 7, 7, 2, iron);
  for (let z = 2; z < 15; z++)
    m.ring(
      z,
      2,
      z < 5 || z === 13 ? iron : z === 8 || z === 9 ? cream : 0xff9532,
    );
  m.ring(15, 1.6, 0xffcb69);
}
function bicycle(m: Stack) {
  for (const x of [-9, 9]) {
    for (let i = 0; i < 48; i++) {
      const a = (i * tau) / 48;
      m.dot(x + 5 * Math.cos(a), 0, 5 + 5 * Math.sin(a), iron);
      if (i % 8 === 0)
        m.rod(x, 0, 5, x + 4 * Math.cos(a), 0, 5 + 4 * Math.sin(a), steel);
    }
    m.dot(x, 1, 5, cream);
  }
  const enamel = 0x4cd3bf;
  for (const [x, z, X, Z] of [
    [-9, 5, -3, 12],
    [-9, 5, 0, 5],
    [0, 5, -3, 12],
    [-3, 12, 6, 12],
    [6, 12, 0, 5],
    [9, 5, 5, 15],
  ])
    m.rod(x, 0, z, X, 0, Z, enamel);
  m.box(-6, -1, 13, 6, 3, 2, iron);
  m.rod(5, -4, 15, 5, 4, 15, zinc);
  for (const y of [-4, 4]) m.box(3, y, 15, 3, 1, 1, iron);
}
function pole(m: Stack) {
  m.box(-2, -2, 0, 5, 5, 132, 0x766c72);
  m.rod(-2, 2, 0, -2, 2, 131, 0xc3a799);
  for (const z of [122, 130]) {
    m.box(-12, -2, z, 25, 4, 3, iron);
    for (const x of [-10, -5, 5, 10]) {
      m.box(x, -1, z + 3, 2, 2, 5, steel);
      m.ring(z + 6, 1.6, zinc, 0, x);
    }
  }
  m.box(-10, -4, 56, 9, 9, 18, steel);
  m.box(-10, -4, 74, 9, 9, 1, zinc);
  for (let i = 0; i < 3; i++) {
    m.box(-2, -2, 8 + i * 5, 5, 5, 2, brass);
    m.box(-9, 4, 61 + i * 3, 6, 1, 1, iron);
  }
}
function parasol(m: Stack) {
  m.ring(0, 6, iron);
  m.box(-1, -1, 0, 3, 3, 46, steel);
  for (let z = 9; z <= 11; z++) m.ring(z, 11, z === 11 ? 0xd99758 : timber);
  for (let x = -21; x <= 21; x++)
    for (let y = -21; y <= 21; y++) {
      const r = Math.hypot(x, y);
      if (r > 21) continue;
      const k = Math.floor((Math.atan2(y, x) * 12) / tau);
      const tone = k % 2 === 0 ? 0xffefbf : 0xf15a57;
      const z = 45 - r * 0.42;
      m.dot(x, y, z, tone);
      if (r > 20) m.dot(x, y, z - 1, tone, -50);
    }
  m.ring(46, 2, brass);
}
const recipes: Record<string, (m: Stack, n: number) => void> = {
  tree,
  palm,
  boat,
  buoy,
  rail,
  ramp,
  board,
  lanterns,
  streetfood,
  market,
  sign,
  vend,
  banner,
  bench,
  crate: crates,
  lamp,
  signal,
  planter,
  bollard,
  bicycle,
  pole,
  parasol,
};
const models = new Map<string, { m: Stack; radius: number; top: number }>(),
  views = new Map<string, HTMLCanvasElement>();
const bearings = new WeakMap<Obj, number>();
// Point the cantilever toward the nearest lane, including on diagonal streets.
function bearing(o: Obj) {
  const old = bearings.get(o);
  if (old !== undefined) return old;
  let angle = 0,
    best = Infinity;
  for (const r of network.at(o)) {
    const t = clamp((o.x - r.a.x) * r.dx + (o.y - r.a.y) * r.dy, 0, r.len);
    const x = r.a.x + t * r.dx - o.x,
      y = r.a.y + t * r.dy - o.y,
      d = x * x + y * y;
    if (d < best) {
      angle = Math.atan2(y, x);
      best = d;
    }
  }
  bearings.set(o, angle);
  return angle;
}
const heads = new WeakMap<Obj, { x: number; y: number }>();
export function lampHead(o: Obj) {
  let head = heads.get(o);
  if (!head) {
    const a = bearing(o);
    head = {
      x: o.x + (Math.cos(a) * lampReach) / density,
      y: o.y + (Math.sin(a) * lampReach) / density,
    };
    heads.set(o, head);
  }
  return head;
}
function appearance(o: Obj, night: number, tick: number) {
  switch (o.type) {
    case "lamp":
      return Number(night > 0.2);
    case "signal":
      return Number(green(tick, true));
    case "tree":
      return Number(o.n % 6 === 3);
    case "boat":
      return Math.abs(o.n) % 5;
    case "planter":
      return Math.abs(o.n) % 3;
    case "market":
    case "banner":
    case "vend":
      return o.n % 2;
    default:
      return 0;
  }
}

function orientation(o: Obj) {
  switch (o.type) {
    case "lamp":
      return bearing(o);
    case "bench":
      return o.n === 1 ? Math.PI : 0;
    case "tree":
    case "palm":
      return ((Math.round(o.x * 0.45 + o.y * 0.7) & 3) * tau) / 4;
    default:
      return 0;
  }
}
export const bulbHeight = (69 * lift) / density;
export function streetModel(
  c: Pen,
  o: Obj,
  a: number,
  tick: number,
  night: number,
  time: number,
  feature?: State["feature"],
) {
  const make = recipes[o.type];
  if (!make) return false;
  const angle = a + orientation(o);
  const variant = appearance(o, night, tick);
  const step = Math.round((angle * 128) / tau) & 127;
  const model = o.type + variant,
    key = model + ":" + step;
  const turn = (step * tau) / 128;
  let view = views.get(key);
  if (!view) {
    let geometry = models.get(model);
    if (!geometry) {
      const m = new Stack();
      make(m, variant);
      // Bound an entire revolution once, not just the current view.
      let radius = 0,
        top = 0;
      for (let i = 0; i < m.points.length; i += 4) {
        const r = Math.hypot(m.points[i], m.points[i + 1]);
        radius = Math.max(radius, r);
        top = Math.max(top, r * squash + m.points[i + 2] * lift);
      }
      geometry = { m, radius: Math.ceil(radius) + 3, top: Math.ceil(top) + 3 };
      models.set(model, geometry);
    }
    view = bounded(
      views,
      key,
      project(
        geometry.m,
        turn,
        geometry.radius,
        geometry.top,
        make === bench || make === crates || make === lamp,
      ),
      192,
    );
  }
  if (make === boat || make === buoy) {
    afloat(c, o, view, turn, night, time);
    return true;
  }
  drawStack(c, view);
  if (make === ramp) parkingLabel(c, turn);
  if (make === board) broadcast(c, turn, tick, feature);
  if (make === lanterns) lanternLight(c, turn, night);
  if (
    make === market ||
    make === streetfood ||
    make === sign ||
    make === banner
  )
    stallDetails(c, o, turn, time);
  return true;
}
