/** 简介里要用的内容：推荐哪几处、哪几样，窗里摆的那一件怎么摆 */
import { clone, origin, type Doc } from "../app/doc";
import { dot, line, ring, type Pt } from "../scenes/kit/draw";
import { assetOf } from "../assets";
import { decode, encode, type Own } from "../engine/paint/strokes";
import type { Asset } from "../engine/things/types";

/**
 * 推荐哪几处：石圈、长屋、集市、平安夜，再加一处水边、一处秋天。
 * 排第一的一翻页就要演，它用到的着色器要在加载时就备好（rehearsal.ts 的 ALL）：别放有水的
 */
export const SCENE_PICKS: { id: string; name: string }[] = [
  { id: "m-circle", name: "石圈" },
  { id: "longhouse", name: "长屋" },
  { id: "m-fair", name: "集市" },
  { id: "snow", name: "平安夜" },
  { id: "m-lake", name: "湖边" },
  { id: "m-autumn", name: "秋天" },
];
/**
 * 每一类推荐一样。far 是窗里大概要站多远看它，米（按 1280×800 量的）：换过去的时候先照它走，量准了再微调；
 * hour 是窗里几点，灯要天黑了才好看
 */
export const THING_PICKS: { id: string; far: number; hour?: number; name?: string }[] = [
  { id: "cottage", far: 7 },
  { id: "cherry-tree", far: 6.6 },
  { id: "hydrangea", far: 2.2 },
  { id: "rose-bush", far: 3.1 },
  { id: "flower-arch", far: 2.9 },
  /* 同一类里推荐了两样，各写各的 */
  { id: "arch-bridge", far: 3.4, name: "桥" },
  { id: "fountain", far: 3.4, name: "水" },
  { id: "carousel", far: 6.6 },
  { id: "cart", far: 1.9 },
  { id: "campfire", far: 3, hour: 20.4 },
  { id: "mossy-stone", far: 3.3 },
  { id: "flagstones", far: 5 },
];

/*
 * 下面到 promptOf 为止，现在界面上没有接：每样技术在源码哪里，点一下复制一段话交给 agent 去移植。
 * 功能留着，只是放在简介里不合适，以后再找位置
 */
export type Tech = {
  id: "grass" | "touch" | "meadow" | "stone" | "house" | "water" | "light";
  name: string;
  how: string;
  path: string;
  /** 交给 agent 时多说一句原理 */ more: string;
};
export const TECH: Tech[] = [
  {
    id: "grass",
    name: "草",
    how: "叶子在顶点着色器里弯，整片朝上受光",
    path: "src/engine/grass",
    more: "叶子在顶点着色器里弯曲；草不按自己的朝向算明暗，统一朝上受光；草和地面的颜色都取自同一个色场（src/engine/ground/field.ts）。",
  },
  {
    id: "touch",
    name: "触摸",
    how: "每一撮草是一根弹簧，在显卡上推算",
    path: "src/engine/touch",
    more: "地面铺一张图，每一格是一小撮草，当成一根弹簧，在显卡上一步步推；草、花、地面都来读它，没有动静时就停下。",
  },
  {
    id: "meadow",
    name: "大片草地",
    how: "四级减面，最远处只剩地面的笔触",
    path: "src/engine/meadow",
    more: "叶子按远近分四级，换级之前先慢慢变成下一级的形状；再远几片并成一片，最远只剩地面上的笔触。",
  },
  {
    id: "stone",
    name: "石头",
    how: "磨损来自一张程序画的图，拖动时网格不变",
    path: "src/engine/material/patina.ts",
    more: "打开时用程序画一张首尾相接的旧痕图，存的不是颜色，是“磨到几成才看得见”；滑块只是门槛，拉动时网格不变。网格在 src/engine/kit/rock.ts 和 wear.ts。",
  },
  {
    id: "house",
    name: "房子",
    how: "形状和墙、屋顶、门窗的料分开",
    path: "src/assets/houses",
    more: "房子只管底墙、坡面和门窗开在哪；墙由 clad.ts 一块块砌，屋顶由 cover.ts 照着坡面铺，门窗在 fit.ts 和 openings.ts。",
  },
  {
    id: "water",
    name: "水和冰",
    how: "波从真实的水线推开，裂缝按折射往下长",
    path: "src/engine/water",
    more: "水面问的是同一张“离岸多远”的图；波纹贴着东西真正的水线往外推；冰里的裂缝顺着折过的视线求交点，所以换角度看也在里面。",
  },
  {
    id: "light",
    name: "光",
    how: "十几个时刻，连成一条平滑的曲线",
    path: "src/engine/sky",
    more: "每个时刻写一套光、天空、暗部和空气，中间用平滑的曲线接上；暗部往这一刻天空的颜色上靠；太阳低的时候影子淡、边软。",
  },
];
/** 复制给 agent 的那一段 */
export const promptOf = ({ name, path, more }: Tech) =>
  `参考「茸茸」源码里的 ${path}，把“${name}”的效果移植到我的项目。\n` +
  `先读 docs/how.md 和这部分代码，弄清原理：${more}\n` +
  `再看我这边用的引擎和代码结构，说明打算怎么接、改哪些文件，然后动手。画面、动画和手感以「茸茸」为准，代码不用照搬。`;

/** 横着弯弯的一道，厘米 */
const BEND: Pt[] = [
    [-86, 26],
    [-30, -10],
    [32, 10],
    [88, -26],
  ],
  LONG = BEND.map(([x, z]): Pt => [x * 1.3, z]),
  BROOK: Pt[] = [
    [-168, -8],
    [-60, 8],
    [60, -8],
    [168, 8],
  ];
/** 路从跟前弯弯地走到地那头 */
const ROAD: Pt[] = [
  [30, 150],
  [-26, 60],
  [24, -40],
  [-34, -150],
];
const strokesOf = (a: Asset, seed: number) => {
  const o = { seed };
  if (a.group === "path" && a.place === "line") return [line(a.id, ROAD, { ...o, k: 1.25 })];
  if (a.wet) return [dot("pond", 0, 0, { k: 1.25 }), dot(a.id, 0, 6, o)];
  if (a.place === "point") return [dot(a.id, 0, 0, o)];
  if (a.rigid && a.id !== "dock")
    return [
      line("stream", BROOK, { k: 1.15 }),
      line(
        a.id,
        [
          [0, 74],
          [0, -74],
        ],
        o,
      ),
    ];
  if (a.id === "ford-stones")
    return [
      line("stream", BROOK, { k: 1.3 }),
      line(
        a.id,
        [
          [-8, 70],
          [6, -70],
        ],
        o,
      ),
    ];
  if (a.id === "dock")
    return [
      ring("stream", 0, -30, 130, 82, { wobble: 0.06 }),
      line(
        a.id,
        [
          [0, 84],
          [0, -22],
        ],
        o,
      ),
    ];
  if (a.group === "plant") return [ring(a.id, 0, 0, 84, 62, { ...o, square: 0.3 })];
  return [line(a.id, a.group === "build" || a.id === "stream" ? LONG : BEND, o)];
};
/** 窗里只摆一件：小块地，别的都收走 */
export const standing = (id: string, seed: number, own?: Own, hour?: number): { doc: Doc; owner: string } => {
  const doc = clone(origin),
    list = strokesOf(assetOf(id)!, seed);
  if (own) {
    const [s] = decode(list[list.length - 1]);
    s.thing!.own = own;
    list[list.length - 1] = encode([s]);
  }
  doc.paint.strokes = list.join(";");
  doc.scene.ball = false;
  doc.area.shrubs = 0;
  if (hour !== undefined) doc.day.time = hour;
  return { doc, owner: `${id}~${seed}` };
};
