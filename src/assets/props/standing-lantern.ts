import * as T from "three";
import { blend, dice, ink, lump, place, type V3 } from "../../engine/kit/clay";
import { plank } from "../../engine/kit/limb";
import { hoop } from "../../engine/kit/rope";
import {
  num,
  str,
  type Asset,
  type Detail,
  type Lamp,
  type Piece,
  type Put,
  type Values,
} from "../../engine/things/types";
import { cane } from "../fences/bamboo-fence";
import { tones } from "../fences/dress";
import { ROPE, stand } from "../scenes/common";
import { bagLantern, dyed, GLOWS, lampKnobs, lampOf, PLAIN, paper, paperPane } from "./lanterns";
import { along, timber, woodKnobs, woodOf } from "./parts";
import { loose, rooted } from "./rooted";

const SPAN = 0.4,
  LOOKS = 3,
  INK = "#cf6652";
/** 几个关键位置：横杆多高、灯挂在哪 */
const plan = (v: Values) => {
  const H = num(v, "tall"),
    k = num(v, "size"),
    form = str(v, "form"),
    R = 0.115 * k,
    long = 0.2 * k * (form === "tripod" ? 1.15 : 1),
    n = form === "rack" ? Math.round(num(v, "count")) : 1,
    gap = R * 2.35,
    half = (gap * n) / 2 + 0.05,
    bar = form === "rack" ? H * 0.8 : H * 0.86,
    hooks: V3[] =
      form === "box" ? [] : Array.from({ length: n }, (_, i): V3 => [(i - (n - 1) / 2) * gap, bar - 0.02, 0]);
  return { H, k, form, R, long, n, half, bar, hooks };
};
/** 立灯笼的架子 */
const body = (v: Values, i: number, detail: Detail) => {
  const l = lump(),
    into = l.solid,
    r = dice(i * 67 + 5),
    g = plan(v),
    { H, k } = g,
    wood = woodOf(v),
    far = detail === 2;
  let n = i * 30;
  const one = (size: V3, m: T.Matrix4, c = wood, bevel = 0.0045) =>
    timber({ size, seed: ++n, bevel, colours: c, detail }, m, into);
  if (g.form === "tripod") {
    /* 三根竹竿搭的架子，灯挂在正中 */
    const base =
        str(v, "wood") === "#b8946f"
          ? "#c2bd7a"
          : "#" + blend(ink(str(v, "wood")), ink("#c9c07c"), 0.55).getHexString(),
      far2 = H * 0.27;
    for (let e = 0; e < 3; e++) {
      const a = (e / 3) * Math.PI * 2 + 0.5 + i * 0.7,
        foot = new T.Vector3(Math.cos(a) * far2, -0.05, Math.sin(a) * far2),
        top = new T.Vector3(-Math.cos(a) * 0.03, H, -Math.sin(a) * 0.03),
        long = foot.distanceTo(top) * r.of(1.02, 1.08);
      cane(into, {
        ...{ long, r: 0.0165, base, seed: i * 7 + e, detail, cap: true },
        m: new T.Matrix4().compose(
          foot,
          new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), top.sub(foot).normalize()),
          new T.Vector3(1, 1, 1),
        ),
      });
    }
    /* 顶上绑一把绳 */
    for (const y of [-0.012, 0.012])
      into.add(
        hoop({ R: 0.034, r: 0.0105, colour: ROPE, seed: 3, detail }),
        place([0, H * 0.925 + y, 0], 0, 1, r.of(-0.1, 0.1), r.of(-0.1, 0.1)),
      );
    return l;
  }
  if (g.form === "rack") {
    /* 灯架：两根立柱，上下两道横木，顶上一条小屋檐 */
    for (const s of [-1, 1]) {
      one([0.05, H * 0.98 + 0.08, 0.05], place([s * g.half, (H * 0.98 - 0.08) / 2, 0], 0, 1, 0, s * 0.008));
      /* 前后撑脚 */
      one([0.045, 0.3, 0.05], place([s * g.half, 0.025, 0], 0, 1, Math.PI / 2));
    }
    one([0.036, g.half * 2 + 0.14, 0.036], along([-g.half - 0.07, g.bar, 0], [g.half + 0.07, g.bar, 0]));
    one([0.03, g.half * 2, 0.026], along([-g.half, H * 0.3, 0], [g.half, H * 0.3, 0]));
    const c = tones("#9a6f5c", "#c29a80");
    for (const q of [1, -1])
      into.add(
        plank({
          size: [g.half * 2 + 0.3, 0.018, 0.12],
          bevel: 0.005,
          wonky: 0.05,
          seed: i * 5 + q + 3,
          colours: c,
          plain: far,
        }),
        place([0, H + 0.016, q * 0.046], 0, 1, q * 0.5),
      );
    into.add(
      plank({ size: [g.half * 2 + 0.32, 0.028, 0.034], bevel: 0.006, seed: i + 9, colours: c, plain: far }),
      place([0, H + 0.052, 0]),
    );
    return l;
  }
  /* 灯箱：一根方柱子，顶上托着一只上宽下窄的纸灯箱，压一顶小屋檐 */
  const w0 = 0.082 * k,
    w1 = 0.108 * k,
    t = 0.017 * k,
    high = 0.2 * k,
    y1 = H - 0.085 * k,
    y0 = y1 - high;
  one([0.058, y0 + 0.08, 0.058], place([0, (y0 - 0.08) / 2, 0], 0, 1, 0, r.of(-0.012, 0.012)));
  /* 柱脚四块夹木 */
  for (let e = 0; e < 4; e++) {
    const a = (e * Math.PI) / 2;
    one([0.05, 0.17, 0.026], place([Math.sin(a) * 0.05, 0.045, Math.cos(a) * 0.05], a, 1, -0.2));
  }
  one([w0 * 2.3, w0 * 2.3, t * 1.3], place([0, y0 - t * 0.4, 0], 0, 1, Math.PI / 2));
  const corners = [
      [1, 1],
      [-1, 1],
      [-1, -1],
      [1, -1],
    ],
    c = str(v, "skin") === PLAIN ? paper(v) : dyed(v),
    at = ([x, z]: number[], q: number, y: number) => new T.Vector3(x * q * 0.94, y, z * q * 0.94);
  corners.forEach(([x, z]) =>
    one([t, Math.hypot(high, w1 - w0), t], along([x * w0, y0, z * w0], [x * w1, y1, z * w1])),
  );
  corners.forEach((a, j) => {
    const b = corners[(j + 3) % 4];
    paperPane(
      into,
      [at(a, w0, y0), at(b, w0, y0), at(b, w1, y1), at(a, w1, y1)],
      { heart: new T.Vector3(0, (y0 + y1) / 2, 0), size: w0, seed: j + 1 },
      c,
    );
    const q = place([0, 0, 0], (j * Math.PI) / 2);
    one([w1 * 2 + t, t, t], q.clone().multiply(place([0, y1, w1])));
    if (!far) {
      const m = (y0 + y1) / 2 + high * 0.12,
        wm = (w0 + w1) / 2 + (w1 - w0) * 0.06;
      one([wm * 2 - t, t * 0.42, t * 0.42], q.clone().multiply(place([0, m, wm])));
      one(
        [t * 0.42, high, t * 0.42],
        q.clone().multiply(place([0, (y0 + y1) / 2, (w0 + w1) / 2], 0, 1, Math.atan2(w1 - w0, high))),
      );
    }
  });
  const roof = tones("#9a6f5c", "#c29a80"),
    reach = w1 * 1.75;
  for (const q of [1, -1])
    for (const [e, u] of [0.7, 0.26].entries())
      into.add(
        plank({
          size: [reach * 2.1, 0.013 * k, 0.092 * k],
          bevel: 0.004,
          wonky: 0.05,
          seed: i * 9 + e + q * 3,
          colours: roof,
          plain: far,
        }),
        place([0, y1 + (0.075 - u * 0.082) * k + e * 0.006, q * (0.01 + u * 0.15) * k], 0, 1, q * 0.5),
      );
  into.add(
    plank({
      size: [reach * 2.16, 0.024 * k, 0.03 * k],
      bevel: 0.005,
      seed: i + 9,
      colours: roof,
      plain: far,
    }),
    place([0, y1 + 0.084 * k, 0]),
  );
  return l;
};
/** 立灯笼：齐腰高的木灯箱；或者一副架子，一排纸灯笼挂在上头；或者三根竹竿吊一只大的 */
export const standingLantern: Asset = {
  id: "standing-lantern",
  name: "立灯笼",
  group: "lamp",
  place: "point",
  span: SPAN,
  sways: true,
  habit: { give: 0.22, hz: 2.8, hush: 0.1, rustle: 0 },
  knobs: [
    {
      t: "sel",
      key: "form",
      name: "样式",
      at: "rack",
      options: [
        ["rack", "一排挂在架上"],
        ["box", "木柱顶着灯箱"],
        ["tripod", "三根竹竿吊着"],
      ],
      roam: ["box", "rack", "tripod", "rack", "box"],
    },
    {
      t: "num",
      key: "tall",
      name: "多高",
      min: 0.6,
      max: 1.8,
      step: 0.05,
      at: 1,
      u: "米",
      d: 2,
      roam: [0.85, 1.25],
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
      key: "count",
      name: "几盏",
      min: 1,
      max: 6,
      step: 1,
      at: 3,
      d: 0,
      roam: [1.6, 4.6],
      needs: { key: "form", is: ["rack"] },
    },
    {
      t: "sel",
      key: "print",
      name: "花样",
      at: "ends",
      options: [
        ["plain", "素的"],
        ["ends", "两头染色"],
        ["turns", "一红一白隔着来"],
      ],
      roam: ["plain", "ends", "turns"],
      needs: { key: "form", is: ["rack", "tripod"] },
    },
    { t: "col", key: "skin", name: "纸", at: PLAIN, roam: [PLAIN, PLAIN, "#e8937e", "#eeb0ae", "#b7cfd6"] },
    { t: "col", key: "dye", name: "染的颜色", at: INK, roam: [INK, INK, "#6f93a8", "#d99a55", "#8a6f9c"] },
    ...lampKnobs(0.55, 1.2, GLOWS),
    ...woodKnobs(),
  ],
  staging: { as: ["lamp", "pair", "near"], mood: ["east", "festival", "garden"], wide: 0.3, most: 2 },
  pieces: (v) => {
    const g = plan(v),
      bag = ["form", "size", "print", "skin", "dye", "glow", "wood"].map((k) => v[k]).join("|");
    return [
      ...Array.from({ length: LOOKS }, (_, i): Piece => ({
        key: `standing-lantern|${i}|${JSON.stringify({ ...v, power: 0, reach: 0 })}`,
        make: (d) => body(v, i, d),
      })),
      /* 挂着的那盏单独一件，会荡 */
      ...[0, 1].map((e): Piece => ({
        key: `standing-lantern|灯${e}|${bag}`,
        make(detail) {
          const l = lump(),
            turns = str(v, "print") === "turns",
            c = dyed(turns && e ? { ...v, skin: str(v, "dye") } : v);
          bagLantern(l.solid, {
            ...{
              R: g.R * (g.form === "tripod" ? 1.35 : 1),
              H: g.long * (g.form === "tripod" ? 1.2 : 1),
              c,
              wood: "#8a6652",
              seed: e + 2,
              detail,
            },
            ends: str(v, "print") === "ends" ? str(v, "dye") : undefined,
            tassel: true,
            cord: g.form === "tripod" ? g.H * 0.1 : 0.04,
          });
          return l;
        },
      })),
    ];
  },
  lay(site, v) {
    const g = plan(v),
      r = dice(site.seed * 71 + 3),
      tint = r.of(0.96, 1.04),
      lampY =
        g.form === "box"
          ? g.H - 0.18 * g.k
          : g.form === "tripod"
            ? g.bar - g.H * 0.1 - g.long * 0.7
            : g.bar - 0.06 - g.long * 0.5,
      all = g.hooks.length ? g.hooks : [[0, 0, 0] as V3],
      /* 一排里最多点三盏真的灯 */
      real = all.length > 3 ? [all[0], all[all.length >> 1], all[all.length - 1]] : all,
      wide = g.form === "tripod" ? g.H * 0.27 : g.half,
      feet =
        g.form === "box"
          ? [{ x: 0, z: 0, rx: 0.07, rz: 0.07, bare: 0.08, dark: 0.5 }]
          : g.form === "rack"
            ? [-1, 1].map((s) => ({ x: s * g.half, z: 0, rx: 0.04, rz: 0.13, bare: 0.06, dark: 0.45 }))
            : [0, 1, 2].map((e) => {
                const a = (e / 3) * Math.PI * 2 + 0.5 + (site.seed % LOOKS) * 0.7;
                return {
                  x: Math.cos(a) * wide,
                  z: Math.sin(a) * wide,
                  rx: 0.03,
                  rz: 0.03,
                  bare: 0.06,
                  dark: 0.4,
                };
              });
    return stand(site, SPAN, {
      puts: [
        { piece: site.seed % LOOKS, m: place([0, 0, 0]), tint },
        ...g.hooks.map((h, i): Put => ({
          piece: LOOKS + (i % 2),
          m: place(h, r.of(-0.4, 0.4)),
          tint: r.of(0.97, 1.03),
          part: true,
          joint: "hang",
        })),
      ],
      feet,
      blocks: feet.map((f) => ({ t: "post" as const, x: f.x, z: f.z, r: 0.045, top: g.H })),
      lamps: real.map(([x]): Lamp => lampOf(v, x, lampY, 0, 1, g.form === "box" ? 0.2 * g.k : g.R * 1.05)),
    });
  },
};

export default rooted(standingLantern, { at: 1.3, tall: 1.1, bare: 0.1, around: loose(0.09, SPAN) });
