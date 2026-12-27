/** 样式：一件东西除了大小、朝向、位置以外的全部数。能复制、粘贴、存起来 */
import { assetOf, valuesOf } from "../assets";
import { decode, encode, lookOf, type Own } from "../engine/paint/strokes";
import type { Asset, Knob, Values, Zone } from "../engine/things/types";
import type { Doc } from "./doc";
import { locate } from "./own";
import { zoneOf } from "./zones";

export type Style = { id: string; values: Values };
/** 不同的东西之间，只带过去这几个部位的料和颜色；多高多长这些留着自己的 */
const SHARED = new Set<Zone>([
  "wall",
  "roof",
  "open",
  "trim",
  "surface",
  "crown",
  "flower",
  "trunk",
  "base",
  "lamp",
]);
/** 只管铺满一整片、起笔朝哪的，不算样式 */
const isStyle = (a: Asset, k: Knob) => zoneOf(a, k) !== "lot";

export const styleOf = (d: Doc, owner: string): Style | undefined => {
  const list = d.paint.strokes.split(";"),
    i = locate(list, owner),
    thing = i < 0 ? undefined : decode(list[i])[0]?.thing,
    a = thing && assetOf(thing.id);
  if (!a) return undefined;
  const all = valuesOf(a, d.kit, thing.own, lookOf(thing.seed));
  return {
    id: a.id,
    values: Object.fromEntries(a.knobs.filter((k) => isStyle(a, k)).map((k) => [k.key, all[k.key]])),
  };
};
/** 这个数能不能照搬到 k 上 */
const fits = (k: Knob, v: Values[string] | undefined) => {
  if (typeof v !== typeof k.at) return false;
  if (k.t === "sel") return k.options.some(([o]) => o === v);
  if (k.t === "num") return (v as number) >= k.min && (v as number) <= k.max;
  return true;
};
/** 把一套样式穿到 a 身上，能穿上哪几个数 */
export const wear = (a: Asset, s: Style): Values =>
  Object.fromEntries(
    a.knobs.flatMap((k) => {
      const v = s.values[k.key];
      if (!isStyle(a, k) || !fits(k, v)) return [];
      if (s.id !== a.id && (!SHARED.has(zoneOf(a, k)) || k.t === "num")) return [];
      return [[k.key, v]];
    }),
  );
/** 给这几件都穿上，返回新的一串笔画；一个数都用不上的不动 */
export const dress = (d: Doc, owners: string[], s: Style) => {
  const list = d.paint.strokes.split(";");
  let n = 0;
  for (const o of owners) {
    const i = locate(list, o),
      stroke = i < 0 ? undefined : decode(list[i])[0],
      a = assetOf(stroke?.thing?.id ?? "");
    if (!stroke?.thing || !a) continue;
    const got = wear(a, s);
    if (!Object.keys(got).length) continue;
    const usual = valuesOf(a, d.kit, undefined, lookOf(stroke.thing.seed)),
      own: Own = { ...stroke.thing.own, ...got };
    for (const k of Object.keys(got)) if (own[k] === usual[k]) delete own[k];
    list[i] = encode([
      { ...stroke, thing: { ...stroke.thing, own: Object.keys(own).length ? own : undefined } },
    ]);
    n++;
  }
  return n ? list.join(";") : undefined;
};
/** 现在穿的是不是这一套 */
export const wearing = (d: Doc, owner: string, s: Style) => {
  const now = styleOf(d, owner);
  return (
    !!now &&
    now.id === s.id &&
    Object.entries(now.values).every(([k, v]) => s.values[k] === undefined || s.values[k] === v)
  );
};
