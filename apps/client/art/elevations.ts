import { sign, registerSigns } from "./lettering";
import { rng, type Obj } from "../../../packages/map-data";
import { ink, type Pen } from "./base";

// Each address keeps its identity across reloads, camera rotation and weather.
export const address = (o: Obj) =>
  Math.abs(Math.round(o.x * 137 + o.y * 73) + o.n * 31);
const inkBlue = "#141c37",
  ivory = "#fff1c7",
  amber = "#ffb55e",
  cyan = "#71f4d3";
const paint = [
  "#2b8589",
  "#a9494b",
  "#49487f",
  "#b44136",
  "#3c6390",
  "#277181",
  "#a94767",
  "#306357",
  "#b7703b",
  "#294d86",
];
const signs = [
  "南风书店",
  "星港食堂",
  "潮汐唱片",
  "海风拉面",
  "港湾旅社",
  "松岛水产",
  "花见茶屋",
  "青鸟商行",
  "东海洗车",
  "北岸警署",
];
const letters = [
  "BOOKS",
  "DINER",
  "VINYL",
  "RAMEN",
  "HOTEL",
  "FISH",
  "TEA",
  "TRADING",
  "WASH",
  "STARPORT",
];
const offices = ["海湾证券", "星港百货", "远洋银行", "星河中心"];
registerSigns(
  [
    ...signs,
    ...letters,
    ...offices,
    ...signs.flatMap((s) => [...s.slice(-2)]),
    "星港物流",
  ],
  ivory,
);
const glass = ["#4d7a8c", "#678caa", "#455575", "#7489a1"];
const warm = ["#ffba70", "#ffe5a2", "#ffa473", "#fcd687", "#ffd6a1"];
export function frontage(c: Pen, o: Obj, face: number, lit: boolean) {
  const { box: b, line: l, label: t } = ink(c),
    w = c.canvas.width,
    h = c.canvas.height;
  const id = address(o),
    rand = rng(id + face * 813),
    n = o.n,
    side = face === 2,
    foot = h - 59;
  const a = paint[n % 10],
    night = lit;
  const lamp = (on: boolean, i: number) => (on ? warm[i % 5] : glass[i % 4]);
  const blind = (
    x: number,
    y: number,
    width: number,
    height: number,
    color: string,
  ) => {
    b(x, y, width, height, inkBlue);
    b(x + 1, y + 2, width - 2, height - 4, color);
    for (let i = 0; i < width - 2; i += 6)
      b(x + 1 + i, y + 2, 1, height - 4, "#16203f6b");
    b(x + 2, y + 2, width - 4, 2, "#fef5c47a");
  };
  if (o.type === "office") {
    const accent = ["#83c3d6", "#779eaf", "#c28dae", "#52d4c5"][n % 4];
    const corporate = offices[n % 4];
    const size = n % 2 ? 15 : 21;
    b(0, 0, w, h, inkBlue);
    for (let y = 3; y < h - 42; y += 29) {
      for (let x = 4; x < w - 8; x += size) {
        const on = rand() > 0.42 && night;
        const color = lamp(true, Math.floor(rand() * 5)),
          shade = on
            ? color
            : ["#314568", "#457597", "#42577e", "#3d6980"][(n + y) % 4];
        b(x, y, size - 2, 23, shade);
        b(x, y + 2, size - 2, 3, on ? ivory : "#8cbcc88a");
        b(x, y + 7, 2, 14, "#a8cee44a");
        b(x, y + 17, size - 2, 6, "#20213b77");
        if (on) {
          b(x + 3, y + 12, 5, 5, "#465870");
          b(x + 5, y + 16, 1, 3, inkBlue);
          b(x + 2, y + 19, 10, 2, inkBlue);
        }
        if (!on && (x + y) % 3 === 0)
          for (let j = 0; j < 8; j++)
            b(x + size - 5 - j, y + j * 2, 3, 2, "#dfecff23");
      }
      b(1, y + 24, w - 2, 4, "#4c6179");
      b(1, y + 25, w - 2, 1, accent);
    }
    for (let x = 1; x < w; x += size * 3) {
      b(x, 0, 4, h - 42, "#1b2c49");
      b(x + 1, 0, 1, h - 42, accent);
    }
    if (!side) {
      b(0, h - 56, w, 56, "#182840");
      for (let x = 4; x < w - 3; x += 16) {
        b(x, h - 36, 13, 33, "#497380");
        b(x, h - 35, 13, 6, "#97cacc");
        b(x + 2, h - 33, 2, 27, "#b3fcfb81");
        b(x, h - 13, 13, 6, night ? amber : "#c5c8a9");
      }
      b(0, h - 56, w, 21, "#263752");
      b(0, h - 55, w, 2, accent);
      b(0, h - 37, w, 2, ivory);
      sign(c, corporate, w * 0.5, h - 45, w - 12, 16, ivory);
      for (let x of [4, w - 10]) {
        b(x, h - 34, 6, 34, "#91a6b0");
        b(x, h - 34, 2, 34, ivory);
      }
    }
    b(0, 0, w, 3, accent);
    return;
  }
  if (o.type === "cargo" || o.type === "shed") {
    const cargo = o.type === "cargo";
    const steel = ["#a33f43", "#49577c", "#1c646f", "#ba713a"][n % 4];
    b(0, 0, w, h, inkBlue);
    b(2, 2, w - 4, h - 4, steel);
    for (let x = 6; x < w - 7; x += 7) {
      b(x, 3, 2, h - 5, "#10183550");
      b(x + 2, 4, 1, h - 6, "#fff0d449");
    }
    if (cargo) {
      for (let y = 1; y < h; y += 32) {
        b(0, y, w, 3, inkBlue);
        b(2, y + 3, w - 4, 1, "#f4be9780");
        for (let x of [1, w - 6]) {
          b(x, y, 5, 30, "#273145");
          b(x + 1, y, 2, 28, "#afaca2");
          b(x + 1, y + 6, 3, 2, ivory);
          b(x, y + 23, 5, 3, amber);
        }
        if (side)
          for (let x of [10, 17, 24]) {
            b(x, y + 4, 2, 25, "#bcc6ba");
            b(x - 1, y + 21, 4, 2, inkBlue);
          }
        else {
          b(11, y + 7, 37, 16, "#16213ebd");
          t("SP-" + ((id + y) % 90), 30, y + 15, ivory);
          b(w - 25, y + 10, 12, 8, "#f7ce73");
          b(w - 23, y + 13, 8, 2, inkBlue);
          for (let x = 58; x < w - 37; x += 6) b(x, y + 7, 3, 2, "#e3dcb4b4");
        }
      }
    } else {
      b(0, h - 14, w, 13, "#253549");
      for (let x = 6; x < w - 17; x += 18)
        blind(x, 8, 16, 15, night ? amber : "#618b9f");
      if (!side) {
        const dock = h - 41;
        for (let x of [10, w - 53]) {
          b(x, dock, 43, 46, inkBlue);
          for (let i = 0; i < 9; i++) {
            b(x + 2, dock + 3 + i * 4, 39, 3, "#67778c");
            b(x + 2, dock + 3 + i * 4, 39, 1, "#97aabd");
          }
          b(x + 6, dock + 6, 32, 9, "#283b52");
          for (let j = 0; j < 3; j++)
            b(x + 9 + j * 10, dock + 8, 7, 4, night ? amber : "#6eacc7");
          for (let k = 0; k < 6; k++) {
            b(x + k * 7, dock - 4, 4, 4, amber);
            b(x + k * 7 + 1, dock - 4, 4, 2, ivory);
          }
        }
        b(w / 2 - 48, 2, 96, 16, inkBlue);
        sign(
          c,
          "星港物流  " + String(id % 89).padStart(2, "0"),
          w / 2,
          11,
          92,
          18,
          ivory,
          "星港物流",
        );
      }
    }
    for (let i = 0; i < 24; i++)
      b(rand() * w, rand() * h, rand() * 4 + 1, 1, "#fff2c422");
    return;
  }
  const wall = [
    "#987364",
    "#928893",
    "#7e858c",
    "#947869",
    "#798196",
    "#82918a",
  ][id % 6];
  b(0, 0, w, h, inkBlue);
  b(2, 1, w - 4, h - 1, wall);
  for (let y = 2; y < h; y += 5) {
    b(1, y, w - 2, 1, "#16193126");
    if (n % 2 === 0)
      for (let x = (y % 2) * 6; x < w; x += 13) b(x, y, 1, 5, "#1917352b");
  }
  const upper = side ? h : foot;
  const variant = (id + n) % 4;
  for (let y = 3; y < upper - 18; y += 30) {
    b(0, y, w, 3, "#41455c");
    b(1, y, w - 2, 1, "#e6c4a3");
    let step = variant === 1 ? 35 : 26;
    for (let x = 8; x < w - step + 4; x += step) {
      const on = rand() > 0.37 && night;
      const tone = lamp(on, Math.floor(rand() * 31));
      const length = step - 7;
      b(x - 1, y + 4, length + 2, 22, "#354059");
      b(x, y + 6, length, 17, inkBlue);
      b(x + 1, y + 7, length - 2, 14, tone);
      b(x + 2, y + 7, length - 4, 2, on ? ivory : "#b4d8da66");
      b(x + 1, y + 7, 4, 14, "#21244f44");
      b(x + length * 0.5, y + 6, 2, 16, "#354258");
      if (rand() > 0.58)
        for (let row = 0; row < 3; row++)
          b(x + 1, y + 7 + row * 3, length - 3, 2, "#2727487d");
      b(x - 2, y + 22, length + 4, 3, "#c2b4ac");
      if (variant === 1 || variant === 3) {
        b(x - 3, y + 25, length + 6, 3, "#3d4057");
        b(x - 2, y + 16, length + 5, 2, "#22283f");
        for (let k = 0; k < length + 4; k += 5)
          b(x + k - 2, y + 17, 1, 7, "#1b2138");
        if (rand() > 0.43) {
          b(x + 5, y + 12, 8, 9, "#e0e0ce");
          b(x + 16, y + 12, 6, 8, "#f39c8a");
        } else {
          b(x + 4, y + 20, 8, 3, "#cc7857");
          b(x + 4, y + 16, 7, 4, "#308465");
          b(x + 6, y + 13, 4, 4, "#72ad69");
        }
      } else if (rand() > 0.47) {
        b(x + 3, y + 19, 16, 10, inkBlue);
        b(x + 2, y + 18, 15, 9, "#c7bca9");
        for (let i = 0; i < 5; i++) b(x + 3 + i * 2, y + 20, 1, 5, "#4c5360");
        b(x + 14, y + 19, 2, 2, "#ed925b");
      }
    }
  }
  b(w - 7, 0, 4, h, "#363f5b");
  b(w - 7, 0, 1, h, "#d0aba0");
  if (side) {
    for (let y = 12; y < h; y += 33) b(w - 9, y, 7, 3, "#333c51");
    if (id % 3 === 0) {
      b(6, h - 37, 27, 37, inkBlue);
      b(8, h - 35, 23, 33, "#40445a");
      b(11, h - 28, 17, 6, "#77919e");
      b(27, h - 15, 3, 2, ivory);
    }
    return;
  }
  b(0, foot - 1, w, 60, inkBlue);
  const eat = n === 1 || n === 3 || n === 6;
  const hotel = n === 4 || n === 9;
  const door = hotel ? Math.round(w * 0.5) - 14 : n % 2 === 0 ? w - 36 : 8;
  const wood = eat ? "#803f39" : "#343556";
  b(3, h - 37, w - 6, 34, wood);
  for (let x = 6; x < w - 16; x += 17) {
    b(x, h - 35, 15, 29, inkBlue);
    b(x + 1, h - 34, 13, 26, night ? "#f8ab62" : "#a9bbba");
    b(x + 1, h - 34, 13, 5, night ? ivory : "#dae1cd");
    if (eat) {
      b(x + 1, h - 21, 13, 5, "#a4634a");
      b(x + 3, h - 24, 9, 2, ivory);
      b(x + 4, h - 23, 7, 2, "#ff6960");
      b(x + 4, h - 13, 7, 5, "#643936");
      b(x + 6, h - 16, 3, 3, amber);
      for (let j = 0; j < 3; j++) b(x + 2 + 4 * j, h - 29, 1, 8, "#92423f");
    } else if (n === 2) {
      b(x + 1, h - 28, 13, 17, "#272441");
      b(x + 3, h - 25, 9, 10, "#181532");
      b(x + 6, h - 22, 4, 4, "#f4a464");
    } else if (hotel) {
      b(x + 1, h - 29, 13, 19, "#686486");
      b(x + 3, h - 29, 3, 18, "#99899c");
    } else {
      for (let y = h - 25; y < h - 6; y += 8) {
        b(x + 1, y, 13, 2, "#76415a");
        for (let j = 0; j < 4; j++)
          b(
            x + 2 + j * 3,
            y - 5,
            2,
            5,
            [ivory, "#66a8ac", "#d76057", amber][Math.floor(rand() * 4)],
          );
      }
    }
  }
  b(door, h - 37, 28, 37, inkBlue);
  for (let x of [door + 2, door + 15]) {
    b(x, h - 33, 11, 31, hotel ? "#425373" : "#643a37");
    b(x + 1, h - 31, 9, 19, night ? "#ffcb77" : "#a3b6bc");
    b(x + 4, h - 31, 2, 19, "#4c3745");
    b(x + 8, h - 16, 1, 6, ivory);
  }
  b(1, foot - 2, w - 2, 22, a);
  b(1, foot - 2, w - 2, 1, "#ffd698");
  const vertical = foot >= 48 && w > 94 && n !== 9;
  const center = w / 2;
  if (eat) {
    b(4, foot, w - 8, 19, "#522e36");
    sign(c, signs[n], center, foot + 9, w - 10, 20, ivory);
    for (let x = 5; x < w - 8; x += 13) {
      b(x, foot + 20, 11, 10, "#9e3939");
      b(x + 5, foot + 22, 1, 6, "#ebba85");
    }
    for (let x of [9, w - 12]) {
      b(x - 5, foot + 21, 10, 18, inkBlue);
      b(x - 6, foot + 23, 12, 13, "#d54935");
      b(x - 4, foot + 23, 7, 12, amber);
      b(x - 2, foot + 25, 2, 9, ivory);
    }
  } else if (hotel) {
    b(4, foot, w - 8, 18, "#223258");
    sign(c, signs[n], center, foot + 9, w - 10, 20, ivory);
    b(5, foot + 18, w - 10, 3, cyan);
    b(door - 6, foot + 20, 40, 6, "#475775");
    b(door - 6, foot + 25, 40, 2, ivory);
  } else {
    for (let x = 2; x < w - 2; x += 8)
      b(x, foot + 18, 8, 5, x % 16 === 2 ? ivory : a);
    const english = center * 2 > 140;
    const middle = center + (english ? -10 : 7);
    const span = Math.min(78, w - 21);
    b(middle - span / 2, foot - 1, span, 19, "#12233ddd");
    sign(c, signs[n], middle, foot + 9, span - 2, 20, ivory);
    if (middle - span / 2 > 20)
      for (let x of [7, 12, 17]) b(x, foot + 6, 3, 7, amber);
    if (english) sign(c, letters[n], center * 2 - 25, foot + 10, 44, 16, ivory);
  }
  for (let x of [0, w - 4]) {
    b(x, foot + 21, 4, 38, "#aca099");
    b(x + 2, foot + 22, 2, 36, "#42445b");
  }
  if (vertical) {
    b(w - 25, 3, 23, foot - 6, inkBlue);
    b(w - 23, 4, 19, foot - 8, a);
    const short = signs[n].slice(-2);
    for (let k = 0; k < 2; k++)
      sign(c, short[k], w - 14, 14 + k * 20, 19, 20, ivory);
  }
}
