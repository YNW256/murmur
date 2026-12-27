/** 摆着的某一件自己的参数。写法是 own.编号|哪个数，读写都落在它那一笔上，没单独调过的就是同类的数 */
import { assetOf, valuesOf } from "../assets";
import { decode, encode, lookOf } from "../engine/paint/strokes";
import type { Values } from "../engine/things/types";

export const ownPath = (owner: string, key: string) => `own.${owner}|${key}`;
const cut = (rest: string) => {
  const at = rest.lastIndexOf("|");
  return [rest.slice(0, at), rest.slice(at + 1)] as const;
};
/** own.编号|数 → kit.名字:数。同类的那一份，配图、名字都照它找 */
export const kindPath = (path: string) => {
  if (!path.startsWith("own.")) return path;
  const [owner, key] = cut(path.slice(4));
  return `kit.${owner.split("~")[0]}:${key}`;
};
/** 一串笔画里，这个编号是第几笔。编号的算法和 things/placing.ts 里一样 */
export const locate = (list: string[], owner: string) => {
  const twins = new Map<string, number>();
  for (let i = 0; i < list.length; i++) {
    if (list[i][0] !== "@") continue;
    const [id, , seed] = list[i].slice(1).split(" ")[0].split("~"),
      name = `${id}~${+seed}`,
      n = twins.get(name) ?? 0;
    twins.set(name, n + 1);
    if (name + (n ? "~" + n : "") === owner) return i;
  }
  return -1;
};
const strokeAt = (text: string, owner: string) => {
  const list = text ? text.split(";") : [],
    i = locate(list, owner);
  return i < 0 ? undefined : { list, i, stroke: decode(list[i])[0] };
};
/** 没单独调过的时候是几：同款的数，加上这个种子自己的变化 */
const usual = (kit: Values, thing: { id: string; seed: number; own?: Values } | undefined, key: string) => {
  const a = thing && assetOf(thing.id);
  if (!a) return undefined;
  const { [key]: _, ...own } = thing.own ?? {};
  return valuesOf(a, kit, own, lookOf(thing.seed))[key];
};

export const ownOf = (strokes: string, kit: Values, rest: string) => {
  const [owners, key] = cut(rest),
    [owner] = owners.split("+");
  const [id, seed] = owner.split("~"),
    thing: { id: string; seed: number; own?: Values } = strokeAt(strokes, owner)?.stroke?.thing ?? {
      id,
      seed: +seed || 0,
    };
  return thing.own?.[key] ?? usual(kit, thing, key);
};
/** 改这一件的一个数，返回新的一串笔画。几件一起改的，编号用加号连着 */
export const setOwn = (strokes: string, kit: Values, rest: string, v: number | string | boolean): string => {
  const [owners, key] = cut(rest);
  return owners.split("+").reduce((s, owner) => setOne(s, kit, owner, key, v), strokes);
};
/** 改回和同类一样，就不单独记了 */
const setOne = (strokes: string, kit: Values, owner: string, key: string, v: number | string | boolean) => {
  const at = strokeAt(strokes, owner),
    thing = at?.stroke?.thing;
  if (!at || !thing) return strokes;
  const own = { ...thing.own, [key]: v };
  if (v === usual(kit, thing, key)) delete own[key];
  at.list[at.i] = encode([{ ...at.stroke, thing: { ...thing, own } }]);
  return at.list.join(";");
};
