/** 大草地的铺开和收回，以及触摸的场跟着镜头走 */
import { shared } from "../engine/material/shared";
import type { MeadowIn } from "../engine/meadow/meadow";
import { calm } from "../engine/motion/tween";
import type { Doc } from "../engine/params";
import { pigments } from "../engine/ground/pigments";
import { decode } from "../engine/paint/strokes";
import { beat, folding, PLAY, spreading } from "./beat";
import { hooks, type How } from "./lay";
import { allFeet } from "./order";
import { track } from "./timeline";
import { garden, ground, land, lens, meadow, now, stage, things, touch, toy, turf, waters } from "./world";

export const runMeadow = track();
/** 正在后台算的那张地图 */
let asked = "";
/** 换景之前先算好的那张，见 chart */
let ready: { key: string; map?: Uint16Array; done?: () => void } | undefined;
/** d 要的地图在后台先算着。返回算好了没有；没好的，好了叫一声 done */
export const chart = (d: Doc, done: () => void) => {
  const job = d.area.size === "meadow" ? meadow.job(d.area, inputOf(d)) : undefined;
  if (!job) return true;
  if (ready?.key === job.key) {
    ready.done = done;
    return !!ready.map;
  }
  const mine: typeof ready = (ready = { key: job.key, done });
  ground.bake(job, (map) => {
    mine.map = map;
    if (ready === mine) mine.done?.();
  });
  return false;
};

const inputOf = (d: Doc): MeadowIn => ({
  settings: d.settings,
  leaves: pigments(d.ground, d.colours).leaves,
  bright: d.colours.leafBrightness,
});
/** 镜头能看多远、能走多远 */
const reachOut = (on: boolean) => {
  const c = stage.camera;
  c.near = on ? 0.05 : 0.015;
  c.far = on ? 260 : 30;
  c.updateProjectionMatrix();
  lens.wide = on ? meadow : undefined;
};
/** 把花丛撒出去。要等中间那块地摆好，才有得抄 */
hooks.after = () => {
  if (!garden.plants || !now.spread) return;
  meadow.plant(
    garden.plants,
    now.want.plants,
    now.want.paint.strokes,
    allFeet(now.want),
    beat.on ? turnAt() : undefined,
  );
  drawTurf(now.want);
};
/** 早就铺开的草坡上换一处：离正中 r 米的草和花，从哪一刻开始变。从近到远，和东西沉下去、长出来的先后对得上 */
const turnAt = () => {
  const start = performance.now() - beat.went + PLAY.grass[0];
  return (r: number) => start + Math.min(1, r / 26) * 900;
};
/** 把画过的也画到草坡那张图上 */
const drawTurf = (d: Doc, how: How = "now") => {
  const { strokes, base, ragged, lift, tint, tuft, apron } = d.paint;
  const at = performance.now(),
    turn = how !== "go" || calm || meadow.wide < 1 ? undefined : beat.on ? turnAt() : () => at;
  turf.draw(decode(strokes), strokes, base === "bare", meadow.reach, allFeet(d), turn);
  turf.setInk(pigments(d.ground, d.colours).surface, ragged, lift, tint, tuft, apron);
};

/**
 * 大小变了就铺开或收回；没变就只更新。then 是接着要做的事（换中间那一块）。
 * soon 是“等要用的都算好了再做”，不给就当场做
 */
export const area = (d: Doc, how: How, then: () => void, soon: (f: () => void) => void = (f) => f()) => {
  if (d.area.size !== "meadow") return now.spread ? fold(how, then) : soon(then);
  const job = meadow.job(d.area, inputOf(d)),
    open = () => {
      if (now.want.area.size === "meadow") unfold(how, () => soon(then));
    };
  if (!job) return soon(open);
  if (ready?.map && ready.key === job.key) {
    const { map } = ready;
    ready = undefined;
    asked = "";
    meadow.put(job, map);
    return soon(open);
  }
  if (job.key === asked) return;
  if (how === "now") {
    if (!now.laid) performance.mark("lay-area");
    /*
     * 开场：幕还没拉开，底图交给后台画，先铺一张空的把别的都摆好，画好了再换上才开幕。当场画要零点三到三秒
     */
    if (!now.laid && ground.threaded) {
      meadow.put(job, new Uint16Array(job.size * job.size * 4));
      ground.bake(job, (map) => meadow.owns(job) && meadow.put(job, map));
    } else meadow.put(job);
    if (!now.laid) performance.mark("lay-map");
    return unfold(how, then);
  }
  asked = job.key;
  ground.bake(job, (map) => {
    if (asked !== job.key) return;
    soon(() => {
      if (asked !== job.key) return;
      asked = "";
      meadow.put(job, map);
      if (now.want.area.size !== "meadow") return;
      open();
      meadow.grow(meadow.wide);
      stage.requestRender();
    });
  });
};
const unfold = (how: How, then: () => void) => {
  const d = now.want;
  const first = !now.spread;
  now.spread = meadow.on = true;
  land.wide = meadow;
  meadow.set(d.area, inputOf(d));
  if (!now.laid) performance.mark("lay-tiles");
  drawTurf(d, how);
  if (!now.laid) performance.mark("lay-turf");
  reachOut(true);
  waters.folding = false;
  const from = meadow.wide,
    /* 地块外面的水要等草坡铺到那儿；已经铺开一大片了就不用等，不然水会齐着地块的边停住 */
    hold = () => (waters.hold = how === "now" || calm ? 0 : Math.max(0, 360 * (1 - meadow.wide / 0.3)));
  if (first) hold();
  then();
  toy.settle();
  if (!first) return;
  runMeadow(how === "now" ? 0 : PLAY.spread * (1 - from) + 1, (t) => {
    meadow.grow(spreading(t, from));
    hold();
    toy.settle();
  });
};
const fold = (how: How, then: () => void) => {
  now.spread = false;
  waters.hold = 0;
  /* 接到地块外面的溪水跟着草坡一起收，不单独先退 */
  waters.folding = true;
  asked = "";
  const from = meadow.wide;
  /* 收到一小半就让中间那块的边开始长，等外面的草退到跟前，边已经齐了。整处换景时草也要重长，再早一点 */
  let rimmed = false;
  const rim = () => {
    if (rimmed) return;
    rimmed = true;
    land.wide = undefined;
    then();
    toy.settle();
  };
  runMeadow(
    how === "now" ? 0 : PLAY.fold * from + 1,
    (t) => {
      meadow.grow(folding(t, from));
      if (t > (beat.on ? 0.2 : 0.34)) rim();
    },
    () => {
      rim();
      meadow.on = false;
      waters.folding = false;
      reachOut(false);
    },
  );
};
/** 开场时，草坡跟着中间一起长出来 */
export const sproutMeadow = (ms: number) => {
  if (!now.spread || calm) return;
  meadow.grow(0);
  runMeadow(ms * 1.5, (t) => meadow.grow(1 - (1 - t) ** 2.2));
};

/**
 * 草坡外围灌木的影子：场上没有别的东西要投影时，画成一团，不费；摆了东西、长了树，就和它们一起投真的影子。
 * 两样换的时候慢慢淡过去。1 是一团的，0 是真的
 */
const blob = { k: 1, at: 0 };
const blotted = () => {
  const now = performance.now(),
    to = things.casting ? 0 : 1,
    step = Math.max(0, Math.min(40, now - blob.at)) / 420;
  blob.k = calm || blob.at === 0 ? to : blob.k + Math.max(-step, Math.min(step, to - blob.k));
  blob.at = now;
  if (blob.k !== to) stage.requestRender();
  return blob.k;
};
/** 每帧画之前：球和灌木的影子怎么算，触摸的场管哪一块地。镜头越远管得越大，还得罩住手和球 */
export const roam = () => {
  const b = toy.ball,
    dark = now.lamp.shadow;
  b.castShadow = !now.spread;
  meadow.ball.set(1e9, 1e9);
  const h = toy.hand;
  if (h.seen || h.on > 0.02) meadow.hand.set(h.x, h.z);
  else meadow.hand.set(1e9, 1e9);
  if (!now.spread) {
    shared.uBallShade.value.w = 0;
    shared.uFootAt.value.set(0, 0);
    blob.at = 0;
    touch.focus(0, 0, 1);
    return;
  }
  const S = stage.sun.position,
    l = S.length() || 1;
  shared.uBallShade.value.set(b.position.x, b.position.y, b.position.z, b.visible ? b.scale.x : 0);
  shared.uBallSun.value.set(S.x / l, S.y / l, S.z / l, dark);
  shared.uFootAt.value.set(dark * meadow.wide * blotted(), 1 / (meadow.reach * 2));
  if (b.visible) meadow.ball.set(b.position.x, b.position.z);

  const c = lens.spot,
    eye = stage.camera.position,
    W = 6.2,
    D = 4.4,
    wants = toy.wants;
  let x = 0,
    z = 0,
    n = Math.min(4.6, Math.max(1.3, c.dist / 3.2));
  for (let i = 0; i < 7; i++) {
    /* 先放在镜头看着的地方，再往手和球那边挪；罩不住就放大一点再来 */
    x = c.x + (eye.x - c.x) * 0.24;
    z = c.z + (eye.z - c.z) * 0.24;
    for (const p of wants) {
      const m = p.lead ? 0.3 : 0.42,
        w = W * n * m,
        d = D * n * m;
      x += Math.max(0, p.x - (x + w)) + Math.min(0, p.x - (x - w));
      z += Math.max(0, p.z - (z + d)) + Math.min(0, p.z - (z - d));
    }
    if (wants.every((p) => Math.abs(p.x - x) < W * n * 0.45 && Math.abs(p.z - z) < D * n * 0.45) || n >= 5.2)
      break;
    n = Math.min(5.2, n * 1.25);
  }
  /* 现在这块还够用就别挪 */
  const size = touch.size.x / W,
    away = Math.abs(touch.at.x - x) > W * size * 0.3 || Math.abs(touch.at.y - z) > D * size * 0.3,
    fits = size > n * 0.68 && size < n * 1.5;
  if (fits && !away && wants.every((p) => touch.covers(p.x, p.z, 0.5))) return;
  if (touch.focus(x, z, n) && touch.on) toy.nudge();
};
