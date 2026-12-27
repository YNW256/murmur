import { loose, rooted } from "./rooted";
import * as T from "three";
import { blend, dice, ink, lump, place, smooth, Solid, type V3 } from "../../engine/kit/clay";
import {
  carve,
  chisel,
  STONE,
  stoneBlock,
  stoneLook,
  type StoneInk,
  type StoneShape,
} from "../../engine/kit/stone";
import { limb } from "../../engine/kit/limb";
import { climb, onRoof } from "../scenes/mossing";
import {
  num,
  on,
  str,
  type Asset,
  type Detail,
  type Knob,
  type Lamp,
  type Piece,
  type Put,
  type Values,
} from "../../engine/things/types";
import { ceiling, glassTube, lampGlass } from "../houses/glass";
import { along, LAMP, METAL, metalLook, pane, rings, timber, woodKnobs, woodLook, woodOf } from "./parts";
import { turn, warp, type Step } from "./turn";

/** 种子能换到的灯光：多半还是平常的暖黄，偶尔淡一点、橙一点、带一点粉 */
export const GLOWS = [LAMP, LAMP, LAMP, "#ffd893", "#ffae5e", "#ffb79a"];
/** 每一盏灯都能调的：多亮、照多远、什么颜色 */
export const lampKnobs = (power: number, reach: number, glows?: string[]): Knob[] => [
  { t: "num", key: "power", name: "灯多亮", min: 0, max: 2, step: 0.05, at: power, u: "倍", d: 2 },
  { t: "num", key: "reach", name: "照多远", min: 0.3, max: 3, step: 0.1, at: reach, u: "米", d: 1 },
  { t: "col", key: "glow", name: "灯光", at: LAMP, ...(glows && { roam: glows }) },
];
/** body 是灯罩的半径 */
export const lampOf = (v: Values, x: number, y: number, z: number, s: number, body = 0.12): Lamp => ({
  x,
  y,
  z,
  r: num(v, "reach") * s,
  colour: str(v, "glow"),
  power: num(v, "power"),
  body,
});
/** 窗纸的两个颜色跟着灯光走 */
export const paper = (v: Values) => ({
  mid: "#" + blend(ink("#ffeabf"), ink(str(v, "glow")), 0.4).getHexString(),
  rim: "#" + blend(ink("#ffb06c"), ink(str(v, "glow")), 0.45).getHexString(),
});
/** 一只磨砂玻璃球：里头一团光。at 是正中，R 半径 */
export const milkBall = (
  into: Solid,
  o: { at: V3; R: number; squash?: number; seed: number; detail: Detail },
  c: ReturnType<typeof paper>,
) => {
  const n = [12, 8, 5][o.detail],
    [x, y, z] = o.at,
    tall = o.R * (o.squash ?? 1);
  glassTube(
    into,
    Array.from({ length: n + 1 }, (_, i) => {
      const a = Math.PI * (0.03 + (0.94 * i) / n);
      return [o.R * Math.sin(a), -tall * Math.cos(a)];
    }),
    [20, 13, 8][o.detail],
    {
      m: place([x, y, z]),
      heart: new T.Vector3(0, -tall * 0.08, 0),
      kind: "milk",
      ink: ink(c.mid),
      size: o.R * 0.9,
      seed: o.seed,
    },
  );
};
/**
 * 糊着纸的一面：不透，也不反光，点上灯才看见里头的火。corners 从外面看逆时针。
 * 透的那种料不记远近，几盏灯挨着时后面的会画到前面来，所以贴着纸背再垫一层不透的
 */
export const paperPane = (
  into: Solid,
  corners: T.Vector3[],
  o: { heart: T.Vector3; size: number; seed: number },
  c: ReturnType<typeof paper>,
) => {
  pane(
    corners.map((p) => p.clone().lerp(o.heart, 0.04)),
    into,
    c,
  );
  lampGlass(into, corners, {
    ...o,
    kind: "milk",
    ink: blend(ink(c.mid), ink(c.rim), 0.35),
    look: { clear: 0.02, shine: 0 },
  });
};
/** 一圈玻璃：sides 面，角上半径 r，从 y0 到 y1，里头点着一支蜡烛。milk 是磨砂的，paper 是糊的纸 */
const panes = (
  o: { sides: number; r: number; y0: number; y1: number; spin: number; milk?: boolean; paper?: boolean },
  c: ReturnType<typeof paper>,
  into: Solid,
) => {
  const size = o.r * Math.cos(Math.PI / o.sides) * 0.92,
    heart = new T.Vector3(0, o.y0 + Math.min((o.y1 - o.y0) * 0.5, size), 0);
  if (!o.paper) ceiling(into, o.y1 - 0.002, o.r, o.sides, o.spin, "#d8b890");
  for (let j = 0; j < o.sides; j++) {
    const [a, b] = [j, j + 1].map((k) => (k / o.sides) * Math.PI * 2 + o.spin),
      at = (q: number, y: number) => new T.Vector3(Math.cos(q) * o.r, y, Math.sin(q) * o.r);
    const corners = [at(a, o.y0), at(a, o.y1), at(b, o.y1), at(b, o.y0)],
      had = { heart, size, seed: j + 1 };
    if (o.paper) paperPane(into, corners, had, c);
    else lampGlass(into, corners, { ...had, kind: o.milk ? "milk" : "flame", ink: ink(c.mid) });
  }
};

/** 石头的几种颜色：平常的暖灰、浅砂、青灰、深一点的旧石 */
const ROCKS: [base: string, light: string, shade: string][] = [
  [STONE.base, STONE.light, STONE.shade],
  [STONE.base, STONE.light, STONE.shade],
  ["#cbb898", "#e4d3b2", "#a69283"],
  ["#abb0b0", "#c9cbc5", "#858c97"],
  ["#a49b93", "#c1b7aa", "#837d85"],
];

/* ---------- 石灯笼 ---------- */
/**
 * 几种真有的形制。y0 是灯室的底多高，room 灯室多高，roomR、roofR 是角上的半径，lid 顶多高。
 * 都按总高 0.8 米上下来定，“多高”一起放大
 */
type Toro = {
  y0: number;
  room: number;
  roomR: number;
  roofR: number;
  lid: number;
  sides: 4 | 6;
  flick: number;
};
const TORO: Record<string, Toro> = {
  legs: { y0: 0.37, room: 0.15, roomR: 0.128, roofR: 0.282, lid: 0.123, sides: 6, flick: 0.01 },
  kasuga: { y0: 0.54, room: 0.145, roomR: 0.118, roofR: 0.262, lid: 0.12, sides: 6, flick: 0.032 },
  yukimi: { y0: 0.25, room: 0.115, roomR: 0.135, roofR: 0.37, lid: 0.115, sides: 6, flick: 0.012 },
  misaki: { y0: 0.27, room: 0.14, roomR: 0.128, roofR: 0.29, lid: 0.12, sides: 6, flick: 0.012 },
  square: { y0: 0.36, room: 0.15, roomR: 0.142, roofR: 0.3, lid: 0.13, sides: 4, flick: 0.014 },
  wild: { y0: 0.4, room: 0.16, roomR: 0.115, roofR: 0.25, lid: 0.1, sides: 4, flick: 0 },
};
const toroOf = (v: Values) => TORO[str(v, "form")] ?? TORO.legs;
/** 石灯笼：伞顶、灯室、台子、底座，都是整块的石头。形制有春日、雪见、岬、四角、野面 */
export const stoneLantern: Asset = {
  id: "stone-lantern",
  name: "石灯笼",
  group: "lamp",
  place: "point",
  span: 0.4,
  knobs: [
    {
      t: "sel",
      key: "form",
      name: "样式",
      at: "legs",
      options: [
        ["legs", "四条腿"],
        ["kasuga", "春日，高脚"],
        ["yukimi", "雪见，大伞矮脚"],
        ["misaki", "岬，坐在石头上"],
        ["square", "四角"],
        ["wild", "野石头垒的"],
      ],
      roam: ["yukimi", "misaki", "wild", "kasuga", "legs", "square", "kasuga", "legs"],
    },
    {
      t: "num",
      key: "tall",
      name: "多高",
      min: 0.45,
      max: 1.6,
      step: 0.05,
      at: 0.8,
      u: "米",
      d: 2,
      roam: [0.65, 0.98],
    },
    {
      t: "num",
      key: "roof",
      name: "顶多宽",
      min: 0.7,
      max: 1.4,
      step: 0.02,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.88, 1.16],
    },
    {
      t: "num",
      key: "room",
      name: "灯室多高",
      min: 0.6,
      max: 2,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.8, 1.25],
    },
    {
      t: "num",
      key: "legs",
      name: "几条腿",
      min: 3,
      max: 6,
      step: 1,
      at: 4,
      d: 0,
      roam: [3, 5],
      needs: { key: "form", is: ["legs", "yukimi"] },
    },
    {
      t: "num",
      key: "moss",
      name: "苔藓",
      min: 0,
      max: 2,
      step: 0.05,
      at: 0,
      u: "倍",
      d: 2,
      roam: [-0.6, 1.5],
    },
    ...lampKnobs(0.8, 1, GLOWS),
    { t: "col", key: "base", name: "石头", at: STONE.base, roam: ROCKS.map((c) => c[0]), tie: "stone" },
    { t: "col", key: "light", name: "朝上的面", at: STONE.light, roam: ROCKS.map((c) => c[1]), tie: "stone" },
    { t: "col", key: "shade", name: "暗的一面", at: STONE.shade, roam: ROCKS.map((c) => c[2]), tie: "stone" },
  ],
  staging: { as: ["lamp", "near", "pair"], mood: ["east", "garden", "valley", "ruin"], wide: 0.24, most: 2 },
  pieces: (v) =>
    Array.from({ length: 3 }, (_, i) => ({
      key: `stone-lantern|${i}|${JSON.stringify({ ...v, power: 0, reach: 0 })}`,
      make(detail) {
        const l = lump(),
          into = l.solid,
          r = dice(i * 101 + 7),
          plain = detail === 2,
          k = num(v, "tall") / 0.8,
          wide = num(v, "roof"),
          form = str(v, "form"),
          g = toroOf(v),
          room = g.room * num(v, "room"),
          bevel = 0,
          colours: StoneInk = {
            base: str(v, "base"),
            light: str(v, "light"),
            shade: str(v, "shade"),
            edge: STONE.edge,
          },
          six = Math.PI / 6,
          up = new Solid(),
          /* 六角（四角）的一块：每条边中间再加一道浅浅的折，大块面里有变化 */
          slab = (
            steps: Step[],
            seed: number,
            wobble = 0.014,
            fold = 0.955,
            lift = 0,
            sides: number = g.sides,
          ) => {
            const look = stoneLook(colours, 0.8, bevel, seed),
              flat = Math.cos(Math.PI / sides) * 1.0;
            return turn(
              {
                steps,
                sides: sides * 2,
                rib: bevel * 0.8,
                spin: sides === 6 ? six : Math.PI / 4,
                wobble,
                bend: (p, n, j) => {
                  if (j % 2) {
                    const q =
                      (sides === 6 ? fold : flat * (1 + (fold - 0.955))) + (r.at(j * 3 + seed) - 0.5) * 0.03;
                    p.x *= q;
                    p.z *= q;
                  } else if (lift && n > 0 && n < 4) p.y += lift;
                },
                face: (n, p, luck) => look.face(n, p, luck),
                edge: look.edge!,
                /* 边中间那道折只是轻轻一转，棱不用亮 */
                ribInk: (j, c) => (j % 2 ? blend(c, ink(colours.base), 0.7) : c),
                stuff: "stone",
                round: 0.12,
                seed,
                detail,
              },
              up,
            );
          },
          /** 几条外撇的粗腿 */
          stands = (n: number, foot: number, neck: number, high: number, w0: number) => {
            for (let j = 0; j < n; j++) {
              const a = ((j + 0.5) / n) * Math.PI * 2,
                m = along(
                  [Math.cos(a) * foot, -0.05, Math.sin(a) * foot],
                  [Math.cos(a) * neck, high, Math.sin(a) * neck],
                  [Math.cos(a), 0, Math.sin(a)],
                ),
                q = () => (r() - 0.5) * 0.08,
                w = w0 * Math.min(1, 4.6 / n),
                block = carve(
                  [w * 1.3, (high + 0.085) / 2, 0.06],
                  [
                    /* 腿越往上越宽一点，两条腿中间就成了拱 */
                    { n: new T.Vector3(1, -0.09, q()).normalize(), d: w },
                    { n: new T.Vector3(-1, -0.09, q()).normalize(), d: w },
                    { n: new T.Vector3(q(), 0.05, 1).normalize(), d: 0.048 },
                    { n: new T.Vector3(0.8, 0, 1).normalize(), d: 0.066 },
                    { n: new T.Vector3(-0.8, 0, 1).normalize(), d: 0.066 },
                  ],
                );
              up.add(
                chisel(block, {
                  ...stoneLook(colours, 0.8, bevel, i * 7 + j),
                  hideBelow: undefined,
                  open: () => 1,
                }),
                m,
              );
            }
          },
          /** 没凿过的一块石头，底在 y */
          rough = (size: V3, y: number, seed: number, more: Partial<StoneShape> = {}) =>
            up.add(
              chisel(
                stoneBlock({
                  size,
                  cuts: [15, 11, 7][detail],
                  uneven: 0.5,
                  seed: i * 31 + seed,
                  sunk: 0.2,
                  ...more,
                }),
                {
                  ...stoneLook(colours, size[1], 0, i * 31 + seed),
                  hideBelow: undefined,
                },
              ),
              place([0, y, 0], r() * 6.28),
            ),
          /** 灯室底下那一层台子，顶在 y0 */
          table = (y0: number, R: number, seed: number) =>
            slab(
              [
                { r: R * 0.566, y: y0 - 0.125 },
                { r: R * 0.98, y: y0 - 0.105 },
                { r: R, y: y0 - 0.05 },
                { r: R * 0.81, y: y0 - 0.033 },
                { r: R * 0.796, y: y0 + 0.002 },
                { r: 0, y: y0 + 0.004, edge: 0, rib: 0 },
              ],
              seed,
            ),
          y0 = g.y0,
          y1 = y0 + room;
        /* 底座：各种形制就差在这里 */
        if (form === "legs") {
          stands(num(v, "legs"), 0.19, 0.112, 0.155, 0.056);
          slab(
            [
              { r: 0.12, y: 0.128 },
              { r: 0.196, y: 0.13 },
              { r: 0.178, y: 0.225 },
              { r: 0.13, y: 0.25 },
            ],
            i * 7 + 11,
          );
          table(y0, 0.216, i * 7 + 12);
        } else if (form === "yukimi") {
          /* 雪见：几条弯腿撑得很开，台子又薄又平 */
          stands(num(v, "legs"), 0.25, 0.135, 0.15, 0.05);
          slab(
            [
              { r: 0.12, y: 0.115 },
              { r: 0.218, y: 0.14 },
              { r: 0.226, y: 0.2 },
              { r: 0.18, y: 0.222 },
              { r: 0.176, y: y0 + 0.002 },
              { r: 0, y: y0 + 0.004 },
            ],
            i * 7 + 12,
          );
        } else if (form === "kasuga") {
          /* 春日：六角的座，一根圆柱，中间一道箍，上面托着台子 */
          slab(
            [
              { r: 0.2, y: -0.05 },
              { r: 0.2, y: 0.045 },
              { r: 0.165, y: 0.09 },
              { r: 0.11, y: 0.105 },
            ],
            i * 7 + 11,
          );
          const drum = stoneLook(colours, 0.8, bevel, i + 41);
          turn(
            {
              steps: [
                { r: 0.088, y: 0.095 },
                { r: 0.078, y: 0.24 },
                { r: 0.092, y: 0.25 },
                { r: 0.092, y: 0.278 },
                { r: 0.077, y: 0.288 },
                { r: 0.082, y: 0.43 },
              ],
              sides: plain ? 7 : 12,
              rib: 0,
              wobble: 0.01,
              face: drum.face,
              edge: drum.edge!,
              stuff: "stone",
              round: 0.8,
              seed: i + 5,
              detail,
            },
            up,
          );
          table(y0, 0.205, i * 7 + 12);
        } else if (form === "misaki") {
          /* 岬：没有腿，坐在水边的一块大石头上 */
          rough([0.25, 0.2, 0.22], -0.03, 3, { flatTop: 0.35 });
          table(y0, 0.206, i * 7 + 12);
        } else if (form === "square") {
          slab(
            [
              { r: 0.215, y: -0.05 },
              { r: 0.215, y: 0.05 },
              { r: 0.13, y: 0.075 },
              { r: 0.118, y: 0.25 },
            ],
            i * 7 + 11,
          );
          table(y0, 0.232, i * 7 + 12);
        } else {
          /* 野面：几块没凿过的石头，一块压一块 */
          rough([0.21, 0.13, 0.19], -0.035, 4, { flatTop: 0.3 });
          rough([0.115, 0.24, 0.105], 0.07, 5, { taper: 0.25, flatTop: 0.12 });
          rough([0.2, 0.09, 0.18], 0.29, 6, { flatTop: 0.42 });
          up.add(
            chisel(carve([0.13, 0.03, 0.13], []), {
              ...stoneLook(colours, 0.8, 0, i + 8),
              hideBelow: undefined,
              open: () => 1,
            }),
            place([0, y0 - 0.024, 0], 0.1),
          );
        }
        /* 灯室：几根角柱，中间是窗 */
        const turned = g.sides === 6 ? six : Math.PI / 4,
          pillar = g.sides === 6 ? 1 : 1.3;
        for (let j = 0; j < g.sides; j++) {
          const a = (j / g.sides) * Math.PI * 2 + turned;
          up.add(
            chisel(
              carve(
                [0.022 * pillar, room / 2 + 0.01, 0.026 * pillar],
                [
                  { n: new T.Vector3(r.of(-0.08, 0.08), 0, 1).normalize(), d: 0.024 * pillar },
                  { n: new T.Vector3(1, r.of(-0.05, 0.05), 0.3).normalize(), d: 0.022 * pillar },
                  { n: new T.Vector3(-1, r.of(-0.05, 0.05), 0.3).normalize(), d: 0.022 * pillar },
                ],
              ),
              {
                ...stoneLook(colours, 0.8, bevel * 0.8, i * 7 + j + 20),
                hideBelow: undefined,
                open: () => 1,
              },
            ),
            place([Math.cos(a) * g.roomR, (y0 + y1) / 2, Math.sin(a) * g.roomR], Math.PI / 2 - a),
          );
        }
        panes(
          { sides: g.sides, r: g.roomR * 0.953, y0: y0 + 0.004, y1: y1 + 0.004, spin: turned, milk: true },
          paper(v),
          up,
        );
        /* 顶：一把伞，檐角微微翘。野面的是一块扁石头 */
        const R = g.roofR * wide,
          L = g.lid;
        let crown: T.Vector3[][] | undefined;
        if (form === "wild") {
          rough([R, L * 1.15, R * 0.86], y1 - 0.018, 7, { taper: 0.75, sunk: 0.12 });
        } else
          crown = slab(
            [
              { r: g.roomR * 0.78, y: y1 - 0.004 },
              { r: R * 0.93, y: y1 + 0.012, edge: bevel },
              { r: R, y: y1 + L * 0.42, edge: bevel * 1.3 },
              { r: R * 0.585, y: y1 + L * 0.96, edge: bevel * 0.6 },
              { r: 0.062, y: y1 + L * 1.42 },
              { r: 0.055, y: y1 + L * 1.545 },
            ],
            i * 7 + 13,
            0.012,
            0.93,
            g.flick,
          );
        /* 顶珠 */
        const crest = stoneLook(colours, 0.8, bevel, i + 31),
          foot = y1 + (form === "wild" ? L * 0.94 : L * 1.48);
        if (form === "wild") rough([0.055, 0.06, 0.05], foot, 9);
        else
          turn(
            {
              steps: [
                { r: 0.05, y: foot },
                { r: 0.086, y: foot + 0.026 },
                { r: 0.092, y: foot + 0.062 },
                { r: 0.066, y: foot + 0.1 },
                { r: form === "kasuga" ? 0.03 : 0.026, y: foot + (form === "kasuga" ? 0.135 : 0.12) },
                { r: 0, y: foot + (form === "kasuga" ? 0.152 : 0.122), edge: 0, rib: 0 },
              ],
              sides: plain ? 6 : 8,
              rib: bevel * 0.7,
              wobble: 0.03,
              face: crest.face,
              edge: crest.edge!,
              stuff: "stone",
              round: 0.4,
              seed: i * 5 + 3,
              detail,
            },
            up,
          );
        /* 整体从下往上微微变亮，檐下和台子缝里压暗一点 */
        up.tone((p) => ({
          open:
            (0.62 + 0.38 * smooth(0, 0.1, p[1])) *
            (1 - 0.35 * smooth(0.05, 0, Math.abs(p[1] - y1)) * (Math.hypot(p[0], p[2]) < 0.2 ? 1 : 0)),
        }));
        /* 苔：伞顶上一大片，朝一边 */
        const green = num(v, "moss");
        if (green > 0.05 && crown)
          for (const [n, facing] of [i * 2.1 + 0.6, i * 2.1 + 3.4].entries())
            if (!n || green > 0.8)
              climb(up, {
                on: onRoof(crown.slice(1, 5), facing, 0),
                at: [0, L * 0.4],
                wide: Math.min(R * 0.42, 0.08 * green),
                high: Math.min(R * 0.36, 0.07 * green),
                seed: i + 2 + n * 5,
                detail,
              });
        into.add(up, new T.Matrix4().makeScale(k, k, k));
        return l;
      },
    })),
  lay(site, v) {
    const r = dice(site.seed * 79 + 3),
      [x, z] = site.points[0],
      s = (site.r / 0.4) * (num(v, "tall") / 0.8),
      own = site.r / 0.4,
      g = toroOf(v),
      high = g.y0 + g.room * 0.5 * num(v, "room"),
      foot = str(v, "form") === "yukimi" || str(v, "form") === "misaki" ? 0.24 : 0.2;
    return {
      puts: [
        {
          piece: site.seed % 3,
          m: place([x, 0, z], site.yaw, own, r.of(-0.015, 0.015), r.of(-0.015, 0.015)),
          tint: r.of(0.95, 1.05),
        },
      ],
      feet: [{ x, z, rx: foot * s, rz: foot * s, lush: 0.05, bare: 0.06 * own, dark: 0.5 }],
      blocks: [{ t: "post", x, z, r: 0.2 * s, top: (g.y0 + g.room + 0.23) * s }],
      /* 伞檐伸得比灯室远得多：光晕要挪到檐角前面，不然伞盖上会切出一块没被照到的 */
      lamps: [lampOf(v, x, high * s, z, own, Math.hypot(g.roofR * 1.03 * num(v, "roof"), 0.1) * s)],
    };
  },
};

/** 灯罩的几种样子，挂灯、立灯笼、路灯都用 */
export type Shade = "box" | "six" | "globe" | "bell" | "paper";
export const SHADES: [Shade, string][] = [
  ["box", "四方玻璃"],
  ["six", "六角玻璃"],
  ["globe", "圆玻璃"],
  ["bell", "铁皮喇叭罩"],
  ["paper", "小纸灯笼"],
];
/** 铁件的几种颜色：发旧的灰、深铁、黄铜、铜绿 */
export const IRONS = ["#948b87", "#948b87", "#74757a", "#b08a5e", "#84968a"];
/** 圆的发光体：一条轮廓转一圈 */
export const bulb = (
  steps: Step[],
  c: ReturnType<typeof paper>,
  o: { sides: number; seed: number; detail: Detail; deep?(y: number): number; line?: T.Color; edge?: number },
  into: Solid,
) => {
  const mid = ink(c.mid),
    rim = ink(c.rim),
    [lo, hi] = [steps[0].y, steps[steps.length - 1].y];
  turn(
    {
      steps: steps.map((q) => ({ ...q, edge: q.edge ?? o.edge ?? 0 })),
      sides: o.sides,
      rib: 0,
      wobble: 0.004,
      face: (_n, p) =>
        blend(
          mid,
          rim,
          o.deep?.((p.y - lo) / (hi - lo)) ??
            smooth(0.12, 0.5, Math.abs((p.y - lo) / (hi - lo) - 0.46)) * 0.75,
        ),
      edge: () => o.line ?? mid,
      stuff: "glow",
      round: 0.9,
      seed: o.seed,
      detail: o.detail,
    },
    into,
  );
};
/** 一盏小灯：底在 y=0，提环在最上头 y=h。w 是灯身多宽 */
export const glassLamp = (
  v: Values,
  o: { w: number; h: number; seed: number; detail: Detail; kind?: Shade },
) => {
  const into = new Solid(),
    { w, h, detail } = o,
    kind = o.kind ?? "box",
    c = { ...METAL, base: str(v, "metal") },
    look = metalLook(h * 2, 0.003, o.seed, c),
    sides = kind === "six" ? 6 : 4,
    spin = kind === "six" ? 0 : Math.PI / 4,
    ring = (steps: Step[], seed: number, n = sides, round = 0.05) =>
      turn(
        {
          steps,
          sides: n,
          rib: n > 6 ? 0 : 0.003,
          spin,
          wobble: 0.008,
          face: look.face,
          edge: look.edge!,
          stuff: "plaster",
          round,
          seed,
          detail,
        },
        into,
      ),
    many = [14, 10, 7][detail],
    /* 半径是到角上的 */
    q = kind === "six" ? w * 0.6 : w * 0.7071;
  if (kind === "globe" || kind === "bell" || kind === "paper") {
    if (kind === "bell") {
      /* 喇叭罩：上头一个小帽，往下撒开，灯泡从口里露出来 */
      ring(
        [
          { r: w * 0.6, y: h * 0.3 },
          { r: w * 0.98, y: h * 0.27 },
          { r: w * 1.0, y: h * 0.31 },
          { r: w * 0.52, y: h * 0.62 },
          { r: w * 0.24, y: h * 0.78 },
          { r: w * 0.22, y: h * 0.93 },
          { r: w * 0.12, y: h * 0.96 },
          { r: 0, y: h * 0.97 },
        ],
        o.seed,
        many,
        0.7,
      );
      /* 罩子里面：映着灯光的浅色 */
      const inner = blend(ink(c.base), ink(str(v, "glow")), 0.55);
      turn(
        {
          steps: [
            { r: w * 0.2, y: h * 0.72 },
            { r: w * 0.96, y: h * 0.275 },
          ],
          sides: many,
          rib: 0,
          spin,
          wobble: 0.008,
          face: () => inner,
          edge: () => inner,
          stuff: "plaster",
          round: 0.5,
          seed: o.seed,
          detail: 2,
        },
        into,
      );
      bulb(
        [
          { r: 0.001, y: h * 0.06 },
          { r: w * 0.3, y: h * 0.12 },
          { r: w * 0.42, y: h * 0.25 },
          { r: w * 0.34, y: h * 0.4 },
          { r: w * 0.18, y: h * 0.52 },
        ],
        paper(v),
        { sides: many, seed: o.seed, detail },
        into,
      );
      return into;
    }
    const long = kind === "paper",
      R = w * (long ? 0.6 : 0.64),
      y0 = h * 0.1,
      y1 = h * (long ? 0.84 : 0.76),
      n = long ? [6, 5, 4][detail] : [6, 5, 4][detail],
      cp = paper(v);
    const line = Array.from({ length: n + 1 }, (_, k) => {
      const t = k / n;
      return {
        r:
          R *
          (long
            ? 0.56 + 0.44 * Math.sin(Math.PI * (t * 0.9 + 0.05)) ** 0.8
            : 0.42 + 0.58 * Math.sin(Math.PI * (t * 0.86 + 0.07)) ** 0.85),
        y: y0 + (y1 - y0) * t,
        edge: long ? h * 0.012 : 0,
      };
    });
    if (long)
      bulb(
        line,
        cp,
        { sides: many, seed: o.seed, detail, line: blend(ink(cp.rim), ink("#c98b52"), 0.38) },
        into,
      );
    else
      glassTube(
        into,
        line.map((q) => [q.r, q.y]),
        many,
        {
          heart: new T.Vector3(0, (y0 + y1) / 2, 0),
          kind: "milk",
          ink: ink(cp.mid),
          size: R * 0.9,
          seed: o.seed,
        },
      );
    /* 上下两只箍 */
    ring(
      [
        { r: R * 0.3, y: h * 0.02 },
        { r: R * 0.62, y: h * 0.03 },
        { r: R * 0.64, y: h * 0.13 },
        { r: R * 0.4, y: h * 0.135 },
      ],
      o.seed + 2,
      many,
      0.6,
    );
    ring(
      [
        { r: R * 0.5, y: y1 - h * 0.03 },
        { r: R * (long ? 0.7 : 0.86), y: y1 - h * 0.02 },
        { r: R * (long ? 0.68 : 0.9), y: y1 + h * 0.03 },
        { r: R * 0.3, y: h * 0.94 },
        { r: R * 0.24, y: h },
        { r: 0, y: h * 1.01 },
      ],
      o.seed + 1,
      many,
      0.6,
    );
    return into;
  }
  ring(
    [
      { r: q * 0.7, y: -0.004 },
      { r: q * 1.08, y: 0 },
      { r: q * 1.12, y: h * 0.1 },
      { r: q * 0.92, y: h * 0.12 },
      { r: 0, y: h * 0.12, edge: 0, rib: 0 },
    ],
    o.seed,
  );
  panes({ sides, r: q * 0.84, y0: h * 0.12, y1: h * 0.64, spin }, paper(v), into);
  for (let j = 0; j < sides; j++) {
    const a = (j / sides) * Math.PI * 2 + spin;
    into.add(
      chisel(carve([w * 0.065, h * 0.27, w * 0.065], []), look),
      place([Math.cos(a) * q * 0.86, h * 0.38, Math.sin(a) * q * 0.86], sides === 4 ? 0 : Math.PI / 2 - a),
    );
  }
  ring(
    [
      { r: q * 0.8, y: h * 0.63 },
      { r: q * 1.32, y: h * 0.645 },
      { r: q * 1.34, y: h * 0.7 },
      { r: q * 0.42, y: h * 0.93 },
      { r: q * 0.36, y: h },
      { r: 0, y: h * 1.01, edge: 0, rib: 0 },
    ],
    o.seed + 1,
  );
  return into;
};
/** 一个金属小环，立着 */
export const hoop = (R: number, thick: number, c: StoneInk, seed: number, detail: Detail) => {
  const flat = new Solid(),
    look = metalLook(0.2, 0.0015, seed, c);
  turn(
    {
      steps: [
        { r: R - thick, y: 0 },
        { r: R, y: -thick },
        { r: R + thick, y: 0 },
        { r: R, y: thick },
        { r: R - thick, y: 0 },
      ],
      sides: detail === 2 ? 6 : 10,
      rib: 0,
      face: look.face,
      edge: look.edge!,
      stuff: "plaster",
      round: 0.5,
      wobble: 0,
      seed,
      detail,
    },
    flat,
  );
  return new Solid().add(flat, new T.Matrix4().makeRotationX(Math.PI / 2));
};
/** 一根弯木杆：八瓣，两头锯平 */
const pole = (
  o: {
    path: T.Vector3[];
    tall: number;
    from: number;
    to: number;
    seed: number;
    detail: Detail;
    v: Values;
    feet?: number;
  },
  into: Solid,
) => {
  const wood = woodOf(o.v),
    look = woodLook(wood, 0.004, o.seed),
    one = new Solid(),
    rows = o.detail === 2 ? 3 : 6,
    end = turn(
      {
        steps: [
          ...Array.from({ length: rows + 1 }, (_, k) => {
            const t = k / rows;
            return {
              r: (o.from + (o.to - o.from) * t) * (1 + (o.feet ?? 0) * Math.exp(-t * 7)),
              y: o.tall * t,
              edge: k === rows ? 0.005 : 0,
            };
          }),
          { r: o.to * 0.84, y: o.tall },
        ],
        sides: o.detail === 2 ? 6 : 8,
        rib: 0.004,
        wobble: 0.035,
        face: (n, p, luck) => look.face(n, p, 0.5).multiplyScalar(0.9 + luck * 0.16),
        edge: (n, p, luck) => blend(look.edge(n, p, luck), ink(wood.base), 0.35),
        stuff: "wood",
        stave: true,
        round: 0.3,
        seed: o.seed,
        detail: o.detail,
      },
      one,
    ).at(-1)!;
  rings(
    end.toReversed(),
    new T.Vector3(0, 1, 0),
    { pale: "#f6cfa3", line: "#dba77c", count: o.detail === 2 ? 0 : 1, seed: o.seed },
    one,
  );
  into.add(warp(one, o.path, o.tall));
};

/** 一根弯铁条，两头一样粗。铁艺的钩、卷花都用它 */
export const rod = (
  path: V3[],
  r: number,
  c: StoneInk,
  o: { detail: Detail; seed: number; rows?: number; tip?: number },
  into: Solid,
) =>
  limb(
    {
      path: path.map((p) => new T.Vector3(...p)),
      radius: (t) => r * (1 - (1 - (o.tip ?? 1)) * t),
      around: [7, 5, 4][o.detail],
      rows: Math.max(3, Math.round((o.rows ?? path.length * 4) * [1, 0.7, 0.45][o.detail])),
      cap: true,
      colours: { base: c.base, light: c.edge, shade: c.shade },
      stuff: "plaster",
      seed: o.seed,
    },
    into,
  );
/** 一个往里卷的小卷：从 (x, y) 起，朝 way 的方向绕 turns 圈，越绕越小 */
export const scroll = (
  x: number,
  y: number,
  R: number,
  way: 1 | -1,
  from: number,
  turns = 1.2,
  z = 0,
): V3[] =>
  Array.from({ length: 11 }, (_, i): V3 => {
    const t = i / 10,
      a = from + way * t * turns * Math.PI * 2,
      r = R * (1 - 0.72 * t);
    return [x + Math.cos(a) * r - Math.cos(from) * R, y + Math.sin(a) * r - Math.sin(from) * R, z];
  });

/** 挂灯：歪歪的木杆，顶上绑一根弯钩，钩头挂一盏小灯。也有铁艺的弯钩、直柱子伸出横臂、两边各挂一盏 */
export const hangingLamp: Asset = {
  id: "hanging-lamp",
  name: "挂灯",
  group: "lamp",
  place: "point",
  span: 0.4,
  knobs: [
    {
      t: "num",
      key: "tall",
      name: "多高",
      min: 0.7,
      max: 2,
      step: 0.05,
      at: 1.1,
      u: "米",
      d: 2,
      roam: [0.9, 1.35],
    },
    {
      t: "sel",
      key: "pole",
      name: "柱子",
      at: "bent",
      options: [
        ["bent", "弯木杆"],
        ["crook", "铁艺弯钩"],
        ["post", "直柱伸横臂"],
        ["twin", "两边各一盏"],
      ],
      roam: ["twin", "bent", "bent", "post", "crook", "crook", "bent"],
    },
    {
      t: "sel",
      key: "shade",
      name: "灯罩",
      at: "box",
      options: SHADES,
      roam: ["six", "bell", "paper", "globe", "box", "box"],
    },
    {
      t: "num",
      key: "thick",
      name: "杆多粗",
      min: 0.03,
      max: 0.12,
      step: 0.005,
      at: 0.068,
      u: "厘米",
      k: 100,
      d: 1,
      roam: [0.05, 0.08],
    },
    {
      t: "num",
      key: "arm",
      name: "钩伸多远",
      min: 0.18,
      max: 0.7,
      step: 0.02,
      at: 0.34,
      u: "米",
      d: 2,
      roam: [0.26, 0.42],
    },
    {
      t: "num",
      key: "size",
      name: "灯多大",
      min: 0.5,
      max: 1.8,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.85, 1.25],
    },
    {
      t: "num",
      key: "bend",
      name: "杆多弯",
      min: 0,
      max: 2,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.2, 1.9],
      needs: { key: "pole", is: ["bent"] },
    },
    ...lampKnobs(1, 1.4, GLOWS),
    { t: "col", key: "metal", name: "灯的铁件", at: "#948b87", roam: IRONS },
    { t: "col", key: "rope", name: "绳子", at: "#e2caa2", more: true },
    ...woodKnobs(),
  ],
  staging: {
    as: ["lamp", "pair", "near"],
    mood: ["village", "garden", "camp", "farm", "coast"],
    wide: 0.2,
    most: 2,
  },
  pieces: (v) => {
    const own = JSON.stringify({ ...v, power: 0, reach: 0 }),
      /* 灯只看这几个数：柱子换了，灯的网格还能共用 */
      lampTag = ["shade", "size", "glow", "metal"].map((k) => v[k]).join("|");
    return [
      ...Array.from({ length: 3 }, (_, i): Piece => ({
        key: `hanging-lamp|${i}|${own}`,
        make(detail) {
          const l = lump(),
            r = dice(i * 103 + 9),
            plain = detail === 2,
            g = hangAt(v),
            T0 = num(v, "thick"),
            metal = { ...METAL, base: str(v, "metal") },
            P3 = (p: [number, number, number]) => new T.Vector3(...p),
            kind = str(v, "pole"),
            H = num(v, "tall"),
            A = num(v, "arm");
          if (kind === "crook") {
            /* 牧羊杖：一根铁杆，顶上弯过去再往下，尖上卷一个小卷；半腰一对卷花 */
            const R = A / 2,
              q = Math.max(0.011, T0 * 0.2),
              arc = Array.from({ length: 7 }, (_, k): V3 => {
                const a = Math.PI * (1 - (k / 6) * 1.06);
                return [R + Math.cos(a) * R, H - R + Math.sin(a) * R, 0];
              });
            rod(
              [[0, -0.08, 0], [r.of(-0.004, 0.004), H * 0.4, 0], [0, H - R - 0.02, 0], ...arc],
              q,
              metal,
              { detail, seed: i + 3, rows: 24 },
              l.solid,
            );
            const [ex, ey] = arc[6];
            rod(
              [
                [ex, ey, 0],
                [ex + 0.012, ey - 0.03, 0],
                [ex + 0.045, ey - 0.028, 0],
                [ex + 0.05, ey + 0.012, 0],
                [ex + 0.026, ey + 0.012, 0],
              ],
              q * 0.86,
              metal,
              { detail, seed: i + 4, rows: 12, tip: 0.7 },
              l.solid,
            );
            if (!plain)
              for (const s of [1, -1] as const)
                rod(
                  scroll(s * 0.006, H * 0.56, 0.05, s > 0 ? -1 : 1, s > 0 ? Math.PI : 0, 1.15),
                  q * 0.7,
                  metal,
                  { detail, seed: i + 6, rows: 18, tip: 0.7 },
                  l.solid,
                );
            /* 脚下踩进土里的一道横铁 */
            rod(
              [
                [-0.07, 0.03, 0],
                [0.07, 0.03, 0],
              ],
              q * 0.9,
              metal,
              { detail, seed: i + 8, rows: 2 },
              l.solid,
            );
            return l;
          }
          if (kind !== "bent") {
            /* 直柱子：方木，顶上一块小帽；横臂一头插在柱子里，底下一根斜撑 */
            const wood = woodOf(v),
              w = T0 * 1.25,
              y = g.hook[1] + T0 * 0.42;
            let n = i * 20;
            const one = (size: V3, m: T.Matrix4) =>
              timber({ size, seed: ++n, bevel: 0.0045, colours: wood, detail }, m, l.solid);
            one([w, H + 0.08, w], place([0, (H - 0.08) / 2, 0], 0, 1, 0, r.of(-0.01, 0.01)));
            const cap = woodLook(wood, 0.004, i + 70);
            turn(
              {
                steps: [
                  { r: w * 0.7, y: H - 0.006 },
                  { r: w * 1.08, y: H },
                  { r: w * 1.06, y: H + 0.022 },
                  { r: w * 0.2, y: H + 0.045 },
                  { r: 0, y: H + 0.046 },
                ],
                sides: 4,
                rib: 0.003,
                spin: Math.PI / 4,
                wobble: 0.01,
                face: cap.face,
                edge: cap.edge,
                stuff: "wood",
                round: 0.05,
                seed: i,
                detail,
              },
              l.solid,
            );
            for (const s of kind === "twin" ? [1, -1] : [1]) {
              one([T0 * 0.82, A + 0.075, T0 * 0.76], along([-s * 0.02, y, 0], [s * (A + 0.055), y, 0]));
              one(
                [T0 * 0.6, Math.hypot(A * 0.56, A * 0.56), T0 * 0.56],
                along([s * w * 0.3, y - A * 0.6, 0], [s * A * 0.6, y - T0 * 0.28, 0]),
              );
            }
            return l;
          }
          pole(
            {
              path: g.trunk.map(P3),
              tall: g.top + 0.06,
              from: T0 * 1.12,
              to: T0 * 0.94,
              seed: i + 1,
              detail,
              v,
              feet: 0.25,
            },
            l.solid,
          );
          pole(
            { path: g.arm.map(P3), tall: g.armLong, from: T0 * 0.74, to: T0 * 0.66, seed: i + 30, detail, v },
            l.solid,
          );
          /* 绑绳：三圈，松松地斜着 */
          const rope = ink(str(v, "rope")),
            ropeDeep = blend(rope, ink("#8d6a56"), 0.4);
          if (!plain)
            for (let k = 0; k < 3; k++) {
              const R = T0 * 1.12,
                t = 0.015,
                one = new Solid();
              turn(
                {
                  steps: [
                    { r: R, y: -t },
                    { r: R + t * 0.95, y: -t * 0.72 },
                    { r: R + t * 1.3, y: 0 },
                    { r: R + t * 0.95, y: t * 0.72 },
                    { r: R, y: t },
                  ],
                  sides: 9,
                  rib: 0,
                  face: (n, _p, luck) =>
                    blend(ropeDeep, rope, smooth(-0.8, 0.5, n.y)).multiplyScalar(0.95 + luck * 0.1),
                  edge: () => blend(rope, ink("#fff4de"), 0.35),
                  stuff: "plaster",
                  round: 0.7,
                  wobble: 0.02,
                  seed: i * 3 + k,
                },
                one,
              );
              l.solid.add(
                one,
                place(
                  [g.knot[0] + 0.006, g.knot[1] + (k - 1) * t * 1.75, g.knot[2]],
                  r() * 6,
                  [1.22, 1, 1.08],
                  r.of(-0.08, 0.08),
                  0.12 + r.of(-0.06, 0.06),
                ),
              );
            }
          return l;
        },
      })),
      /* 吊着的那盏单独一件，原点在钩子上：碰到、刮风都会荡 */
      ...Array.from({ length: 3 }, (_, i): Piece => ({
        key: `hanging-lamp|灯${i}|${lampTag}`,
        make(detail) {
          const l = lump(),
            r = dice(i * 103 + 77),
            g = hangAt(v),
            metal = { ...METAL, base: str(v, "metal") },
            k = num(v, "size");
          l.solid.add(hoop(0.02 * k, 0.006 * k, metal, i, detail), place([0, -0.012 * k, 0], 0.5));
          l.solid.add(
            hoop(0.017 * k, 0.0055 * k, metal, i + 1, detail),
            place([0, -0.042 * k, 0], 0.5 + Math.PI / 2),
          );
          l.solid.add(
            glassLamp(v, {
              w: 0.15 * k,
              h: g.lampTall,
              seed: i * 3 + 2,
              detail,
              kind: str(v, "shade") as Shade,
            }),
            place(
              [0, -g.drop - g.lampTall, 0],
              0.35 + r.of(-0.2, 0.2),
              1,
              r.of(-0.03, 0.03),
              r.of(-0.03, 0.03),
            ),
          );
          return l;
        },
      })),
    ];
  },
  lay(site, v) {
    const r = dice(site.seed * 83 + 3),
      [x, z] = site.points[0],
      s = site.r / 0.4,
      g = hangAt(v),
      c = Math.cos(site.yaw),
      n = Math.sin(site.yaw),
      T0 = num(v, "thick") * s * (str(v, "pole") === "crook" ? 0.6 : 1),
      home = place([x, 0, z], site.yaw, s),
      tint = r.of(0.95, 1.05),
      ways = str(v, "pole") === "twin" ? [1, -1] : [1];
    return {
      puts: [
        { piece: site.seed % 3, m: home, tint },
        ...ways.map((q, k): Put => ({
          piece: 3 + ((site.seed + k) % 3),
          m: home.clone().multiply(place([g.hook[0] * q, g.hook[1], g.hook[2]])),
          tint,
          part: true,
          joint: "hang",
        })),
      ],
      feet: [{ x, z, rx: T0 * 1.25, rz: T0 * 1.25, lush: 0.2, bare: 0.05 * s, dark: 0.5 }],
      blocks: [{ t: "post", x, z, r: T0 * 1.2, top: num(v, "tall") * s }],
      lamps: ways.map((q) =>
        lampOf(
          v,
          x + c * g.hook[0] * s * q,
          (g.hook[1] - g.drop - g.lampTall * 0.6) * s,
          z - n * g.hook[0] * s * q,
          s,
          0.11 * num(v, "size") * s,
        ),
      ),
    };
  },
};
/** 挂灯的几个关键位置：杆、钩、灯挂在哪。造网格和摆灯光用同一份 */
const hangAt = (v: Values) => {
  const H = num(v, "tall"),
    A = num(v, "arm"),
    B = num(v, "bend"),
    k = num(v, "size"),
    kind = str(v, "pole"),
    top = H * 0.94,
    root = H * 0.72,
    X = (t: number) => (-0.05 * Math.sin(t * 2.6) + 0.02 * t) * B * (H / 1.1),
    trunk = [0, 0.35, 0.7, 1].map((t): [number, number, number] => [X(t), -0.06 + (top + 0.06) * t, 0]),
    hook: [number, number, number] =
      kind === "crook"
        ? [A + 0.024, H - A / 2 - 0.062, 0]
        : kind === "bent"
          ? [X(1) + A, H - 0.02 - num(v, "thick") * 0.7, 0]
          : [A, H * 0.9 - num(v, "thick") * 0.42, 0],
    arm: [number, number, number][] = [
      [X(0.74) + 0.01, root, 0.012],
      [X(0.9) + A * 0.3, root + (H - root) * 0.62, 0.012],
      [X(1) + A * 0.62, H * 0.985, 0.006],
      [X(1) + A * 1.14, H * 0.985 - 0.02, 0],
    ];
  return {
    top,
    trunk,
    arm,
    armLong: new T.CatmullRomCurve3(
      arm.map((p) => new T.Vector3(...p)),
      false,
      "centripetal",
    ).getLength(),
    knot: [X(0.8), H * 0.775, 0.004] as const,
    hook,
    drop: 0.058 * k,
    lampTall: 0.235 * k,
  };
};

/** 小路灯：矮矮一个木头灯箱，沿路摆，上半截是纸窗。也有圆木桩、蘑菇、竹筒的 */
export const pathLamp: Asset = {
  id: "path-lamp",
  name: "小路灯",
  group: "lamp",
  place: "point",
  span: 0.3,
  knobs: [
    {
      t: "sel",
      key: "form",
      name: "样式",
      at: "box",
      options: [
        ["box", "木灯箱"],
        ["log", "圆木桩"],
        ["cap", "小蘑菇"],
        ["bamboo", "竹筒"],
        ["tilt", "斜顶"],
      ],
      roam: ["box", "bamboo", "log", "box", "log", "cap", "tilt"],
    },
    {
      t: "num",
      key: "tall",
      name: "多高",
      min: 0.3,
      max: 1.1,
      step: 0.02,
      at: 0.5,
      u: "米",
      d: 2,
      roam: [0.4, 0.62],
    },
    {
      t: "num",
      key: "wide",
      name: "多粗",
      min: 0.08,
      max: 0.3,
      step: 0.01,
      at: 0.16,
      u: "米",
      d: 2,
      roam: [0.13, 0.2],
    },
    {
      t: "num",
      key: "window",
      name: "窗占几成",
      min: 0.25,
      max: 0.8,
      step: 0.01,
      at: 0.5,
      d: 2,
      roam: [0.34, 0.66],
    },
    {
      t: "num",
      key: "roof",
      name: "顶多宽",
      min: 1.1,
      max: 2.2,
      step: 0.05,
      at: 1.6,
      u: "倍",
      d: 2,
      roam: [1.35, 1.9],
    },
    {
      t: "sel",
      key: "grid",
      name: "窗格",
      at: "none",
      options: [
        ["none", "没有"],
        ["cross", "十字"],
        ["bars", "竖条"],
      ],
      roam: ["none", "cross", "bars"],
      needs: { key: "form", is: ["box", "tilt"] },
    },
    ...lampKnobs(0.5, 0.7, GLOWS),
    {
      t: "col",
      key: "cap",
      name: "顶",
      at: STONE.shade,
      roam: [STONE.shade, STONE.shade, "#c08a6e", "#8fa19c", "#a08878"],
    },
    ...woodKnobs(),
  ],
  staging: { as: ["lamp", "pair"], mood: ["garden", "east", "village", "town"], wide: 0.12, most: 4 },
  pieces: (v) =>
    Array.from({ length: 3 }, (_, i) => ({
      key: `path-lamp|${i}|${JSON.stringify({ ...v, power: 0, reach: 0 })}`,
      make(detail) {
        const l = lump(),
          r = dice(i * 57 + 3),
          H = num(v, "tall"),
          W = num(v, "wide"),
          wood = woodOf(v),
          form = str(v, "form"),
          roofTall = W * 0.52,
          body = H - roofTall,
          y0 = body * (1 - num(v, "window")),
          q = W / 2,
          t = W * 0.16,
          many = [14, 10, 7][detail],
          c = paper(v);
        let n = i * 12;
        const one = (size: [number, number, number], m: T.Matrix4, colours = wood) =>
            timber({ size, seed: ++n, bevel: 0.004, colours, detail }, m, l.solid),
          look = stoneLook(
            {
              base: str(v, "cap"),
              light: "#" + blend(ink(str(v, "cap")), ink("#fff0dc"), 0.3).getHexString(),
              shade: "#" + blend(ink(str(v, "cap")), ink("#5b5468"), 0.35).getHexString(),
              edge: STONE.edge,
            },
            H * 0.6,
            0.004,
            i + 5,
          ),
          /** 石头的帽子：四面坡的，或者一圈圆的 */
          lid = (steps: Step[], sides: number, round: number) =>
            turn(
              {
                steps,
                sides,
                rib: 0.004,
                spin: Math.PI / 4,
                wobble: 0.014,
                face: look.face,
                edge: look.edge!,
                open: (p) => (p.y < steps[0].y + 0.006 ? 0.7 : 1),
                stuff: "stone",
                round,
                seed: i * 3 + 1,
                detail,
              },
              l.solid,
            );
        if (form === "log") {
          /* 圆木桩：下面一截带皮的圆木，中间一圈光，顶上一块圆石头 */
          const bark = woodLook(wood, 0.004, i + 2);
          turn(
            {
              steps: [
                { r: q * 1.14, y: -0.05 },
                { r: q * 1.06, y: y0 * 0.4 },
                { r: q * 1.02, y: y0 },
                { r: q * 0.8, y: y0 + 0.004 },
              ],
              sides: many - 4,
              rib: 0.004,
              wobble: 0.03,
              face: (e, p, luck) => bark.face(e, p, 0.5).multiplyScalar(0.92 + luck * 0.14),
              edge: bark.edge,
              stuff: "wood",
              stave: true,
              round: 0.35,
              seed: i + 4,
              detail,
            },
            l.solid,
          );
          bulb(
            [
              { r: q * 0.82, y: y0 },
              { r: q * 0.86, y: (y0 + body) / 2 },
              { r: q * 0.82, y: body },
            ],
            c,
            { sides: many, seed: i, detail },
            l.solid,
          );
          for (let k = 0; k < 4; k++) {
            const a = (k / 4) * Math.PI * 2 + 0.5;
            one(
              [t * 0.8, body - y0 + 0.01, t * 0.7],
              place([Math.cos(a) * q * 0.9, (body + y0) / 2, Math.sin(a) * q * 0.9], -a),
            );
          }
          const R = q * num(v, "roof") * 0.98;
          lid(
            [
              { r: q * 0.8, y: body - 0.002 },
              { r: R * 0.93, y: body + roofTall * 0.06 },
              { r: R, y: body + roofTall * 0.32 },
              { r: R * 0.8, y: body + roofTall * 0.66 },
              { r: R * 0.42, y: body + roofTall * 0.92 },
              { r: 0, y: body + roofTall },
            ],
            detail === 2 ? 7 : 10,
            0.6,
          );
          return l;
        }
        if (form === "cap") {
          /* 小蘑菇：胖胖的短柄发着光，上头扣一顶圆帽子 */
          const R = q * num(v, "roof") * 1.3,
            stem = H * 0.7,
            hue = str(v, "cap") === STONE.shade ? "#cf8b72" : str(v, "cap"),
            skin = ink(hue),
            pale2 = blend(skin, ink("#fff0dc"), 0.4),
            dim = blend(skin, ink("#6a4a5a"), 0.28);
          bulb(
            [
              { r: q * 0.74, y: -0.02 },
              { r: q * 0.6, y: stem * 0.3 },
              { r: q * 0.5, y: stem * 0.72 },
              { r: q * 0.56, y: stem * 1.02 },
            ],
            c,
            { sides: many, seed: i, detail, deep: (y) => smooth(0.75, 0.05, y) * 0.9 },
            l.solid,
          );
          const lean = r.of(-0.02, 0.02);
          turn(
            {
              steps: [
                { r: q * 0.45, y: stem * 1.0 },
                { r: R * 0.95, y: stem * 0.93 },
                { r: R, y: stem * 0.97 },
                { r: R * 0.93, y: stem + (H - stem) * 0.36 },
                { r: R * 0.72, y: stem + (H - stem) * 0.7 },
                { r: R * 0.38, y: stem + (H - stem) * 0.93 },
                { r: 0, y: H },
              ],
              sides: many,
              rib: 0,
              wobble: 0.012,
              bend: (p) => {
                p.x += (p.y - stem) * lean * 6;
              },
              face: (e) =>
                e.y < -0.3
                  ? blend(ink(c.mid), skin, 0.3)
                  : blend(blend(skin, pale2, smooth(0.2, 1, e.y) * 0.75), dim, smooth(0.25, -0.2, e.y) * 0.7),
              edge: (e) => (e.y < 0.1 ? pale2 : blend(skin, pale2, smooth(0.2, 1, e.y) * 0.75)),
              stuff: "plaster",
              round: 0.92,
              seed: i + 9,
              detail,
            },
            l.solid,
          );
          /* 帽子上几个浅色的圆点，薄薄贴着 */
          if (detail < 2)
            for (let k = 0; k < 6; k++) {
              const a = k * 2.4 + i,
                t2 = k ? 0.5 + 0.32 * r() : 0.95,
                h2 = stem + (H - stem) * t2,
                far = R * Math.sqrt(Math.max(0, 1 - t2 ** 1.9)) * 0.985,
                n3 = new T.Vector3(
                  Math.cos(a) * (1 - t2 * 0.72),
                  0.35 + t2,
                  Math.sin(a) * (1 - t2 * 0.72),
                ).normalize(),
                m = new T.Matrix4().compose(
                  new T.Vector3(Math.cos(a) * far, h2, Math.sin(a) * far),
                  new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), n3),
                  new T.Vector3(1, 1, 1),
                ),
                dot = R * r.of(0.09, 0.15),
                one2 = new Solid();
              turn(
                {
                  steps: [
                    { r: dot, y: -0.006 },
                    { r: dot * 0.86, y: 0.003 },
                    { r: 0, y: 0.0045 },
                  ],
                  sides: 8,
                  rib: 0,
                  wobble: 0.05,
                  face: () => ink("#f9ecd4"),
                  edge: () => ink("#f9ecd4"),
                  stuff: "plaster",
                  round: 0.9,
                  seed: k,
                  detail: 2,
                },
                one2,
              );
              l.solid.add(one2, m);
            }
          return l;
        }
        if (form === "bamboo") {
          /* 竹筒：高低三节，斜着削口，光从里头透出来 */
          const green = ink("#9fb36a").lerp(ink(wood.base), 0.18),
            pale = blend(green, ink("#eef0c0"), 0.5),
            dark = blend(green, ink("#5c6b4a"), 0.42);
          for (const [k, [far, tall, R]] of (
            [
              [0, 1, 0.42],
              [1, 0.7, 0.36],
              [1, 0.48, 0.34],
            ] as const
          ).entries()) {
            const a = k * 2.5 + i * 1.7,
              h = H * tall * r.of(0.94, 1.05),
              rr = W * R,
              slope = 0.85,
              way = 0.8 + r.of(-0.4, 0.4),
              tube = new Solid(),
              cut = (p: T.Vector3) => {
                p.y += (p.x * Math.cos(way) + p.z * Math.sin(way)) * -slope;
              };
            turn(
              {
                steps: [
                  { r: rr, y: -0.05 },
                  { r: rr * 0.98, y: h * 0.36, edge: 0 },
                  { r: rr * 1.08, y: h * 0.375 },
                  { r: rr * 0.98, y: h * 0.39, edge: 0 },
                  { r: rr * 0.97, y: h - rr },
                  { r: rr * 0.76, y: h - rr },
                  { r: rr * 0.72, y: h - rr * 2.6 },
                ],
                sides: many - 2,
                rib: 0,
                wobble: 0.008,
                bend: (p, s) => {
                  if (s === 4 || s === 5) cut(p);
                },
                face: (e, p) =>
                  Math.hypot(p.x, p.z) < rr * 0.93 && e.y > 0.4
                    ? pale
                    : blend(green, dark, smooth(h * 0.3, 0, p.y) * 0.5),
                edge: (_e, p) => (Math.abs(p.y - h * 0.375) < 0.03 ? dark : pale),
                stuff: "wood",
                round: 0.85,
                seed: i + k * 3,
                detail,
              },
              tube,
            );
            /* 筒口里的光 */
            const rim = Array.from({ length: 10 }, (_, e) => {
              const b = -(e / 10) * Math.PI * 2,
                p = new T.Vector3(Math.cos(b) * rr * 0.75, h - rr * 1.25, Math.sin(b) * rr * 0.75);
              cut(p);
              return p;
            });
            pane(rim, tube, c);
            l.solid.add(
              tube,
              place([Math.cos(a) * far * W * 0.6, 0, Math.sin(a) * far * W * 0.6], r() * 0.6 - 0.3),
            );
          }
          return l;
        }
        /* 下半截：一整块方木 */
        const tilt = form === "tilt" ? W * 0.62 : 0;
        one([W * 0.98, y0 + 0.05, W * 0.98], place([0, (y0 - 0.05) / 2, 0]));
        /* 四根角柱，上面一圈横木。斜顶的后面两根高 */
        for (const x of [1, -1])
          for (const z of [1, -1]) {
            const up = body - tilt * (z > 0 ? 0.5 : 0) + (tilt && z < 0 ? roofTall * 0.4 : 0);
            one([t, up - y0 + 0.02, t], place([x * (q - t / 2), (up + y0) / 2, z * (q - t / 2)]));
          }
        const high = tilt ? body - tilt * 0.5 : body;
        panes(
          { sides: 4, r: (q - t * 0.55) * 1.4142, y0: y0 - 0.002, y1: high, spin: Math.PI / 4, milk: true },
          c,
          l.solid,
        );
        if (str(v, "grid") !== "none" && detail < 2)
          for (let k = 0; k < 4; k++) {
            const turnBy = place([0, 0, 0], (k * Math.PI) / 2),
              mid = (y0 + high) / 2,
              z = q - t * 0.32,
              s = t * 0.42;
            for (const x of str(v, "grid") === "bars" ? [-0.22, 0.22] : [0])
              one([s, high - y0, s], turnBy.clone().multiply(place([x * W, mid, z])));
            if (str(v, "grid") === "cross") one([W - t, s, s], turnBy.clone().multiply(place([0, mid, z])));
          }
        const R = q * num(v, "roof") * 1.4142;
        if (tilt) {
          /* 斜顶：一块厚木板从后往前搭下来 */
          const back = body + roofTall * 0.4,
            a = Math.atan2(back - high, W - t);
          for (const x of [1, -1])
            for (const [y, z] of [[(high + back) / 2, 0]])
              one([t * 0.9, W, t * 0.9], place([x * (q - t / 2), y - 0.004, z], 0, 1, Math.PI / 2 + a));
          const long = W * num(v, "roof") * 0.96;
          for (const [k, x] of [-0.25, 0.25].entries())
            one(
              [long * 0.49, long, W * 0.16],
              place([x * long, (high + back) / 2 + W * 0.1 + k * 0.002, 0.01], 0, 1, Math.PI / 2 + a),
              {
                base: str(v, "cap") === STONE.shade ? wood.shade : str(v, "cap"),
                light: wood.light,
                shade: wood.shade,
              },
            );
          return l;
        }
        /* 顶：四面坡的厚石帽 */
        lid(
          [
            { r: q * 0.9, y: body - 0.002 },
            { r: R * 0.95, y: body + roofTall * 0.08 },
            { r: R, y: body + roofTall * 0.32 },
            { r: R * 0.34, y: body + roofTall * 0.88 },
            { r: R * 0.24, y: body + roofTall },
            { r: 0, y: body + roofTall * 1.02, edge: 0, rib: 0 },
          ],
          4,
          0.08,
        );
        return l;
      },
    })),
  lay(site, v) {
    const r = dice(site.seed * 89 + 7),
      [x, z] = site.points[0],
      s = site.r / 0.3,
      W = num(v, "wide") * s,
      H = num(v, "tall"),
      form = str(v, "form"),
      body = H - num(v, "wide") * 0.52,
      /* 光从哪一段出来 */
      at = form === "cap" ? H * 0.4 : form === "bamboo" ? H * 0.9 : body * (1 - num(v, "window") * 0.5),
      wide = form === "bamboo" ? 1.5 : 1;
    return {
      puts: [
        {
          piece: site.seed % 3,
          m: place([x, 0, z], site.yaw, s, r.of(-0.025, 0.025), r.of(-0.025, 0.025)),
          tint: r.of(0.95, 1.05),
        },
      ],
      feet: [
        { x, z, rx: W * 0.56 * wide, rz: W * 0.56 * wide, yaw: site.yaw, lush: 0, bare: 0.06 * s, dark: 0.5 },
      ],
      blocks: [{ t: "post", x, z, r: W * 0.65 * wide, top: H * s }],
      lamps: [lampOf(v, x, at * s, z, s, W * (form === "cap" ? 0.95 : 0.72))],
    };
  },
};

/** 纸的颜色：没染过的跟着灯光走 */
export const PLAIN = "#ffe2b0";
/** 染了色的纸：中间透亮，边上是纸自己的颜色 */
export const dyed = (v: Values) => {
  const c = paper(v),
    /* 莲花平常是浅粉的 */
    skin = str(v, "form") === "lotus" && str(v, "skin") === PLAIN ? "#f4c0b8" : str(v, "skin");
  if (skin === PLAIN) return c;
  return {
    mid: "#" + blend(ink(skin), ink("#fff0cf"), 0.42).getHexString(),
    rim: "#" + blend(ink(skin), ink(c.rim), 0.12).getHexString(),
  };
};
/**
 * 挂着的纸灯笼：鼓鼓的，一圈圈竹骨，上下两只木箍，底下拖一缕穗子。原点在提绳顶上，往下长。
 * 立灯笼、灯架上挂的都是它
 */
export const bagLantern = (
  into: Solid,
  o: {
    /** 半径、灯身多高 */ R: number;
    H: number;
    c: ReturnType<typeof paper>;
    wood: string;
    /** 两头染色 */ ends?: string;
    tassel?: boolean;
    /** 提绳多长 */ cord?: number;
    seed: number;
    detail: Detail;
  },
) => {
  const { R, H, detail } = o,
    far = detail === 2,
    sides = [14, 10, 7][detail],
    rows = [7, 6, 4][detail],
    mid = ink(o.c.mid),
    rim = ink(o.c.rim),
    end = o.ends ? blend(rim, ink(o.ends), 0.72) : undefined,
    hue = ink(o.wood),
    pale = blend(hue, ink("#ffe2b8"), 0.45),
    top = -(o.cord ?? 0.05) - 0.012,
    ring = (r: number, y0: number, y1: number, seed: number) =>
      turn(
        {
          steps: [
            { r: r * 0.7, y: y0 },
            { r, y: y0 },
            { r, y: y1 },
            { r: r * 0.7, y: y1 },
          ].map((q) => ({ ...q, edge: far ? 0 : 0.002 })),
          sides,
          rib: 0,
          wobble: 0,
          face: (n) => blend(hue, pale, smooth(0, 1, n.y) * 0.7),
          edge: () => pale,
          stuff: "wood",
          round: 0.8,
          seed,
          detail,
        },
        into,
      ),
    y0 = top - H;
  turn(
    {
      steps: Array.from({ length: rows + 1 }, (_, k) => {
        const t = k / rows;
        return {
          r: R * (0.5 + 0.5 * Math.sin(Math.PI * (0.06 + 0.88 * t)) ** 0.7),
          y: y0 + H * t,
          edge: far ? 0 : H * 0.011,
        };
      }),
      sides,
      rib: 0,
      wobble: 0.004,
      face: (_n, p) => {
        const t = (p.y - y0) / H;
        if (end && Math.abs(t - 0.5) > 0.31) return end;
        return blend(mid, rim, smooth(0.1, 0.5, Math.abs(t - 0.48)) * 0.75);
      },
      edge: () => blend(rim, ink("#c98b52"), 0.38),
      stuff: "glow",
      round: 0.9,
      seed: o.seed,
      detail,
    },
    into,
  );
  ring(R * 0.6, top - 0.006, top + 0.012, o.seed + 1);
  ring(R * 0.58, y0 - 0.013, y0 + 0.005, o.seed + 2);
  /* 提绳 */
  turn(
    {
      steps: [
        { r: 0.0045, y: top },
        { r: 0.004, y: 0.004 },
      ],
      sides: 4,
      rib: 0,
      wobble: 0,
      face: () => hue,
      edge: () => hue,
      stuff: "plaster",
      round: 1,
      seed: 3,
      detail: 2,
    },
    into,
  );
  if (o.tassel && !far)
    turn(
      {
        steps: [
          { r: 0.003, y: y0 - R * 0.86 },
          { r: R * 0.13, y: y0 - R * 0.84 },
          { r: R * 0.09, y: y0 - R * 0.36 },
          { r: R * 0.12, y: y0 - R * 0.3 },
          { r: R * 0.05, y: y0 - R * 0.2 },
          { r: 0.003, y: y0 - 0.01 },
        ].map((q) => ({ ...q, edge: 0 })),
        sides: 7,
        rib: 0,
        wobble: 0.03,
        face: (_n, _p, luck) => blend(ink(o.ends ?? "#d0705a"), ink("#ffd9b0"), luck * 0.35),
        edge: () => ink("#f0c894"),
        stuff: "plaster",
        round: 0.6,
        seed: 5,
        detail: 1,
      },
      into,
    );
};

/** 纸灯笼：坐在地上的一只圆灯笼，一圈圈竹骨，上下木头圈。也有长的、方的、莲花的 */
export const paperLantern: Asset = {
  id: "paper-lantern",
  name: "纸灯笼",
  group: "lamp",
  place: "point",
  span: 0.3,
  knobs: [
    {
      t: "sel",
      key: "form",
      name: "样式",
      at: "round",
      options: [
        ["round", "圆的"],
        ["long", "长筒"],
        ["box", "方的，木框"],
        ["lotus", "莲花"],
      ],
      roam: ["box", "round", "round", "lotus", "box", "long", "long"],
    },
    {
      t: "num",
      key: "tall",
      name: "多高",
      min: 0.2,
      max: 0.8,
      step: 0.01,
      at: 0.36,
      u: "米",
      d: 2,
      roam: [0.29, 0.46],
    },
    {
      t: "num",
      key: "fat",
      name: "多胖",
      min: 0.5,
      max: 1.5,
      step: 0.02,
      at: 0.96,
      u: "倍",
      d: 2,
      roam: [0.8, 1.2],
    },
    { t: "num", key: "ribs", name: "几道竹骨", min: 3, max: 12, step: 1, at: 7, d: 0, roam: [5, 10] },
    { t: "tog", key: "grip", name: "有提手", at: true, roam: 0.6 },
    {
      t: "sel",
      key: "print",
      name: "花样",
      at: "plain",
      options: [
        ["plain", "素的"],
        ["ends", "两头染色"],
        ["stripe", "一道深一道浅"],
      ],
      roam: ["plain", "plain", "ends", "stripe"],
      needs: { key: "form", is: ["round", "long"] },
    },
    {
      t: "col",
      key: "skin",
      name: "纸",
      at: PLAIN,
      roam: [PLAIN, PLAIN, PLAIN, "#e58a76", "#eeb0ae", "#b7cfd6", "#d3dc9e"],
    },
    ...lampKnobs(0.55, 0.8, GLOWS),
    ...woodKnobs(),
  ],
  staging: {
    as: ["lamp", "near", "pair"],
    mood: ["festival", "east", "garden", "camp"],
    wide: 0.18,
    most: 4,
  },
  pieces: (v) =>
    Array.from({ length: 3 }, (_, i) => ({
      key: `paper-lantern|${i}|${JSON.stringify({ ...v, power: 0, reach: 0 })}`,
      make(detail) {
        const l = lump(),
          plain = detail === 2,
          form = str(v, "form"),
          H = num(v, "tall"),
          body = H * 0.8,
          R = ((H * num(v, "fat")) / 2) * (form === "long" ? 0.62 : 1),
          c = dyed(v),
          mid = ink(c.mid),
          rim = ink(c.rim),
          bone = blend(rim, ink("#c98b52"), 0.38),
          ribs = plain ? 4 : num(v, "ribs"),
          wood = woodOf(v),
          look = woodLook(wood, 0.003, i + 1),
          print = str(v, "print"),
          at = (t: number) =>
            form === "long"
              ? R *
                (0.7 +
                  0.3 *
                    Math.min(1, Math.sin(Math.PI * Math.min(1, Math.max(0, t * 0.94 + 0.03))) * 2.2) ** 0.7)
              : R * (0.52 + 0.48 * Math.sin(Math.PI * Math.min(1, Math.max(0, t * 0.92 + 0.04))) ** 0.75),
          y0 = H * 0.09,
          band = (steps: Step[], seed: number) =>
            turn(
              {
                steps,
                sides: plain ? 8 : 12,
                rib: 0.0025,
                wobble: 0.012,
                face: look.face,
                edge: look.edge,
                stuff: "wood",
                round: 0.4,
                seed,
                detail,
              },
              l.solid,
            ),
          grip = (a: number, y: number, tall: number) =>
            pole(
              {
                path: [
                  [-a, y, 0],
                  [-a * 0.9, y + tall * 0.66, 0.004],
                  [0, y + tall, 0],
                  [a * 0.9, y + tall * 0.66, -0.004],
                  [a, y, 0],
                ].map((p) => new T.Vector3(p[0], p[1], p[2])),
                tall: H * 0.95,
                from: H * 0.027,
                to: H * 0.027,
                seed: i + 7,
                detail,
                v,
              },
              l.solid,
            );
        if (form === "box") {
          /* 方的：四根细木柱，两圈横木，四面糊纸，纸外头几道细格 */
          const q = R * 0.72,
            t = Math.max(0.012, H * 0.045),
            y1 = y0 + body;
          let n = i * 30;
          const one = (size: V3, m: T.Matrix4) =>
            timber({ size, seed: ++n, bevel: 0.003, colours: wood, detail }, m, l.solid);
          for (const x of [1, -1])
            for (const z of [1, -1]) one([t, y1 + 0.02, t], place([x * q, (y1 - 0.02) / 2, z * q]));
          panes({ sides: 4, r: (q - t * 0.1) * 1.4142, y0, y1, spin: Math.PI / 4, paper: true }, c, l.solid);
          /* 上头敞着口：从口里看得见纸的背面和一块底板 */
          for (let k = 0; k < 4; k++) {
            const w = q - t * 0.3,
              side = place([0, 0, 0], (k * Math.PI) / 2),
              at2 = (x: number, y: number) => new T.Vector3(x, y, w).applyMatrix4(side);
            pane([at2(w, y0), at2(-w, y0), at2(-w, y1), at2(w, y1)], l.solid, c);
          }
          one([q * 2, t * 0.6, q * 2], place([0, y0, 0]));
          for (let k = 0; k < 4; k++) {
            const side = place([0, 0, 0], (k * Math.PI) / 2);
            for (const y of [y0, y1]) one([q * 2 + t, t, t * 0.92], side.clone().multiply(place([0, y, q])));
            if (plain) continue;
            const rows = Math.max(1, Math.round(num(v, "ribs") / 2.6));
            for (let e = 1; e <= rows; e++)
              one(
                [q * 2 - t, t * 0.36, t * 0.36],
                side.clone().multiply(place([0, y0 + ((y1 - y0) * e) / (rows + 1), q])),
              );
            one([t * 0.36, y1 - y0, t * 0.36], side.clone().multiply(place([0, (y0 + y1) / 2, q])));
          }
          if (on(v, "grip")) grip(q, y1, H * 0.3);
          return l;
        }
        if (form === "lotus") {
          /* 莲花：三层纸花瓣，外面摊开，里面拢着；正中透出光来 */
          const S = R * 1.35,
            petal = (a: number, from: number, long: number, half: number, lift: number, k: number) => {
              const dir = new T.Vector3(Math.cos(a), 0, Math.sin(a)),
                side = new T.Vector3(-Math.sin(a), 0, Math.cos(a)),
                up = new T.Vector3(0, 1, 0),
                spine = (t: number) => {
                  const e = lift * (0.55 + 0.6 * t);
                  return dir
                    .clone()
                    .multiplyScalar(from + long * t * Math.cos(e))
                    .addScaledVector(up, H * 0.07 + long * t * Math.sin(e));
                },
                rows = [5, 4, 2][detail],
                n3 = dir.clone().multiplyScalar(Math.sin(lift)).addScaledVector(up, Math.cos(lift)),
                put = (t: number, w: number, back: boolean) => {
                  const wide = half * Math.sin(Math.PI * Math.min(1, t ** 0.75 * 0.94 + 0.03)) ** 0.8,
                    p = spine(t)
                      .addScaledVector(side, w * wide)
                      .addScaledVector(n3, Math.abs(w) * wide * 0.28 - (back ? 0.0022 : 0)),
                    /* 纸是透光的：背面也照正面那样亮，不然朝下的一面全黑 */
                    m = n3
                      .clone()
                      .lerp(new T.Vector3(0, 1, 0), back ? 0.6 : 0.2)
                      .normalize();
                  return l.solid.put(
                    {
                      p: p.toArray(),
                      n: m.toArray(),
                      ink: blend(
                        blend(mid, ink("#fff6e2"), 0.45),
                        rim,
                        smooth(0.3, 1, t) * (0.55 + 0.12 * k),
                      ),
                      skin: [0, 0],
                    },
                    "glow",
                    i + k,
                  );
                };
              for (const back of [false, true]) {
                const g = Array.from({ length: rows + 1 }, (_, e) =>
                  [-1, 0, 1].map((w) => put(e / rows, w, back)),
                );
                for (let e = 0; e < rows; e++)
                  for (const w of [0, 1]) {
                    const f = [g[e][w], g[e + 1][w], g[e + 1][w + 1], g[e][w + 1]];
                    if (back) f.reverse();
                    l.solid.quad(f[0], f[1], f[2], f[3]);
                  }
              }
            };
          for (const [k, [n, from, long, half, lift]] of (
            [
              [8, 0.2, 0.86, 0.32, 0.38],
              [8, 0.16, 0.8, 0.3, 0.8],
              [6, 0.12, 0.7, 0.28, 1.2],
            ] as const
          ).entries())
            for (let j = 0; j < n; j++)
              petal(((j + (k % 2) * 0.5) / n) * Math.PI * 2 + i * 0.4, S * from, S * long, S * half, lift, k);
          band(
            [
              { r: S * 0.5, y: -0.012 },
              { r: S * 0.58, y: 0 },
              { r: S * 0.56, y: H * 0.07 },
              { r: S * 0.2, y: H * 0.09 },
            ],
            i + 11,
          );
          bulb(
            [
              { r: S * 0.16, y: H * 0.07 },
              { r: S * 0.17, y: H * 0.34 },
              { r: S * 0.05, y: H * 0.4 },
              { r: 0.001, y: H * 0.42 },
            ],
            paper(v),
            { sides: plain ? 5 : 8, seed: i, detail },
            l.solid,
          );
          return l;
        }
        turn(
          {
            steps: Array.from({ length: ribs + 1 }, (_, k) => ({
              r: at(k / ribs),
              y: y0 + (body * k) / ribs,
              edge: H * 0.009,
            })),
            sides: plain ? 8 : 14,
            rib: 0,
            wobble: 0.006,
            face: (_n, p) => {
              const t = (p.y - y0) / body,
                far = smooth(0.1, 0.5, Math.abs(t - 0.46)) * 0.75;
              if (print === "ends" && Math.abs(t - 0.5) > 0.3) return blend(rim, ink("#c9604e"), 0.55);
              if (print === "stripe" && Math.floor(t * ribs) % 2) return blend(rim, ink("#d9805a"), 0.3);
              return blend(mid, rim, far);
            },
            edge: () => bone,
            stuff: "glow",
            round: 0.9,
            seed: i + 1,
            detail,
          },
          l.solid,
        );
        band(
          [
            { r: at(0) * 0.9, y: -0.015 },
            { r: at(0) * 1.1, y: 0 },
            { r: at(0) * 1.14, y: y0 },
            { r: at(0) * 0.9, y: y0 + 0.004 },
          ],
          i + 11,
        );
        band(
          [
            { r: at(1) * 0.92, y: y0 + body - 0.004 },
            { r: at(1) * 1.14, y: y0 + body },
            { r: at(1) * 1.08, y: y0 + body + H * 0.085 },
            { r: at(1) * 0.78, y: y0 + body + H * 0.085 },
            { r: at(1) * 0.74, y: y0 + body + H * 0.02, edge: 0, rib: 0 },
            { r: 0, y: y0 + body + H * 0.02 },
          ],
          i + 12,
        );
        /* 提手：一根细弯木条 */
        if (on(v, "grip")) grip(at(1) * 1.02, y0 + body + H * 0.04, H * 0.34);
        return l;
      },
    })),
  lay(site, v) {
    const r = dice(site.seed * 97 + 5),
      [x, z] = site.points[0],
      s = site.r / 0.3,
      form = str(v, "form"),
      H = num(v, "tall") * s,
      R = ((H * num(v, "fat")) / 2) * (form === "long" ? 0.7 : form === "lotus" ? 1.2 : 1),
      tilt = form === "box" || form === "lotus" ? 0.015 : 0.05;
    return {
      puts: [
        {
          piece: site.seed % 3,
          m: place([x, 0, z], site.yaw + r() * 3, s, r.of(-tilt, tilt), r.of(-tilt, tilt)),
          tint: r.of(0.97, 1.03),
        },
      ],
      feet: [{ x, z, rx: R * 0.8, rz: R * 0.8, lush: 0, bare: 0.08 * s, dark: 0.4 }],
      blocks: [{ t: "ball", x, y: H * (form === "lotus" ? 0.28 : 0.5), z, r: R * 1.02 }],
      lamps: [lampOf(v, x, H * (form === "lotus" ? 0.42 : 0.5), z, s, R)],
    };
  },
};

export default [
  rooted(stoneLantern),
  rooted(hangingLamp, { at: 1.6, tall: 1.21, bare: 0.13, around: loose(0.085) }),
  rooted(pathLamp, { box: (v) => [num(v, "wide") / 2, num(v, "wide") / 2] }),
  rooted(paperLantern, { tall: 0.83 }),
];
