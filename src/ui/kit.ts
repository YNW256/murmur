/** 面板里“摆件”那一页：现在选中的那样东西有哪些数能调 */
import { ownPath } from "../app/own";
import { ASSETS, assetOf } from "../assets";
import { lookOf } from "../engine/paint/strokes";
import { needsOf, type Asset, type Group as Kind, type Knob, type Wish } from "../engine/things/types";
import { partsOf } from "../app/zones";
import type { Group, Item, Only, Page } from "./schema";
import { named } from "./lang/lang";
import { titleOf } from "./names";
import { pictures } from "./pictures";
import { get } from "./session";
import { keep, read } from "./store";

export const thumbOf = (id: string) => {
  const t = pictures("thumbs")[id];
  return t ? `<img alt="" src="${t}">` : `<span class="ph"></span>`;
};
/** 按住拖着画的那几样，角上有一小道弯线 */
export const drawnMark = (id: string) =>
  assetOf(id)?.place === "line"
    ? '<i class="drawn"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 13.500C6 6 9 6 10 10S14 14 17 6.500" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg></i>'
    : "";
/** 托盘和面板里一类一类的顺序 */
export const GROUPS: [Kind, string][] = [
  ["stone", "石头"],
  ["path", "路"],
  ["tree", "树"],
  ["shrub", "灌木"],
  ["plant", "花草"],
  ["fence", "围栏"],
  ["prop", "小物"],
  ["yard", "院子"],
  ["lamp", "灯"],
  ["water", "水和桥"],
  ["build", "房子"],
];
/** 这一类里有哪些 */
export const inGroup = (g: Kind) =>
  ASSETS.filter((a) => a.group === g || (g === "fence" && a.group === "vine"));
export const kitPath = (id: string, key: string) => `kit.${id}:${key}`;
const pathOf = (id: string, key: string) =>
  kit.owner && kit.one ? ownPath(kit.owner, key) : kitPath(id, key);
/** 选中了某一件，“混着”就照它的种子算：墙其实是灰泥的，石块多大就用不着 */
const seedOf = () => (kit.owner ? lookOf(+kit.owner.split("~")[1]) : undefined);
/**
 * 调的是同款时，场上那几件各有各的样子：默认的木桶空着，可种子抽到的有装着花的，花的颜色就还用得着。
 * 房子的料太多，全露出来反而找不着，照默认那副算
 */
const drawn = (id: string, { key, is, over }: Wish) => {
  const a = assetOf(id)!,
    by = a.knobs.find((k) => k.key === key);
  if ((kit.owner && kit.one) || a.group === "build") return false;
  if (over !== undefined && by?.t === "num")
    return (Array.isArray(by.roam) ? by.roam[1] : by.at + (by.roam ?? 0)) > over;
  if (by?.t !== "sel") return false;
  return !!by.roam?.some((o) => is.includes(o)) || !!a.cast?.some((c) => is.includes(String(c[key])));
};
const onlyOf = (id: string, n: Wish): Only => {
  const some = drawn(id, n),
    at = assetOf(id)!.knobs.find((k) => k.key === n.key)?.at;
  return {
    path: pathOf(id, n.key),
    fits: (now) => n.fits(now) || (some && now === at),
    ...(n.or && { or: onlyOf(id, n.or) }),
  };
};
/** 参数里的米是照原大小写的。大小总表（assets/scale.ts）乘过，自己又拉大拉小过，合起来是几倍 */
export const realOf = (a: Asset, r = a.span) =>
  (a.place === "point" || a.group === "fence" ? r : a.span) / (a.full ?? a.span);
/** 有的词在这样摆件上是另一个意思，译文单独挑 */
const spoken = (id: string, i: Item): Item => {
  const { name } = assetOf(id)!;
  i.name = named(name, i.name);
  if (i.t === "sel") i.options = i.options.map(([v, l]) => [v, named(name, l)]);
  return i;
};
const itemOf = (id: string, k: Knob): Item => ({
  ...spoken(id, plainItem(pathOf(id, k.key), k)),
  ...(k.t === "num" &&
    /米$/.test(k.u ?? "") && {
      real: () => {
        const a = assetOf(id)!;
        return realOf(a, kit.owner ? a.span * get<number>("item.size") : a.span);
      },
    }),
  ...(k.needs && {
    only: needsOf(assetOf(id)!, k, seedOf()).map((n) => onlyOf(id, n)),
  }),
});
const plainItem = (path: string, k: Knob): Item => {
  if (k.t === "num")
    return {
      t: "num",
      path,
      name: titleOf(k.name),
      min: k.min,
      max: k.max,
      step: k.step,
      u: k.u,
      k: k.k,
      d: k.d,
    };
  if (k.t === "col") return { t: "col", path, name: titleOf(k.name) };
  if (k.t === "tog") return { t: "tog", path, name: titleOf(k.name) };
  return { t: "sel", path, name: titleOf(k.name), options: k.options, looks: k.looks };
};
/** 正在看哪一样。选中了场上的某一件，owner 是它的编号；one 是只改这一件，不动同款 */
export const kit = {
  id: read<string>(".kit", ASSETS[0].id),
  owner: undefined as string | undefined,
  one: true,
};
export const onKit = new Set<() => void>();
export const showKit = (id: string, owner?: string) => {
  if (!assetOf(id) || (kit.id === id && kit.owner === owner)) return;
  if (kit.id !== id) keep(".kit", id);
  kit.id = id;
  kit.owner = owner;
  /* 换了一件，又从“只改这一件”开始：上一件连着同款，不等于这一件也要 */
  kit.one = true;
  for (const f of onKit) f();
};
/** 只改这一件，还是同款一起改 */
export const justOne = (one: boolean) => {
  if (kit.one === one) return;
  kit.one = one;
  for (const f of onKit) f();
};
/** 一格里的数：有图的预设在最前面，然后是形状，颜色单独一排，不常用的收着 */
const groupsOf = (id: string, name: string, knobs: Knob[], first: Item[] = []): Group[] => {
  const often = knobs.filter((k) => !k.more),
    rare = knobs.filter((k) => k.more),
    looks = often.filter((k) => k.t === "sel" && k.looks),
    colour = often.filter((k) => k.t === "col"),
    shape = often.filter((k) => !looks.includes(k) && k.t !== "col"),
    items = (l: Knob[]) => l.map((k) => itemOf(id, k));
  return [
    { name, plain: true, items: [...items(looks), ...first, ...items(shape)] },
    ...(colour.length ? [{ name: "颜色", plain: true, items: items(colour) }] : []),
    ...(rare.length ? [{ name: "更多", items: items(rare) }] : []),
  ].filter((g) => g.items.length);
};
/** 摆着的那一件才有的：多大、朝哪 */
const placed = (a: Asset): Item[] => [
  { t: "num", path: "item.size", name: "大小", min: 0.4, max: 2.6, step: 0.01, u: "倍", d: 2 },
  ...(a.place === "point"
    ? [{ t: "num", path: "item.yaw", name: "朝向", min: -180, max: 180, step: 1, u: "度", d: 0 } as Item]
    : []),
];
/** 参数卡：每个部位一页 */
export const cardPages = (id = kit.id): Page[] => {
  const a = assetOf(id) ?? ASSETS[0];
  return partsOf(a).map(({ zone, name, knobs }) => ({
    id: zone,
    name,
    groups: [
      ...(zone === "whole"
        ? [
            {
              name: "样式",
              plain: true,
              items: [{ t: "act", path: "kit.styles", name: "样式" }] as Item[],
            },
          ]
        : []),
      ...groupsOf(a.id, name, knobs, zone === "whole" && kit.owner ? placed(a) : []),
    ],
  }));
};
/** 全部摆件的数，撤销时报名字用 */
export const kitNames = () =>
  Object.fromEntries(
    ASSETS.flatMap((a) => a.knobs.map((k) => [kitPath(a.id, k.key), a.name + "：" + titleOf(k.name)])),
  );
