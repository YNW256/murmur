/**
 * 摆这一处要用到哪几包做法，见 src/assets/index.ts。开场只取眼前这一处的，别的等画面出来以后趁空取；
 * 还没取完就换场景、放东西，先等它到，台上照旧
 */
import { ALL, homeOf, supply } from "../assets";
import { mayAdd } from "../engine/things/meet";
import type { Doc } from "./doc";
import { wildIn } from "./wild";

let full = false;
/** 摆着的每一件是什么，写法见 engine/paint/strokes.ts：@名字~… */
const placedIn = (strokes: string) => [...strokes.matchAll(/(?:^|;)@([^~ ;]+)/g)].map((m) => m[1]);
/** 摆这一处还差几包。都在了就返回空的，不用等 */
export const lacking = (d: Doc) => {
  if (full) return undefined;
  const ids = new Set([...placedIn(d.paint.strokes), ...wildIn(d)]),
    homes = new Set<string>();
  for (const id of ids) for (const n of [id, ...mayAdd(id)]) homes.add(homeOf(n) ?? "");
  return supply(homes);
};
/** 放这一样还差什么 */
export const lackingFor = (id: string) =>
  full ? undefined : supply([id, ...mayAdd(id)].map((n) => homeOf(n) ?? ""));
/** 剩下的也取来：一包一包来，中间让一让，不和画面抢 */
export const stockUp = async () => {
  for (const n of ALL) {
    const one = supply([n]);
    if (!one) continue;
    /* 没取成的不拦着后面的，真用到时会再试 */
    await one.catch(() => {});
    await new Promise((f) => setTimeout(f, 30));
  }
  full = !supply();
};
