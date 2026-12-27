import * as T from "three";
import { dice, lump, place, type Dice, type Lump } from "../../engine/kit/clay";
import { STONE } from "../../engine/kit/stone";
import {
  num,
  str,
  type Asset,
  type Detail,
  type Foot,
  type Knob,
  type Values,
} from "../../engine/things/types";
import { lantern } from "../houses/bits";
import { woodInk } from "../houses/wall";
import { potted } from "../scenes/common";
import { CASTS, hew as cut, rockLook, slabBlock, type Cast } from "../stones/rock";
import { block, pillow } from "./hew";
import { BARE } from "./edging";
import { onSite, VARIANTS } from "./spot";

type Tone = { base: string; light: string; shade: string; edge: string };
const toneOf = (v: Values): Tone => ({
    base: str(v, "base"),
    light: str(v, "light"),
    shade: str(v, "shade"),
    edge: STONE.edge,
  }),
  /** 两边矮墙：多厚；离台阶的侧面多远 */ CHEEK = 0.115,
  KIN: Cast[] = ["warm", "warm", "blue", "ochre", "pale", "rose"],
  castInk = (i: number, at: string) => KIN.map((q) => (q === "warm" ? at : CASTS[q][i]));
/** 有多宽。半圆的要比深度宽，不然几级摞上去就成了一座塔 */
const wideOf = (v: Values) =>
  str(v, "kind") === "fan"
    ? Math.max(num(v, "wide") * 1.16, num(v, "count") * num(v, "tread") * 1.7)
    : num(v, "wide");
/** 一级从哪到哪：w 是宽，front、rear 是前沿和后沿，high、low 是顶和底 */
type Step = { w: number; front: number; rear: number; high: number; low: number };
/** 几级台阶，每级宽窄、高低差一点点。拼石、整块、半圆都照它 */
const flight = (v: Values, r: Dice): { all: Step[]; back: number } => {
  const n = num(v, "count"),
    rise = num(v, "rise"),
    tread = num(v, "tread"),
    loose = num(v, "loose"),
    back = (-n * tread) / 2;
  return {
    back,
    all: Array.from({ length: n }, (_, k) => ({
      w: num(v, "wide") * (1 - (num(v, "narrow") * k) / Math.max(1, n)) * r.of(0.96, 1.04),
      front: back + (n - k) * tread + (r() - 0.5) * 0.02 * loose,
      rear: back + (r() - 0.5) * 0.03 * loose,
      high: rise * (k + 1) + (r() - 0.5) * 0.012 * loose,
      low: k ? rise * k - 0.012 : -0.1,
    })),
  };
};
/** 半圆的一级：从上往下看是半个扁圆，越往上越小 */
const fan = (l: Lump, v: Values, s: Step, k: number, back: number, i: number, detail: Detail) => {
  const n = num(v, "count"),
    /* 半圆的要宽一点，越往上只小一点点，不然成了一座塔 */
    a = (wideOf(v) / 2) * (1 - (0.42 * k) / n),
    b = s.front - back,
    bits = [9, 7, 5][detail],
    outline = Array.from({ length: bits + 1 }, (_, j): [number, number] => {
      const t = (j / bits) * Math.PI;
      return [Math.cos(t) * a, back + 0.02 + Math.sin(t) ** 0.72 * (b - 0.02)];
    });
  cut(
    slabBlock({
      outline,
      height: s.high,
      slope: 0.03,
      facets: detail === 2 ? 0 : 3,
      facet: 0.02,
      worn: detail === 2 ? 0 : 0.008 * num(v, "round"),
      chips: detail === 2 ? 0 : 2,
      deep: k ? -s.low : 0.1,
      seed: i * 13 + k * 5 + 3,
    }),
    rockLook(toneOf(v), { height: num(v, "rise") * n * 1.4, seed: i * 7 + k, round: 0.12 }),
    l.solid,
  );
};
/** 两边的矮墙：前矮后高两截，各压着一块扁石头。搁花盆、灯笼的就是前面那截 */
const cheeks = (l: Lump, v: Values, back: number, i: number, detail: Detail) => {
  const n = num(v, "count"),
    [rise, tread] = [num(v, "rise"), num(v, "tread")],
    tone = toneOf(v),
    deep = n * tread;
  for (const q of [-1, 1]) {
    const x = q * (num(v, "wide") / 2 + CHEEK * 0.42);
    [
      { z0: back - 0.02, z1: back + deep * 0.52, high: n * rise + 0.035 },
      { z0: back + deep * 0.52, z1: back + deep + 0.045, high: n * rise * 0.5 + 0.035 },
    ].forEach((w, k) => {
      const long = w.z1 - w.z0;
      l.solid.add(
        block(
          {
            half: [CHEEK / 2, (w.high + 0.1) / 2, long / 2],
            knocks: [12, 7, 4][detail],
            depth: 0.012 * num(v, "round"),
            weigh: (e, kind) => (kind === "corner" ? 0.9 : e.y < -0.3 ? 0 : 0.8),
            seed: i * 23 + k * 7 + q + 5,
          },
          tone,
          { bevel: 0, round: 0.2, foot: 0.3 },
        ),
        place([x, (w.high - 0.1) / 2, (w.z0 + w.z1) / 2]),
      );
      l.solid.add(
        block(
          {
            half: [CHEEK / 2 + 0.016, 0.019, long / 2 + 0.012],
            knocks: [12, 7, 4][detail],
            depth: 0.01,
            weigh: pillow,
            seed: i * 29 + k * 11 + q + 50,
          },
          { ...tone, base: tone.light },
          { bevel: 0, round: 0.2, foot: 0.15 },
        ),
        place([x, w.high + 0.013, (w.z0 + w.z1) / 2], (q * (i % 3) - 1) * 0.012),
      );
    });
  }
};
/** 前面矮墙顶上、最下一级两边搁东西的地方 */
const seats = (v: Values): [x: number, y: number, z: number][] => {
  const n = num(v, "count"),
    deep = n * num(v, "tread"),
    wall = str(v, "kind") === "walled";
  return [-1, 1].map((q) =>
    wall
      ? [q * (num(v, "wide") / 2 + CHEEK * 0.42), n * num(v, "rise") * 0.5 + 0.066, deep * 0.27]
      : [q * (wideOf(v) / 2 + 0.105), 0, deep / 2 - (str(v, "kind") === "fan" ? 0.28 : 0.05)],
  );
};

/** 石台阶：几级厚石板，一级压着一级，每级宽窄、歪斜都差一点。也有拼石的、半圆的、两边带矮墙的 */
/** 石台阶：几级厚石板，一级压着一级，每级宽窄、歪斜都差一点 */
export const steps: Asset = {
  id: "stone-steps",
  name: "石台阶",
  group: "path",
  place: "point",
  span: 0.42,
  knobs: [
    {
      t: "sel",
      key: "kind",
      name: "怎么砌",
      at: "slab",
      options: [
        ["slab", "整块"],
        ["pieced", "拼石"],
        ["fan", "半圆"],
        ["walled", "带矮墙"],
      ],
      roam: ["slab", "pieced", "pieced", "fan", "fan", "walled", "walled"],
    },
    {
      t: "sel",
      key: "beside",
      name: "两边摆什么",
      at: "none",
      options: [
        ["none", "没有"],
        ["pots", "花盆"],
        ["lamps", "灯笼"],
      ],
      roam: ["none", "none", "pots", "lamps"],
    },
    { t: "num", key: "count", name: "几级", min: 1, max: 7, step: 1, at: 3, d: 0, roam: [1.6, 5.2] },
    {
      t: "num",
      key: "rise",
      name: "每级多高",
      min: 0.06,
      max: 0.24,
      step: 0.01,
      at: 0.135,
      u: "米",
      d: 2,
      roam: [0.09, 0.15],
    },
    {
      t: "num",
      key: "tread",
      name: "每级多深",
      min: 0.1,
      max: 0.4,
      step: 0.01,
      at: 0.2,
      u: "米",
      d: 2,
      roam: [0.16, 0.25],
    },
    {
      t: "num",
      key: "wide",
      name: "多宽",
      min: 0.3,
      max: 1.6,
      step: 0.02,
      at: 0.76,
      u: "米",
      d: 2,
      roam: [0.56, 1],
    },
    {
      t: "num",
      key: "narrow",
      name: "往上收窄",
      min: 0,
      max: 0.5,
      step: 0.05,
      at: 0.1,
      d: 2,
      roam: [0, 0.28],
    },
    { t: "num", key: "loose", name: "歪多少", min: 0, max: 1, step: 0.05, at: 0.45, d: 2, roam: [0.2, 0.9] },
    { t: "num", key: "round", name: "棱角磨圆", min: 0, max: 1.6, step: 0.05, at: 1, d: 2, roam: [0.7, 1.4] },
    { t: "col", key: "base", name: "石头", at: "#bfb3a6", roam: castInk(0, "#bfb3a6"), tie: "stone" },
    { t: "col", key: "light", name: "踏面", at: "#d2c7b8", roam: castInk(1, "#d2c7b8"), tie: "stone" },
    {
      t: "col",
      key: "shade",
      name: "暗的一面",
      at: STONE.shade,
      roam: castInk(2, STONE.shade),
      tie: "stone",
    },
  ] as Knob[],
  staging: { as: ["near", "far"], mood: ["ruin", "garden", "village", "town", "east"], wide: 0.6 },
  sown: { tall: 0.85, wide: 0.13 },
  pieces: (v) => [
    ...Array.from({ length: VARIANTS }, (_, i) => ({
      key: `steps|${i}|${JSON.stringify(v)}`,
      make(detail: 0 | 1 | 2) {
        const l = lump(),
          r = dice(i * 59 + 31),
          kind = str(v, "kind"),
          [rise, tread] = [num(v, "rise"), num(v, "tread")],
          loose = num(v, "loose"),
          { all, back } = flight(v, r),
          /** 一块石头，和墙石一个敲法 */
          put = (half: [number, number, number], at: [number, number, number], seed: number, soft = 1) =>
            l.solid.add(
              block(
                {
                  half,
                  knocks: [15, 8, 4][detail],
                  depth: Math.min(rise, tread) * 0.13 * soft * num(v, "round"),
                  weigh: (e, kind) => (kind === "corner" ? 0.9 : e.y < -0.3 ? 0.4 : pillow(e, kind) * 0.75),
                  seed,
                },
                toneOf(v),
                { bevel: detail === 2 ? 0 : 0.0045, round: 0.24, foot: 0.32 },
              ),
              place(at, (r() - 0.5) * 0.08 * loose, 1, 0, (r() - 0.5) * 0.02 * loose),
            );
        all.forEach((s, k) => {
          if (kind === "fan") return fan(l, v, s, k, back, i, detail);
          /* 每一级都是整块石板，一直压到最里面：从旁边、背后看也是一层层摞起来的 */
          const [y, z] = [(s.high + s.low) / 2, (s.front + s.rear) / 2],
            size: [number, number] = [(s.high - s.low) / 2, (s.front - s.rear) / 2],
            shift = (r() - 0.5) * 0.05 * loose;
          if (kind !== "pieced" || detail === 2)
            return put([s.w / 2, ...size], [shift, y, z], i * 17 + k * 5 + 2);
          /* 拼石：一级两三块，缝错开，高低差一点点 */
          const own = dice(i * 31 + k * 7),
            m = s.w > 0.62 ? 3 : 2,
            cuts = Array.from({ length: m + 1 }, (_, q) =>
              q && q < m ? (q / m + own.of(-0.09, 0.09)) * s.w - s.w / 2 : q ? s.w / 2 : -s.w / 2,
            );
          for (let q = 0; q < m; q++) {
            const [a, b] = [cuts[q] + 0.002, cuts[q + 1] - 0.002],
              up = own.of(-0.008, 0.006),
              out = own.of(-0.014, 0.014) * (0.4 + loose);
            put(
              [(b - a) / 2, size[0] + up / 2, size[1] + out / 2],
              [(a + b) / 2 + shift * 0.4, y + up / 2, z + out / 2],
              i * 17 + k * 5 + q * 41 + 2,
              0.5,
            );
          }
        });
        if (kind === "walled") cheeks(l, v, back, i, detail);
        const beside = str(v, "beside");
        if (beside !== "none")
          seats(v).forEach(([x, y, z], q) => {
            if (beside === "pots")
              potted(
                l,
                new T.Vector3(x, y, z),
                1.3 - q * 0.2,
                ["#ee8aa0", "#f0b844", "#e6695a"][i % 3],
                i * 3 + q,
                detail,
              );
            else
              lantern(l.solid, [x, y + 0.075, z], { wood: woodInk("#a57c5e"), seed: q + 2, detail, s: 1.35 });
          });
        return l;
      },
    })),
  ],
  lay(site, v) {
    const s = site.r / 0.42,
      r = dice(site.seed * 29 + 3),
      [x, z] = site.points[0],
      at = onSite(site, s),
      n = num(v, "count"),
      rise = num(v, "rise"),
      tread = num(v, "tread"),
      wide = wideOf(v) * 0.98,
      deep = n * tread,
      /* 长方的脚印用几个椭圆拼，四角才盖得住 */
      feet: Foot[] =
        str(v, "kind") === "fan"
          ? /* 半圆的：后面宽，前面一圈圈收 */
            [
              [-0.3, 0.46],
              [0, 0.42],
              [0.27, 0.27],
            ].map(([fz, k]) => ({
              ...at(0, fz * deep),
              rx: wide * k * s,
              rz: deep * 0.24 * s,
              yaw: site.yaw,
              ...BARE,
              dark: 0.45,
            }))
          : [-0.34, 0, 0.34].flatMap((fx) =>
              [-0.28, 0.28].map((fz) => ({
                ...at(fx * wide, fz * deep),
                rx: wide * 0.2 * s,
                rz: deep * 0.27 * s,
                yaw: site.yaw,
                ...BARE,
                dark: 0.45,
              })),
            );
    const extra = str(v, "beside") !== "none" || str(v, "kind") === "walled";
    /* 旁边的矮墙、花盆也占地方 */
    if (extra)
      for (const q of [-1, 1])
        for (const fz of str(v, "kind") === "walled" ? [-0.28, 0.12, 0.4] : [0.36])
          feet.push({
            ...at(q * (wide / 2 + 0.07), fz * deep),
            rx: 0.075 * s,
            rz: (str(v, "kind") === "walled" ? deep * 0.2 : 0.075) * s,
            yaw: site.yaw,
            ...BARE,
            dark: 0.45,
          });
    return {
      lamps:
        str(v, "beside") === "lamps"
          ? seats(v).map(([x, y, z]) => ({
              ...at(x, z),
              y: (y + 0.09) * s,
              r: 0.8 * s,
              colour: "#ffc873",
              power: 0.9,
              body: 0.09 * s,
            }))
          : undefined,
      puts: [{ piece: site.seed % VARIANTS, m: place([x, 0, z], site.yaw, s), tint: r.of(0.96, 1.04) }],
      feet,
      /* 正前方是要走上去的，不长 */
      skirt: {
        posts: [-0.5, 0.5].flatMap((q) => [at(q * wide, deep * 0.4), at(q * wide, -deep * 0.4)]),
        gaps: [{ ...at(0, deep / 2 + 0.08), rx: wide * 0.36 * s, rz: 0.12 * s, yaw: site.yaw }],
      },
      /* 平台是椭圆的，每级用三个并排，左右两角才接得住球 */
      blocks: Array.from({ length: n }, (_, k) =>
        [-0.28, 0, 0.28].map((q) => ({
          t: "slab" as const,
          ...at(q * wide, (-k * tread) / 2),
          rx: wide * 0.24 * s,
          rz: ((deep - k * tread) / 2) * s,
          yaw: site.yaw,
          top: rise * (k + 1) * s,
        })),
      ).flat(),
    };
  },
};

export default steps;
