/**
 * 摆件的卡片和做法对不对得上：不开浏览器。
 * 卡片是照着做法抄下来的（scripts/registry.mjs）。抄漏了，托盘、参数卡、存档看到的就和摆出来的不一样。
 */
import { bundle } from "./node.mjs";

const { FULL, text, PARCELS, assetOf, homeOf, ASSETS } = await bundle(`
export { FULL } from "ROOT/src/assets/parcels/all.generated";
export { PARCELS } from "ROOT/src/assets/parcels/index.generated";
export { ASSETS, assetOf, homeOf } from "ROOT/src/assets";
export { default as text } from "ROOT/src/assets/cards.generated.txt";`);
let passed = 0;
const failed = [],
  check = (name, ok, more = "") => {
    if (ok) return void passed++;
    failed.push(name);
    console.log("没过  ", name, more);
  };
/** 一样东西里能抄的都列出来：哪一处、是什么。做法记成“做法” */
const flat = (v, at = "", out = new Map()) => {
  if (typeof v === "function") return out;
  if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) flat(x, `${at}.${k}`, out);
  else if (v !== undefined) out.set(at, v);
  return out;
};
const { knobs, cards } = JSON.parse(text.slice(text.indexOf("\n") + 1)),
  card = new Map(cards.map((c) => [c.id, { ...c, knobs: c.knobs.map((i) => knobs[i]) }])),
  whole = Object.entries(FULL).flatMap(([home, list]) => list.map((a) => ({ a, home })));
check("一张不多，一张不少", card.size === whole.length && ASSETS.length === whole.length, [
  card.size,
  whole.length,
]);
check("每一包都登记了怎么取", Object.keys(FULL).join() === Object.keys(PARCELS).join());
for (const { a, home } of whole) {
  const { sown: _, habit: __, ...said } = a,
    [now, was] = [flat(card.get(a.id)), flat(said)],
    off = [...was]
      .filter(([k, v]) => !Object.is(now.get(k), v))
      .map(([k, v]) => `${k} 是 ${v}，抄成 ${now.get(k)}`);
  check(`${a.name}的卡片和做法一样`, !off.length, off.slice(0, 3).join("；"));
  check(`${a.name}找得到自己在哪一包`, homeOf(a.id) === home);
  check(`${a.name}的做法补上了`, assetOf(a.id).lay === a.lay && assetOf(a.id).pieces === a.pieces);
  a.knobs.forEach(
    (k, i) => "meant" in k && check(`${a.name}的“混着”认得`, assetOf(a.id).knobs[i].meant === k.meant),
  );
}
console.log(`卡片：过了 ${passed} 项${failed.length ? "，没过：" + failed.slice(0, 8).join("、") : ""}`);
if (failed.length) process.exitCode = 1;
