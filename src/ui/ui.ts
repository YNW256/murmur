import { ASSETS } from "../assets";
import { showKit } from "./kit";
/** 界面的开场：把每一块装好，再让草长出来、面板滑进来 */
import { firstTime, further, lastView, whenReady } from "./overture";
import { life } from "../app/alive";
import { compose, SCENES } from "../scenes";
import * as doc from "../app/doc";
import * as brush from "../app/brush";
import * as placing from "../app/build";
import { clock, drift, flow } from "../app/light";
import { pending, settled, sprout, still } from "../app/show";
import * as world from "../app/world";
import { shared } from "../engine/material/shared";
import { calm, play } from "../engine/motion/tween";
import { about, isNew, mountAbout, onLeave, openAbout, openWindow, shutWindow } from "./about";
import { isSpare } from "./about-window";
import { mountHowto } from "./howto";
import { firstLabels, mountLabels } from "./labels";
import { mountPetting } from "./petting";
import "./device";
import "./theme";
import { snap } from "./album";
import { $, body } from "./dom";
import { easel, mountEasel } from "./easel";
import { lang, missing, t } from "./lang/lang";
import { mountLoading } from "./loading";
import { enterMode, mode, mountMode, onBuild } from "./mode";
import { mountBench } from "./bench";
import { mountPalette } from "./palette";
import { bare, cover, fold, mountPanel, onLip, rise, risen, settle, relay } from "./panel";
import { mountRevive } from "./revive";
import { needs, pages } from "./schema";
import { depth, isPending, isWide, load, session, set, sync } from "./session";
import { go, goPart, mountSheet, sheet } from "./sheet";
import { closeBook, openBook, relayBook } from "./book";
import { chosen, openCard, select } from "./select";
import { choose, mountShelf, shelfState } from "./shelf";
import { keep } from "./store";
import { mountQuick } from "./quick";
import { mountTabs, slideBump } from "./tabs";
import { mountTools, toolButtons } from "./tools";
import { look, mountViews, pose } from "./views";

/** 界面滑进来 */
const arrive = (late: number) => {
  if (calm) {
    risen();
    return settle(true);
  }
  setTimeout(() => {
    settle();
    slideBump(true);
    /* 等的这一会儿又把简介打开了：先不升 */
    if (!about.on) rise(true);
  }, late);
  toolButtons.forEach((b, n) => play(b, { translate: "0 -80px" }, {}, "pop", late + n * 55));
};
const enter = () => {
  sprout(0.55, 0.35, 1700);
  /* 先把“还是一片泥地”的那一帧画上去再露面，不然会闪一下长好了的草 */
  if (!calm) world.stage.render();
  body.classList.add("born");
  performance.mark("born");
  window.first?.lift();
  /* 窗没开就按了“进入”的，开窗那一下简介就关了，界面由它请回来 */
  const reading = about.on;
  openWindow();
  /* 简介开着，界面等它关上再来 */
  if (!reading) {
    arrive(420);
    firstLabels(2600);
  }
  /* 草长齐了，再开始备往后要用的 */
  setTimeout(() => {
    world.weather.warm();
    world.rehearsal.start();
  }, 2600);
};
export const openUI = () => {
  mountTools();
  mountViews();
  mountQuick();
  mountTabs();
  mountSheet();
  mountLoading();
  mountEasel();
  mountPalette();
  mountShelf();
  mountMode();
  mountBench();
  onLip.add(relayBook);
  mountPanel();
  mountPetting();
  mountAbout();
  mountHowto();
  mountRevive();
  mountLabels();
  go(sheet.page, true);
  if (calm) settle(true);
  else cover.set(0);
  sync(false);
  /* 上次停在哪就还从哪看；第一次打开凑近了看草 */
  const last = lastView();
  if (last) pose(...last, true);
  else look(isWide() ? "远望" : "近看", true);
  /* 窗开得差不多了，顶上几组再落下来 */
  onLeave.arrive = () => {
    arrive(380);
    firstLabels();
    for (const q of ["#side"]) play($(q), { translate: "0 -80px" }, {}, "pop", 380);
  };
  if (isNew()) {
    openAbout(true);
    shutWindow();
    world.rehearsal.all(further);
  }
  whenReady(() => {
    if (!firstTime) return void requestAnimationFrame(enter);
    /* 头一帧已经画好了，先不露面：往后翻页、换景要用的着色器，趁窗还关着全备齐 */
    world.stage.hold = true;
    world.rehearsal.draw(() => {
      world.stage.hold = false;
      requestAnimationFrame(enter);
    });
  });
  world.lens.onRest = () => !about.on && keep(".view", { wide: isWide(), view: world.lens.view });
  /* 往后要用的，趁闲着先备好。急着要摆东西的，进了编辑、托盘升稳了就赶紧备 */
  let touched = 0;
  for (const n of ["pointermove", "pointerdown", "wheel", "keydown", "touchmove"])
    addEventListener(n, () => (touched = performance.now()), { capture: true, passive: true });
  world.rehearsal.free = () => performance.now() - touched > 500 && !pending.on && settled();
  onBuild.fire = () => setTimeout(() => world.rehearsal.hurry(), 700);
};

/* 给测试和控制台用 */
Object.assign(window, {
  demo: {
    ...world,
    ...doc,
    relay,
    language: { lang, t, missing },
    life,
    get doc() {
      return session.doc;
    },
    uniforms: shared,
    brush,
    placing,
    clock,
    flow,
    drift,
    pending,
    pages,
    needs,
    set,
    load,
    depth,
    go,
    goPart,
    look,
    pose,
    fold,
    bare,
    cover,
    snap,
    scenes: SCENES,
    compose,
    about,
    openAbout,
    isSpare,
    easel,
    mode,
    enterMode,
    choose,
    chosen,
    select,
    openCard,
    /* 不用先摆出来，直接看哪一样的参数卡 */
    cardOf(id: string) {
      showKit(id);
      openBook("card");
    },
    assets: ASSETS,
    openBook,
    closeBook,
    shelf: shelfState,
    still,
    settled: () =>
      !isPending() &&
      settled() &&
      !brush.isGrowing() &&
      !world.toy.leaving &&
      !world.things.busy &&
      !world.cast.owing,
  },
});
