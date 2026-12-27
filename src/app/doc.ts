import { ASSETS, kitOf } from "../assets";
import type { Values } from "../engine/things/types";
import { defaults, type Doc } from "../engine/params";
import { ownOf, setOwn } from "./own";

export type { Doc };
/** 写成一行字的一整套，读回来。摆件的数在字里只有改过的，要重新接上平常的，见 kitOf */
export const parse = (text: string): Doc => {
  const d = JSON.parse(text) as Doc;
  d.kit = kitOf(d.kit);
  return d;
};
export const clone = (d: Doc) => parse(JSON.stringify(d));
/**
 * 台上自己记的一份：“要变成什么样”“摆成了什么样”。摆件的数那一组不抄，大家用同一个；
 * 改它的人（下面的 put、tint）换一个新的，不在原处改。各组的先后照旧：两份一样不一样，是写成字来比的（same）
 */
export const copy = (d: Doc): Doc =>
  Object.fromEntries(
    Object.entries(d).map(([k, v]) => [k, k === "kit" ? v : JSON.parse(JSON.stringify(v))]),
  ) as unknown as Doc;
export const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);

/** 原来的样子 */
export const origin: Doc = { ...defaults, kit: kitOf() };
/** 几套现成的。点到了才照着默认的抄一份 */
const preset = (change: (d: Doc) => void) => {
  let made: Doc | undefined;
  return () => {
    if (!made) change((made = clone(origin)));
    return made!;
  };
};
/** 推荐搭配：一片一色、影子按整片算、按棵分，都开一点 */
export const idea = preset((d) => {
  Object.assign(d.rules, { flat: 0.6, whole: 1, crisp: 0.85, deep: 0.34 });
  d.plant.amount = 0.6;
});
export const dawn = preset((d) => {
  d.area.size = "meadow";
  d.day.time = 6.2;
  d.day.mist = 0.75;
});
export const dusk = preset((d) => {
  d.area.size = "meadow";
  d.day.time = 17.6;
  d.lights.cloudOpacity = 0.4;
  d.scene.cloud = true;
});
export const night = preset((d) => {
  d.area.size = "meadow";
  d.day.time = 21.6;
  d.day.flies = 0.85;
  d.day.glow = 0.9;
});

export const fall = preset((d) => {
  d.area.size = "meadow";
  d.area.woods = 0.6;
  d.area.rocks = 0.2;
  d.look.autumn = 0.85;
  d.day.time = 15.6;
  d.scene.cloud = true;
});
export const snowy = preset((d) => {
  d.area.size = "meadow";
  d.area.woods = 0.55;
  d.area.trees = "pine";
  d.area.rocks = 0.3;
  d.look.snow = 0.85;
  d.day.time = 9;
  d.day.mist = 0.5;
});
/** 雨天：下午的一场不大不小的雨，把“雨”拉回 0 就能等到彩虹 */
export const rainy = preset((d) => {
  d.area.size = "meadow";
  d.area.woods = 0.45;
  d.area.rocks = 0.25;
  d.weather.rain = 0.75;
  d.day.time = 15.2;
  d.day.mist = 0.6;
  d.scene.cloud = true;
});

/** 一串笔画里，只留摆着的，或者只留画出来的 */
export const onlyPlaced = (strokes: string) =>
    strokes
      .split(";")
      .filter((s) => s[0] === "@")
      .join(";"),
  onlyPainted = (strokes: string) =>
    strokes
      .split(";")
      .filter((s) => s && s[0] !== "@")
      .join(";");

type Bag = Record<string, Record<string, unknown>>;
/** 按“组.键”读写，界面上的每个滑块都这样指到自己的数 */
export const at = (d: Doc, path: string) => {
  const [a, b] = path.split(".");
  if (a === "own") return ownOf(d.paint.strokes, d.kit, b);
  return (d as Bag)[a][b];
};
export const put = (d: Doc, path: string, v: unknown) => {
  const [a, b] = path.split(".");
  if (a === "own") d.paint.strokes = setOwn(d.paint.strokes, d.kit, b, v as string);
  else if (a === "kit") tint(d, { [b]: v as string });
  else (d as Bag)[a][b] = v;
};
/** 摆件的数一次换上好几个：整套配色 */
export const tint = (d: Doc, values: Values) => {
  d.kit = kitOf({ ...d.kit, ...values });
};
/** 读外来的数值：只收认识的键和对得上的类型，其余用默认 */
export const absorb = (v: unknown): Doc => {
  const d = clone(origin),
    given = (v ?? {}) as Bag,
    /* 摆件的数只看写在它身上的，没写的就是当时没有 */
    from: Bag = given.kit ? { ...given, kit: { ...given.kit } } : given,
    to = d as Bag;
  for (const group of Object.keys(to))
    /* 平常的那些不在 to 身上，得照着外来的这一份一个个看 */
    for (const key of Object.keys((group === "kit" ? from.kit : to[group]) ?? {})) {
      const x = from[group]?.[key];
      if (typeof x === typeof to[group][key] && (typeof x !== "number" || Number.isFinite(x)))
        to[group][key] = x;
    }
  /* 没有这个说法的，用默认的 */
  for (const a of ASSETS)
    for (const k of a.knobs) {
      const id = `${a.id}:${k.key}`;
      if (k.t === "sel" && Object.hasOwn(d.kit, id) && !k.options.some(([o]) => o === d.kit[id]))
        d.kit[id] = k.at;
    }
  d.kit = kitOf(d.kit);
  return d;
};
