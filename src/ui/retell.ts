/** 撤销、重做以后说的那一句：撤销的是哪一步 */
import { assetOf } from "../assets";
import { at, same, type Doc } from "../app/doc";
import { decode, type Stroke } from "../engine/paint/strokes";
import { kitNames } from "./kit";
import { titleOf } from "./names";
import { pages } from "./schema";

const plain: Record<string, string> = {
  "scene.wind": "吹风",
  "scene.shade": "树影",
  "scene.cloud": "云影",
  "scene.ball": "球",
  "scene.water": "水流",
  "day.time": "时间",
  "day.plain": "默认光",
};
let names: Record<string, string> | undefined;
/** 每一项叫什么。连摆件的一共七千多项，头一次撤销时才列 */
const nameOf = (path: string) => {
  if (!names) {
    names = { ...plain };
    for (const p of pages) for (const g of p.groups) for (const i of g.items) names[i.path] ??= i.name;
    Object.assign(names, kitNames());
  }
  return names[path] ?? "";
};

/** 两套数值哪几项不一样 */
export const differences = (a: Doc, b: Doc) =>
  Object.entries(a).flatMap(([group, set]) => {
    const other = b[group as keyof Doc] as Record<string, unknown>;
    /* 摆件的数身上只有改过的：两边改过的都要看 */
    return Object.keys({ ...(set as object), ...other })
      .filter((k) => !same((set as Record<string, unknown>)[k], other[k]))
      .map((k) => group + "." + k);
  });
/** 自己长的树、灌木和石头，拿走时记的是很小的一点橡皮 */
const isPluck = (s: Stroke) => s.tool === "eraser" && s.points.length === 1 && s.r <= 0.05;
/** 一件东西从 a 到 b，做了什么 */
const change = (a: Stroke, b: Stroke) => {
  const { name, knobs } = assetOf(a.thing!.id)!,
    own = [a, b].map((s) => s.thing!.own ?? {}),
    knob = [...new Set([...Object.keys(own[0]), ...Object.keys(own[1])])].filter(
      (k) => own[0][k] !== own[1][k],
    );
  if (a.r !== b.r) return `调整${name}的大小`;
  if (String(a.points) !== String(b.points)) return `移动${name}`;
  if (a.thing!.seed !== b.thing!.seed) return `随机${name}`;
  if (knob.length && String(knob) !== "turn") {
    const k = knob.length === 1 && knobs.find((q) => q.key === knob[0]);
    return `调整${name}${k ? `的${titleOf(k.name)}` : ""}`;
  }
  return `旋转${name}`;
};
/** 几件东西怎么说：一件说名字，几件说几件 */
const some = (l: Stroke[]) => (l.length === 1 ? assetOf(l[0].thing!.id)!.name : ` ${l.length} 件`);
const ofStrokes = (before: string, after: string) => {
  const [p, q] = [before, after].map((t) => (t ? t.split(";") : [])),
    gone = p.filter((x) => !q.includes(x)).flatMap(decode),
    came = q.filter((x) => !p.includes(x)).flatMap(decode),
    [left, put] = [gone, came].map((l) => l.filter((s) => s.thing));
  if (left.length && left.length === put.length && left.every((s, i) => s.thing!.id === put[i].thing!.id)) {
    if (left.length === 1) return change(left[0], put[0]);
    return `调整${some(left)}`;
  }
  if (put.length && !left.length) return `添加${some(put)}`;
  /* 橡皮、泥土把灌木一起擦掉了 */
  if (left.length && !put.length) return came.some((s) => !isPluck(s)) ? "画笔" : `删除${some(left)}`;
  if (left.length) return "更换场景";
  if (came.length === 1 && !gone.length && isPluck(came[0])) return "删除";
  if (came.length && !gone.length) return "画笔";
  return came.length ? "画笔" : "清除画笔";
};
/** 从 before 到 after 做了什么 */
const describe = (before: Doc, after: Doc): string => {
  const l = differences(before, after),
    [path] = l;
  if (!path) return "";
  if (l.length === 1) {
    if (path === "paint.strokes")
      return ofStrokes(before.paint.strokes as string, after.paint.strokes as string);
    if (path === "area.size") return after.area.size === "meadow" ? "换成一大片" : "换成一小块";
    const v = at(after, path);
    if (path === "scene.ball") return v ? "放球" : "收球";
    /* 摆件的数叫“灰泥小屋：墙高” */
    const name = nameOf(path).replace("：", "的");
    if (typeof v === "boolean") return (v ? "打开" : "关闭") + name;
    return `调整${name}`;
  }
  if (l.includes("paint.strokes") || l.includes("area.size"))
    return l.every((q) => q.startsWith("paint.")) ? "重新开始" : "更换场景";
  if (l.every((q) => /^#/.test(String(at(after, q))))) return "调整颜色";
  if (l.every((q) => /^(weather|look)\./.test(q))) return "切换天气";
  const page = pages.find((p) => {
    const own = new Set(p.groups.flatMap((g) => g.items.map((i) => i.path)));
    return l.every((q) => own.has(q));
  });
  return page ? `调整${page.name}` : "调整";
};
/** back 是撤销：撤的是从 after 走到 before 的那一步 */
export const retell = (before: Doc, after: Doc, back: boolean): string => {
  const what = back ? describe(after, before) : describe(before, after);
  return (back ? "已撤销" : "已重做") + (what && "：" + what);
};
