import * as T from "three";
import { blend, dice, ink, lump, place, smooth, type Lump, type Solid } from "../../engine/kit/clay";
import { limb, type WoodInk } from "../../engine/kit/limb";
import type { StoneInk } from "../../engine/kit/stone";
import { drain } from "../../engine/motion/slices";
import {
  type Block,
  type Detail,
  type Foot,
  type Knob,
  type Lamp,
  type Put,
  type Values,
} from "../../engine/things/types";
import { chimney, lantern } from "./bits";
import { backing, coarser, face, liftOf, plinthed, type Hole, type Wall } from "./clad";
import { GLASS, LOOKS, LOWER } from "./common";
import { gabled, ropeInk, type Cover } from "./cover";
import { glaze, holeOf, type Fit, type Pane } from "./fit";
import { PLAIN, type GlassLook } from "./glass";
import type { Hem } from "./hem";
import { climb, leanBlocks, leanFeet, leanOn, type Lean } from "./lean";
import { bakeTiles } from "./rampart";
import { deck, gable, tileOver, type Skin } from "./roof";
import { flat, slab, timber, vec, wooden, type Wrap, type XY } from "./slab";
import { flutter } from "../scenes/cloth";
import { cord } from "../scenes/common";
import { awning } from "./stall";
import { thatching } from "./thatch";
import { turfing } from "./turf";
import { block, courses, mortar } from "./wall";

/**
 * 房子身上添的东西：门口的棚、侧屋、屋顶小窗、贴着侧墙的大烟囱、门口的灯、爬墙的藤、补过的墙。
 * 每座房子自己说添在哪，种子决定添哪几样，所以同一种房子摆一排，剪影就不一样。
 */
export type HoodKind = "none" | "board" | "gable" | "cloth";
export type AnnexKind = "none" | "shed" | "room";
export type IvyKind = "none" | "green" | "rose";
export type ExtraSpec = {
  hood?: HoodKind[];
  annex?: AnnexKind[];
  ivy?: IvyKind[];
  /** 有几成是有的 */ lantern?: number;
  mend?: number;
  dormer?: number;
  /** 烟囱贴着侧墙、从地上砌起来 */ hearth?: number;
  /** 屋旁拉一根绳子晾衣服 */ wash?: number;
};
const picked = (
  name: string,
  key: string,
  all: [string, string][],
  roam: string[],
  zone: Knob["zone"],
): Knob => ({
  t: "sel",
  key,
  name,
  zone,
  at: "none",
  /* 装不下的那几种不列出来 */
  options: all.filter(([k]) => k === "none" || roam.includes(k)),
  roam,
});
const often = (name: string, key: string, roam: number, zone: Knob["zone"]): Knob => ({
  t: "tog",
  key,
  name,
  zone,
  at: false,
  roam,
});
/** 房子平常那副一样都不添，换种子才添 */
export const extraKnobs = (o: ExtraSpec): Knob[] => [
  ...(o.hood
    ? [
        picked(
          "门口的棚",
          "hood",
          [
            ["none", "没有"],
            ["board", "木板棚"],
            ["gable", "小门廊"],
            ["cloth", "布篷"],
          ],
          o.hood,
          "open",
        ),
      ]
    : []),
  ...(o.annex
    ? [
        picked(
          "侧屋",
          "annex",
          [
            ["none", "没有"],
            ["shed", "柴棚"],
            ["room", "小侧屋"],
          ],
          o.annex,
          "whole",
        ),
      ]
    : []),
  ...(o.ivy
    ? [
        picked(
          "爬墙的藤",
          "ivy",
          [
            ["none", "没有"],
            ["green", "绿藤"],
            ["rose", "蔷薇"],
          ],
          o.ivy,
          "flower",
        ),
      ]
    : []),
  ...(o.dormer ? [often("屋顶小窗", "dormer", o.dormer, "roof")] : []),
  ...(o.hearth ? [often("烟囱靠侧墙", "hearth", o.hearth, "roof")] : []),
  ...(o.lantern ? [often("门口的灯", "porch-lamp", o.lantern, "lamp")] : []),
  ...(o.mend ? [often("补过的墙", "mend", o.mend, "wall")] : []),
  ...(o.wash ? [often("屋旁晾着衣服", "wash", o.wash, "whole")] : []),
];
export const chosen = <K extends string>(v: Values, key: string) =>
  ((v[key] as K | undefined) ?? "none") as K;

/* ---------- 小屋顶 ---------- */
/** 同一种料铺小屋顶：瓦小一号，草薄一点 */
export const lesser = (c: Cover, unit = 0.16): Cover => {
  /* 巴掌大的草顶只剩一团草卷：换成草色的小木瓦 */
  if (c.kind === "straw")
    return lesser(
      {
        ...c,
        kind: "shake",
        form: "shake",
        size: Math.round(c.unit * 0.62 * 200) / 200,
        colour: "#" + blend(ink(c.colour), ink("#a9805f"), 0.45).getHexString(),
        rise: 0,
      },
      unit,
    );
  const k = unit / c.unit;
  return {
    ...c,
    size: c.form ? Math.round(c.size * k * 200) / 200 : c.size,
    unit,
    thick: Math.min(c.thick, 0.075),
    tall: c.tall * 0.55,
    bloom: c.bloom * 0.7,
    sparse: 1.35,
    rise: c.form ? 0 : c.rise * 0.6,
  };
};
/** 一顶双坡小屋顶，瓦直接烧进网格里。屋脊沿着 z，m 是摆到哪 */
export const cap = (
  l: Lump,
  cover: Cover,
  o: {
    wide: number;
    front: number;
    back: number;
    /** 檐口（墙顶）多高 */ y: number;
    pitch: number;
    over?: number;
    unit?: number;
    wood: WoodInk;
    seed: number;
    detail: Detail;
    m?: T.Matrix4;
    /** 前面那头的檐板，默认有 */ barge?: boolean;
    flare?: number;
  },
) => {
  const c = lesser(cover, o.unit),
    one = lump(),
    roof = gabled(c, {
      g: {
        half: o.wide / 2,
        eave: o.y + 0.022 / Math.cos(o.pitch),
        front: o.front,
        back: o.back,
        over: o.over ?? 0.055,
        pitch: o.pitch,
        flare: o.flare ?? 0.1,
        sag: 0,
      },
      seed: o.seed,
      base: 0,
      board: 0.02,
      wood: o.wood,
      nu: [2, 1, 1],
      nt: [3, 2, 2],
    });
  drain(roof.body(one, o.detail));
  /* 檐板只要前面那一对：后面没在墙里、大坡里 */
  if (o.barge !== false && o.detail < 2)
    one.solid.as("roof", () => {
      for (const [k, skin] of [roof.right, roof.left].entries())
        timber(
          one.solid,
          [0.02, 0.5, 0.985].map((t) => {
            const p = skin.at(k ? 0.98 : 0.02, t);
            return vec(p.x, p.y - 0.036, o.front - 0.008);
          }),
          { wide: 0.028, tall: 0.046, colours: o.wood, seed: o.seed + 7 + k },
        );
    });
  if (c.form)
    one.solid.as("roof", () =>
      bakeTiles(
        one.solid,
        roof.puts,
        { size: c.size, colour: c.colour, cool: c.cool, form: c.form },
        o.pitch,
        o.detail === 2 ? 2 : 1,
      ),
    );
  l.solid.add(one.solid, o.m);
  l.leafy.add(one.leafy, o.m);
  return roof.ridge + c.rise;
};

/* ---------- 门口的棚 ---------- */
export type Hood = {
  kind: HoodKind;
  /** 门正中，墙面在哪 */ x: number;
  z: number;
  /** 多宽，下沿多高 */ wide: number;
  y: number;
  /** 伸出多远 */ out?: number;
};
const reachOf = (o: Hood) => o.out ?? { none: 0, board: 0.26, gable: 0.36, cloth: 0.32 }[o.kind];
export const hoodFeet = (o: Hood): Foot[] =>
  o.kind === "gable"
    ? [-1, 1].map((s) => ({
        x: o.x + s * (o.wide / 2 - 0.035),
        z: o.z + reachOf(o) - 0.05,
        rx: 0.055,
        rz: 0.055,
        bare: 0.05,
        lush: LOWER,
        dark: 0.3,
      }))
    : [];
export const hoodBlocks = (o: Hood): Block[] =>
  o.kind === "gable"
    ? [-1, 1].map((s) => ({
        t: "post",
        x: o.x + s * (o.wide / 2 - 0.035),
        z: o.z + reachOf(o) - 0.05,
        r: 0.04,
        top: o.y,
      }))
    : [];
export const hood = (
  l: Lump,
  o: Hood & { cover: Cover; wood: WoodInk; stone: StoneInk; cloth: string; seed: number; detail: Detail },
) => {
  if (o.kind === "none") return;
  const { x, z, y, wide: w, wood, detail, seed } = o,
    into = l.solid,
    far = detail === 2,
    out = reachOf(o),
    bevel = far ? 0 : undefined,
    /* 从墙上斜着撑出来的一根 */
    strut = (s: number, low: number, reach: number, high: number) =>
      timber(into, [vec(x + s, y - low, z - 0.01), vec(x + s, y + high, z + reach)], {
        wide: 0.036,
        tall: 0.042,
        colours: wood,
        seed: seed + (s > 0 ? 4 : 5),
        bevel,
      });
  into.as("open", () => {
    if (o.kind === "board") {
      const n = far ? 1 : Math.max(3, Math.round(w / 0.11)),
        r = dice(seed * 5 + 2);
      for (let i = 0; i < n; i++) {
        const q = x - w / 2 + (w * (i + 0.5)) / n,
          long = far ? 0 : r.of(-0.012, 0.014);
        timber(into, [vec(q, y + 0.12, z - 0.02), vec(q, y, z + out + long)], {
          wide: w / n - (far ? 0 : 0.005),
          tall: 0.024,
          bevel: far ? 0 : 0.005,
          colours: wood,
          seed: seed * 7 + i,
        });
      }
      timber(
        into,
        [vec(x - w / 2 - 0.012, y + 0.142, z + 0.012), vec(x + w / 2 + 0.012, y + 0.142, z + 0.012)],
        {
          wide: 0.04,
          tall: 0.034,
          colours: wood,
          seed: seed + 2,
          bevel,
        },
      );
      for (const s of [-1, 1]) strut(s * (w / 2 - 0.045), 0.17, out * 0.78, 0.012);
    } else if (o.kind === "cloth") {
      const n = 5,
        c = ink(o.cloth),
        cream = ink("#fff0dc"),
        line: XY[] = [
          [z + 0.006, y + 0.15],
          [z + out * 0.5, y + 0.092],
          [z + out, y + 0.02],
        ];
      for (let i = 0; i < n; i++)
        awning(into, {
          line,
          x0: x - w / 2 + (w * i) / n,
          x1: x - w / 2 + (w * (i + 1)) / n,
          colour: i % 2 ? cream : c,
          flap: 0.055,
          first: i === 0,
          last: i === n - 1,
          seed: seed + i,
          detail: far ? 2 : 1,
        });
      timber(
        into,
        [vec(x - w / 2 - 0.01, y + 0.158, z + 0.008), vec(x + w / 2 + 0.01, y + 0.158, z + 0.008)],
        {
          wide: 0.034,
          tall: 0.034,
          colours: wood,
          seed: seed + 2,
          bevel,
        },
      );
      for (const s of [-1, 1]) strut(s * (w / 2 - 0.02), 0.1, out * 0.92, 0.008);
    }
  });
  if (o.kind !== "gable") return;
  const front = z + out - 0.05;
  into.as("trim", () => {
    for (const s of [-1, 1]) {
      const px = x + s * (w / 2 - 0.035);
      timber(into, [vec(px, 0.02, front), vec(px, y + 0.01, front)], {
        wide: 0.056,
        tall: 0.056,
        colours: wood,
        seed: seed + s + 11,
        bevel,
      });
      if (!far) {
        block(into, place([px, 0.0, front], s * 0.1), [0.11, 0.11, 0.11], o.stone, seed + s + 21, {
          detail: 1,
          chop: 0.018,
        });
        /* 柱顶的小斜撑 */
        timber(into, [vec(px, y - 0.12, front), vec(px - s * 0.09, y - 0.005, front)], {
          wide: 0.03,
          tall: 0.034,
          colours: wood,
          seed: seed + s + 31,
        });
      }
      timber(into, [vec(px, y - 0.012, z - 0.02), vec(px, y - 0.012, front + 0.03)], {
        wide: 0.044,
        tall: 0.05,
        colours: wood,
        seed: seed + s + 41,
        bevel,
      });
    }
    timber(into, [vec(x - w / 2 - 0.02, y + 0.004, front), vec(x + w / 2 + 0.02, y + 0.004, front)], {
      wide: 0.05,
      tall: 0.05,
      colours: wood,
      seed: seed + 51,
      bevel,
    });
  });
  cap(l, o.cover, {
    wide: w,
    front: out + 0.04,
    back: -0.03,
    y: y + 0.028,
    pitch: 0.62,
    wood,
    seed: seed + 60,
    detail,
    m: place([x, 0, z]),
  });
};

/* ---------- 门口的灯 ---------- */
export type Glow = { x: number; y: number; z: number };
export const doorLamp = (into: Solid, at: Glow, wood: WoodInk, seed: number, detail: Detail) =>
  into.as("lamp", () =>
    lantern(into, [at.x, at.y, at.z + 0.11], { wood, seed, detail, back: 0.11, s: 0.95 }),
  );
export const doorGlow = (at: Glow): Lamp => ({
  x: at.x,
  y: at.y,
  z: at.z + 0.12,
  r: 0.55,
  colour: "#ffc873",
  power: 0.8,
  body: 0.05,
});

/* ---------- 补过的墙 ---------- */
/** 墙上裂了一块，随手钉几条木板 */
export const mend = (
  into: Solid,
  wrap: Wrap,
  o: { x: number; y: number; wood: WoodInk; seed: number; detail: Detail; lift: number; s?: number },
) => {
  if (o.detail === 2) return;
  const r = dice(o.seed * 11 + 5),
    k = o.s ?? 1;
  into.as("wall", () => {
    for (let i = 0; i < 3; i++) {
      const a = (i === 2 ? 0.7 : 0) + r.of(-0.16, 0.16),
        long = 0.115 * k * r.of(0.86, 1.1),
        h = 0.031 * k,
        cx = o.x + r.of(-0.014, 0.014),
        cy = o.y + (i === 2 ? 0 : (i - 0.5) * 0.088 * k),
        c = Math.cos(a),
        s = Math.sin(a);
      slab(into, wrap, {
        ...wooden(o.wood, r(), 0.3),
        rim: (
          [
            [-long, -h],
            [long, -h],
            [long, h],
            [-long, h],
          ] as XY[]
        ).map(([x, y]) => [cx + x * c - y * s, cy + x * s + y * c]),
        level: true,
        from: o.lift - 0.006 + (i === 2 ? 0.016 : 0),
        thick: 0.022,
        bevel: 0.005,
        seed: o.seed + i,
      });
    }
  });
};

/* ---------- 爬墙的藤 ---------- */
export const ivyOn = (
  l: Lump,
  wrap: Wrap,
  o: {
    kind: IvyKind;
    x: number;
    wide: number;
    tall: number;
    seed: number;
    detail: Detail;
    lift?: number;
    /** 这面墙上的门窗，藤绕开 */ holes?: Hole[];
    edge?: number;
  },
) => {
  if (o.kind === "none") return;
  const out = o.lift ?? 0.02;
  climb(
    l,
    (x, y) => {
      const q = wrap(x, y);
      return { ...q, o: q.o.addScaledVector(q.N, out) };
    },
    {
      x: o.x,
      wide: o.wide,
      tall: o.tall,
      seed: o.seed,
      detail: o.detail,
      bloom: o.kind === "rose" ? ["#f0a3b4", "#f6d9c6", "#e98a86"][o.seed % 3] : undefined,
      edge: o.edge,
      most: 4,
      avoid: (x, y) =>
        !!o.holes?.some((h) => Math.abs(x - h.x) < h.half + 0.05 && y > h.y0 - 0.05 && y < h.y1 + 0.05),
    },
  );
};

/* ---------- 侧屋 ---------- */
export type AnnexSpec = {
  kind: AnnexKind;
  /** 贴在哪一侧：1 是 +x，-1 是 -x */ side: 1 | -1;
  /** 大房子的半宽，和坡面在离屋脊 x 远的地方多高（连瓦） */ half: number;
  slope(x: number): number;
  /** 从大坡上离墙多远接出来。负的是在檐口底下，另搭一片小坡 */ tuck?: number;
  /** 沿着墙从哪到哪，伸出多远 */ z0: number;
  z1: number;
  out: number;
  /** 外墙至少多高 */ low: number;
  skin: Wall;
  cover: Cover;
  fit: Fit;
  stone: StoneInk;
  wood: WoodInk;
  foot: number;
  seed: number;
  /** 瓦在零件表里从第几号开始 */ base?: number;
};
/** 接在侧墙上的一间：大屋顶到了檐口接着往外铺，坡缓一点，底下是一间小屋或者一个柴棚 */
export const annexOf = (o: AnnexSpec) => {
  const { side, half, out, cover, wood, seed } = o,
    zc = (o.z0 + o.z1) / 2,
    long = o.z1 - o.z0,
    X1 = half + out,
    /* 从大坡上哪里接出来：离墙往里一点，正好把原来的檐口盖在下面 */
    x0 = half - (o.tuck ?? 0.12),
    y0 = o.slope(x0) + 0.012,
    want = Math.max(o.low, y0 - (X1 - x0) * Math.tan(0.52)),
    pitch = Math.atan2(Math.max(0.05, y0 - want), X1 - x0),
    eave = y0 - (X1 - x0) * Math.tan(pitch),
    ends = 0.07,
    half2 = gable(
      {
        half: X1 - x0,
        eave,
        front: long / 2 + ends,
        back: -long / 2 - ends,
        over: 0.1,
        pitch,
        flare: 0,
        sag: 0,
      },
      1,
    ),
    skin: Skin = { closed: false, at: (u, t) => half2.at(u, t).add(vec(x0, 0, 0)) },
    m = place([0, 0, zc], side > 0 ? 0 : Math.PI),
    room = o.kind === "room",
    under = (x: number) => half2.y(x - x0) - 0.036,
    at = (x: number, z: number) => ({ x: side * x, z: zc + side * z }),
    /* 三面墙：外面那面、前后两面（从大房子的墙到外角） */
    mid = (half + X1) / 2,
    faces: { wrap: Wrap; x0: number; x1: number; top(x: number): number }[] = room
      ? [
          { wrap: flat([X1, 0, 0], Math.PI / 2), x0: -long / 2, x1: long / 2, top: () => under(X1) },
          ...[1, -1].map((s) => ({
            wrap: flat([mid, 0, (s * long) / 2], s > 0 ? 0 : Math.PI),
            x0: -out / 2,
            x1: out / 2,
            top: (x: number) => under(mid + s * x),
          })),
        ]
      : [],
    y1 = under(X1),
    foot = room && plinthed(o.skin) ? Math.min(o.foot, y1 * 0.45) : 0,
    winY = foot + (y1 - foot) * 0.56,
    size = Math.min(0.17, long * 0.3, (y1 - foot) * 0.42),
    panes: Pane[] = faces
      .slice(0, out > 0.34 ? 3 : 1)
      .filter((_, k) => k !== 2)
      .map((f, k) => ({ on: f.wrap, x: 0, y: winY, kind: o.fit.pane ?? "square", size, seed: seed + k * 3 })),
    logs: Lean[] =
      o.kind === "shed" ? [{ kind: "wood", x: half + 0.02, z: 0, yaw: Math.PI / 2, wide: long * 0.94 }] : [],
    spots = [
      { x: X1 - 0.03, z: long / 2 - 0.03 },
      { x: X1 - 0.03, z: 0.03 - long / 2 },
    ],
    turn = <F extends { x: number; z: number; yaw?: number }>(f: F) => ({
      ...f,
      ...at(f.x, f.z),
      yaw: (f.yaw ?? 0) + (side > 0 ? 0 : Math.PI),
    });
  return {
    parts: (cover.form
      ? tileOver(skin, {
          size: cover.size,
          seed: seed + 71,
          base: o.base ?? LOOKS,
          form: cover.form,
          messy: cover.messy,
        }).map((p) => ({ ...p, m: m.clone().multiply(p.m) }))
      : []) as Put[],
    feet: (room
      ? [
          {
            ...at(mid, 0),
            rx: out / 2,
            rz: long / 2,
            bare: 0.12,
            lush: LOWER,
            dark: 0.45,
            hull: "box" as const,
          },
          {
            ...at(mid + out * 0.12, long * 0.3),
            rx: out * 0.36,
            rz: long * 0.18,
            bare: 0.12,
            lush: LOWER,
            dark: 0.45,
          },
          {
            ...at(mid + out * 0.12, -long * 0.3),
            rx: out * 0.36,
            rz: long * 0.18,
            bare: 0.12,
            lush: LOWER,
            dark: 0.45,
          },
        ]
      : [
          ...spots.map((p) => ({ ...at(p.x, p.z), rx: 0.05, rz: 0.05, bare: 0.05, lush: LOWER, dark: 0.3 })),
          ...leanFeet(logs).map(turn),
        ]) as Foot[],
    blocks: (room
      ? [-0.3, 0, 0.3].map((t) => ({
          t: "post",
          ...at(mid, long * t),
          r: Math.min(out / 2, long * 0.26),
          top: y1,
        }))
      : [
          ...spots.map((p) => ({ t: "post", ...at(p.x, p.z), r: 0.035, top: y1 })),
          ...leanBlocks(logs).map((b) => ({ ...b, ...at(b.x, b.z) })),
        ]) as Block[],
    lamps: panes
      .map((p, k) => {
        const q = p.on(p.x, p.y),
          w = at(q.o.x + q.N.x * 0.07, q.o.z + q.N.z * 0.07);
        return {
          x: w.x,
          y: p.y,
          z: w.z,
          r: 0.45,
          colour: "#ffc873",
          power: 0.9,
          face: Math.atan2(q.N.x, q.N.z) + (side > 0 ? 0 : Math.PI),
          k,
        };
      })
      .map(({ k: _k, ...l }) => l as Lamp),
    hem: (room
      ? [
          {
            line: (
              [
                [half + 0.02, long / 2 + 0.03],
                [X1 + 0.03, long / 2 + 0.03],
                [X1 + 0.03, -long / 2 - 0.03],
                [half + 0.02, -long / 2 - 0.03],
              ] as XY[]
            ).map(([x, z]): XY => {
              const p = at(x, z);
              return [p.x, p.z];
            }),
          },
        ]
      : []) as Hem[],
    /** 大房子墙脚的小草在这一段不长 */ gap: { ...at(half, 0), r: long * 0.5 },
    *body(l: Lump, detail: Detail): Generator<void, void> {
      const one = lump(),
        into = one.solid,
        far = detail === 2,
        bevel = far ? 0 : undefined,
        shade = (y: number) => 0.7 + 0.3 * Math.min(1, Math.max(0, y / 0.2));
      into.zone = "wall";
      for (const [k, f] of faces.entries()) {
        const back = backing(o.skin, y1, detail),
          cols = 3;
        into.cut();
        const row = Array.from({ length: cols + 1 }, (_, i) => {
          const x = f.x0 + ((f.x1 - f.x0) * i) / cols;
          return [-0.15, 0.2, f.top(x)].map((y) => {
            const q = f.wrap(x, y);
            return into.put(
              {
                p: [q.o.x, q.o.y, q.o.z],
                n: [q.N.x, q.N.y, q.N.z],
                ink: back.ink(q.o),
                skin: [x + k * 3, y],
                open: shade(y) * 0.95,
              },
              back.stuff,
              seed + k,
            );
          });
        });
        for (let i = 0; i < cols; i++)
          for (let j = 0; j < 2; j++) into.quad(row[i][j], row[i + 1][j], row[i + 1][j + 1], row[i][j + 1]);
        yield* face(into, o.skin, {
          ...f,
          y0: foot > 0.04 ? foot - 0.004 : -0.04,
          eave: Math.min(f.top(f.x0), f.top(f.x1)),
          holes: panes.filter((p) => p.on === f.wrap).map((p) => holeOf(o.fit, p)),
          seed: seed * 6 + k * 5 + 31,
          detail,
          open: (_, y) => shade(y),
        });
        if (foot > 0.04 && !far)
          courses(into, {
            wrap: f.wrap,
            x0: f.x0 - (k ? 0 : 0.024),
            x1: f.x1 + (k ? 0 : 0.024),
            y0: -0.03,
            y1: foot,
            size: 0.13,
            colours: o.stone,
            seed: seed * 9 + k,
            detail,
            lift: 0.026,
          });
        yield;
      }
      into.zone = "trim";
      /* 外角的柱子 */
      const lift = room ? liftOf(o.skin) : 0;
      for (const p of spots)
        timber(
          into,
          [
            vec(p.x + (room ? lift : 0), room ? foot - 0.02 : 0.02, p.z + Math.sign(p.z) * (room ? lift : 0)),
            vec(p.x + (room ? lift : 0), y1 + 0.01, p.z + Math.sign(p.z) * (room ? lift : 0)),
          ],
          {
            wide: 0.07,
            tall: 0.07,
            colours: wood,
            seed: seed + (p.z > 0 ? 3 : 4),
            bevel,
            open: (q) => shade(q.y),
          },
        );
      if (!room) {
        for (const p of far ? [] : spots)
          block(into, place([p.x, 0, p.z], 0.2), [0.13, 0.12, 0.13], o.stone, seed + (p.z > 0 ? 7 : 8), {
            detail: 1,
            chop: 0.02,
          });
        timber(
          into,
          [vec(X1 - 0.03, y1 - 0.01, -long / 2 - 0.02), vec(X1 - 0.03, y1 - 0.01, long / 2 + 0.02)],
          {
            wide: 0.05,
            tall: 0.06,
            colours: wood,
            seed: seed + 5,
            bevel,
          },
        );
        for (const s of [-1, 1])
          timber(
            into,
            [
              vec(half - 0.02, under(half) - 0.02, (s * long) / 2 - s * 0.03),
              vec(X1, y1 - 0.005, (s * long) / 2 - s * 0.03),
            ],
            {
              wide: 0.04,
              tall: 0.05,
              colours: wood,
              seed: seed + 6 + s,
              bevel,
            },
          );
        leanOn(one, logs, seed, far ? 2 : 1);
      }
      yield;
      into.zone = "roof";
      deck(into, skin, {
        detail: cover.form || far ? detail : 1,
        thick: 0.032,
        wood,
        colour: cover.form ? cover.colour : "#8a6b4c",
        size: cover.size,
        cool: cover.cool,
        form: cover.form,
        bare: !cover.form,
        nu: far ? 1 : 3,
        nt: far ? 2 : 3,
      });
      if (cover.kind === "turf") yield* turfing(one, { ...cover, sparse: 1.3, skin, seed: seed + 5, detail });
      else if (cover.kind === "straw")
        yield* thatching(into, {
          skin,
          from: 0,
          to: 0.999,
          thick: cover.thick,
          thin: 0.7,
          ragged: 0.006 + 0.01 * cover.messy,
          tooth: 0.005,
          colour: cover.colour,
          locks: Math.max(3, Math.round(long * (far ? 6 : detail ? 13 : 22))),
          rows: far ? 2 : 4,
          seed: seed + 13,
          detail,
          under: true,
        });
      /* 两侧用草卷包住剪口，不然看得见草和底板之间的黑缝 */
      if (cover.kind === "straw")
        for (const e of [0.012, 0.988])
          limb(
            {
              path: [1, 0.66, 0.33, 0, -0.02].map((t) =>
                skin.at(e, Math.max(0, t)).add(vec(t < 0 ? 0.03 : 0, cover.thick * 0.42, 0)),
              ),
              radius: (t) =>
                cover.thick *
                (0.62 + 0.1 * Math.sin(t * Math.PI)) *
                Math.sqrt(1 - 0.8 * smooth(0.86, 1, t) ** 2),
              around: far ? 5 : 8,
              rows: far ? 3 : 9,
              cap: true,
              colours: ropeInk(cover.colour),
              stuff: "straw",
              seed: seed + 9,
            },
            into,
          );
      if (room) glaze(one, o.fit, panes, { wood, detail: far ? 2 : 1, seed });
      l.solid.add(into, m);
      l.leafy.add(one.leafy, m);
    },
  };
};

/* ---------- 屋顶小窗 ---------- */
/**
 * 坡上开的小窗：正面一堵小墙，自己戴一顶小瓦帽，后面没进大坡里。
 * 在自己的坐标里朝 +z，y(q) 是离屋脊 q 远的地方坡面多高；m 把它转到哪一面坡上
 */
export const dormer = (
  l: Lump,
  o: {
    y(q: number): number;
    /** 正面离屋脊多远 */ at: number;
    wide?: number;
    tall?: number;
    m: T.Matrix4;
    wall: Wall;
    cover: Cover;
    wood: WoodInk;
    glass: string;
    /** 玻璃的那几个数 */ look?: GlassLook;
    seed: number;
    detail: Detail;
    /** 正面不开窗，放别的（钟面）：y 是正中多高，room 是有多大地方 */ face?(
      into: Solid,
      wrap: Wrap,
      y: number,
      room: number,
    ): void;
  },
) => {
  const { y, at: z, wood, detail } = o,
    one = lump(),
    into = one.solid,
    far = detail === 2,
    wide = o.wide ?? 0.35,
    W = wide / 2,
    pitch = 0.66,
    low = y(z),
    eave = low + (o.tall ?? 0.27),
    top = eave + W * Math.tan(pitch);
  let back = z;
  while (back > 0.02 && y(back) < top + 0.05) back -= 0.01;
  let end = z;
  while (end > 0.02 && y(end) < eave + 0.03) end -= 0.01;
  const paint = backing(o.wall, eave, 2),
    poly = (list: T.Vector3[], n: T.Vector3, k: number) => {
      into.cut();
      const ids = list.map((q) =>
        into.put(
          {
            p: [q.x, q.y, q.z],
            n: [n.x, n.y, n.z],
            ink: paint
              .ink(vec(q.x, 1, q.z))
              .clone()
              .multiplyScalar(k),
            skin: [q.x + q.z, q.y],
          },
          paint.stuff,
          5,
        ),
      );
      for (let i = 1; i + 1 < ids.length; i++) into.tri(ids[0], ids[i], ids[i + 1]);
    },
    stick = { colours: wood, bevel: far ? 0 : undefined };
  into.zone = "roof";
  poly(
    [vec(-W, low - 0.08, z), vec(W, low - 0.08, z), vec(W, eave, z), vec(0, top, z), vec(-W, eave, z)],
    vec(0, 0, 1),
    1,
  );
  for (const s of [-1, 1]) {
    const list = [
      vec(s * W, low - 0.08, z),
      vec(s * W, y(end) - 0.08, end),
      vec(s * W, eave + 0.01, end),
      vec(s * W, eave + 0.01, z),
    ];
    poly(s > 0 ? list : list.reverse(), vec(s, 0, 0), 0.93);
    timber(into, [vec(s * (W - 0.012), low - 0.03, z), vec(s * (W - 0.012), eave + 0.01, z)], {
      ...stick,
      wide: 0.044,
      tall: 0.05,
      seed: 4 + s,
    });
  }
  timber(into, [vec(-W - 0.02, low + 0.062, z + 0.004), vec(W + 0.02, low + 0.062, z + 0.004)], {
    ...stick,
    wide: 0.05,
    tall: 0.036,
    seed: 7,
  });
  /* 小窗比大屋脊还高的（坡很缓）：后面露在外头，补一堵小墙 */
  if (back <= 0.03) {
    const q = -0.012,
      low2 = y(0) - 0.08;
    poly(
      [vec(W, low2, q), vec(-W, low2, q), vec(-W, eave, q), vec(0, top, q), vec(W, eave, q)],
      vec(0, 0, -1),
      0.9,
    );
  }
  if (o.face) o.face(into, flat([0, 0, z], 0), (low + eave) / 2 + 0.05, Math.min(wide, eave - low));
  else
    glaze(
      one,
      { door: "arch", lift: 0.004, look: o.look ?? PLAIN },
      [
        {
          on: flat([0, 0, z], 0),
          x: 0,
          y: (low + eave) / 2 + 0.045,
          kind: "square",
          size: wide * 0.44,
          seed: 3,
          lift: 0.004,
        },
      ],
      { wood, detail: detail === 2 ? 2 : 1, glass: o.glass },
    );
  cap(one, o.cover, {
    wide,
    front: z + 0.075,
    back: back <= 0.03 ? -0.07 : back - 0.03,
    y: eave,
    pitch,
    unit: 0.13,
    wood,
    seed: o.seed + 3,
    detail,
    flare: 0.12,
  });
  l.solid.add(one.solid, o.m);
  l.leafy.add(one.leafy, o.m);
};

/* ---------- 贴着侧墙的大烟囱 ---------- */
/** 从地上砌起来：下面宽宽的一座炉膛，到半腰收肩，上面细细一根一直高过屋脊 */
export const hearth = (
  into: Solid,
  o: {
    side: 1 | -1;
    half: number;
    z: number;
    /** 炉膛砌到多高，烟囱口多高 */ waist: number;
    to: number;
    colours: StoneInk;
    seed: number;
    detail: Detail;
  },
) => {
  const { side, half, z, waist, colours, seed } = o,
    /* 一大堆方石，近处用中间那一级就够圆润了 */
    detail: Detail = o.detail === 2 ? 2 : 1,
    w = 0.4,
    d = 0.17,
    x = side * (half + d / 2 - 0.01),
    yaw = (side * Math.PI) / 2;
  into.as("roof", () => {
    const N = vec(side, 0, 0),
      Z = vec(0, 0, 1),
      c = detail === 2 ? ink(colours.base) : mortar(colours);
    /* 底下垫一个方墩，三面砌石 */
    for (const [yaw2, long, at] of [
      [yaw, w, vec(x, 0, z).addScaledVector(N, d / 2 - 0.012)],
      [0, d, vec(x, 0, z).addScaledVector(Z, w / 2 - 0.012)],
      [Math.PI, d, vec(x, 0, z).addScaledVector(Z, 0.012 - w / 2)],
    ] as const) {
      const wrap = flat([at.x, 0, at.z], yaw2);
      slab(into, wrap, {
        stuff: detail === 2 ? "stone" : "mortar",
        face: c,
        rim: [
          [-long / 2, -0.1],
          [long / 2, -0.1],
          [long / 2, waist],
          [-long / 2, waist],
        ],
        from: -0.03,
        thick: 0.03,
        bevel: 0,
        thin: true,
      });
      if (detail < 2)
        courses(into, {
          wrap,
          x0: -long / 2,
          x1: long / 2,
          y0: -0.03,
          y1: waist,
          size: 0.13,
          colours,
          seed: seed * 5 + long * 40,
          detail,
          lift: 0.02,
        });
    }
    /* 收肩：两级，越往上越窄 */
    block(into, place([x, waist + 0.03, z]), [d + 0.045, 0.075, w + 0.03], colours, seed + 3, {
      detail,
      chop: 0.026,
    });
    block(into, place([x, waist + 0.095, z]), [d + 0.02, 0.075, w * 0.72], colours, seed + 4, {
      detail,
      chop: 0.03,
    });
  });
  chimney(into, { x, z, from: waist + 0.1, to: o.to, wide: 0.165, colours, seed: seed + 5, detail });
};
/** 炉膛脚下占的那一块 */
export const hearthFoot = (side: 1 | -1, half: number, z: number): { feet: Foot[]; blocks: Block[] } => ({
  feet: [{ x: side * (half + 0.08), z, rx: 0.09, rz: 0.2, bare: 0.1, lush: LOWER, dark: 0.4 }],
  blocks: [{ t: "post", x: side * (half + 0.08), z, r: 0.13, top: 1 }],
});

/* ---------- 屋旁晾着的衣服 ---------- */
const LINEN = [
  ["#fff1dc", "#cf8a78", "#8fabbd"],
  ["#f3e3c4", "#8fae94", "#e0b36a"],
  ["#fff1dc", "#a99ac0", "#d9a9a4"],
];
const LINE = 0.72;
/** 从后墙角往外拉一根绳到木桩上，夹着三四块布。x 是墙面，side 朝哪边拉 */
export const washing = (
  l: Lump,
  o: { side: 1 | -1; x: number; y: number; z: number; wood: WoodInk; seed: number; detail: Detail },
) => {
  const { side, y, z, detail, seed } = o,
    r = dice(seed * 13 + 5),
    far = detail === 2,
    from = vec(o.x, y, z),
    to = vec(o.x + side * LINE, y - 0.02, z + 0.05),
    at = (t: number) =>
      from
        .clone()
        .lerp(to, t)
        .add(vec(0, -0.2 * t * (1 - t), 0));
  timber(l.solid, [vec(to.x, -0.1, to.z), vec(to.x - side * 0.02, to.y + 0.07, to.z)], {
    wide: 0.05,
    tall: 0.05,
    bevel: far ? 0 : undefined,
    colours: o.wood,
    seed,
  });
  cord(l.solid, [0, 0.25, 0.5, 0.75, 1].map(at), { r: 0.007, detail: far ? 2 : 1, rows: far ? 4 : 8 });
  const inks = LINEN[seed % LINEN.length].map(ink),
    many = 3 + (seed % 2),
    room = 0.86 / many;
  for (let k = 0; k < many; k++) {
    const w = room * r.of(0.76, 0.92),
      t0 = 0.08 + room * k + (room - w) / 2,
      tall = Math.min(y - 0.3, r.of(0.26, 0.4)),
      base = inks[k % 3],
      deep = blend(base, ink("#6c5a7c"), 0.22),
      luck = r();
    flutter(
      l.leafy,
      (u, q) => {
        const p = at(t0 + w * u);
        p.y -= tall * q;
        p.z += 0.016 * Math.sin(u * 8 + luck * 6) * (0.25 + q);
        return p;
      },
      {
        nu: [6, 4, 1][detail],
        nv: [4, 3, 1][detail],
        colour: (u, q) =>
          blend(base, deep, 0.35 * smooth(0.2, 1, 0.5 - 0.5 * Math.sin(u * 8 + luck * 6)) + 0.12 * q),
        sway: 9,
        luck,
        face: vec(0, 0.1, 1),
      },
    );
  }
};

/* ---------- 一整套 ---------- */
/**
 * 山墙朝前的方房子，把上面这些一次配齐。房子只说自己多大、门在哪、坡面多高，
 * 哪边接侧屋、哪边贴烟囱、窗让不让得开，都在这里定
 */
export type Outfit = {
  look: number;
  /** 底墙的宽、深，侧屋接的那一层墙多高 */ w: number;
  d: number;
  tall: number;
  /** 坡面（连瓦）在离屋脊 x 远的地方多高；屋脊连瓦多高 */ slope(x: number): number;
  ridge: number;
  skin: Wall;
  cover: Cover;
  fit: Fit;
  wood: WoodInk;
  foot: number;
  walls: Wrap[];
  /** 门：正中、多宽、上沿（连门套）多高 */ door: { x: number; wide: number; top: number };
  /** 侧屋在哪边，烟囱在另一边 */ wing: 1 | -1;
  /** 侧屋从坡上哪里接出来，见 AnnexSpec.tuck；坡面另给（二层挑出来的小楼） */ tuck?: number;
  lean?(x: number): number;
  /** 屋顶小窗开在离屋脊几成的地方、前后偏多少 */ peek?: { at: number; z?: number; wide?: number };
  /** 侧墙上的藤最高到哪 */ climb?: number;
  /** 灯挂多高 */ lampY?: number;
  /** 正面的窗在哪几处：灯挂在没有窗的那一边 */ fronts?: number[];
  /** 棚的下沿多高。不写就在门套上面 */ hoodY?: number;
  /** 门套外面还要多宽 */ hoodWide?: number;
};
export const outfit = (v: Values, o: Outfit) => {
  const { look, w: W, d: D, tall: H, skin, cover, fit, wood, wing, walls } = o,
    { stone } = skin,
    back = -wing as 1 | -1,
    /** 贴着烟囱的那面侧墙是第几面 */ far = wing > 0 ? 3 : 1,
    big = !!v.hearth && v.stack !== false && v.stack !== "no",
    kind = chosen<AnnexKind>(v, "annex"),
    annex =
      kind === "none"
        ? undefined
        : annexOf({
            kind,
            side: wing,
            half: W / 2,
            slope: o.lean ?? o.slope,
            tuck: o.tuck,
            z0: -D * 0.42,
            z1: D * (look % 3 ? 0.2 : 0.34),
            out: Math.min(0.52, W * 0.32),
            low: Math.min(0.56, H * 0.74),
            skin: coarser(skin, 1.25),
            cover,
            fit,
            stone,
            wood,
            foot: o.foot,
            seed: look + 5,
          }),
    porch: Hood = {
      kind: chosen<HoodKind>(v, "hood"),
      x: o.door.x,
      z: D / 2,
      wide: o.door.wide + (o.hoodWide ?? 0.29),
      y: o.hoodY ?? Math.max(o.door.top + 0.02, 0.62),
    },
    glow = v["porch-lamp"]
      ? {
          x: [1, -1]
            .map((s) => o.door.x + s * (o.door.wide / 2 + 0.145))
            .map((x) => ({
              x,
              /* 离窗越远越好；快到墙角的不要 */
              room:
                Math.min(0.5, ...(o.fronts ?? []).map((q) => Math.abs(q - x))) -
                (Math.abs(x) > W / 2 - 0.05 ? 1 : 0) -
                (x * o.door.x > 0 ? 0.01 : 0),
            }))
            .reduce((a, b) => (b.room > a.room ? b : a)).x,
          y: Math.min(o.door.top - 0.12, o.lampY ?? H - 0.06),
          z: D / 2,
        }
      : undefined,
    creeper = chosen<IvyKind>(v, "ivy"),
    /* 晾衣绳拉在没有侧屋的那边，靠后，不挡门脸 */
    line = v.wash ? { side: back, x: (back * W) / 2, y: Math.min(0.74, H - 0.05), z: -D * 0.28 } : undefined,
    base = big ? hearthFoot(back, W / 2, 0) : { feet: [], blocks: [] };
  return {
    big,
    annex,
    /** 侧墙上（s 是哪一侧）离正中 z 远的一扇窗还装不装得下，half 是它的半宽 */
    clear: (s: number, z: number, half = 0.1) =>
      !(annex && s === wing) && !(big && s === back && Math.abs(z) < 0.2 + half),
    parts: annex?.parts ?? [],
    feet: [
      ...(annex?.feet ?? []),
      ...hoodFeet(porch),
      ...base.feet,
      ...(line
        ? [
            {
              x: line.x + back * LINE,
              z: line.z + 0.05,
              rx: 0.04,
              rz: 0.04,
              bare: 0.05,
              lush: LOWER,
              dark: 0.3,
            },
          ]
        : []),
    ],
    blocks: [
      ...(annex?.blocks ?? []),
      ...hoodBlocks(porch),
      ...base.blocks,
      ...(line
        ? [{ t: "post" as const, x: line.x + back * LINE, z: line.z + 0.05, r: 0.05, top: line.y + 0.05 }]
        : []),
    ],
    lamps: [...(annex?.lamps ?? []), ...(glow ? [doorGlow(glow)] : [])],
    hem: annex?.hem ?? [],
    gaps: annex ? [annex.gap] : [],
    vent: big ? { x: back * (W / 2 + 0.075), y: o.ridge + 0.2, z: 0, r: 0.055 } : undefined,
    *body(l: Lump, detail: Detail, holes: Hole[][]): Generator<void, void> {
      const into = l.solid;
      if (annex) yield* annex.body(l, detail);
      yield;
      hood(l, {
        ...porch,
        cover,
        wood,
        stone,
        cloth: (v.shutters as string | undefined) ?? "#98ac9d",
        seed: look,
        detail,
      });
      if (glow) doorLamp(into, glow, wood, look + 80, detail);
      if (line) washing(l, { ...line, wood, seed: look, detail });
      yield;
      if (v.mend)
        mend(into, walls[far], {
          x: D * 0.36 * wing,
          y: o.foot + 0.11,
          wood,
          seed: look,
          detail,
          lift: fit.lift,
        });
      if (v.dormer)
        dormer(l, {
          /* 草皮上的草高，小窗要多抬一点才不埋掉 */
          y: (q) => o.slope(q) + (cover.kind === "turf" ? cover.tall * 0.4 : 0),
          at: W * (o.peek?.at ?? 0.33),
          wide: o.peek?.wide,
          m: place([0, 0, o.peek?.z ?? D * 0.1], (wing * Math.PI) / 2),
          wall: skin,
          cover,
          wood,
          glass: GLASS,
          look: fit.look,
          seed: look + 1,
          detail,
        });
      yield;
      /* 藤爬在侧墙靠前的那一头 */
      if (creeper !== "none")
        ivyOn(l, walls[far], {
          kind: creeper,
          x: D * 0.28 * wing,
          wide: Math.min(0.52, D * 0.42),
          tall: o.climb ?? H * 1.02,
          seed: look + 5,
          detail,
          lift: fit.lift + 0.012,
          holes: holes[far],
          edge: D / 2 - 0.02,
        });
      yield;
      if (big)
        hearth(into, {
          side: back,
          half: W / 2,
          z: 0,
          waist: H * 0.74,
          to: o.ridge + 0.2,
          colours: stone,
          seed: look,
          detail,
        });
    },
  };
};

/* ---------- 屋脊上的小气楼、风向标 ---------- */
const IRON: WoodInk = { base: "#7d7672", light: "#a9a09a", shade: "#5f5a5c" };
/** 风向标：一根细杆，一支箭 */
export const weathercock = (
  into: Solid,
  at: T.Vector3,
  o: { seed: number; detail: Detail; tall?: number; colours?: WoodInk },
) =>
  into.as("roof", () => {
    const h = o.tall ?? 0.26,
      c = o.colours ?? IRON,
      a = dice(o.seed * 3 + 7).of(-0.7, 0.7),
      far = o.detail === 2,
      wrap: Wrap = flat([at.x, at.y + h * 0.8, at.z], a);
    timber(into, [at.clone().add(vec(0, -0.04, 0)), at.clone().add(vec(0, h, 0))], {
      wide: 0.016,
      tall: 0.016,
      colours: c,
      seed: o.seed,
      bevel: 0,
    });
    const flatly = { ...wooden(c, 0.5, 0.3), from: -0.006, thick: 0.012, bevel: 0, back: true, thin: far };
    slab(into, wrap, {
      ...flatly,
      rim: [
        [-0.11, -0.008],
        [0.09, -0.008],
        [0.09, 0.008],
        [-0.11, 0.008],
      ],
    });
    slab(into, wrap, {
      ...flatly,
      rim: [
        [0.08, -0.034],
        [0.15, 0],
        [0.08, 0.034],
      ],
    });
    slab(into, wrap, {
      ...flatly,
      rim: [
        [-0.15, -0.036],
        [-0.075, -0.012],
        [-0.075, 0.012],
        [-0.15, 0.036],
      ],
    });
  });
/** 小气楼：仓房屋脊上通风的小屋，四面百叶，戴一顶小尖帽 */
export const cupola = (
  l: Lump,
  o: {
    /** 屋脊在这里多高（连瓦） */ y: number;
    z: number;
    size: number;
    cover: Cover;
    wood: WoodInk;
    wall: WoodInk;
    vane?: boolean;
    seed: number;
    detail: Detail;
  },
) => {
  const { y, z, size: w, wood, detail, seed } = o,
    into = l.solid,
    far = detail === 2,
    h = w * 0.72,
    top = y + 0.03 + h;
  into.as("roof", () => {
    timber(into, [vec(0, y - w * 0.6, z), vec(0, top, z)], {
      wide: w * 0.86,
      tall: w * 0.86,
      up: vec(0, 0, 1),
      bevel: 0,
      colours: { base: o.wall.shade, light: o.wall.shade, shade: o.wall.shade },
      seed,
    });
    for (const [k, yaw] of [0, Math.PI / 2, Math.PI, -Math.PI / 2].entries()) {
      const wrap = flat([Math.sin(yaw) * w * 0.43, 0, z + Math.cos(yaw) * w * 0.43], yaw);
      for (let i = 0; i < (far ? 1 : 3); i++) {
        const a = y + 0.03 + (h * (i + 0.12)) / (far ? 1 : 3),
          b = a + (h / (far ? 1 : 3)) * 0.8;
        slab(into, wrap, {
          ...wooden(o.wall, 0.4 + i * 0.1, 0.35),
          rim: [
            [-w * 0.36, a],
            [w * 0.36, a],
            [w * 0.36, b],
            [-w * 0.36, b],
          ],
          level: true,
          thick: 0.016,
          bevel: far ? 0 : 0.004,
          thin: far,
          seed: seed + i + k * 4,
        });
      }
      const c = yaw + Math.PI / 4,
        q = w * 0.43 * Math.SQRT2;
      timber(
        into,
        [
          vec(Math.sin(c) * q, y - w * 0.5, z + Math.cos(c) * q),
          vec(Math.sin(c) * q, top, z + Math.cos(c) * q),
        ],
        {
          wide: 0.034,
          tall: 0.034,
          colours: wood,
          seed: seed + 20 + k,
          bevel: far ? 0 : undefined,
        },
      );
    }
  });
  const peak = cap(l, o.cover, {
    wide: w * 1.02,
    front: w * 0.62,
    back: -w * 0.62,
    y: top - 0.005,
    pitch: 0.72,
    unit: 0.12,
    wood,
    seed: seed + 5,
    detail,
    m: place([0, 0, z]),
  });
  if (o.vane) weathercock(into, vec(0, peak + 0.02, z), { seed, detail });
};

/* ---------- 烟囱的料 ---------- */
export const FLUE: Knob = {
  t: "sel",
  key: "flue",
  name: "烟囱的料",
  zone: "roof",
  at: "stone",
  options: [
    ["stone", "石头"],
    ["iron", "铁皮"],
  ],
  roam: ["stone", "stone", "iron"],
};
