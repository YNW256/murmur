/**
 * 开场抢跑：台子一搭好就照存着的样子摆上，把头一帧要的着色器交给显卡去编，地面交给后台去画。
 * 界面那一大堆文件排在它后面，趁显卡忙着的时候再装，两边不用互相等。所以 ui.ts 里它要排在最前面
 */
import { show } from "../app/show";
import { cast, ground, lens, rehearsal, shade, stage, views } from "../app/world";
import { raiseCurtain } from "../engine/curtain";
import type { Billing } from "../engine/things/rehearsal";
import { isWide, session } from "./session";
import { keep, read } from "./store";

let over = false,
  waiting: (() => void) | undefined;
/** 样样都备齐了叫一次 f */
export const whenReady = (f: () => void) => {
  if (over) f();
  else waiting = f;
};

/** 上次停在哪，没有就是空 */
export const lastView = () => {
  const last = read<{ wide: boolean; view: [number[], number[]] } | undefined>(".view", undefined);
  return last && last.wide === isWide() ? last.view : undefined;
};
/** 头一回来，先看简介。没存过就是 */
export const firstTime = !read(".about", false);
stage.hold = true;
/* 这几个 set- 开头的记号，是量“台子搭到哪一步花了多久”用的 */
performance.mark("set-world");
/* 简介一翻页就要摆房子、摆树：开场直接用“摆了东西”的那套着色器，不然草、地、花要前后备两套，一翻页就卡 */
cast.eager = firstTime;
/* 摆景要算一阵子，显卡先别闲着：头一帧要用的着色器这就交出去。照上次离开时台上有的来，头一回来照默认那一小块 */
const leaves = [
    "leaf-blade",
    "leaf-edge",
    ...["leaf-flower", "leaf-foliage", "things-lawn"].flatMap((n) => [n, n + "-depth"]),
  ],
  last = firstTime ? undefined : read<Billing | undefined>(".cast", undefined),
  dismiss = rehearsal.ahead(
    last ?? {
      names: ["plot-ground", "sky", ...leaves, "side", "backing"],
      placed: cast.eager,
      water: false,
      shade: true,
    },
    session.doc.plants.shadowFilter,
  );
for (const [on, what] of [
  [window, "pagehide"],
  [document, "visibilitychange"],
] as const)
  on.addEventListener(what, () => {
    if (over && (what === "pagehide" || document.hidden)) keep(".cast", rehearsal.billing());
  });
performance.mark("set-asked");
/* 大概从哪看：看得见哪些东西，决定先编哪些着色器。准的那一下等界面装好、知道画面被挡住多少再说 */
show(session.doc);
lens.look(...(lastView() ?? views[isWide() ? "远望" : "近看"]), true);
performance.mark("set-laid");
/** 开场那张纸上的进度条：摆好了算一成八，着色器备齐了到九成二，剩下的是把头一帧真的画出来 */
const LAID = firstTime ? 0.1 : 0.18,
  /* 头一回来，后面还有一长段：把往后要用的都备好 */ BREWED = firstTime ? 0.42 : 0.92;
raiseCurtain(
  stage,
  () => !ground.waiting,
  () => {
    over = true;
    dismiss();
    waiting?.();
  },
  (done, all) => {
    const k = LAID + ((BREWED - LAID) * done) / all;
    window.first?.did(k, done < all ? (BREWED - LAID) / all : 1 - BREWED);
  },
);
/** 往后要用的备到几成了 */
export const further = (k: number) => window.first?.did(BREWED + (0.98 - BREWED) * k, 0.02);
/* 云影的花纹让到下一段：先把这一长串做完，显卡和后台才接得上手 */
setTimeout(() => shade.puff());
