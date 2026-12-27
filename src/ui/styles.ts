/** 参数卡最上面那一排：整套的样子点一下就换，自己调好的也能存进来；底下是复制、粘贴样式 */
import { assetOf } from "../assets";
import { pictures } from "./pictures";
import { dress, styleOf, wearing, type Style } from "../app/dress";
import { stage } from "../app/world";
import { play } from "../engine/motion/tween";
import { acts, zones } from "./art/studio";
import { icons } from "./art/icons";
import { button, clamp, el } from "./dom";
import { extent } from "./handle";
import { kit } from "./kit";
import { allChosen, applyStyle, canWear, chosen, copyStyle, onSelect, styleClip } from "./select";
import { follow, session } from "./session";
import { savedOf, saveStyles as save } from "./saved";
import { toast } from "./toast";
import { onTry } from "./tryon";

/** 给选中的那件拍一张小的 */
const portrait = (owner: string) => {
  const e = extent(owner),
    v = stage.canvas,
    c = document.createElement("canvas");
  c.width = c.height = 128;
  if (!e) return "";
  stage.render();
  const k = v.width / v.clientWidth,
    size = clamp(
      Math.max(e.right - e.left, e.bottom - e.top) * 1.12,
      40,
      Math.min(v.clientWidth, v.clientHeight),
    ),
    x = clamp((e.left + e.right - size) / 2, 0, v.clientWidth - size),
    y = clamp((e.top + e.bottom - size) / 2, 0, v.clientHeight - size);
  c.getContext("2d")!.drawImage(v, x * k, y * k, size * k, size * k, 0, 0, 128, 128);
  return c.toDataURL("image/webp", 0.82);
};
export const styleRow = () => {
  const e = el("div", "styles"),
    row = el("div", "row"),
    tools = el("div", "tools"),
    id = kit.id,
    a = assetOf(id)!,
    usual = Object.fromEntries(a.knobs.map((k) => [k.key, k.at])),
    pics = pictures("thumbs"),
    owner = () => chosen.main ?? "",
    cells: [HTMLElement, Style][] = [];
  const cell = (name: string, img: string, s: Style) => {
    const b = button("", `${img ? `<img alt="" src="${img}">` : zones.whole}<span>${name}</span>`, "", () => {
      applyStyle(s, "");
      play(b.firstElementChild!, { scale: 0.84 });
    });
    onTry(b, (d) => {
      const strokes = dress(d, allChosen(), s);
      if (strokes !== undefined) d.paint.strokes = strokes;
    });
    cells.push([b, s]);
    return b;
  };
  const lay = () => {
    cells.length = 0;
    const own = savedOf(id);
    row.replaceChildren(
      cell("默认", pics[id] ?? "", { id, values: usual }),
      ...(a.styles ?? []).map((s) =>
        cell(s.name, pics[`${id}@${s.name}`] ?? "", { id, values: { ...usual, ...s.values } }),
      ),
      ...own.map((s) => {
        const b = cell(s.name, s.img, { id, values: { ...usual, ...s.values } }),
          x = button("x", icons.close ?? "×", `删除${s.name}`, (q) => {
            q.stopPropagation();
            const before = savedOf(id);
            save(
              id,
              before.filter((o) => o !== s),
            );
            lay();
            mark();
            toast("tick", `已删除${s.name}`, {
              name: "撤销",
              run: () => {
                save(id, before);
                if (kit.id === id && row.isConnected) {
                  lay();
                  mark();
                }
              },
            });
          }),
          box = el("div", "own");
        box.append(b, x);
        return box;
      }),
    );
    const add = button("add", acts.save + "<span>存为样式</span>", "把现在的样子存为样式", () => {
      const s = styleOf(session.doc, owner());
      if (!s) return;
      const l = savedOf(id),
        n = l.reduce((m, q) => Math.max(m, +(q.name.match(/\d+/)?.[0] ?? 0)), 0) + 1;
      save(id, [...l, { name: `样式 ${n}`, values: s.values, img: portrait(owner()) }].slice(-12));
      lay();
      mark();
      play(row.children[row.children.length - 2], { scale: 0.5, opacity: 0 });
    });
    row.append(add);
  };
  const mark = () => {
    for (const [b, s] of cells) b.setAttribute("aria-pressed", String(wearing(session.doc, owner(), s)));
    wearB.toggleAttribute("inert", !canWear());
    wearB.classList.toggle("ready", !!styleClip.now);
  };
  const copyB = button("", acts.styleCopy + "<span>复制样式</span>", "", copyStyle),
    wearB = button("", acts.stylePaste + "<span>粘贴样式</span>", "", () => applyStyle(styleClip.now));
  copyB.title = "复制样式  ⌥⌘C";
  wearB.title = "粘贴样式  ⌥⌘V";
  tools.append(copyB, wearB);
  e.append(row, tools);
  lay();
  mark();
  follow.page.add(mark);
  const again = () => (e.isConnected ? mark() : onSelect.delete(again));
  onSelect.add(again);
  return e;
};
/** 有图的预设：一块墙、一块屋顶，点哪块换哪种 */
export const lookOf = (key: string, option: string) => {
  const img = pictures("looks")[`${key}:${option}`];
  return img ? `<img alt="" src="${img}">` : "";
};
