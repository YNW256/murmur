/**
 * 全部场景。加一处：在这个文件夹里写一个配方，末尾 export default，就有了；删掉文件，就没有了。
 * 打开网页时只有名字，用到哪一处才去摆哪一处：一次把几十处都摆出来要多等一百多毫秒
 */
import { clone, type Doc } from "../app/doc";
import type { View } from "./kit/plan";
import { SHELVES, staged, type Recipe, type Shot } from "./kit/recipe";
import { compose as rolled } from "./kit/roll";
import { FOUND } from "./registry.generated";

/** 配方里随手写上去的旋钮，交出去之前收整齐（assets 的 kitOf）：打开以后才认得出“现在台上的就是这一处” */
const neat = <S extends Shot>(s: S): S => ({ ...s, doc: clone(s.doc) });
/** 随机生成一处 */
export const compose = (...a: Parameters<typeof rolled>) => neat(rolled(...a));
export { SHELVES };
export type { Shot, View };
export type Scene = Pick<Recipe, "id" | "name" | "shelf"> & {
  wide: boolean;
  /** 招牌那一副 */ readonly doc: Doc;
  readonly look: View;
  /** 第 n 种样子，0 是招牌 */ take(n: number): Shot;
};
export const SCENES: Scene[] = (FOUND as Recipe[])
  .slice()
  .sort((a, b) => SHELVES.indexOf(a.shelf) - SHELVES.indexOf(b.shelf) || (a.at ?? 50) - (b.at ?? 50))
  .map((r) => {
    let best: Shot | undefined;
    const sign = () => (best ??= neat(staged(r)));
    return {
      id: r.id,
      name: r.name,
      shelf: r.shelf,
      wide: !!r.wide,
      get doc() {
        return sign().doc;
      },
      get look() {
        return sign().look;
      },
      take: (n) => (n ? neat(staged(r, (r.best ?? 1) + n)) : sign()),
    };
  });
export const sceneOf = (id: string) => SCENES.find((s) => s.id === id);
