/**
 * 全部能摆的东西。加一样新的：写好它的文件，末尾 export default，就有了；删掉文件，就没有了。
 * 场景、预设里提到已经删掉的，会跳过去。
 *
 * 一样东西分成两半。卡片（名字、分类、旋钮、默认值）一打开就全在，托盘、参数卡、存档都只看它；
 * 做法（零件长什么样、怎么摆）按文件夹打成十来包，用到了才取，取来就补到卡片上，见 scripts/registry.mjs
 */
import { assetOf, enroll } from "../engine/things/catalog";
import type { Asset } from "../engine/things/types";
import type { Cards } from "./copy-cards";
import text from "./cards.generated.txt";
import { PARCELS } from "./parcels/index.generated";

export { ASSETS, assetOf, kitDefaults, kitOf, valuesOf } from "../engine/things/catalog";

const { knobs, cards }: Cards = JSON.parse(text.slice(text.indexOf("\n") + 1)),
  /** 做法在哪一包里 */ HOME = new Map(cards.map((c) => [c.id, c.home])),
  here = new Set<string>(),
  coming = new Map<string, Promise<void>>();
enroll(
  cards.map(({ home: _, aims, knobs: at, ...card }): Asset => {
    const late = (): never => {
      throw Error(`“${card.name}”的做法还没取来，先等 supply`);
    };
    return { ...card, knobs: at.map((i) => knobs[i]), pieces: late, lay: late, ...(aims && { aim: late }) };
  }),
);
/** 取来的一包，补到各自的卡片上。卡片还是原来那一张，谁手里拿着都跟着有了 */
export const teach = (name: string, list: Asset[]) => {
  for (const { knobs, ...how } of list) {
    const card = assetOf(how.id)!;
    Object.assign(card, how);
    knobs.forEach((k, i) => "meant" in k && Object.assign(card.knobs[i], { meant: k.meant }));
  }
  here.add(name);
};
export const homeOf = (id: string) => HOME.get(id);
export const ALL = Object.keys(PARCELS);
/** 把这几包取来。都已经在了就返回空的，不用等 */
export const supply = (names: Iterable<string> = ALL): Promise<unknown> | undefined => {
  const lack = [...new Set(names)].filter((n) => !here.has(n) && PARCELS[n]);
  if (!lack.length) return undefined;
  return Promise.all(
    lack.map((n) => {
      let one = coming.get(n);
      if (!one) {
        one = PARCELS[n]().then((m) => teach(n, m.default));
        /* 没取成（断了网），下回再试 */
        one.catch(() => coming.delete(n));
        coming.set(n, one);
      }
      return one;
    }),
  );
};
