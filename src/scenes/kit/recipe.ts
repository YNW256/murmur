/** 一处场景的配方：src/scenes 下一个文件写一处，末尾 export default */
import type { Doc } from "../../app/doc";
import { Plan, type View } from "./plan";

/** 相册里分几格，先后照这里 */
export const SHELVES = ["院子", "田园", "水边", "林间", "小镇", "古迹", "冬天"] as const;
export type Recipe = {
  id: string;
  name: string;
  shelf: (typeof SHELVES)[number];
  /** 在那一格里排第几 */ at?: number;
  /** 摆在草坡上。不写就是小块 */ wide?: boolean;
  /** 招牌是第几号种子。写死位置的（set）不看它，布局里抽的看它 */ best?: number;
  /** 招牌那一副左右对调 */ flip?: boolean;
  /** 招牌里房子和树都穿平常那一副：这一处是照着那几副的颜色、高矮调出来的 */ plain?: boolean;
  make(s: Plan): void;
};
export type Shot = { doc: Doc; look: View };
export const recipe = (r: Recipe) => r;
/** 按种子摆一处。seed 不给就是招牌 */
export const staged = (r: Recipe, seed = r.best ?? 1): Shot => {
  const s = new Plan(seed, !!r.wide, { id: r.id, nth: seed - (r.best ?? 1), flip: r.flip, plain: r.plain });
  r.make(s);
  /* 换来换去有几样没站下：空着的地方补几丛 */
  if (!s.still) s.settle("*far", "*flower", s.wide ? 13 : 12);

  return s.finish();
};
