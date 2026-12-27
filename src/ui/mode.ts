/** 预览和编辑两种状态：平时是预览，点底下的“编辑”进去，点“完成”出来。编辑里分选择、摆件、画笔，见 bench.ts。右上角是预设和设置，两种状态都在 */
import { itemAt } from "../app/build";
import { lens, stage, things } from "../app/world";
import { play } from "../engine/motion/tween";
import { cards, gear } from "./art/signs";
import { benchLink, sync as syncBench } from "./bench";
import { closeBook, openBook, openNow, type Kind } from "./book";
import { $, body, button } from "./dom";
import { overlookPlot } from "./framing";
import { adjust, paintLink, paintMode, stroke } from "./palette";
import { onFold, panel } from "./panel";
import { closePop } from "./quick";
import { follow, isWide } from "./session";
import { tapped } from "./petting";
import { choose, leaveFor, pickAt, pickKinds, shelfMode, shelfState } from "./shelf";
import { restTime } from "./time";
import { markView } from "./views";

export type Mode = "play" | "build" | "brush";
export const mode = { now: "play" as Mode };
/** 镜头比这还近，就看不全放下的东西，米 */
const CLOSE = 3.4;
/** 头一回进编辑，趁托盘升起来，把摆件要的着色器备好 */
export const onBuild = { fire: () => {} };
const side = $("#side");
/** stay：镜头别动，正要看的就在跟前 */
export const enterMode = (to: Mode, stay = false) => {
  const from = mode.now;
  if (to === from) return;
  mode.now = to;
  things.parting = to === "play";
  restTime(to !== "play");
  body.dataset.state = to;
  body.classList.toggle("painting", to !== "play");
  if (from === "brush") paintMode(false);
  if (from === "build") shelfMode(false);
  closePop();
  if (to !== "play") onBuild.fire();
  /* 手机上地方小，先把地露出来 */
  if (!panel.side) closeBook();
  if (to === "build") {
    shelfMode(true);
    /* 贴着草皮的时候进来：退到看得见整块地，不然放一座房子，满屏只有一扇门 */
    if (from === "play" && !stay && !isWide() && (panel.lip || lens.spot.dist < CLOSE)) {
      if (overlookPlot(panel.lip ? 0.62 : 0.5)) markView();
    }
  }
  if (to === "brush") paintMode(true);
  syncBench();
};

export const mountMode = () => {
  const hand = () => {
      enterMode("build", true);
      choose("hand");
    },
    things = () => {
      enterMode("build", true);
      pickKinds();
    };
  Object.assign(benchLink, {
    level: () =>
      mode.now === "play"
        ? "start"
        : mode.now === "brush"
          ? stroke.on
            ? "stroke"
            : "paint"
          : shelfState.slot === "hand"
            ? "hand"
            : shelfState.picking
              ? "things"
              : "hold",
    start: () => enterMode("build"),
    hand,
    things,
    paint: () => enterMode("brush"),
    done: () => enterMode("play"),
    /* 回上一层：调着笔回到挑笔，拿着东西回到挑东西，再往上就是选择 */
    back: () => {
      if (stroke.on) adjust(false);
      else if (mode.now === "build" && shelfState.slot !== "hand" && !shelfState.picking) pickKinds();
      else hand();
    },
  } satisfies typeof benchLink);
  body.dataset.state = mode.now;

  const books: [Kind, string, string][] = [
      ["album", "预设", "预设"],
      ["env", "设置", "设置  E"],
    ],
    marksOf = { album: cards, env: gear, card: "" },
    marks = books.map(([k, name, tip]) => {
      const b = button("", marksOf[k] + `<span>${name}</span>`, "", () => {
        if (openNow() === k) closeBook();
        else openBook(k);
        play(b.firstElementChild!, { scale: 0.8 });
      });
      b.dataset.tip = tip;
      b.setAttribute("aria-label", name);
      side.append(b);
      return b;
    }),
    tell = () => marks.forEach((b, i) => b.setAttribute("aria-pressed", String(openNow() === books[i][0])));
  onFold.add(tell);
  follow.always.add(tell);

  /* 预览的时候，鼠标双击一件东西：进编辑、选中它；双击地面：走过去。手指连点两下留给转镜头，见 petting.ts */
  stage.canvas.addEventListener("dblclick", (e) => {
    if (mode.now !== "play" || body.classList.contains("bare")) return;
    if (performance.now() - tapped.at < 700) return;
    const o = itemAt(e.clientX, e.clientY);
    if (!o) return void lens.walk(e.clientX, e.clientY);
    enterMode("build", true);
    pickAt(o, e.clientX, e.clientY);
  });
  leaveFor.play = () => enterMode("play");
  paintLink.start = () => enterMode("brush");
  paintLink.done = () => enterMode("build");
  paintLink.things = () => {
    enterMode("build");
    choose("tree");
  };
  addEventListener("keydown", (e) => {
    if ((e.target as Element).matches?.("input:not([type=range])") || e.metaKey || e.ctrlKey || e.altKey)
      return;
    if (e.repeat || body.classList.contains("bare")) return;
    const k = e.key.toLowerCase();
    if (k === "v") {
      if (mode.now === "build") choose("hand");
      else enterMode("build");
    } else if (k === "b") enterMode(mode.now === "brush" ? "build" : "brush");
    else if (k === "e") {
      if (openNow() === "env") closeBook();
      else openBook("env");
    } else if (k === "escape" && mode.now === "play" && openNow()) closeBook();
  });
};
