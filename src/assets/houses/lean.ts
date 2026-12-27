import * as T from "three";
import { blend, dice, ink, lump, place, type Lump, type Solid } from "../../engine/kit/clay";
import { limb } from "../../engine/kit/limb";
import type { Block, Detail, Foot, Knob } from "../../engine/things/types";
import { creep, vine, VINE, type Face, type VineLook } from "../fences/vine";
import { potted } from "../scenes/common";
import { LOWER } from "./common";
import { timber, turned, vec, type Wrap, type XY } from "./slab";
import { woodInk } from "./wall";

/**
 * 靠墙放的东西。房子的背面和两侧不开门，墙前空空的就像没画完：
 * 垛一堆柴、靠一架梯子、搁一只雨水桶，绕到后面看也有人住。
 */
export type Kind = "wood" | "ladder" | "barrel" | "pots" | "bales" | "sacks" | "oars";
export type Lean = {
  kind: Kind;
  /** 墙脚上的一点，和那面墙朝哪 */ x: number;
  z: number;
  yaw: number;
  /** 最多占多宽，梯子是靠到多高 */ wide?: number;
  tall?: number;
  /** 墙往里收的话，靠到顶时收进去多少 */ slack?: number;
};
export const CLUTTER: Knob = { t: "tog", key: "clutter", name: "靠墙的东西", at: true };

const BARK = woodInk("#a57a5a"),
  PALE = woodInk("#c79a6e"),
  STRAW = woodInk("#e2bf6e"),
  ROPE = woodInk("#d3a57a"),
  /** 每样往外占多少 */
  DEEP: Record<Kind, number> = {
    wood: 0.3,
    ladder: 0.3,
    barrel: 0.31,
    pots: 0.2,
    bales: 0.3,
    sacks: 0.27,
    oars: 0.24,
  },
  WIDE: Record<Kind, number> = {
    wood: 0.62,
    ladder: 0.3,
    barrel: 0.3,
    pots: 0.4,
    bales: 0.56,
    sacks: 0.46,
    oars: 0.3,
  };
const spanOf = (o: Lean) => Math.min(WIDE[o.kind], o.wide ?? 9);

/** 一根劈好的圆木，截面朝外 */
const billet = (
  into: Solid,
  x: number,
  y: number,
  r: number,
  z: number,
  long: number,
  seed: number,
  detail: Detail,
) => {
  const luck = dice(seed),
    bark = blend(ink(BARK.base), ink(luck() < 0.5 ? BARK.light : BARK.shade), luck() * 0.4),
    cut = blend(ink("#ecc894"), ink("#d9a873"), luck() * 0.7),
    core = blend(cut, ink("#b98458"), 0.4),
    m = new T.Matrix4().makeTranslation(x, y, z).multiply(new T.Matrix4().makeRotationX(Math.PI / 2)),
    line: XY[] =
      detail === 2
        ? [
            [r, -long],
            [r, 0],
            [0, 0.004],
          ]
        : [
            [r, -long],
            [r, -0.01],
            [r * 0.86, 0],
            [r * 0.52, 0.0015],
            [r * 0.46, -0.0015],
            [0, 0.001],
          ];
  turned(into, line, detail ? 6 : 9, {
    stuff: "wood",
    m,
    crisp: true,
    seed,
    ink: (t) => (t < (detail === 2 ? 0.75 : 0.25) ? bark : t > 0.7 ? core : cut),
  });
};
const woodpile = (into: Solid, w: number, seed: number, detail: Detail) => {
  const r = dice(seed * 7 + 1),
    R = 0.052,
    n = Math.max(3, Math.round((w - 0.06) / (R * 2.02))),
    rows = 4;
  for (let j = 0; j < rows; j++) {
    const m = n - (j % 2) - (j === rows - 1 ? 1 : 0);
    for (let i = 0; i < m; i++)
      billet(
        into,
        (i - (m - 1) / 2) * R * 2.02 + r.of(-0.003, 0.003),
        R * 0.94 + j * R * 1.76,
        R * r.of(0.93, 1.05),
        0.27 + r.of(-0.02, 0.02),
        0.22,
        seed * 31 + j * 9 + i,
        detail,
      );
  }
  /* 两头各插一根桩，柴才不会滚下来 */
  for (const s of [-1, 1])
    timber(
      into,
      [vec(s * (n * R * 1.01 + 0.024), -0.06, 0.2), vec(s * (n * R * 1.01 + 0.016), R * 7.4, 0.2)],
      {
        wide: 0.04,
        tall: 0.04,
        colours: PALE,
        seed: seed + s,
        bevel: detail === 2 ? 0 : undefined,
      },
    );
};
const ladder = (into: Solid, tall: number, slack: number, seed: number, detail: Detail) => {
  const lean = tall * 0.2 + slack,
    rail = (s: number, t: number) => vec(s * (0.125 - 0.02 * t), tall * t, 0.055 - slack + lean * (1 - t)),
    n = Math.max(3, Math.round(tall / 0.17));
  for (const s of [-1, 1])
    timber(into, [rail(s, -0.05), rail(s, 1)], {
      wide: 0.04,
      tall: 0.05,
      up: vec(0, 0.2, 1),
      colours: PALE,
      seed: seed + s,
      bevel: detail === 2 ? 0 : undefined,
    });
  for (let k = 0; k < n; k++) {
    const t = (k + 0.7) / (n + 0.3),
      [a, b] = [rail(-1, t), rail(1, t)];
    timber(into, [a.add(vec(-0.022, 0, 0.006)), b.add(vec(0.022, 0, 0.006))], {
      wide: 0.036,
      tall: 0.034,
      colours: PALE,
      seed: seed + k + 9,
      bevel: detail === 2 ? 0 : undefined,
    });
  }
};
/** 接雨水的木桶：鼓肚子，两道铁箍，里头一汪水 */
const barrel = (into: Solid, detail: Detail, seed: number) => {
  const m = place([0, 0, 0.165], seed),
    around = detail === 2 ? 8 : detail ? 12 : 18,
    body = ink("#b98560"),
    pale = ink("#d5a37b"),
    iron = ink("#8b8785");
  turned(
    into,
    [
      [0.105, -0.03],
      [0.108, 0.01],
      [0.132, 0.12],
      [0.132, 0.19],
      [0.113, 0.3],
    ],
    around,
    { stuff: "wood", m, seed, ink: (t) => blend(body, pale, 0.2 + t * 0.4) },
  );
  turned(
    into,
    [
      [0.113, 0.3],
      [0.109, 0.308],
      [0.096, 0.308],
      [0.092, 0.27],
    ],
    around,
    { stuff: "wood", m, crisp: true, seed, ink: () => pale },
  );
  turned(
    into,
    [
      [0.095, 0.276],
      [0, 0.277],
    ],
    around,
    { stuff: "plaster", m, ink: () => ink("#7fb7bd") },
  );
  if (detail < 2)
    for (const [y, r] of [
      [0.062, 0.121],
      [0.236, 0.126],
    ])
      turned(
        into,
        [
          [r, y - 0.016],
          [r + 0.007, y - 0.012],
          [r + 0.007, y + 0.012],
          [r, y + 0.016],
        ],
        around,
        { stuff: "stone", m, crisp: true, ink: () => iron },
      );
};
/** 草捆：方方的一捆，勒着两道绳子 */
const bales = (into: Solid, w: number, seed: number, detail: Detail) => {
  const r = dice(seed * 3 + 2),
    one = (x: number, y: number, z: number, long: number) => {
      const t = r.of(-0.05, 0.05),
        h = 0.2,
        d = 0.23;
      timber(into, [vec(x - long / 2, y + h / 2, z - t * 0.3), vec(x + long / 2, y + h / 2, z + t * 0.3)], {
        wide: d,
        tall: h,
        bevel: 0.022,
        colours: STRAW,
        seed: seed * 5 + Math.floor(r() * 90),
      });
      if (detail === 2) return;
      for (const k of [-0.27, 0.27])
        timber(
          into,
          [
            vec(x + long * k - 0.007, y + h / 2, z + t * 0.3 * k),
            vec(x + long * k + 0.007, y + h / 2, z + t * 0.3 * k),
          ],
          {
            wide: d + 0.012,
            tall: h + 0.012,
            bevel: 0.022,
            colours: ROPE,
            seed: 7,
          },
        );
    };
  if (w > 0.5) {
    one(-w * 0.25 - 0.004, -0.01, 0.165, w * 0.49);
    one(w * 0.25 + 0.004, -0.01, 0.17, w * 0.49);
    one(-0.03, 0.185, 0.155, 0.3);
  } else one(0, -0.01, 0.165, Math.min(w, 0.34));
};
/** 三只扎口的粮袋，挤在一起 */
const sacks = (into: Solid, w: number, seed: number, detail: Detail) => {
  const r = dice(seed * 11 + 5),
    list: [number, number, number, number][] = [
      [-w * 0.27, 0.145, 1, 0.07],
      [w * 0.25, 0.14, 0.9, -0.09],
      [0.01, 0.2, 0.72, 0.02],
    ];
  list.forEach(([x, z, k, tilt], i) => {
    const cloth = blend(ink("#e3cba4"), ink("#cfae83"), r() * 0.8),
      dark = cloth.clone().multiplyScalar(0.8),
      R = 0.108 * k;
    turned(
      into,
      [
        [R * 0.8, -0.02],
        [R * 1.02, 0.03 * k],
        [R * 1.04, 0.1 * k],
        [R * 0.86, 0.17 * k],
        [R * 0.4, 0.212 * k],
        [R * 0.27, 0.226 * k],
        [R * 0.5, 0.262 * k],
        [R * 0.36, 0.268 * k],
        [0, 0.255 * k],
      ],
      detail === 2 ? 7 : detail ? 9 : 14,
      {
        stuff: "plaster",
        seed: seed + i,
        m: place([x, 0, z], r() * 6, 1, tilt * Math.sign(-x || 1), -0.05),
        ink: (t) => (t > 0.58 && t < 0.7 ? dark : cloth),
      },
    );
  });
};
const oars = (into: Solid, tall: number, slack: number, seed: number, detail: Detail) => {
  for (const s of [-1, 1]) {
    const at = (t: number) => vec(s * (0.13 - 0.2 * t), tall * t, 0.05 - slack * t + 0.17 * (1 - t));
    timber(into, [at(-0.02), at(0.72)], {
      wide: 0.032,
      tall: 0.03,
      up: vec(0, 0, 1),
      colours: PALE,
      seed: seed + s,
      bevel: detail === 2 ? 0 : undefined,
    });
    /* 桨叶朝上靠着 */
    timber(into, [at(0.7), at(0.78), at(1)], {
      wide: 0.095,
      tall: 0.022,
      up: vec(0, 0, 1),
      colours: s > 0 ? woodInk("#e8d3b4") : woodInk("#d98b74"),
      seed: seed + s + 5,
      bevel: detail === 2 ? 0 : 0.006,
    });
  }
};
/** 把一串靠墙的东西画出来 */
export const leanOn = (l: Lump, list: Lean[], seed: number, detail: Detail) =>
  list.forEach((o, i) => {
    const one = lump(),
      w = spanOf(o),
      s = seed * 13 + i * 5 + 3,
      r = dice(s),
      into = one.solid;
    if (o.kind === "wood") woodpile(into, w, s, detail);
    else if (o.kind === "ladder") ladder(into, o.tall ?? 0.8, o.slack ?? 0, s, detail);
    else if (o.kind === "barrel") barrel(into, detail, s);
    else if (o.kind === "bales") bales(into, w, s, detail);
    else if (o.kind === "sacks") sacks(into, w, s, detail);
    else if (o.kind === "oars") oars(into, o.tall ?? 0.9, o.slack ?? 0, s, detail);
    else
      for (const [x, k] of [
        [-w * 0.33, 1.25],
        [w * 0.02, 0.95],
        [w * 0.36, 1.12],
      ])
        potted(
          one,
          vec(x, 0, 0.12 + r.of(-0.015, 0.02)),
          k,
          ["#ee9fae", "#f0c25c", "#e6806a"][Math.floor(r() * 3)],
          s + Math.round(x * 90),
          detail,
        );
    const m = place([o.x, 0, o.z], o.yaw);
    l.solid.add(into, m);
    l.leafy.add(one.leafy, m);
  });
/** 它们脚下的土，和挡球的 */
export const leanFeet = (list: Lean[]): Foot[] =>
  list.map((o) => {
    const d = DEEP[o.kind] * 0.62;
    return {
      x: o.x + Math.sin(o.yaw) * d,
      z: o.z + Math.cos(o.yaw) * d,
      rx: spanOf(o) * 0.55,
      rz: DEEP[o.kind] * 0.62,
      yaw: o.yaw,
      bare: 0.07,
      lush: LOWER,
      dark: 0.35,
    };
  });
export const leanBlocks = (list: Lean[]): Block[] =>
  list.map((o) => ({
    t: "post",
    x: o.x + Math.sin(o.yaw) * DEEP[o.kind] * 0.5,
    z: o.z + Math.cos(o.yaw) * DEEP[o.kind] * 0.5,
    r: DEEP[o.kind] * 0.5,
    top: 0.3,
  }));
/** 墙脚的叶子让开它们 */
export const leanGaps = (list: Lean[]) =>
  list.map((o) => ({
    x: o.x + Math.sin(o.yaw) * 0.1,
    z: o.z + Math.cos(o.yaw) * 0.1,
    r: spanOf(o) * 0.5,
  }));
/** 沿着平墙放：side 是哪面墙（房子的宽、深给定），at 是离那面墙正中多远（从外面看往右为正） */
export const beside = (w: number, d: number, side: "back" | "left" | "right", at: number) =>
  side === "back"
    ? { x: -at, z: -d / 2, yaw: Math.PI }
    : side === "right"
      ? { x: w / 2, z: -at, yaw: Math.PI / 2 }
      : { x: -w / 2, z: at, yaw: -Math.PI / 2 };
/** 圆墙：a 是绕到哪个方向 */
export const around = (r: number, a: number) => ({ x: Math.sin(a) * r, z: Math.cos(a) * r, yaw: a });

/** 挂在墙上的救生圈，红白相间。原点在圈心，朝 +z */
export const lifebuoy = (into: Solid, m: T.Matrix4, r: number, detail: Detail) => {
  const one = lump().solid,
    n = 8;
  for (let k = 0; k < n; k++) {
    const c = k % 2 ? "#f7ecd9" : "#d9705c";
    limb(
      {
        path: [0, 0.5, 1].map((t) => {
          const a = ((k + t) / n) * Math.PI * 2;
          return vec(Math.sin(a) * r, Math.cos(a) * r, 0);
        }),
        radius: () => r * 0.27,
        around: detail === 2 ? 5 : 9,
        rows: detail ? 2 : 4,
        colours: { base: c, light: c, shade: c },
        stuff: "plaster",
        seed: k,
      },
      one,
    );
  }
  into.add(one, m);
};
/** 爬上墙的藤：几根从墙脚往上走，越往上越疏。avoid 是窗和门，走到那里就停 */
export const climb = (
  l: Lump,
  wrap: Wrap,
  o: {
    /** 正中在墙上哪里，铺多宽、爬多高 */ x: number;
    wide: number;
    tall: number;
    seed: number;
    detail: Detail;
    bloom?: string;
    leaf?: number;
    /** 墙面左右到哪为止 */ edge?: number;
    /** 最多几根 */ most?: number;
    avoid?(x: number, y: number): boolean;
  },
) => {
  const r = dice(o.seed * 17 + 3),
    look: VineLook = { ...VINE, leaf: o.leaf ?? 0.1, bloom: o.bloom ? 0.8 : 0, petal: o.bloom ?? VINE.petal },
    face: Face = (u, v) => {
      if (v < -0.04 || v > o.tall * 1.12 || o.avoid?.(u, v)) return undefined;
      const lim = o.edge ?? 99,
        f = wrap(Math.min(lim, Math.max(-lim, u)), v);
      return { p: f.o.addScaledVector(f.N, 0.012), n: f.N };
    },
    n = Math.min(o.most ?? 99, Math.max(3, Math.round(o.wide / 0.105)));
  for (let i = 0; i < n; i++) {
    const k = (i + 0.5) / n - 0.5,
      /* 中间高，两边矮 */
      long = o.tall * (1.2 - 0.8 * Math.abs(k)) * r.of(0.85, 1.1);
    vine(
      l,
      {
        grips: creep(face, {
          u: o.x + k * o.wide * 0.8,
          v: -0.02,
          heading: Math.PI / 2 - k * 0.7 + r.of(-0.12, 0.12),
          length: long,
          wander: 0.3,
          seed: o.seed * 7 + i,
        }),
        dense: 1.15,
        shoots: 3.2,
        seed: o.seed * 9 + i,
        /* 叶子小，近处用中间那一级就够圆了，省一半的面 */
        detail: o.detail === 0 ? 1 : o.detail,
      },
      look,
    );
  }
};
