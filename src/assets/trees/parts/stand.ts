import { Vector3 } from "three";
import { blend, dice, ink, lump, place, type Lump } from "../../../engine/kit/clay";
import type { LeafInk } from "../../../engine/kit/leaves";
import type { WoodInk } from "../../../engine/kit/limb";
import {
  num,
  str,
  type Asset,
  type Detail,
  type HerbLook,
  type Knob,
  type Laid,
  type Piece,
  type Site,
  type Staging,
  type Values,
  type World,
} from "../../../engine/things/types";
import type { Habit, Litter } from "../../../engine/life/habit-types";
import { Crown } from "./crown";

/** 笔的半径是这么多时，树是原来的大小 */
export const SPAN = 0.7;
const KINDS = 6;

export const slider = (
  key: string,
  name: string,
  min: number,
  max: number,
  at: number,
  o: {
    step?: number;
    u?: string;
    d?: number;
    /** 每棵各不相同，见 things/vary.ts */ roam?: number | [number, number];
  } = {},
): Knob => ({
  t: "num",
  key,
  name,
  min,
  max,
  step: o.step ?? 0.05,
  at,
  u: o.u,
  d: o.d ?? 2,
  roam: o.roam,
});
/** 每棵树都有的几种颜色。others 是还会长成哪几套颜色：三色一起换，不会各换各的 */
export const colourKnobs = (
  leaf: LeafInk,
  bark = BROWN,
  others: LeafInk[] = [],
  barks: string[] = [],
): Knob[] => {
  const all = [leaf, ...others],
    of = (k: keyof LeafInk) => (others.length ? all.map((l) => String(l[k])) : undefined);
  return [
    { t: "col", key: "light", name: "外层嫩叶", at: leaf.light, roam: of("light"), tie: "leaf" },
    { t: "col", key: "main", name: "叶子", at: leaf.main, roam: of("main"), tie: "leaf" },
    { t: "col", key: "deep", name: "里层", at: leaf.deep, roam: of("deep"), tie: "leaf" },
    { t: "col", key: "bark", name: "树干", at: bark, roam: barks.length ? [bark, ...barks] : undefined },
  ];
};
const BROWN = "#a58a66";
export const leafInk = (v: Values): LeafInk => ({
  deep: str(v, "deep"),
  main: str(v, "main"),
  light: str(v, "light"),
});
/** 一根旋钮：颜色。roam 是还会是哪几种，tie 相同的一起换 */
export const swatch = (key: string, name: string, at: string, roam?: string[], tie?: string): Knob => ({
  t: "col",
  key,
  name,
  at,
  roam: roam && [at, ...roam],
  tie,
});
/** 几选一。at 是平常那样，roam 里重复写就是多抽几回 */
export const choose = (
  key: string,
  name: string,
  options: [string, string][],
  roam: string[],
  o: Partial<Extract<Knob, { t: "sel" }>> = {},
): Knob => ({ t: "sel", key, name, at: options[0][0], options, roam, ...o });
/** 别的树照着它改几个数：树的脾气（怎么晃、掉什么）。和 engine/life/habits.ts 里树那一条一样 */
export const treeHabit = (o: Partial<Habit> = {}): Habit => ({
  give: 0.72,
  hz: 1.45,
  hush: 0.1,
  rustle: 1,
  wood: { flex: 0.036, hz: 3.6, hush: 0.2, take: 0.1, shape: 2 },
  litter: [sheds("leaf", 5, 0.1, ["light", "main", "main"])],
  ...o,
});
/** 掉下来的：什么、几片、多大、照哪几个颜色 */
export const sheds = (
  kind: Litter["kind"],
  many: number,
  size: number,
  keys: string[],
  o: Partial<Litter> = {},
): Litter => ({ kind, many, size, inks: (v) => keys.map((k) => str(v, k)), ...o });
/** 布置场景时怎么用。wide 是占地半径，米 */
export const stage = (mood: string, wide: number, o: Partial<Staging> = {}): Staging => ({
  as: ["tree", "far"],
  mood: mood.split(" "),
  wide,
  most: 3,
  ...o,
});
/** 树干只让人挑一个颜色，亮的一面和暗的一面照着它配：亮的偏暖，暗的偏冷 */
export const woodInk = (v: Values): WoodInk => {
  const bark = ink(str(v, "bark"));
  return {
    base: str(v, "bark"),
    light: "#" + blend(bark, ink("#f5d3a8"), 0.4).getHexString(),
    shade: "#" + blend(bark, ink("#43393f"), 0.5).getHexString(),
  };
};

export type TreeShape = {
  /** 脚边的小草默认多密、长哪种 */ leaves?: number;
  look?: HerbLook;
  id: string;
  name: string;
  knobs: Knob[];
  /** 长第 i 棵：同一种树有六副长相 */
  grow(l: Lump, v: Values, i: number, detail: Detail): void;
  /** 树干贴着地的半径，米 */ foot(v: Values): number;
  /** 脚下露多宽的土，不写就是刚好放下脚边那圈小草 */ bare?: number;
  /** 球撞得到多高 */ top?: number;
  /** 脚边的地上还落着什么：花瓣、黄叶、果子 */
  litter?(c: Crown, v: Values, i: number): void;
  /** 树脚边摆着的：一篮果子。和落叶一样顺着地势 */
  yard?(l: Lump, c: Crown, v: Values, i: number): void;
  /** 摆在脚边的那几样各占哪、多大一圈（原大，米）：那里的草要让开，不然全埋在草里 */
  room?(v: Values, i: number): { x: number; z: number; r: number }[];
  /** 躺着的（倒木）：半长、半宽，顺着自己的 x 躺。它跟着地势歪，球撞上去是一长条 */
  lying?(v: Values): { half: number; wide: number; tall: number };
  /** 会亮的：在树上哪里（原大，米）。照多远、多亮按 lampKnobs 那几个数来 */
  glows?(v: Values, i: number): { at: Vector3; body: number }[];
  /** 合哪些气氛、占多大地方 */ staging?: Staging;
  /** 秋天黄不黄：true 一定黄，false 是常青树。不写就看叶子颜色，偏青的算常青 */ turns?: boolean;
  /** 怎么晃、掉什么。不写就看 engine/life/habits.ts */ habit?: Habit;
  /**
   * 六副样子，一副一副写好，见 types.ts 的 cast。长相也是六副轮着来，正好一副样子配一副长相，
   * 所以场上种得再多，也只有六份网格
   */
  cast?: Values[];
};
const PLAIN: LeafInk = { deep: "#5b9658", main: "#8dbd5c", light: "#b9d774" };
/** 落在脚边地上的东西。on 是哪里有地 */
const carpet = (
  t: TreeShape,
  l: Lump,
  v: Values,
  i: number,
  detail: Detail,
  on?: (at: Vector3) => boolean,
) => {
  const c = new Crown(l.leafy, detail, PLAIN, 0);
  c.ground = on;
  t.litter?.(c, v, i);
  t.yard?.(l, c, v, i);
  c.bake();
};
/** 点一下种一棵：六副长相轮着来，大小和深浅再差一点 */
export const tree = (t: TreeShape): Asset => ({
  id: t.id,
  name: t.name,
  group: "tree",
  place: "point",
  span: SPAN,
  knobs: t.knobs,
  sown: { many: 1.8 * (t.leaves ?? 1), tall: 1.05, wide: 0.26, look: t.look },
  looks: KINDS,
  cast: t.cast,
  staging: t.staging,
  habit: t.habit,
  pieces: (v) => {
    const key = JSON.stringify(v),
      make = (tag: string, grow: TreeShape["grow"]): Piece[] =>
        Array.from({ length: KINDS }, (_, i) => ({
          key: `${t.id}|${tag}${i}|${key}`,
          make(detail) {
            const l = lump();
            l.leafy.turns = t.turns;
            grow(l, v, i, detail);
            return l;
          },
          /* 枝干一口气做完；叶子上色占一大半时间，一截一截地来 */
          *craft(detail) {
            const l = lump(),
              later: Crown[] = [];
            l.leafy.turns = t.turns;
            Crown.later = later;
            try {
              grow(l, v, i, detail);
            } finally {
              Crown.later = undefined;
            }
            for (const c of later) {
              yield;
              yield* c.baking();
            }
            return l;
          },
        }));
    if (!t.litter && !t.yard) return make("", t.grow);
    /* 落在地上的单独一份零件：它要顺着地势躺下，树要直直站着 */
    return [...make("", t.grow), ...make("脚边", (l, w, i, detail) => carpet(t, l, w, i, detail))];
  },
  lay(site: Site, v: Values, world: World): Laid {
    const r = dice(site.seed * 17 + 3),
      [x, z] = site.points[0],
      s = (site.r / SPAN) * r.of(0.94, 1.06),
      kind = ((site.seed % KINDS) + KINDS) % KINDS,
      foot = t.foot(v) * s,
      /* 脚边什么都没有的（没放礼物的圣诞树），就不另摆一份空的 */
      ground = !!t.litter || (!!t.yard && !!t.room?.(v, kind).length),
      m = place([x, 0, z], site.yaw, s),
      /* 种在地块边上：落在地上的单独做一份，悬在外面的不要 */
      down = t.lying?.(v),
      wide = foot + 0.3 * s,
      brink =
        ground &&
        Array.from({ length: 12 }, (_, k) => (k / 12) * 6.2832).some(
          (a) => !world.inside(x + Math.cos(a) * wide, z + Math.sin(a) * wide),
        ),
      own: Piece[] = brink
        ? [
            {
              key: `${t.id}|脚边${kind}|${[x, z, site.yaw, s].map((n) => n.toFixed(3))}|${JSON.stringify(v)}`,
              make(detail) {
                const l = lump();
                carpet(t, l, v, kind, detail, (p) => {
                  const q = p.clone().applyMatrix4(m);
                  return world.inside(q.x, q.z);
                });
                return l;
              },
            },
          ]
        : [];
    const lamps = t.glows?.(v, kind).map(({ at, body }) => {
      const p = at.clone().applyMatrix4(m);
      return {
        x: p.x,
        y: p.y,
        z: p.z,
        r: num(v, "reach") * s,
        colour: str(v, "glow"),
        power: num(v, "power"),
        body: body * s,
      };
    });
    return {
      own,
      ...(lamps?.length ? { lamps } : {}),
      puts: [
        {
          piece: kind,
          m,
          tint: [r.of(0.96, 1.04), r.of(0.98, 1.02), r.of(0.95, 1.03)],
          ...(down ? { lie: true } : {}),
        },
        ...(ground ? [{ piece: brink ? KINDS * 2 : KINDS + kind, m: m.clone(), lie: true }] : []),
      ],
      feet: [
        {
          x,
          z,
          rx: down ? down.half * s : foot,
          rz: down ? down.wide * s : foot * 0.94,
          yaw: site.yaw,
          bare: (t.bare ?? 0.155) * s,
          trim: 0.6,
          dark: 0.5,
        },
        ...(t.room?.(v, kind) ?? []).map((q) => {
          const p = new Vector3(q.x, 0, q.z).applyMatrix4(m);
          return {
            x: p.x,
            z: p.z,
            rx: q.r * s,
            rz: q.r * s,
            bare: 0.03 * s,
            lush: -0.5,
            trim: 0.6,
            dark: 0.45,
          };
        }),
      ],
      blocks: down
        ? [-0.8, -0.4, 0, 0.4, 0.8].map((q) => ({
            t: "ball" as const,
            x: x + Math.cos(site.yaw) * down.half * q * s,
            y: down.tall * 0.42 * s,
            z: z - Math.sin(site.yaw) * down.half * q * s,
            r: down.wide * s,
          }))
        : [{ t: "post", x, z, r: foot * 0.75, top: (t.top ?? 0.8) * s }],
    };
  },
});
export const count = (v: Values, k: string) => Math.round(num(v, k));
