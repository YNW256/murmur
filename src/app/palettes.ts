/** 整套配色：瓦、墙、木头、石头、布各给一个颜色，所有摆件跟着换。只动颜色，形状不变 */
import { ASSETS, kitDefaults } from "../assets";
import { ink } from "../engine/kit/clay";
import type { Knob, Values } from "../engine/things/types";

/** brick 是砖墙，paint 是漆过的横木板：换了配色它们跟着换，砖还是砖，漆还是浅的 */
type Role = "roof" | "wall" | "wood" | "stone" | "cloth" | "brick" | "paint";
/** 原来那一套里，这几样大致是什么颜色 */
const FROM: Record<Role, string> = {
  roof: "#df9173",
  wall: "#ffe6c9",
  wood: "#b48b68",
  stone: "#bfb1a4",
  cloth: "#e0806c",
  brick: "#cf957f",
  paint: "#f5eee1",
};
export type Palette = { id: string; name: string } & Partial<Record<Role, string>>;
export const PALETTES: Palette[] = [
  { id: "plain", name: "原味" },
  {
    id: "slate",
    name: "青瓦",
    roof: "#8aa2b0",
    wall: "#f8f1e3",
    wood: "#98755f",
    stone: "#b9b9b6",
    cloth: "#6d9cba",
    brick: "#b98b80",
    paint: "#e8eef0",
  },
  {
    id: "mint",
    name: "薄荷",
    roof: "#83bfa8",
    wall: "#fff4df",
    wood: "#c89f76",
    stone: "#c4bcae",
    cloth: "#f0b761",
    brick: "#d9a58c",
    paint: "#dcefe4",
  },
  {
    id: "sakura",
    name: "樱粉",
    roof: "#eaa0ac",
    wall: "#fff3ef",
    wood: "#bd9581",
    stone: "#c9bab6",
    cloth: "#b494cb",
    brick: "#d7a09b",
    paint: "#fbe6e6",
  },
  {
    id: "forest",
    name: "深林",
    roof: "#7f9b69",
    wall: "#f1e0bf",
    wood: "#8f6a51",
    stone: "#abac9f",
    cloth: "#d27a4d",
    brick: "#b17f68",
    paint: "#e6e6cf",
  },
  {
    id: "wheat",
    name: "麦黄",
    roof: "#e4b768",
    wall: "#fff4dc",
    wood: "#b07e56",
    stone: "#c9b99f",
    cloth: "#cf6d57",
    brick: "#d49b72",
    paint: "#fbecc6",
  },
  {
    id: "wisteria",
    name: "紫藤",
    roof: "#a99ccd",
    wall: "#fbf2f1",
    wood: "#a88983",
    stone: "#bbb5c0",
    cloth: "#f0b49b",
    brick: "#bd9396",
    paint: "#e9e2f3",
  },
  {
    id: "brick",
    name: "红砖",
    roof: "#7d858e",
    wall: "#e4ab91",
    wood: "#8b604c",
    stone: "#b8aba2",
    cloth: "#f0d6a6",
    brick: "#c4816b",
    paint: "#efe0cf",
  },
];
/** 名字各式各样，但都是“店里那块布、箱子上那层漆”：点缀用的颜色 */
const CLOTH = new Set(
  (
    "market-stall:cloth tent:cloth lighthouse:stripe city-gate:cloth castle:cloth little-stage:curtain rowboat:paint " +
    "bicycle:paint mailbox:paint mushroom-house:cap yurt:trim raft:trim balloon:a parasol:a hammock:a kite:a picnic:cloth"
  ).split(" "),
);
/** 这个颜色归哪一类，不归哪类的（花、叶、灯光）不动 */
const roleOf = (id: string, k: Knob): Role | undefined => {
  if (CLOTH.has(id + ":" + k.key)) return "cloth";
  if (k.key === "roof") return "roof";
  if (k.name === "墙" || k.name === "灰泥颜色") return "wall";
  if (k.name === "砖的颜色") return "brick";
  if (k.name === "横板的漆") return "paint";
  if (k.name === "石片颜色") return "stone";
  if (/木|桩|竖板|^门$|^板$|^墙板$|^柱子|^侧面$|^锯/.test(k.name)) return "wood";
  /* 木桩路上的年轮和树皮跟着锯口一起换，不然新木头配着旧树皮 */
  if (id === "log-path" && /^(line|bark)$/.test(k.key)) return "wood";
  const group = ASSETS.find((a) => a.id === id)!.group;
  if (/^(石头|台阶)$/.test(k.name) || (group === "stone" && /^(base|light|shade|edge)$/.test(k.key)))
    return "stone";
  if (
    group === "path" &&
    id !== "board-path" &&
    /^(base|light|shade|edge)$/.test(k.key) &&
    id !== "brick-path"
  )
    return "stone";
  return undefined;
};

/* 在看着均匀的色彩空间里加减，深浅和鲜艳都不会跑 */
type Lab = [number, number, number];
const lab = (hex: string): Lab => {
  const { r, g, b } = ink(hex),
    l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b),
    m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b),
    s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
};
const hex = ([L, a, b]: Lab) => {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3,
    m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3,
    s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3,
    c = ink("#000").setRGB(
      ...([
        4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
        -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
        -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
      ].map((v) => Math.min(1, Math.max(0, v))) as Lab),
    );
  return "#" + c.getHexString();
};
/** 色卡上画的五个颜色 */
export const paints = (p: Palette): Record<Role, string> => ({ ...FROM, ...p });
/** 各样东西本来就深深浅浅、偏红偏黄，换了颜色也留着这点差别 */
const KEEP: Record<Role, number> = {
  roof: 0.35,
  wall: 0.5,
  wood: 0.9,
  stone: 1,
  cloth: 0.35,
  brick: 0.5,
  paint: 0.6,
};
const made = new Map<string, Values>();
/** 这一套要改的那些颜色，键是“东西:颜色” */
export const paletteOf = (p: Palette): Values => {
  let out = made.get(p.id);
  if (out) return out;
  out = {};
  const base = kitDefaults();
  for (const a of ASSETS)
    for (const k of a.knobs) {
      const role = k.t === "col" ? roleOf(a.id, k) : undefined;
      if (!role) continue;
      const key = a.id + ":" + k.key,
        own = base[key] as string,
        to = p[role];
      if (!to) {
        out[key] = own;
        continue;
      }
      const [o, f, t] = [lab(own), lab(FROM[role]), lab(to)];
      out[key] = hex([0, 1, 2].map((i) => t[i] + (o[i] - f[i]) * KEEP[role]) as Lab);
    }
  made.set(p.id, out);
  return out;
};
/** 现在是哪一套。自己又改过一两个颜色的，不算任何一套 */
export const paletteNow = (kit: Values) =>
  PALETTES.find((p) => Object.entries(paletteOf(p)).every(([k, v]) => kit[k] === v))?.id;
