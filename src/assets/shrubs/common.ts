import * as T from "three";
import { blend, dice, ink, place, type Solid } from "../../engine/kit/clay";
import type { LeafInk } from "../../engine/kit/leaves";
import { limb, type WoodInk } from "../../engine/kit/limb";
import { str, type Block, type Knob, type Laid, type Site, type Values } from "../../engine/things/types";

/** 灌木和地被共用的几件小事：叶子三个颜色怎么调、几种样子怎么挑、脚下怎么让 */

/** 旧的密叶灌木和圆冠树之间的绿：外层黄绿，里层青 */
export const LEAF: LeafInk = { deep: "#3f855c", main: "#70ad59", light: "#b8d873" };
/** 地被和矮丛：比灌木再深一点、青一点，站在草里才分得开 */
export const LOW: LeafInk = { deep: "#38805e", main: "#62a65c", light: "#abd270" };
/** 灌木会穿的几套绿，和默认那套一起抽。都从参考图黄绿到青绿那一段里来；紫的是紫叶小檗，偶尔冒出一丛 */
export const GREENS = {
  /** 嫩黄绿 */ fresh: { deep: "#5a9256", main: "#8fbb58", light: "#d2e27c" },
  /** 青绿 */ cool: { deep: "#3a7e64", main: "#63a574", light: "#a8d391" },
  /** 灰绿 */ sage: { deep: "#56806a", main: "#88ab7e", light: "#c2d5a4" },
  /** 深绿 */ dark: { deep: "#37775b", main: "#58985a", light: "#9fc86e" },
  /** 金叶 */ gold: { deep: "#83a955", main: "#bacd5e", light: "#ebec94" },
  /** 紫叶 */ plum: { deep: "#805c74", main: "#aa7891", light: "#d8a9b5" },
} satisfies Record<string, LeafInk>;
/** 新长的嫩叶发红（红叶石楠）：整片是珊瑚色，不和绿的搅在一起，才干净 */
export const FLUSH: LeafInk = { deep: "#c4735f", main: "#e08f74", light: "#f6bd9c" };
/** others 是种子还会抽到哪几套，里头写了默认那套的，就照写的次序和份数抽；深、中、浅三样一起换 */
export const inkKnobs = (i: LeafInk, others: LeafInk[] = []): Knob[] =>
  (
    [
      ["light", "外层嫩叶"],
      ["main", "叶子"],
      ["deep", "里层"],
    ] as const
  ).map(([key, name]) => ({
    t: "col",
    key,
    name,
    at: i[key],
    ...(others.length
      ? { roam: (others.includes(i) ? others : dealt([i, ...others])).map((o) => o[key]), tie: "leaf" }
      : {}),
  }));
export const inkOf = (v: Values): LeafInk => ({
  deep: str(v, "deep"),
  main: str(v, "main"),
  light: str(v, "light"),
});
/** 灌木上小花会开的几种颜色：瓣根、花瓣、花心。都是柔的，一片灌木里挨着也不打架 */
export const BLOOMS = [
  /* 白 */ ["#eadcb9", "#fffaf0", "#f0bf4e"],
  /* 藕紫 */ ["#a98cd6", "#dccbf4", "#f6d772"],
  /* 珊瑚 */ ["#ee8c70", "#fbc6ab", "#f7d870"],
  /* 奶黄 */ ["#f0bb48", "#fbe594", "#e39c44"],
  /* 淡蓝 */ ["#829fdf", "#c5d6f5", "#f8e294"],
  /* 玫红 */ ["#d85f80", "#f198ad", "#f8da7c"],
];
/**
 * 几套颜色排开：每套出现两回，挨着的不一样。骰子差得不多的两副，才不会抽到同一套
 */
const dealt = <V>(all: V[]) => {
  const n = all.length,
    step = [3, 2, 5].find((k) => n % k) ?? 1;
  return n < 3 ? all : Array.from({ length: n * 2 }, (_, i) => all[(i * step) % n]);
};
/**
 * 一种花的几个颜色一起换：at 是默认那套，others 是还会开的，often 是默认那套占几份。
 * others 里头写了 at 自己的，就照写的次序和份数抽。names 里的第三样是“几朵花”那个数的键：它是 0 时，这个颜色收起来
 */
export const dyes = (
  tie: string,
  names: [key: string, name: string, needs?: string][],
  at: string[],
  others: string[][],
  often = 1,
): Knob[] => {
  const sets = others.includes(at) ? others : dealt([...Array.from({ length: often }, () => at), ...others]);
  return names.map(([key, name, needs], n) => ({
    t: "col",
    key,
    name,
    at: at[n],
    roam: sets.map((o) => o[n]),
    tie,
    ...(needs && { needs: { key: needs, is: [], over: 0 } }),
  }));
};
/** 脚边贴地的小叶：比灌木亮、黄，和草的浅色接上 */
export const FOOT: LeafInk = { deep: "#4d9a55", main: "#86c25a", light: "#c0e078" };
/** 最里面垫的暗色：影子和天光已经把它压得又暗又青，自己要黄一点、别太深，缝里才像更深处的叶子 */
export const pit = (i: LeafInk) =>
  "#" + blend(blend(ink(i.deep), ink(i.main), 0.25), ink("#5f7d4e"), 0.45).getHexString();
/** 每样准备几种长法，摆的时候挑一个 */
export const KINDS = 6;
/** 花草备八种长法，和八副样子（Asset.looks）对上：种子定了样子，也就定了长法，一样花草最多八份网格 */
export const BEDS = 8;
export const kinds = <P>(make: (i: number) => P, n = KINDS) => Array.from({ length: n }, (_, i) => make(i));

export const STEM: WoodInk = { base: "#94785c", light: "#b3966f", shade: "#6d5a4d" };
/** 贴着地的几根短主干，从根上分开，往上钻进叶子里 */
export const stubs = (
  into: Solid,
  o: { reach: number; high: number; thick: number; count: number; seed: number },
) => {
  const r = dice(o.seed);
  for (let k = 0; k < o.count; k++) {
    const a = (k / o.count) * 6.283 + r() * 0.8,
      far = o.reach * r.of(0.6, 1);
    limb(
      {
        path: [
          new T.Vector3(Math.cos(a) * o.thick, -0.03, Math.sin(a) * o.thick),
          new T.Vector3(Math.cos(a) * far * 0.45, o.high * 0.5, Math.sin(a) * far * 0.45),
          new T.Vector3(Math.cos(a) * far, o.high, Math.sin(a) * far),
        ],
        radius: (t) => o.thick * (1.1 - 0.55 * t),
        around: 6,
        rows: 4,
        colours: STEM,
        open: () => 0.6,
        seed: o.seed + k,
      },
      into,
    );
  }
};

/** 点一下放一丛：挑一种长法，大小深浅各差一点 */
export const settle = (
  site: Site,
  o: {
    span: number;
    /** 占地的椭圆，原大小时 */ foot: number;
    bare?: number;
    lush?: number;
    dark?: number;
    clear?: number;
    /** 球会碰到的那根 */ stem?: { r: number; top: number };
    /** 备了几种长法 */ kinds?: number;
  },
): Laid => {
  const r = dice(site.seed * 17 + 3),
    [x, z] = site.points[0],
    s = (site.r / o.span) * r.of(0.94, 1.06),
    blocks: Block[] = o.stem ? [{ t: "post", x, z, r: o.stem.r * s, top: o.stem.top * s }] : [];
  return {
    puts: [
      { piece: site.seed % (o.kinds ?? KINDS), m: place([x, 0, z], site.yaw, s), tint: r.of(0.96, 1.04) },
    ],
    feet: [
      {
        x,
        z,
        rx: o.foot * s,
        rz: o.foot * s * 0.9,
        yaw: site.yaw,
        clear: o.clear ?? 1,
        bare: (o.bare ?? 0.02) * s,
        lush: o.lush ?? 0.12,
        dark: o.dark ?? 0.5,
      },
    ],
    blocks,
  };
};
