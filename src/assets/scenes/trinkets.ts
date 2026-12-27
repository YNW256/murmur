import * as T from "three";
import {
  blend,
  calm,
  dice,
  ink,
  lump,
  place,
  smooth,
  Solid,
  type Lump,
  type V3,
} from "../../engine/kit/clay";
import { METAL, timber as board, woodLook } from "../props/parts";
import { fruit } from "../props/round";
import { turn } from "../props/turn";
import { bouquet } from "../props/greens";
import { limb } from "../../engine/kit/limb";
import { rope } from "../../engine/kit/rope";
import { corral, loft } from "../houses/slab";
import { woodInk } from "../houses/wall";
import type { Detail, Knob } from "../../engine/things/types";
import { flutter } from "./cloth";
import { cord, ROPE, vec } from "./common";
import { carrot, cropInk, pumpkin } from "./crops";

/* 院子、水边、营地到处用得着的小东西：桶、筐、鱼、缆绳、救生圈、小鸟、彩旗、垫子。
   码头上放的和船里装的是同一只桶，才像一家人 */

/* ---------- 写旋钮省几笔 ---------- */
/** 种子能把它换到哪儿 */
export const roam = (k: Knob, r: number | [number, number] | string[], tie?: string): Knob =>
  ({ ...k, roam: r, ...(tie && { tie }) }) as Knob;
export const choice = (
  key: string,
  name: string,
  at: string,
  options: [string, string][],
  r?: string[],
): Knob => ({ t: "sel", key, name, at, options, roam: r });
export const toggle = (key: string, name: string, at: boolean, r?: number): Knob => ({
  t: "tog",
  key,
  name,
  at,
  roam: r,
});
const turnBy = <V>(l: V[], k: number) => [...l.slice(k % l.length), ...l.slice(0, k % l.length)];
/** 同一份单子排两遍，两遍各从第几个起：八副样子抽起来才匀，不会有四副撞色 */
export const mixed = <V>(l: V[], a = 0, b?: number) =>
  b === undefined ? l : [...turnBy(l, a), ...turnBy(l, b)];
/** 几种颜色一起换。list 里每一项是一套，第 i 个颜色给第 i 个旋钮。tie 写成“名字:2:5”就是照 mixed 排 */
export const suit = (tie: string, list: string[][], ...knobs: Knob[]): Knob[] => {
  const [name, a, b] = tie.split(":"),
    all = mixed(list, a ? +a : 0, b ? +b : undefined);
  return knobs.map((k, i) =>
    roam(
      k,
      all.map((q) => q[i]),
      name,
    ),
  );
};
/** 木头还会是哪几种：一半还是平常那种，别的有浅蜜、深棕、晒灰的 */
export const woods = (at: string, a = 0, b?: number) =>
  mixed([at, at, at, "#cda678", "#9a6d54", "#a99d8d"], a, b);
/** 石头还会是哪几种：平常的、沙黄的、冷灰的、偏粉的 */
export const stones = (at: string, a = 0, b?: number) =>
  mixed([at, at, "#cdb798", "#a5a4a6", "#c7ab9d"], a, b);
/** 布的花色：深的一种、浅的一种 */
export const CLOTHS: [strong: string, pale: string][] = [
  ["#e08a74", "#fff0df"],
  ["#7fb0a4", "#f7f1dd"],
  ["#7f9fc0", "#f6f0e4"],
  ["#e6bb62", "#fff4d9"],
  ["#a5b97c", "#f9f2dc"],
  ["#d49aa8", "#fff0e8"],
  ["#c98d6c", "#f3dfc0"],
];

/* ---------- 形状 ---------- */
/** 一个圈，躺在 xz 面上：缆绳、救生圈、桶箍。ink 的 a 是绕着大圈走的角度 */
export const donut = (
  into: Solid,
  m: T.Matrix4,
  o: {
    R: number;
    r: number;
    bits: number;
    around: number;
    ink(a: number, n: T.Vector3): T.Color;
    /** 截面压扁几成 */ flat?: number;
    /** 圈子一进一出：编的篱笆 */ wave?(a: number): number;
    seed?: number;
    /** 颜色一截一截地换，边界要利落：几截 */ bands?: number;
  },
) => {
  const one = new Solid(),
    k = o.flat ?? 1,
    n = o.bits,
    put = (i: number, j: number, mid: number) => {
      const b = (j / o.around) * Math.PI * 2,
        a = (i / n) * Math.PI * 2,
        N = vec(Math.cos(a) * Math.cos(b), Math.sin(b) / k, Math.sin(a) * Math.cos(b)).normalize();
      return one.put(
        {
          p: [
            Math.cos(a) * (o.R + (o.wave?.(a) ?? 0) + o.r * Math.cos(b)),
            o.r * k * Math.sin(b),
            Math.sin(a) * (o.R + (o.wave?.(a) ?? 0) + o.r * Math.cos(b)),
          ],
          n: [N.x, N.y, N.z],
          ink: o.ink(mid, calm(N)),
          skin: [a * o.R, b * o.r],
        },
        "plaster",
        o.seed ?? 5,
      );
    };
  for (let i = 0; i < n; i++) {
    /* 一截一个颜色时，接头两边各有各的点 */
    const mid = (((o.bands ? Math.floor((i / n) * o.bands) + 0.5 : i) / (o.bands ?? n)) *
        Math.PI *
        2) as number,
      rows = [i, i + 1].map((q) =>
        Array.from({ length: o.around + 1 }, (_, j) => put(q, j, o.bands ? mid : (q / n) * Math.PI * 2)),
      );
    for (let j = 0; j < o.around; j++) one.quad(rows[0][j], rows[0][j + 1], rows[1][j + 1], rows[1][j]);
  }
  into.add(one, m);
};
/** 顺着 x 长的圆身子：鱼、鸟、独木舟的浮筒。line(t) 给出那里半高、半宽、中线多高 */
export const body = (
  into: Solid,
  m: T.Matrix4,
  o: {
    long: number;
    rows: number;
    around: number;
    line(t: number): [high: number, wide: number, up: number];
    ink(n: T.Vector3, t: number, p: T.Vector3): T.Color;
    seed?: number;
  },
) => {
  const one = new Solid(),
    at = (t: number, a: number) => {
      const [h, w, y] = o.line(t);
      return vec((t - 0.5) * o.long, y + Math.cos(a) * h, Math.sin(a) * w);
    },
    e = 0.01,
    ids = Array.from({ length: o.rows + 1 }, (_, i) => {
      /* 两头弯得急，点挤密一点 */
      const t = 0.5 - 0.5 * Math.cos((i / o.rows) * Math.PI);
      return Array.from({ length: o.around + 1 }, (_, j) => {
        const a = (j / o.around) * Math.PI * 2,
          p = at(t, a),
          n = at(t, a + 0.05)
            .sub(at(t, a - 0.05))
            .cross(at(Math.min(1, t + e), a).sub(at(Math.max(0, t - e), a)));
        if (n.lengthSq() < 1e-14) n.set(t < 0.5 ? -1 : 1, 0, 0);
        n.normalize();
        return one.put(
          { p: [p.x, p.y, p.z], n: [n.x, n.y, n.z], ink: o.ink(n, t, p), skin: [a * 0.1, t * o.long] },
          "plaster",
          o.seed ?? 6,
        );
      });
    });
  for (let i = 0; i < o.rows; i++)
    for (let j = 0; j < o.around; j++) one.quad(ids[i][j], ids[i][j + 1], ids[i + 1][j + 1], ids[i + 1][j]);
  into.add(one, m);
};
/** 薄薄一片，两面都看得见：鱼尾、叶子、补丁、羽毛。点从正面看逆时针 */
export const fin = (into: Solid, m: T.Matrix4 | undefined, rim: T.Vector3[], c: T.Color, back = c) => {
  const one = new Solid(),
    n = rim[1]
      .clone()
      .sub(rim[0])
      .cross(rim[rim.length - 1].clone().sub(rim[0]))
      .normalize();
  for (const s of [1, -1]) {
    const ids = rim.map((p) =>
      one.put(
        {
          p: [p.x + n.x * s * 0.0006, p.y + n.y * s * 0.0006, p.z + n.z * s * 0.0006],
          n: [n.x * s, n.y * s, n.z * s],
          ink: s > 0 ? c : back,
          skin: [p.x, p.z + p.y],
        },
        "plaster",
        3,
      ),
    );
    for (let i = 1; i + 1 < ids.length; i++)
      if (s > 0) one.tri(ids[0], ids[i], ids[i + 1]);
      else one.tri(ids[0], ids[i + 1], ids[i]);
  }
  into.add(one, m);
};

/* ---------- 水边的 ---------- */
/** 一条鱼，头朝 +x。colour 是背上的颜色，肚子是浅的 */
export const fish = (into: Solid, m: T.Matrix4, long: number, colour: string, detail: Detail) => {
  const back = ink(colour),
    belly = blend(back, ink("#fbf1dd"), 0.72),
    deep = blend(back, ink("#4c5470"), 0.35),
    one = new Solid(),
    h = long * 0.17;
  body(one, place([0.05 * long, 0, 0]), {
    long: long * 0.86,
    rows: [6, 5, 3][detail],
    around: [7, 5, 4][detail],
    /* 头钝尾尖，最胖的地方靠前 */
    line: (t) => {
      const k = Math.sin(Math.PI * t ** 0.78) ** 0.72;
      return [h * Math.max(t < 0.5 ? 0.2 : 0.02, k), h * 0.56 * Math.max(0.04, k), 0];
    },
    ink: (n, t) => blend(blend(belly, back, smooth(-0.25, 0.3, n.y)), deep, t > 0.8 ? 0.28 : 0),
    seed: 9,
  });
  const x = -0.33 * long;
  fin(
    one,
    undefined,
    [
      vec(x, 0.01 * long, 0),
      vec(x - 0.2 * long, 0.15 * long, 0),
      vec(x - 0.13 * long, 0, 0),
      vec(x - 0.2 * long, -0.15 * long, 0),
    ],
    deep,
  );
  if (detail < 2)
    fin(
      one,
      undefined,
      [
        vec(0.14 * long, h * 0.9, 0),
        vec(0.02 * long, h * 1.65, 0),
        vec(-0.14 * long, h * 1.2, 0),
        vec(-0.1 * long, h * 0.75, 0),
      ],
      deep,
    );
  into.add(one, m);
};
export const FISH = ["#7f9fb4", "#d98f6e", "#8fae9c", "#b9a07a"];
/** 盘好的一堆缆绳：一根绳子一圈圈往上摞，一圈比一圈小，尾巴甩在外头 */
export const coil = (into: Solid, at: V3, R: number, detail: Detail, seed = 1, colour = ROPE) => {
  const r = dice(seed * 7 + 2),
    t = R * 0.2,
    turns = 3.15,
    each = [11, 9, 6][detail],
    from = r() * 6,
    [u, w] = [r.of(-0.06, 0.06), r.of(-0.06, 0.06)],
    spot = (k: number) => {
      const a = from - (k / each) * Math.PI * 2,
        up = k / each,
        far = R * (0.84 - 0.085 * up) * (1 + 0.035 * Math.sin(a * 2 + seed + up));
      return vec(
        at[0] + Math.cos(a) * far + u * R * up,
        /* 底下一圈平平地躺着，往后才爬上去 */
        at[1] + t * (0.95 + 1.62 * Math.max(0, up - 0.75) + 0.25 * smooth(0.3, 0.9, up)),
        at[2] + Math.sin(a) * far + w * R * up,
      );
    },
    path = Array.from({ length: Math.round(turns * each) + 1 }, (_, k) => spot(k)),
    /* 起头那一截顺着切线甩出去 */
    out = path[0].clone().sub(path[1]).normalize(),
    away = path[0]
      .clone()
      .sub(vec(at[0], path[0].y, at[2]))
      .normalize();
  if (detail < 2)
    path.unshift(
      path[0]
        .clone()
        .addScaledVector(out, R * 1.15)
        .addScaledVector(away, R * 0.42),
      path[0]
        .clone()
        .addScaledVector(out, R * 0.6)
        .addScaledVector(away, R * 0.3),
    );
  rope({ path, r: t, colour, detail, seed, rows: path.length }, into);
};
/** 救生圈，躺着的。白的和红的一截隔一截，外面绕一圈细绳 */
export const lifebuoy = (into: Solid, m: T.Matrix4, R: number, colour: string, detail: Detail) => {
  const a0 = ink(colour),
    b0 = ink("#fff3e2");
  donut(into, m, {
    R: R * 0.74,
    r: R * 0.26,
    bits: [16, 16, 8][detail],
    around: [8, 6, 4][detail],
    flat: 0.8,
    bands: 8,
    ink: (a, n) => {
      const c = Math.floor((a / Math.PI) * 4) % 2 ? a0 : b0;
      return blend(
        blend(c, ink("#fff8ec"), smooth(0.3, 1, n.y) * 0.3),
        ink("#8a6f7c"),
        smooth(0, -1, n.y) * 0.25,
      );
    },
  });
};
/** 一根钓竿：从 foot 斜斜探到 tip，梢头弯一点，垂一根线、一颗浮子。drop 是线多长 */
export const rod = (into: Solid, foot: T.Vector3, tip: T.Vector3, drop: number, detail: Detail) => {
  const mid = foot
    .clone()
    .lerp(tip, 0.6)
    .add(vec(0, foot.distanceTo(tip) * 0.07, 0));
  cord(into, [foot, mid, tip], { r: 0.0085, colour: "#c79a63", detail, rows: 6, plain: true });
  const grip = foot.clone().lerp(mid, 0.2);
  cord(into, [foot, grip], { r: 0.0135, colour: "#a4674c", detail, plain: true });
  if (detail === 2) return;
  const end = tip.clone().add(vec(0, -drop, 0));
  cord(into, [tip, end], { r: 0.0032, colour: "#f4ead6", detail: 2, plain: true });
  donut(into, place([end.x, end.y, end.z]), {
    R: 0.004,
    r: 0.013,
    bits: 6,
    around: 5,
    ink: (_a, n) => (n.y > 0.1 ? ink("#e2705c") : ink("#fff3e2")),
  });
};

/* ---------- 装东西的 ---------- */
export type Load =
  "none" | "water" | "fish" | "flowers" | "apples" | "carrots" | "pumpkins" | "sand" | "cloth" | "hay";
/** 往口子里装东西。at 是口子正中，R 是口子多大，deep 是比口低多少 */
export const fill = (
  l: Lump,
  what: Load,
  at: T.Vector3,
  R: number,
  seed: number,
  detail: Detail,
  square = false,
) => {
  const r = dice(seed * 11 + 3),
    disc = (y: number, c: T.Color, k = 0.94) => {
      const n = square ? 4 : detail === 2 ? 6 : 10,
        q = square ? 1.36 : 1,
        put = (x: number, z: number) =>
          l.solid.put({ p: [x, y, z], n: [0, 1, 0], ink: c, skin: [x, z] }, "plaster", 2),
        hub = put(at.x, at.z),
        ids = Array.from({ length: n }, (_, i) => {
          const a = ((i + (square ? 0.5 : 0)) / n) * Math.PI * 2;
          return put(at.x + Math.sin(a) * R * k * q, at.z + Math.cos(a) * R * k * q);
        });
      for (let i = 0; i < n; i++) l.solid.tri(hub, ids[i], ids[(i + 1) % n]);
    };
  if (what === "none") disc(at.y - R * 0.9, ink("#6f5248"));
  else if (what === "water") {
    disc(at.y - R * 0.16, ink("#8fc3c6"));
    if (detail < 2) disc(at.y - R * 0.155, ink("#b9dfdd"), 0.5);
  } else if (what === "sand") {
    disc(at.y - R * 0.1, ink("#ecd2a0"));
    if (detail < 2)
      body(l.solid, place([at.x, at.y - R * 0.12, at.z]), {
        long: R * 1.5,
        rows: 5,
        around: 8,
        line: (t) => [R * 0.36 * Math.sin(Math.PI * t), R * 0.7 * Math.sin(Math.PI * t) ** 0.7, 0],
        ink: (n) => blend(ink("#dcbd88"), ink("#f8e4b8"), smooth(0, 1, n.y)),
      });
  } else if (what === "fish") {
    disc(at.y - R * 0.3, ink("#7f9aa0"));
    const n = detail === 2 ? 2 : 3;
    for (let k = 0; k < n; k++)
      fish(
        l.solid,
        place(
          [at.x + r.of(-0.25, 0.25) * R, at.y + r.of(0, 0.32) * R, at.z + r.of(-0.4, 0.4) * R],
          r.of(-0.5, 0.5) + (k % 2 ? 2.9 : 0),
          1,
          r.of(-0.2, 0.2),
          r.of(0.25, 0.7),
        ),
        R * (square ? 2 : 1.75),
        FISH[(seed + k) % 2 ? 0 : 1],
        detail === 0 ? 1 : detail,
      );
  } else if (what === "flowers") {
    disc(at.y - R * 0.1, ink("#6d8f56"));
    bouquet(
      {
        at: vec(at.x, at.y + R * 0.16, at.z),
        size: [R * 1.05, R * 0.8, R * 1.05],
        leaf: R * 1.0,
        count: [9, 7, 6][detail],
        blooms: [4, 3, 3][detail],
        bloom: ["#ef8d8d", "#f5c25a", "#c79ad0", "#fff0e2"][seed % 4],
        seed: seed + 4,
        detail: detail === 0 ? 1 : detail,
      },
      l,
    );
  } else if (what === "apples") {
    disc(at.y - R * 0.24, ink("#a4573f"));
    const n = detail === 2 ? 3 : square ? 6 : 5,
      q = R * (square ? 0.4 : 0.42);
    for (let k = 0; k < n; k++) {
      const a = k * 2.4 + seed,
        far = k ? R * (square ? 0.68 : 0.56) : 0;
      fruit(
        {
          at: [at.x + Math.sin(a) * far, at.y - R * (k ? 0.3 : 0.05), at.z + Math.cos(a) * far],
          r: q * r.of(0.92, 1.06),
          colour: seed % 3 === 1 ? "#e9b24e" : "#d9604c",
          seed: seed + k,
          detail: 2,
        },
        l.solid,
      );
    }
  } else if (what === "carrots") {
    disc(at.y - R * 0.3, ink("#9a6a4c"));
    const n = detail === 2 ? 3 : 5;
    for (let k = 0; k < n; k++) {
      const a = k * 2.4 + seed,
        far = k ? R * 0.52 : 0;
      carrot(l, {
        at: [at.x + Math.sin(a) * far, at.y - R * 0.12, at.z + Math.cos(a) * far],
        r: R * 0.3,
        colour: "#ee9450",
        ink: cropInk("#7fbb5c"),
        seed: seed + k,
        detail: 2,
      });
    }
  } else if (what === "pumpkins") {
    disc(at.y - R * 0.3, ink("#a4573f"));
    const n = detail === 2 ? 1 : 3;
    for (let k = 0; k < n; k++) {
      const a = k * 2.1 + seed;
      pumpkin(l.solid, {
        at: [at.x + Math.sin(a) * R * 0.46, at.y - R * (0.34 - k * 0.12), at.z + Math.cos(a) * R * 0.46],
        r: R * 0.52,
        squash: 0.78,
        ribs: 7,
        colour: ["#ee9a4c", "#f0c063", "#e8843f"][k],
        seed: seed + k,
        detail: detail === 0 ? 1 : 2,
        small: true,
      });
    }
  } else if (what === "cloth" || what === "hay") {
    const c = ink(what === "hay" ? "#e6c274" : CLOTHS[seed % 4][0]),
      d = ink(what === "hay" ? "#c99d55" : CLOTHS[(seed + 1) % 4][1]);
    disc(at.y - R * 0.12, c);
    for (let k = 0; k < (detail === 2 ? 1 : 3); k++)
      body(
        l.solid,
        place([at.x + r.of(-0.2, 0.2) * R, at.y - R * 0.08, at.z + (k - 1) * R * 0.42], r.of(-0.4, 0.4)),
        {
          long: R * 1.6,
          rows: 5,
          around: 7,
          line: (t) => [R * 0.36 * Math.sin(Math.PI * t) ** 0.6, R * 0.4 * Math.sin(Math.PI * t) ** 0.5, 0],
          ink: (n) => {
            const e = k === 1 ? d : c;
            return blend(e.clone().multiplyScalar(0.86), blend(e, ink("#fff8e8"), 0.3), smooth(-0.3, 1, n.y));
          },
        },
      );
  }
};
/** 小木桶：一条条木板箍起来的，提手搭在一边。坐在 at 上，R 是口子半径 */
export const pail = (
  l: Lump,
  at: V3,
  R: number,
  o: { load?: Load; wood?: string; metal?: boolean; paint?: string; seed: number; detail: Detail },
) => {
  const { detail } = o,
    H = R * 1.72,
    c = woodInk(o.wood ?? "#c59267"),
    look = woodLook(c, 0.003, o.seed),
    tin = ink(o.paint ?? "#a9b4b6"),
    one = new Solid();
  turn(
    {
      steps: [
        { r: R * 0.78, y: 0 },
        { r: R, y: H },
        { r: R * 0.88, y: H, edge: 0.002 },
        { r: R * 0.8, y: H * 0.5, rib: 0 },
      ],
      sides: [10, 8, 6][detail],
      rib: o.metal ? 0 : 0.002,
      wobble: 0.012,
      stave: true,
      face: (n, p, luck) =>
        o.metal
          ? blend(tin, ink("#eef1ea"), smooth(-0.4, 1, n.y) * 0.35 + luck * 0.05)
          : look.face(n, p, luck).multiplyScalar(0.92 + luck * 0.16),
      edge: (n, p, luck) => (o.metal ? blend(tin, ink("#f6f6ee"), 0.5) : look.edge(n, p, luck)),
      open: (p) => 0.72 + 0.28 * smooth(0, H * 0.4, p.y),
      stuff: o.metal ? "plaster" : "wood",
      round: o.metal ? 0.85 : 0.35,
      seed: o.seed,
      detail: detail ? 2 : 0,
    },
    one,
  );
  if (detail < 2) {
    const band = (t: number) =>
      donut(one, place([0, H * t, 0]), {
        R: R * (0.78 + 0.22 * t),
        r: R * 0.055,
        bits: [10, 8, 6][detail],
        around: 3,
        flat: 1.5,
        ink: (_a, n) =>
          blend(ink(o.metal ? "#8c9698" : METAL.base), ink(METAL.edge), smooth(0, 1, n.y) * 0.6),
      });
    band(o.metal ? 0.97 : 0.8);
    if (!o.metal && !detail) band(0.22);
    /* 提手歪在一边 */
    const lean = 0.95;
    cord(
      one,
      [-1, -0.7, 0, 0.7, 1].map((q) => {
        const up = Math.sqrt(1 - q * q) * R * 1.02;
        return vec(q * R, H * 0.94 + up * Math.cos(lean), up * Math.sin(lean));
      }),
      { r: R * 0.06, detail, colour: o.metal ? "#8c9698" : ROPE, rows: detail ? 4 : 6, plain: o.metal },
    );
  }
  l.solid.add(one, place(at, o.seed * 1.7));
  fill(l, o.load ?? "none", vec(at[0], at[1] + H * 0.98, at[2]), R * 0.86, o.seed, detail);
};
/** 藤筐：一格压一格 */
export const hamper = (
  l: Lump,
  at: V3,
  R: number,
  o: { load?: Load; seed: number; detail: Detail; tall?: number; colour?: string },
) => {
  const { detail } = o,
    H = R * (o.tall ?? 1),
    a = ink(o.colour ?? "#d8a66f"),
    b = blend(a, ink("#fff0c8"), 0.42),
    one = new Solid(),
    rows = [4, 3, 1][detail],
    sides = [12, 9, 7][detail];
  turn(
    {
      steps: Array.from({ length: rows + 1 }, (_, k) => ({
        r: R * (0.8 + 0.2 * Math.sin((k / rows) * 1.57)),
        y: (H * k) / rows,
        edge: 0,
        tag: "" + k,
      })),
      sides,
      rib: 0,
      wobble: 0.01,
      face: (n, p, luck, tag) => {
        const j = Math.floor((Math.atan2(p.z, p.x) / (Math.PI * 2) + 1) * sides);
        return blend((j + +tag) % 2 ? a : b, ink("#fff4d8"), smooth(0, 1, n.y) * 0.2).multiplyScalar(
          0.95 + luck * 0.1,
        );
      },
      edge: () => b,
      open: (p) => 0.7 + 0.3 * smooth(0, H * 0.5, p.y),
      stuff: "plaster",
      round: 0.5,
      seed: o.seed,
      detail,
    },
    one,
  );
  donut(one, place([0, H, 0]), {
    R: R * 0.98,
    r: R * 0.09,
    bits: sides,
    around: [4, 3, 3][detail],
    ink: (_a, n) => blend(a, b, smooth(-0.4, 0.8, n.y)),
  });
  l.solid.add(one, place(at, o.seed));
  fill(l, o.load ?? "none", vec(at[0], at[1] + H * 0.98, at[2]), R * 0.9, o.seed, detail);
};
/** 小木箱，敞着口。size 是长、高、宽。m 是箱底中心 */
export const crateBox = (
  l: Lump,
  m: T.Matrix4,
  size: V3,
  o: { load?: Load; wood?: string; seed: number; detail: Detail; /** 钉着盖子，能踩上去 */ lid?: boolean },
) => {
  const [L, H, W] = size,
    { detail } = o,
    c = woodInk(o.wood ?? "#c9986b"),
    one = lump(),
    t = Math.min(L, W) * 0.07,
    rows = detail === 2 ? 1 : 2;
  let n = o.seed * 10;
  /* 只有凑近看的大板子削棱 */
  const wood = (s: V3, q: T.Matrix4, small = false) =>
    board(
      { size: s, seed: ++n, bevel: 0.003, colours: c, detail: small || detail ? 2 : 0, wonky: 0.6 },
      q,
      one.solid,
    );
  for (let k = 0; k < rows; k++) {
    const h = (H / rows) * 0.88,
      y = (H / rows) * (k + 0.5);
    for (const s of [1, -1]) {
      wood([h, L, t], place([0, y, s * (W / 2 - t / 2)], 0, 1, 0, Math.PI / 2));
      wood(
        [h, W - t * 2, t],
        place([s * (L / 2 - t / 2), y, 0], Math.PI / 2, 1).multiply(place([0, 0, 0], 0, 1, 0, Math.PI / 2)),
        true,
      );
    }
  }
  if (detail < 2)
    for (const x of [1, -1])
      for (const z of [1, -1])
        wood(
          [t * 1.7, H * 1.04, t * 1.7],
          place([x * (L / 2 - t * 1.6), H * 0.52, z * (W / 2 - t * 1.6)]),
          true,
        );
  if (o.lid)
    for (let k = 0; k < (detail === 2 ? 1 : 3); k++) {
      const w = (W * 1.04) / (detail === 2 ? 1 : 3);
      wood(
        [w * 0.95, L * 1.03, t * 1.1],
        place([0, H * 1.04, -W * 0.52 + w * (k + 0.5)], 0, 1, Math.PI / 2, Math.PI / 2),
      );
    }
  else fill(one, o.load ?? "none", vec(0, H * 0.96, 0), Math.min(L, W) * 0.47, o.seed, detail, true);
  l.solid.add(one.solid, m);
  l.leafy.add(one.leafy, m);
};
/** 小圆木桶（装酒、装水的），立着 */
export const keg = (into: Solid, m: T.Matrix4, R: number, wood: string, seed: number, detail: Detail) => {
  const c = woodInk(wood),
    look = woodLook(c, 0.003, seed),
    H = R * 2.5,
    one = new Solid(),
    fat = (t: number) => R * (0.8 + 0.2 * Math.sin(Math.PI * t));
  turn(
    {
      steps: [
        { r: fat(0) * 0.96, y: 0 },
        { r: fat(0.25), y: H * 0.25, edge: 0 },
        { r: fat(0.5), y: H * 0.5, edge: 0 },
        { r: fat(0.75), y: H * 0.75, edge: 0 },
        { r: fat(1), y: H },
        { r: fat(1) * 0.86, y: H, rib: 0 },
        { r: fat(1) * 0.84, y: H * 0.965, rib: 0, edge: 0 },
        { r: 0.0005, y: H * 0.965, rib: 0, edge: 0 },
      ],
      sides: [11, 9, 7][detail],
      rib: 0.0022,
      wobble: 0.01,
      stave: true,
      face: (n, p, luck) => look.face(n, p, luck).multiplyScalar(0.92 + luck * 0.16),
      edge: look.edge,
      open: (p) => 0.7 + 0.3 * smooth(0, H * 0.3, p.y),
      stuff: "wood",
      round: 0.4,
      seed,
      detail: detail ? 2 : 0,
    },
    one,
  );
  for (const t of [[0.16, 0.5, 0.84], [0.25, 0.75], [0.5]][detail])
    donut(one, place([0, H * t, 0]), {
      R: fat(t) * 1.0,
      r: R * 0.05,
      bits: [11, 9, 7][detail],
      around: 3,
      flat: 1.7,
      ink: (_a, n) => blend(ink(METAL.shade), ink(METAL.edge), smooth(-0.6, 1, n.y) * 0.75),
    });
  into.add(one, m);
};

/* ---------- 活物、布 ---------- */
/** 一只小鸟，头朝 +x，脚在原点。coat 背，chest 胸 */
export const bird = (
  into: Solid,
  m: T.Matrix4,
  long: number,
  o: { coat: string; chest: string; beak?: string; detail: Detail; /** 低头喝水、啄食 */ dip?: number },
) => {
  const { detail } = o,
    coat = ink(o.coat),
    chest = ink(o.chest),
    pale = blend(coat, ink("#fff2dc"), 0.24),
    wing = blend(coat, ink("#3f3a55"), 0.24),
    dark = blend(coat, ink("#3f3a55"), 0.5),
    L = long,
    one = new Solid(),
    up = 0.42,
    dip = (o.dip ?? 0) * 0.95,
    /* 从尾巴根到嘴根一整条，头和身子连着长，没有接缝：前后、高低、半径，都按身长算 */
    SPINE: V3[] = [
      [-0.35, 0.005, 0.03],
      [-0.27, 0, 0.105],
      [-0.14, -0.012, 0.172],
      [0.0, -0.005, 0.2],
      [0.12, 0.045, 0.188],
      [0.2, 0.125, 0.152],
      [0.255, 0.21, 0.143],
      [0.315, 0.255, 0.128],
      [0.375, 0.258, 0.07],
      [0.398, 0.25, 0.028],
    ],
    curve = new T.CatmullRomCurve3(
      SPINE.map(([x, y]) => {
        /* 低头：脖子往前弯 */
        const k = smooth(0.02, 0.24, x) * dip,
          [dx, dy] = [x - 0.08, y];
        return vec(0.08 + dx * Math.cos(k) + dy * Math.sin(k), dy * Math.cos(k) - dx * Math.sin(k), 0);
      }),
    ),
    fat = (t: number) => {
      const k = Math.min(SPINE.length - 1.001, t * (SPINE.length - 1)),
        a = Math.floor(k);
      return SPINE[a][2] + (SPINE[a + 1][2] - SPINE[a][2]) * (k - a);
    },
    rows = [11, 7, 4][detail],
    around = [9, 7, 5][detail],
    at = (t: number, a: number, off = 0) => {
      const c = curve.getPoint(t),
        d = curve.getTangent(t),
        r = fat(t) + off;
      return vec(
        (c.x - d.y * Math.cos(a) * r) * L,
        (up + c.y + d.x * Math.cos(a) * r) * L,
        Math.sin(a) * r * 0.94 * L,
      );
    },
    put = (q: T.Vector3, n: T.Vector3, c: T.Color) =>
      one.put({ p: [q.x, q.y, q.z], n: [n.x, n.y, n.z], ink: c, skin: [q.x, q.y] }, "plaster", 6),
    skin = Array.from({ length: rows + 1 }, (_, i) =>
      Array.from({ length: around + 1 }, (_, j) => {
        const t = i / rows,
          a = (j / around) * Math.PI * 2,
          q = at(t, a),
          n = at(t, a, 0.1).sub(q).normalize();
        /* 肚子到下巴是浅的，头顶、背是深的，中间化开 */
        return put(
          q,
          n,
          blend(
            blend(coat, pale, smooth(0.35, 1, n.y)),
            chest,
            smooth(-0.02, -0.42, Math.cos(a) - 0.34 * smooth(0.35, 0.62, t) + 0.3 * smooth(0.72, 0.9, t)),
          ),
        );
      }),
    );
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < around; j++) one.quad(skin[i][j], skin[i][j + 1], skin[i + 1][j + 1], skin[i + 1][j]);
  /* 嘴：上下扁的小尖锥，尖儿往下勾一点 */
  const b = ink(o.beak ?? "#e9a24e"),
    way = curve.getTangent(1),
    root = curve
      .getPoint(1)
      .multiplyScalar(L)
      .add(vec(0, up * L, 0)),
    nib = root
      .clone()
      .addScaledVector(way, L * 0.125)
      .add(vec(0, -L * 0.022, 0)),
    lip = [0, 1, 2, 3, 4].map((k) => {
      const a = (k / 5) * Math.PI * 2;
      return root
        .clone()
        .addScaledVector(way, -L * 0.03)
        .add(vec(0, Math.cos(a) * L * 0.045, Math.sin(a) * L * 0.042));
    });
  lip.forEach((q, k) => {
    const e = lip[(k + 1) % 5],
      n = e.clone().sub(q).cross(nib.clone().sub(q)).normalize(),
      c = blend(b, ink("#8a5a3a"), k === 2 || k === 1 ? 0.3 : 0);
    one.tri(put(q, n, c), put(e, n, c), put(nib, n, c));
  });
  /* 翅膀：贴着身子的一片弧面，前头圆，后头收成尖，盖过尾巴根。羽毛分两截颜色 */
  const steps = [6, 4, 2][detail];
  for (const s of [1, -1]) {
    let last: T.Vector3[] = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps,
        x = 0.17 - 0.66 * t,
        high = 0.125 * Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.84)) ** 0.62,
        mid = 0.045 - 0.075 * t,
        wide = 0.2 * Math.sqrt(Math.max(0.02, 1 - (Math.abs(x + 0.02) / 0.48) ** 2)) + 0.016,
        now = [
          vec(x * L, (up + mid + high) * L, s * wide * 0.8 * L),
          vec((x - 0.012) * L, (up + mid) * L, s * wide * L),
          vec((x - 0.035) * L, (up + mid - high) * L, s * wide * 0.93 * L),
        ];
      if (i)
        for (const k of [0, 1]) {
          const q = [last[k], last[k + 1], now[k + 1], now[k]],
            n = q[1].clone().sub(q[0]).cross(q[3].clone().sub(q[0])).normalize();
          if (n.z * s < 0) n.negate();
          /* 前半截是覆羽，浅一点；后半截的飞羽深，底边一道更深 */
          const c = t > 0.62 ? (k ? dark : wing) : k ? blend(wing, dark, 0.3) : blend(wing, pale, 0.35),
            soft = n
              .clone()
              .add(vec(0, k ? 0.28 : 0.3, 0))
              .normalize(),
            ids = q.map((e) => put(e, soft, c)),
            back = q.map((e) => put(e, soft.clone().negate(), dark));
          if (s < 0) {
            one.quad(ids[0], ids[1], ids[2], ids[3]);
            one.quad(back[3], back[2], back[1], back[0]);
          } else {
            one.quad(ids[3], ids[2], ids[1], ids[0]);
            one.quad(back[0], back[1], back[2], back[3]);
          }
        }
      last = now;
    }
  }
  /* 尾巴：底下一把深的，上面压一片窄的 */
  for (const [w, far, y, c] of [
    [0.1, 0.68, -0.035, dark],
    [0.055, 0.63, -0.012, wing],
  ] as const) {
    if (detail === 2 && w < 0.1) continue;
    fin(
      one,
      undefined,
      [
        vec(-0.27 * L, (up + 0.03) * L, w * 0.55 * L),
        vec(-0.27 * L, (up + 0.03) * L, -w * 0.55 * L),
        vec(-far * L, (up + y) * L, -w * L),
        vec(-(far - 0.03) * L, (up + y + 0.004) * L, 0),
        vec(-far * L, (up + y) * L, w * L),
      ],
      c,
      dark,
    );
  }
  if (detail < 2)
    for (const s of [1, -1]) {
      const claw = o.beak ?? "#c98f58",
        heel = vec(0.03 * L, L * 0.014, s * L * 0.075);
      cord(one, [vec(0.0, (up - 0.15) * L, s * L * 0.07), heel], {
        r: L * 0.016,
        colour: claw,
        detail: 2,
        plain: true,
      });
      if (!detail) {
        for (const q of [-0.55, 0, 0.55])
          cord(
            one,
            [heel, heel.clone().add(vec(Math.cos(q) * L * 0.085, -L * 0.006, Math.sin(q) * L * 0.085))],
            {
              r: L * 0.013,
              colour: claw,
              plain: true,
              detail: 2,
            },
          );
        /* 眼睛：一颗小黑珠 */
        const e = at(0.8, s * 1.12, -0.006),
          n = at(0.8, s * 1.12, 0.1)
            .sub(e)
            .normalize();
        body(one, place([e.x, e.y, e.z], Math.atan2(-n.z, n.x)), {
          long: L * 0.036,
          rows: 3,
          around: 6,
          line: (t) => [
            L * 0.023 * Math.sin(Math.PI * t) ** 0.5,
            L * 0.023 * Math.sin(Math.PI * t) ** 0.5,
            0,
          ],
          ink: (nn) => blend(ink("#3d3640"), ink("#8f8a98"), smooth(0.55, 1, nn.y)),
        });
      }
    }
  into.add(one, m);
};
export const CROW = { coat: "#4d5468", chest: "#5b6277", beak: "#8d8478" },
  SPARROW = { coat: "#b08a66", chest: "#f4e2c6" },
  BLUEBIRD = { coat: "#7ea3bf", chest: "#f0b98d" };
/** 两头之间拉一串小三角旗。会飘 */
export const bunting = (
  l: Lump,
  a: T.Vector3,
  b: T.Vector3,
  o: { sag: number; flags: number; size: number; inks: string[]; detail: Detail; seed: number },
) => {
  const at = (t: number) =>
      a
        .clone()
        .lerp(b, t)
        .add(vec(0, -o.sag * 4 * t * (1 - t), 0)),
    along = b.clone().sub(a).setY(0).normalize(),
    face = along
      .clone()
      .cross(vec(0, 1, 0))
      .negate();
  cord(l.solid, [0, 0.25, 0.5, 0.75, 1].map(at), {
    r: 0.006,
    detail: o.detail,
    rows: o.detail === 2 ? 3 : 8,
  });
  for (let k = 0; k < o.flags; k++) {
    const t = (k + 0.5) / o.flags,
      w = o.size * 0.42,
      p0 = at(t).addScaledVector(along, -w),
      p1 = at(t).addScaledVector(along, w),
      c = ink(o.inks[k % o.inks.length]),
      pale = blend(c, ink("#fff4de"), 0.25);
    flutter(
      l.leafy,
      (u, v) =>
        p0
          .clone()
          .lerp(p1, 0.5 + (u - 0.5) * (1 - v * 0.96))
          .add(vec(0, -v * o.size - 0.004, 0))
          .addScaledVector(face, 0.012 * v),
      {
        nu: 1,
        nv: o.detail === 2 ? 1 : 2,
        colour: (_: number, v: number) => blend(pale, c, v),
        sway: 1.4,
        luck: dice(o.seed + k)(),
        face,
      },
    );
  }
};
/** 鼓鼓的方垫子、枕头，平放着。size 是长、厚、宽；两头窄的边滚一道边 */
export const cushion = (
  into: Solid,
  m: T.Matrix4,
  size: V3,
  colour: string,
  detail: Detail,
  piping?: string,
) => {
  const c = ink(colour),
    pale = blend(c, ink("#fff6e4"), 0.3),
    dim = blend(c, ink("#7a5868"), 0.25),
    [L, H, W] = size,
    n = [6, 4, 2][detail],
    one = new Solid(),
    /* 四个角尖尖的，四条边往里收一点 */
    at = (u: number, v: number, s: number) => {
      const x = u * 2 - 1,
        z = v * 2 - 1,
        k = (1 - x ** 4) ** 0.5 * (1 - z ** 4) ** 0.5;
      return vec(
        (x * L * (1 - 0.07 * (1 - z * z))) / 2,
        (s * H * k) / 2,
        (z * W * (1 - 0.07 * (1 - x * x))) / 2,
      );
    };
  for (const s of [1, -1]) {
    const ids = Array.from({ length: n + 1 }, (_, i) =>
      Array.from({ length: n + 1 }, (_, j) => {
        const [u, v] = [0.5 - 0.5 * Math.cos((i / n) * Math.PI), 0.5 - 0.5 * Math.cos((j / n) * Math.PI)],
          e = 0.03,
          p = at(u, v, s),
          N = at(u, Math.min(1, v + e), s)
            .sub(at(u, Math.max(0, v - e), s))
            .cross(at(Math.min(1, u + e), v, s).sub(at(Math.max(0, u - e), v, s)));
        if (N.lengthSq() < 1e-14) N.set(0, 1, 0);
        N.normalize();
        if (N.y * s < 0) N.negate();
        return one.put(
          {
            p: [p.x, p.y, p.z],
            n: [N.x, N.y, N.z],
            ink: s > 0 ? blend(c, pale, smooth(0.4, 1, N.y)) : dim,
            skin: [p.x, p.z],
          },
          "plaster",
          4,
        );
      }),
    );
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++)
        if (s > 0) one.quad(ids[i][j], ids[i][j + 1], ids[i + 1][j + 1], ids[i + 1][j]);
        else one.quad(ids[i][j], ids[i + 1][j], ids[i + 1][j + 1], ids[i][j + 1]);
  }
  if (detail < 2 && piping) {
    const rim = Array.from({ length: 17 }, (_, i) => {
      const q = (i / 16) * 4,
        k = Math.floor(q) % 4,
        t = q - Math.floor(q);
      return at(
        ...([
          [t, 0],
          [1, t],
          [1 - t, 1],
          [0, 1 - t],
        ][k] as [number, number]),
        1,
      ).setY(0);
    });
    for (let i = 0; i < 16; i++) cord(one, [rim[i], rim[i + 1]], { r: H * 0.06, colour: piping, detail: 2 });
  }
  into.add(one, m);
};
/** 落在上头的一片叶子。m 把它放平在哪 */
export const fallen = (into: Solid, m: T.Matrix4, long: number, colour: string) => {
  const c = ink(colour),
    pale = blend(c, ink("#fff0b8"), 0.35),
    half = (s: 1 | -1) => {
      const rim = [
        vec(-long * 0.5, 0.004, 0),
        vec(-long * 0.12, 0.012 + long * 0.05, s * long * 0.3),
        vec(long * 0.22, 0.01 + long * 0.04, s * long * 0.24),
        vec(long * 0.5, 0.012, 0),
      ];
      fin(into, m, s > 0 ? rim : rim.reverse(), s > 0 ? pale : c);
    };
  half(1);
  half(-1);
};
export const LEAVES = ["#e2a34c", "#d57f4f", "#b9b45c"];

/** 新旧：好几样都有，说法一样 */
export const ageKnob = (r = ["new", "new", "worn", "old"]): Knob =>
  choice(
    "age",
    "新旧",
    "new",
    [
      ["new", "新的"],
      ["worn", "用旧了"],
      ["old", "上了年头"],
    ],
    r,
  );
/** 一捆方干草：两道绳子勒着，毛毛的草秆支出来。坐在原点上，size 是长、高、宽 */
export const bale = (into: Solid, m: T.Matrix4, size: V3, seed: number, detail: Detail) => {
  const [L, H, W] = size,
    r = dice(seed * 9 + 1),
    base = ink("#e3cb8a"),
    pale = ink("#f8ebc0"),
    deep = ink("#bd9550"),
    one = new Solid(),
    /* 压得实实的一块，四条棱是软的，被绳子勒进去一点 */
    cols = detail === 2 ? 1 : 6,
    ring = (x: number) => {
      const t = Math.abs(x) / (L / 2),
        tight =
          1 - 0.045 * Math.exp(-(((Math.abs(x) - L * 0.24) / (L * 0.06)) ** 2)) - 0.05 * smooth(0.9, 1, t);
      return corral(W * tight, H * tight, H * 0.16, 0, detail === 2 ? 1 : 2).map((p) =>
        vec(x, H / 2 + p.z, p.x),
      );
    },
    look = (n: T.Vector3, luck: number) =>
      blend(blend(base, pale, smooth(0, 1, n.y) * 0.55 + luck * 0.1), deep, smooth(0, -0.9, n.y) * 0.45),
    stops = Array.from({ length: cols + 1 }, (_, k) => (k / cols - 0.5) * L);
  loft(one, stops.map(ring), { stuff: "plaster", ink: (_p, n) => look(n, 0), seed });
  for (const s of [1, -1]) {
    /* 两头：一根根草的断口 */
    const rim = ring((s * L) / 2),
      put = (p: T.Vector3, c: T.Color) =>
        one.put({ p: [p.x, p.y, p.z], n: [s, 0.1, 0], ink: c, skin: [p.z, p.y] }, "plaster", 7),
      hub = put(vec((s * L) / 2 + s * 0.006, H / 2, 0), blend(base, pale, 0.3)),
      ids = rim.map((p) => put(p, blend(base, deep, 0.25)));
    ids.forEach((a, j) => {
      const b = ids[(j + 1) % ids.length];
      if (s > 0) one.tri(hub, a, b);
      else one.tri(hub, b, a);
    });
  }
  /* 面上一道道压扁的草秆，深深浅浅，都顺着长的方向 */
  if (detail < 2)
    for (let k = 0; k < (detail ? 30 : 70); k++) {
      const top = k % 3 === 0,
        s = k % 2 ? 1 : -1,
        long = L * r.of(0.12, 0.3),
        x = r.of(-0.5, 0.5) * (L - long),
        w = H * r.of(0.028, 0.055),
        across = r.of(-0.4, 0.4) * (top ? W : H * 0.96),
        lean = r.of(-0.02, 0.02),
        c = blend(base, r() < 0.55 ? pale : deep, r.of(0.5, 0.95)),
        at = (a: number, b: number) =>
          top
            ? vec(x + a * long, H * 1.0 + 0.0015, across + b * w + a * lean)
            : vec(x + a * long, H / 2 + across + b * w + a * lean, s * (W / 2 + 0.0015)),
        q = [at(-0.5, 0), at(0.5, -0.6), at(0.5, 0.6), at(-0.5, 1)],
        n: V3 = top ? [0, 1, 0] : [0, 0.12, s],
        ids = q.map((p) =>
          one.put({ p: [p.x, p.y, p.z], n, ink: c, skin: [p.x, p.y], edge: 1 }, "plaster", 5),
        );
      if (!top && s > 0) one.quad(ids[0], ids[1], ids[2], ids[3]);
      else one.quad(ids[3], ids[2], ids[1], ids[0]);
    }
  if (detail < 2) {
    for (const x of [-L * 0.24, L * 0.24])
      cord(
        one,
        [
          vec(x, 0.004, W * 0.525),
          vec(x, H * 1.012, W * 0.525),
          vec(x, H * 1.012, -W * 0.525),
          vec(x, 0.004, -W * 0.525),
        ],
        { r: 0.0075, detail, colour: "#b3825a", rows: 14 },
      );
    /* 支出来的草秆 */
    for (let k = 0; k < (detail ? 10 : 26); k++) {
      const s = r() < 0.5 ? 1 : -1,
        end = r() < 0.4,
        p = end
          ? vec(s * L * 0.5, r.of(0.15, 0.95) * H, r.of(-0.45, 0.45) * W)
          : vec(r.of(-0.48, 0.48) * L, H * r.of(0.3, 1.02), s * W * 0.5),
        d = end ? vec(s, r.of(-0.4, 0.6), r.of(-0.6, 0.6)) : vec(r.of(-0.9, 0.9), r.of(-0.3, 0.7), s);
      cord(one, [p, p.clone().addScaledVector(d.normalize(), r.of(0.035, 0.075))], {
        r: 0.0042,
        colour: k % 3 ? "#f1dda0" : "#cfa65c",
        plain: true,
        detail: 2,
      });
    }
  }
  into.add(one, m);
};

/** 洒水壶：圆肚子，斜伸出去的壶嘴，头上一个莲蓬，顶上一道提手。嘴朝 +x */
export const can = (into: Solid, m: T.Matrix4, R: number, colour: string, seed: number, detail: Detail) => {
  const c = ink(colour),
    lit = blend(c, ink("#fbfff4"), 0.4),
    dim = blend(c, ink("#4f5670"), 0.3),
    one = new Solid(),
    H = R * 1.7,
    tone = (n: T.Vector3) =>
      blend(blend(c, lit, smooth(-0.1, 1, n.y) * 0.8), dim, smooth(0.1, -0.9, n.y) * 0.6),
    pipe = (path: T.Vector3[], r0: number, r1: number) =>
      limb(
        {
          path,
          radius: (t) => r0 + (r1 - r0) * t,
          around: detail === 2 ? 4 : 7,
          rows: detail === 2 ? 3 : 7,
          colours: { base: colour, light: "#" + lit.getHexString(), shade: "#" + dim.getHexString() },
          stuff: "plaster",
          seed,
        },
        one,
      );
  turn(
    {
      steps: [
        { r: R * 0.96, y: 0 },
        { r: R, y: H * 0.08 },
        { r: R * 0.98, y: H * 0.72 },
        { r: R * 0.6, y: H },
        { r: R * 0.5, y: H, edge: 0 },
        { r: 0.001, y: H * 0.86, edge: 0 },
      ],
      sides: detail === 2 ? 7 : 14,
      rib: 0,
      wobble: 0.006,
      face: tone,
      edge: () => lit,
      stuff: "plaster",
      round: 0.9,
      seed,
      detail,
    },
    one,
  );
  pipe([vec(R * 0.9, H * 0.22, 0), vec(R * 1.6, H * 0.6, 0), vec(R * 2.25, H * 1.12, 0)], R * 0.2, R * 0.12);
  const rose = new Solid();
  turn(
    {
      steps: [
        { r: R * 0.12, y: 0 },
        { r: R * 0.38, y: R * 0.26 },
        { r: R * 0.36, y: R * 0.32 },
        { r: 0.001, y: R * 0.36, edge: 0 },
      ],
      sides: detail === 2 ? 6 : 10,
      rib: 0,
      face: tone,
      edge: () => lit,
      stuff: "plaster",
      round: 0.8,
      seed,
      detail,
    },
    rose,
  );
  one.add(rose, place([R * 2.2, H * 1.08, 0], 0, 1, 0, -0.62));
  if (detail < 2) {
    pipe(
      [
        vec(-R * 0.55, H * 0.94, 0),
        vec(-R * 0.2, H * 1.42, 0),
        vec(R * 0.5, H * 1.3, 0),
        vec(R * 0.56, H * 0.96, 0),
      ],
      R * 0.075,
      R * 0.075,
    );
    pipe(
      [
        vec(-R * 0.95, H * 0.2, 0),
        vec(-R * 1.55, H * 0.42, 0),
        vec(-R * 1.35, H * 0.85, 0),
        vec(-R * 0.6, H * 0.94, 0),
      ],
      R * 0.075,
      R * 0.075,
    );
  }
  into.add(one, m);
};
