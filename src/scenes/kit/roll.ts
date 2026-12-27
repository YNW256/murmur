/** 随机生成：抽一种气氛、一种合得来的布局、一个季节和时辰，照同一套规矩摆出来 */
import { PALETTES } from "../../app/palettes";
import type { Doc } from "../../app/doc";
import { air } from "./air";
import { LAYOUTS } from "./layouts";
import { glow } from "./parts";
import { Plan, type View } from "./plan";

/** hours 是这种气氛最好看的钟点，重复写就是多抽几回；trees 是草坡上远处的林子 */
const MOODS: Record<
  string,
  { luck: number; hours: number[]; trees?: string[]; mist?: number; rocks?: number }
> = {
  village: { luck: 2, hours: [9.6, 11, 14.5, 17.6, 20.2] },
  farm: { luck: 2, hours: [8.4, 11, 15.6, 17.4] },
  garden: { luck: 2, hours: [9, 11, 14.6, 17.4, 20], trees: ["blossom", "blossom", "mixed"] },
  valley: { luck: 2, hours: [7.2, 9.4, 12, 16.8], mist: 0.6, rocks: 0.35 },
  ruin: { luck: 1.4, hours: [7.2, 10, 17.6, 21], trees: ["pine", "mixed", "autumn"], rocks: 0.4 },
  camp: { luck: 1.4, hours: [18.4, 20.4, 21.4, 7.2], trees: ["pine", "pine", "mixed"] },
  town: { luck: 1.6, hours: [9.4, 12, 17.8, 19.8] },
  winter: { luck: 1.4, hours: [8.2, 11, 17.2, 19.6, 20.6], trees: ["pine"] },
  coast: { luck: 1.4, hours: [8.6, 11, 15, 17.6], rocks: 0.3 },
  east: { luck: 1.6, hours: [6.9, 9.4, 14, 17.4, 20.6], trees: ["blossom", "autumn", "mixed"], mist: 0.55 },
  festival: { luck: 1.2, hours: [17.8, 18.8, 19.6, 15] },
  wild: {
    luck: 1.4,
    hours: [7, 10, 17.2, 20.8],
    trees: ["mixed", "pine", "autumn"],
    mist: 0.55,
    rocks: 0.35,
  },
};
const NAMES: Record<string, string> = {
  yard: "院子",
  square: "小广场",
  walled: "小院",
  court: "围屋",
  lakeside: "湖边",
  brook: "溪边",
  valley: "溪谷",
  harbour: "码头",
  beach: "沙滩",
  lane: "巷子",
  market: "集市",
  orchard: "果园",
  plots: "菜园",
  fields: "田野",
  homestead: "田边",
  avenue: "小路",
  glade: "林间空地",
  hilltop: "坡顶",
  ruin: "古迹",
  camp: "营地",
  crossing: "路口",
};
const weighed = <V>(l: [V, number][], q: number): V => {
  let left = q * l.reduce((a, [, w]) => a + w, 0);
  for (const [v, w] of l) if ((left -= w) < 0) return v;
  return l[l.length - 1][0];
};
const nameOf = (d: Doc, layout: string) => {
  const t = d.day.time,
    when =
      d.weather.rain > 0
        ? "雨中"
        : d.look.snow > 0
          ? t > 18.5
            ? "雪夜"
            : "雪后"
          : t < 7.8
            ? "清晨"
            : t >= 19.4
              ? "夜里"
              : t >= 16.9
                ? "黄昏"
                : d.look.autumn > 0.3
                  ? "秋天"
                  : t >= 13.5
                    ? "午后"
                    : "上午";
  return `${when}的${NAMES[layout] ?? "一角"}`;
};
/** 按种子摆一处。wide 是摆在草坡上 */
export const compose = (
  seed: number,
  wide = false,
): { id: string; name: string; layout: string; mood: string; doc: Doc; look: View } => {
  const s = new Plan(seed, wide),
    /* 先抽气氛再抽布局：哪种气氛布局多，也不会老抽到它 */
    fits = (m: string) =>
      Object.entries(LAYOUTS).filter(
        ([, l]) => l.moods.includes(m) && (!l.size || (l.size === "meadow") === wide),
      ),
    mood = weighed(
      Object.entries(MOODS).flatMap(([m, { luck }]): [string, number][] =>
        fits(m).length ? [[m, luck]] : [],
      ),
      s.of(0, 1),
    ),
    layout = weighed(
      fits(mood).map(([k, l]): [string, number] => [k, l.luck ?? 1]),
      s.of(0, 1),
    ),
    m = MOODS[mood],
    winter = mood === "winter",
    /* 热的地方：海边都是，古迹、营地、溪谷偶尔是。没有秋天，也不开樱花 */
    hot = mood === "coast" || (["ruin", "camp", "valley", "wild"].includes(mood) && s.odds(0.3)),
    autumn = !winter && !hot && s.odds(0.2),
    spring = !winter && !hot && !autumn && s.odds(0.25),
    trees = hot ? ["mixed"] : autumn ? ["autumn"] : spring ? ["blossom"] : (m.trees ?? ["mixed"]);
  s.mood = [mood];
  s.hot = hot;
  const looks = PALETTES.map((p) => p.id);
  air(s, {
    hours: m.hours,
    mist: m.mist,
    autumn: autumn ? 0.7 : 0,
    snow: winter ? 0.8 : 0,
    falling: winter && s.odds(0.65) ? 0.4 : 0,
    /* 一半是原味，另一半换一套颜色 */
    dress: s.odds(0.5) ? [""] : looks,
    trees,
    rocks: m.rocks,
    /* 远处自己长的林子没有热带树，热的地方就少长一点 */ woods: hot ? 0.12 : s.of(0.3, 0.62),
  });
  if (winter) s.doc.plants.flowers = false;
  /* 秋天的院子里站秋天的树，春天站开花的 */
  LAYOUTS[layout].run(
    s,
    hot
      ? { trees: "palm-tree fan-palm banyan-tree baobab-tree *tree" }
      : autumn
        ? { trees: "autumn-tree maple-tree ginkgo-tree *tree" }
        : spring && mood !== "camp"
          ? { trees: "cherry-tree flower-tree *tree" }
          : {},
  );
  glow(s, "*lamp *lamp:village");
  if (s.odds(0.4)) s.distant();
  s.settle("*far", "*flower", wide ? 19 : 15);
  return { id: `roll-${seed}`, name: nameOf(s.doc, layout), layout, mood, ...s.finish() };
};
