import { VARY, varied } from "./vary";
import type { Asset, Values } from "./types";

/**
 * 能摆的东西的名册。引擎只认登记在这里的，不管一共有哪些、是谁写的；登记的那一头在 src/assets。
 * 只想要引擎的，自己写几样、叫一声 enroll 就能摆
 */
export const ASSETS: Asset[] = [];
const BY = new Map<string, Asset>();
export const assetOf = (id: string) => BY.get(id);
/** 登记一批。先登记的排在前面，同名的后来的顶掉先来的 */
export const enroll = (list: Asset[]) => {
  for (const a of list) {
    const was = BY.get(a.id);
    if (was) ASSETS[ASSETS.indexOf(was)] = a;
    else ASSETS.push(a);
    BY.set(a.id, a);
    for (const k of a.knobs) USUAL[`${a.id}:${k.key}`] = k.at;
  }
};

/** 每样东西每个数平常是多少，键是“东西:数” */
const USUAL: Values = Object.assign(Object.create(null), { [VARY]: 1 });
export const kitDefaults = (): Values => ({ ...USUAL });
/**
 * doc.kit 就是它：身上只写改过的，没改过的到平常那一份（它的原型）里去找，所以问哪个键都有答案。
 * 旋钮有七千多个，都写在身上的话，每存一步、抄一份、比一比都要带着它们走一趟。
 * “样式差异”总是写着：没有它的，就是还不分样子的时候存的
 */
export const kitOf = (values: Values = {}): Values => {
  const changed = Object.entries({ [VARY]: USUAL[VARY], ...values })
    .filter(([k, v]) => k === VARY || v !== USUAL[k])
    /* 先改哪个后改哪个，写出来都是一样的，才好比 */
    .sort(([a], [b]) => (a < b ? -1 : 1));
  return Object.assign(Object.create(USUAL), Object.fromEntries(changed));
};
/** 它的全部数。own 是这一件单独调过的；seed 是第几号种子：每件各有各的样子（things/vary.ts），不给就是平常那副 */
export const valuesOf = (a: Asset, kit: Values, own?: Values, seed?: number): Values => {
  const cur = Object.fromEntries(
    a.knobs.map((k) => {
      const mine = own?.[k.key];
      return [k.key, typeof mine === typeof k.at ? mine! : (kit[`${a.id}:${k.key}`] ?? k.at)];
    }),
  );
  if (seed === undefined) return cur;
  return varied(a, cur, {
    set: (key) => (kit[`${a.id}:${key}`] ?? plainOf(a, key)) !== plainOf(a, key),
    own,
    seed,
    much: +(own?.vary ?? kit[VARY] ?? 1),
  });
};
const plainOf = (a: Asset, key: string) => a.knobs.find((k) => k.key === key)?.at;
