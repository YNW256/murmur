/** 自己存下的样式：参数卡里能换，托盘里能直接摆 */
import { assetOf, valuesOf } from "../assets";
import type { Style } from "../app/dress";
import type { Own } from "../engine/paint/strokes";
import type { Group } from "../engine/things/types";
import { session } from "./session";
import { keep, read } from "./store";

export type Saved = { name: string; values: Style["values"]; img: string };
let mine = read<Record<string, Saved[]>>(".styles", {});
/** 改过几次，托盘上的那一片照它决定要不要重排 */
export const saved = { turn: 0 };
export const savedOf = (id: string) => mine[id] ?? [];
export const saveStyles = (id: string, l: Saved[]) => {
  mine = { ...mine, [id]: l };
  saved.turn++;
  keep(".styles", mine);
};
/** 这一类里存过的，写成“东西@样式” */
export const savedIn = (g: Group) =>
  Object.entries(mine).flatMap(([id, l]) =>
    assetOf(id)?.group === g ? l.map((s) => ({ key: `${id}@${s.name}`, id, ...s })) : [],
  );
/** “东西@样式”里那一套和平常不一样的数 */
export const ownFor = (pick: string | undefined): Own | undefined => {
  const [id, name] = (pick ?? "").split("@"),
    a = assetOf(id),
    s = name && savedOf(id).find((q) => q.name === name);
  if (!a || !s) return undefined;
  const usual = valuesOf(a, session.doc.kit),
    own = Object.fromEntries(Object.entries(s.values).filter(([k, v]) => k in usual && usual[k] !== v));
  /* 存的是哪副就是哪副，不再跟着种子换 */
  return { ...own, vary: 0 };
};
