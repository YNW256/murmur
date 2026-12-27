/** 把做法跑一遍，抄下卡片，写到标准输出。只在打包、测试之前用，见 scripts/registry.mjs */
import type { Asset, Knob } from "../engine/things/types";
import order from "./order.txt";
import { FULL } from "./parcels/all.generated";

/** 托盘里的先后。没写到的排在后面 */
const RANK = new Map(order.split("\n").map((id, i) => [id.trim(), i])),
  rankOf = (a: Asset) => RANK.get(a.id) ?? 1e6;
/** 一模一样的旋钮（露土、晃动幅度……）只写一份，卡片上记它是第几个 */
const knobs: Knob[] = [],
  seen = new Map<string, number>();
const numbered = (k: Knob) => {
  const text = JSON.stringify(k);
  /* 带做法的（“混着”其实是哪一样）各归各的，后面要单独补上 */
  if ("meant" in k) return knobs.push(k) - 1;
  if (!seen.has(text)) seen.set(text, knobs.push(k) - 1);
  return seen.get(text)!;
};
const cards = Object.entries(FULL)
  .flatMap(([home, list]) => list.map((a) => ({ a, home })))
  .sort((p, q) => rankOf(p.a) - rankOf(q.a))
  .map(({ a: { pieces: _, lay: __, sown: ___, habit: ____, aim, knobs, ...said }, home }) => ({
    ...said,
    home,
    aims: !!aim,
    knobs: knobs.map(numbered),
  }));
export type Card = (typeof cards)[number];
export type Cards = { knobs: Knob[]; cards: Card[] };
console.log(JSON.stringify({ knobs, cards } satisfies Cards));
