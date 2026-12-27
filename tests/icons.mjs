/**
 * 滑块、开关前面的小图：每一根都要有自己的图，设置里的也一样，从头拖到尾要看得出变化，画得干净（不用位图、字、滤镜，没有坏数），
 * 一张也别太重。不开浏览器，只看画出来的 SVG。
 */
import { bundle } from "./node.mjs";
const { ASSETS, plainKnob, picture, pages } = await bundle(`
export { ASSETS } from "ROOT/src/assets";
export { plainKnob } from "ROOT/src/ui/art/knobs";
export { picture } from "ROOT/src/ui/art";
export { pages } from "ROOT/src/ui/schema";
`);
const HEAVY = 80_000,
  bad = [],
  say = (a, k, why) => bad.push(`没过   ${a.name}「${k.name}」${why}`);
let n = 0;
for (const a of ASSETS)
  for (const k of a.knobs) {
    if (k.t !== "num" && k.t !== "tog") continue;
    n++;
    if (plainKnob(a.id, k.name)) say(a, k, "还没有自己的图");
    const [lo, hi] = k.t === "tog" ? [0, 1] : [k.min, k.max],
      all = [0, 0.25, 0.5, 0.75, 1].map((t) => picture(`kit.${a.id}:${k.key}`, t, lo + (hi - lo) * t));
    if (all[0] === all[4]) say(a, k, "从头拖到尾，图没有变");
    if (all.some((s) => /<image|<text|filter[=:]|Gradient/.test(s))) say(a, k, "用了位图、字或者滤镜");
    if (all.some((s) => /NaN|undefined|Infinity/.test(s))) say(a, k, "画的时候算出了坏数");
    const most = Math.max(...all.map((s) => s.length));
    if (most > HEAVY) say(a, k, `一张图 ${Math.round(most / 1000)} KB，太重`);
  }
/* 设置里的：没有图，左边就空一块 */
for (const page of pages)
  for (const part of page.parts ?? [page])
    for (const i of part.groups.flatMap((g) => g.items)) {
      if (i.t !== "num" && i.t !== "tog") continue;
      n++;
      const [lo, hi] = i.t === "tog" ? [0, 1] : [i.min, i.max],
        ends = [picture(i.path, 0, lo), picture(i.path, 1, hi)];
      if (!ends[0] || !ends[1]) say({ name: part.name }, i, "没有图");
      else if (ends[0] === ends[1]) say({ name: part.name }, i, "从头拖到尾，图没有变");
    }
for (const l of bad) console.log(l);
console.log(`滑块的小图：看了 ${n} 根${bad.length ? `，${bad.length} 处没过` : "，都有自己的图"}`);
process.exit(bad.length ? 1 : 0);
