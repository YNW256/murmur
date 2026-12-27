/** 把界面上的小图全摊开看：给 icons.mjs 用。每格下面写着它的名字，一眼看出哪张不像 */
import * as icons from "../src/ui/art/icons";
import * as brush from "../src/ui/art/brush";
import * as studio from "../src/ui/art/studio";
import * as touch from "../src/ui/art/touch";
import * as signs from "../src/ui/art/signs";
import * as quality from "../src/ui/art/quality";
import { frame } from "../src/ui/art/kit";
import { gripArt } from "../src/ui/art/grips";
import { option, picture, swatch } from "../src/ui/art";
import { ASSETS } from "../src/assets";
import { pages, type Item } from "../src/ui/schema";

type Cell = { name: string; art: string[] };
type Part = {
  id: string;
  name: string;
  cells: Cell[];
  /** 界面上单色的，垫深绿底；另外画一份选中的样子 */ ink?: boolean;
  /** 底栏里的：垫深绿底和按下去的黄底各一份 */ dock?: boolean;
};
const dict = (id: string, name: string, d: Record<string, string>, ink = false, dock = false): Part => ({
  id,
  name,
  ink,
  dock,
  cells: Object.entries(d).map(([k, s]) => ({ name: k, art: [s] })),
});
const STEPS = [0, 0.5, 1];
const cellsOf = (items: Item[], path = (p: string) => p): Cell[] =>
  items.flatMap((i): Cell[] => {
    const p = path((i as { path: string }).path);
    if (i.t === "num")
      return [{ name: i.name, art: STEPS.map((t) => picture(p, t, i.min + (i.max - i.min) * t)) }];
    if (i.t === "tog") return [{ name: i.name, art: [picture(p, 0, 0), picture(p, 1, 1)] }];
    if (i.t === "col") return [{ name: i.name, art: [swatch(p, "#8fbf6a")] }];
    if (i.t === "sel") return i.options.map(([v, n]) => ({ name: i.name + "：" + n, art: [option(p, v)] }));
    return [{ name: i.name, art: [picture(p, 0.5, 0.5)] }];
  });
const parts: Part[] = [
  dict("tabs", "设置的分页", studio.tabs, true),
  dict("signs", "画面上的小按钮", {
    ...signs.skies,
    ...signs.sizes,
    view: signs.view,
    pencil: signs.pencil,
    gear: signs.gear,
    cards: signs.cards,
    back: signs.back,
  }),
  dict("zones", "部位", studio.zones, true),
  dict("bar", "底栏和顶栏", studio.bar, false, true),
  dict("acts", "动作", studio.acts),
  dict("weathers", "天气", studio.weathers),
  dict("icons", "小按钮", icons.icons),
  dict("more", "零散的", {
    pen: brush.pen,
    crate: brush.crate,
    dice: icons.dice,
    dice2: brush.dice,
    bloom: icons.bloom,
    smooth: touch.smoothArt,
    ...gripArt,
  }),
  dict("hands", "手上的动作", brush.hands),
  dict("tools", "画笔工具", brush.tools),
  dict("flavours", "撒什么花", brush.flavours),
  dict("bases", "从哪儿开始", brush.bases),
  dict("scenes", "视角", icons.scenes, false, true),
  {
    id: "quality",
    name: "画质",
    cells: Object.entries(quality.art)
      .map(([k, [tone, draw]]) => ({
        name: k,
        art: (k === "quality.auto" ? [0, 1] : STEPS).map((t) => frame(tone, draw(t, t))),
      }))
      .concat(
        Object.entries(quality.options).map(([k, [tone, draw]]) => ({
          name: k,
          art: [frame(tone, draw(0, 0))],
        })),
      ),
  },
  ...pages.map((c) => ({
    id: "p-" + c.id,
    name: "环境：" + c.name,
    cells: cellsOf(c.groups.flatMap((g) => g.items)),
  })),
];
/* 摆件的滑块：一样的图只留第一张，后面写还有谁在用 */
const seen = new Map<string, Cell & { also: number }>();
const byGroup = new Map<string, Cell[]>();
for (const a of ASSETS)
  for (const k of a.knobs) {
    const item = { ...k, path: `kit.${a.id}:${k.key}` } as unknown as Item;
    for (const c of cellsOf([item])) {
      /* 裁剪用的编号每张都新起一个，比的时候不算 */
      const key = c.art.join("|").replace(/id="[^"]*"|url\(#[^)]*\)|href="#[^"]*"/g, ""),
        had = seen.get(key);
      if (had) {
        had.also++;
        continue;
      }
      const cell = { name: `${a.name}·${c.name}`, art: c.art, also: 0 };
      seen.set(key, cell);
      byGroup.set(a.group, [...(byGroup.get(a.group) ?? []), cell]);
    }
  }
for (const [id, cells] of byGroup) parts.push({ id: "k-" + id, name: "摆件：" + id, cells });

const only = new URLSearchParams(location.search).get("only")?.split(",");
document.body.innerHTML = parts
  .filter((p) => !only || only.some((o) => p.id.startsWith(o)))
  .map(
    (p) =>
      `<section data-id="${p.id}" data-n="${p.cells.length}"><h2>${p.name} <small>${p.id} · ${p.cells.length}</small></h2><div class="wall">${p.cells
        .map(
          (c) =>
            `<figure><div class="row">${c.art.map((s) => `<i class="${p.ink || p.dock ? "deep" : ""}">${s || "空"}</i>`).join("")}${p.ink ? `<i class="lit on">${c.art[0]}</i>` : p.dock ? `<i class="sun">${c.art[0]}</i>` : ""}</div><figcaption>${c.name}</figcaption></figure>`,
        )
        .join("")}</div></section>`,
  )
  .join("");
