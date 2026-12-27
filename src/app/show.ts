/** 总入口：给一整套数值，画面从眼前的样子变过去 */
import * as T from "three";
import { shared } from "../engine/material/shared";
import { frameSwards } from "../engine/grass/sward";
import { pigments } from "../engine/ground/pigments";
import type { Way } from "../engine/motion/morph";
import { Slices } from "../engine/motion/slices";
import { calm } from "../engine/motion/tween";
import type { Doc } from "../engine/params";
import type { Bit, Need } from "../engine/things/rehearsal";
import { life } from "./alive";
import { beat, PLAY } from "./beat";
import { at, copy, same } from "./doc";
import {
  casts,
  clearOut,
  groundKey,
  growOn,
  isPainted,
  lay,
  openGround,
  preparing,
  surfaceOf,
  type How,
} from "./lay";
import { breathe, drift, hush, isStill, lull, relight, restarting, rouse, settleLight, veil } from "./light";
import { allThings, coverSpec, makeOrder, settling } from "./order";
import { lacking } from "./supply";
import { gone } from "./retire";
import { area, chart, roam, sproutMeadow } from "./spread";
import { idle, track } from "./timeline";
import {
  cast,
  flies,
  ground,
  herbs,
  lamplight,
  land,
  lean,
  lens,
  meadow,
  mood,
  morph,
  now,
  quality,
  rehearsal,
  shade,
  stage,
  things,
  toy,
  waters,
  weather,
} from "./world";
import { cover } from "../engine/weather/overcast";

/* ---------- 每一帧画之前 ---------- */
/** 夜里泥土往青灰拉了几成。第一样要投影子的东西摆上来时才开始拉，跟着它一起慢慢变，不会一闪 */
let dusk = { k: 0, at: 0 };
const dusky = (t: number) => {
  const to = things.casting ? 1 : 0,
    /* 存图会把时钟拨走再拨回来：时间倒退时一步都不走，不然一下冲出去，土就成了荧光的 */
    gap = things.busy ? Math.max(0, Math.min(40, t - dusk.at)) / 240 : 1;
  dusk = { k: dusk.k + Math.max(-gap, Math.min(gap, to - dusk.k)), at: t };
  return dusk.k;
};
/** 上一次是怎么换过来的：当场换的，水也当场冻上；拖着滑块的，冻得跟手一点 */
let cooling: How = "now";
/** 上次重画投影时，东西晃到哪了 */
let swung = 0;
/** 岸上的草是什么颜色，水里的草边照着它描 */
let banks: { ground?: Doc["ground"]; colours?: Doc["colours"]; inks: string[] } = { inks: [] };
stage.before = () => {
  settleLight();
  const { here, lamp } = now,
    d = now.lit ?? here;
  roam();
  /* 灌木被碰得晃：它的影子和花的在同一张图里，跟着重画 */
  if (life.sway.moved !== swung) {
    swung = life.sway.moved;
    stage.sun.shadow.needsUpdate = true;
  }
  /* 太阳弱的时候，树影也跟着淡；早晚影子浓，它只跟着浓一点，不然草坡上一块块像补丁 */
  const deep =
      Math.min(1.12, lamp.shadow / Math.max(0.01, d.lights.shadow)) *
      (1 - 0.4 * meadow.wide * Math.min(1, mood.air.root * 2)),
    tree = Math.min(1, d.day.tree * deep) * veil.tree;
  cast.frame({
    wide: now.spread,
    spot: lens.spot,
    height: (x, z) => land.height(x, z),
    /* 叶子随风晃、被碰得晃，影子都要跟着重画 */ blow: shared.uWindWent.value + life.sway.moved,
    /* 太阳低，天光占得多，影子的边就化得开 */ soft:
      (d.lights.softness / 10.25) * mood.air.melt * 0.49 ** (d.day.firm * mood.air.high),
    /* 近实远虚只在太阳高的时候有：低的时候整片都是软的 */ taper: d.day.taper * mood.air.high,
    wet: waters.wet,
  });
  shared.uThingDark.value = lamp.shadow;
  shared.uDusk.value.set(mood.air.night, mood.air.night * dusky(performance.now()));
  stage.after.focus = lens.spot.dist;
  /* 天阴着，就没有一块一块的云影；草坡上把天上的云收光了，地上也没有 */
  const cloud =
    veil.cloud * (1 - 0.8 * cover(weather.cloudy)) * (1 - meadow.wide * (1 - Math.min(1, d.day.puffs / 0.3)));
  if (!stage.hold) shade.puff();
  shade.frame(
    d.lights,
    stage.sun.position,
    tree,
    cloud,
    drift.tree,
    drift.cloud,
    meadow.wide,
    mood.air.melt,
    d.day.taper * mood.air.high,
  );
  mood.frame(
    performance.now() / 1000,
    meadow.wide,
    meadow.reach,
    lens.spot.dist,
    -0.28 * here.area.hills,
    here.scene.wind,
  );
  lamplight.frame(lens.spot, meadow.wide > 0);
  flies.frame();
  weather.frame();
  lean.frame();
  meadow.frame();
  frameSwards(stage.camera);
  /* 倒影照着这一刻的光、灯和镜头画，所以排在最后 */
  if (waters.wet) {
    /* 草色没换就不用重算 */
    if (banks.ground !== d.ground || banks.colours !== d.colours) {
      const { grass, grassDark, grassLight } = pigments(d.ground, d.colours).surface;
      banks = { ground: d.ground, colours: d.colours, inks: [grass, grassDark, grassLight] };
    }
    const s = (now.laid ?? d).settings;
    Object.assign(waters.swell!, { size: here.weather.ripple, linger: here.weather.settle });
    waters.around({
      inks: banks.inks,
      tall: d.paint.base === "bare" ? 0 : s.height * 0.6,
      way: (s.windDirection * Math.PI) / 180,
      wind: here.scene.wind ? s.wind / 0.135 : 0,
      mirror: here.weather.mirror,
      gusty: [s.windLength, s.windWidth, s.windGust],
    });
    const white = here.look.snow,
      soft = (a: number, b: number) => T.MathUtils.smoothstep(white, a, b);
    const { thick, crack, bubble } = here.weather;
    waters.glaze(thick, crack, bubble, cooling !== "go");
    waters.chill(
      Math.max(here.weather.ice, soft(0.2, 0.85)),
      soft(0.25, 0.95),
      cooling === "now",
      cooling === "drag",
    );
    if (cooling === "now") cooling = "go";
  }
  waters.reflect();
};

/* ---------- 电脑吃力时自己省一点 ---------- */
stage.onFrame = (gap) => {
  if (lens.moving) quality.moved();
  /* 头一回画一样东西，显卡要多备一道，那几帧慢不是台上东西多 */
  if (stage.hiccup) {
    stage.hiccup--;
    return quality.skip();
  }
  /*
   * 整处换景的那两秒多先不升不降：本来就比平时忙，而且降一级要把影子、画板都重备一遍，换到一半连降三级，
   * 手机上那一回平均每帧要六十毫秒。换完了还慢，再降不迟
   */
  if (beat.on && beat.went < PLAY.all) return quality.skip();
  quality.watch(gap);
};

/* ---------- 没法逐点变的：把旧画面盖在上面淡出去 ---------- */
const HARD = [
  "look.style",
  "lights.canopyStyle",
  "scene.grassShadows",
  "plants.softLight",
  "plants.shadowFilter",
  "plants.shadows",
  "settings.softLight",
  "settings.leafLightVariation",
];
const frost = document.querySelector<HTMLCanvasElement>("#frost")!;
let melting: Animation | undefined;
const freeze = () => {
  if (calm) return;
  stage.render();
  const v = stage.canvas,
    x = frost.getContext("2d")!,
    /* 上一张还没化完，就把两张叠在一起 */
    left = melting ? Number(getComputedStyle(frost).opacity) : 0;
  /* 画布只露一块的时候，盖上去的也只盖那一块 */
  for (const k of ["left", "top", "width", "height", "borderRadius"] as const) frost.style[k] = v.style[k];
  if (!left) {
    frost.width = v.width;
    frost.height = v.height;
  }
  x.globalAlpha = 1 - left;
  x.drawImage(v, 0, 0, frost.width, frost.height);
  x.globalAlpha = 1;
  melting?.cancel();
  melting = frost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 420, easing: "ease-in-out" });
  melting.onfinish = () => {
    melting = undefined;
  };
};

quality.veil = freeze;

/* ---------- 备着 ---------- */
/** 换景要用的，分到几帧里先算好，见 lay.ts 的 preparing */
const ahead = new Slices(stage);
/** 正在后台备着的下一处。备好之前台上照旧演原来的（now.held） */
type Wait = {
  /** 不管时间走到哪了，从它自己的钟点开始 */ fresh: boolean;
};
let wait: Wait | undefined;
/**
 * 点了一处景，正在后台备着：on 是在不在备，ready 是备到几成（0 到 1，只增不减）。
 * 点下去马上就是 on，备好开场的那一刻回到 false。有变化就叫 onChange，一帧最多一次
 */
export const pending = {
  on: false,
  ready: 0,
  onChange: new Set<(p: { on: boolean; ready: number }) => void>(),
};
const tell = (on: boolean, ready: number) => {
  if (pending.on === on && Math.abs(pending.ready - ready) < 0.004) return;
  Object.assign(pending, { on, ready });
  for (const f of pending.onChange) f(pending);
};
export const isPreparing = () => ahead.busy || !!wait;
/** 后台画好、还没换上去的那张地面 */
let sheet: { key: string; image?: ImageBitmap; wait?: () => void } | undefined;
const sketch = (d: Doc) => {
  const key = groundKey(d);
  if (sheet?.key === key) return sheet;
  sheet?.image?.close();
  const mine: typeof sheet = (sheet = { key });
  ground.paint(surfaceOf(d), coverSpec(d), (image) => {
    if (sheet !== mine) return image.close();
    mine.image = image;
    mine.wait?.();
  });
  return mine;
};
/** 一段活大概占到全部的几成：不知道有多少步，就一步步往那儿凑 */
function* creeping(steps: Generator<void, unknown>, to: number, by: number): Generator<void, void> {
  for (;;) {
    if (steps.next().done) return;
    if (pending.on) tell(true, pending.ready + (to - pending.ready) * by);
    yield;
  }
}
/** 点下去这么久了还没备齐，细的网格就不等了，毫秒 */
const PATIENCE = 850;
/** slow 是细的网格不在这里造：先备着的不赶时间，等知道从哪看再说 */
function* plan(d: Doc, slow = false): Generator<void, unknown> {
  const until = performance.now() + PATIENCE;
  /* 东西摆在哪定了，地面才知道哪里露土 */
  yield* creeping(settling(d), 0.25, 0.12);
  if (ground.threaded && !isPainted(groundKey(d))) sketch(d);
  chart(d, () => {});
  yield;
  yield* creeping(preparing(d), 0.6, 0.04);
  yield* creeping(things.stock(allThings(d), slow ? undefined : [lens.heading.clone()], until), 0.92, 0.05);
  return undefined;
}
/**
 * 台上正演着一处，下一处先一点点备着，每帧最多花 each 毫秒；轮到它时 show 一叫，几帧就能开场。
 * route 是东西都摆好以后，算出镜头要走过哪些地方：沿路看得出来的细网格也先造好
 */
const early = new Slices(stage);
/** 做法还在路上：到了再摆、再备的是哪一处 */
let owed: Doc | undefined, awaited: Doc | undefined;
export const foresee = (d: Doc, route: () => Generator<void, T.Vector3[]>, each = 3): void => {
  const late = lacking(d);
  awaited = late && d;
  if (late) return void late.then(() => awaited === d && foresee(d, route, each));
  early.start(
    (function* () {
      yield* plan(d, true);
      yield* things.stock(allThings(d), yield* route());
    })(),
    each,
  );
};
/** 不备了 */
export const forget = () => {
  awaited = undefined;
  early.stop();
};
/** 都备好了没有，连后台的两张图 */
export const foreseen = (d: Doc) =>
  !awaited &&
  !early.busy &&
  (isPainted(groundKey(d)) || !ground.threaded || !!sketch(d).image) &&
  chart(d, () => {});
/** 还没开场就不换了：留在眼前这一处 */
export const stay = () => {
  if (!wait) return;
  wait = undefined;
  now.want = now.here;
  now.held = undefined;
  lens.wait(false);
  tell(false, 0);
  breath(now.here, now.here, "go");
};
rehearsal.quiet = isStill;
/** 要算的都算好了，后台的两张图也都到了：开场 */
const cueUp = (mine: Wait) => {
  if (wait !== mine) return;
  const d = now.want,
    again = () => ahead.then(() => cueUp(mine));
  if (ground.threaded && !isPainted(groundKey(d))) {
    const s = sketch(d);
    if (!s.image) return void (s.wait = again);
  }
  if (!chart(d, again)) return;
  /* 头一回上台的东西，着色器还没备齐：等齐了再开场，台上照旧，不停住 */
  if (!rehearsal.need(needOf(d), again)) {
    hush();
    return stocking(mine);
  }
  const was = now.here;
  wait = undefined;
  now.held = undefined;
  tell(false, 1);
  enter(was, d, "go", mine.fresh);
};
/** 换成 d 要用到什么。只有草里自己长的那几丛灌木不算摆了东西，它们不用另备 */
const needOf = (d: Doc): Need => {
  const list = allThings(d),
    bits = new Set<Bit>(things.wears(list));
  if (d.herbs.many > 0) bits.add("herb");
  if (list.length) bits.add("air");
  if (list.some((p) => p.laid.vents?.length)) bits.add("smoke");
  /* 整处换过来才先备齐水面；画一条小溪不等它，备好一样露面一样 */
  if (list.some((p) => p.laid.pools?.length)) bits.add("pond");
  return {
    bits,
    things: list.some((p) => p.laid.puts.length > 0 && !p.pieces.every((q) => q.lawn)),
    wide: d.area.size === "meadow" && !now.spread,
    water: !waters.wet && list.some((p) => p.laid.pools?.length),
  };
};
/** 正等着色器：小花跟着它往前走 */
const stocking = (mine: Wait) => {
  if (wait !== mine || !pending.on) return;
  tell(true, Math.max(pending.ready, 0.5 + 0.48 * rehearsal.share));
  setTimeout(() => stocking(mine), 60);
};
/** 台上先不动，在后台备 now.want */
const getReady = (known: boolean) => {
  /* 着色器还没备过的话，两边一起备。这会儿还没算出摆了什么，先看个大概 */
  const { paint, area } = now.want,
    wide = area.size === "meadow";
  rehearsal.need({
    things: !!paint.strokes || (wide && area.woods + area.rocks > 0),
    wide: wide && !now.spread,
  });
  const mine: Wait = (wait = { fresh: restarting() || !!wait?.fresh });
  lens.wait(true);
  if (!pending.on) pending.ready = 0;
  tell(true, Math.max(0.02, pending.ready * 0.5));
  ahead.start(plan(now.want, known));
  ahead.then(() => cueUp(mine));
};

/* ---------- 画出来 ---------- */
/** 开场过几次了 */
let turns = 0;
/** 一帧做一样。轮到的时候又在备别处、或者又开了一场，这一场剩下的就不做了，由新的那次从头来 */
const after = (f: () => void) => {
  const mine = turns;
  ahead.then(() => wait || turns !== mine || f());
};
const swap = () => {
  if (wait) return;
  const { want } = now,
    key = groundKey(want);
  if (!ground.threaded || isPainted(key)) return lay(want, "go", undefined, after);
  const mine = sketch(want),
    go = () => {
      if (sheet !== mine) return;
      const { image } = mine;
      sheet = undefined;
      if (isPainted(groundKey(now.want))) {
        image!.close();
        lay(now.want, "go", undefined, after);
      } else lay(groundKey(now.want) === key ? now.want : want, "go", image, after);
    };
  if (mine.image) go();
  else mine.wait = () => after(go);
};
/** 只管光、天气、手感的几组：改了马上就看得见，不用备 */
const LIGHT = new Set<keyof Doc>(["day", "weather", "look", "lights", "touch", "life", "scene"]);
/** a 到 b，变了的有哪几组 */
const turned = (a: Doc, b: Doc) => (Object.keys(b) as (keyof Doc)[]).filter((k) => !same(a[k], b[k]));
/** 是不是整处换掉：地换了大小、东西换了一批，或者光和地上的一起变了 */
const isWhole = (was: Doc, d: Doc) => {
  const l = turned(was, d);
  if (was.area.size !== d.area.size) return true;
  if (l.some((k) => LIGHT.has(k) && k !== "scene") && l.some((k) => !LIGHT.has(k))) return true;
  const to = new Set(allThings(d).map((p) => p.id)),
    on = things.standing.filter((id) => !to.has(id)).length;
  return on + [...to].filter((id) => !things.holds(id)).length > 5;
};
const runTail = track();
/** 平常一帧里算东西算到第几毫秒，和正换景的时候 */
const ROOM = [7.5, 5];
/** 刚从大草坡回到小块，轻松多了，还没跟画质说 */
let lighter = false;
/** 台上的光、天气、风这些换成 d 的 */
const breath = (was: Doc | undefined, d: Doc, how: How) => {
  if (how === "go") rouse(d.scene);
  lull.on = false;
  for (const k of ["wind", "shade", "cloud"] as const)
    if (was?.scene[k] !== d.scene[k]) breathe(k, d.scene[k], how);
  toy.show(d.scene.ball);
  waters.going = d.scene.water && !calm;
};
/** 开场：从 was 换到 d */
const enter = (was: Doc | undefined, d: Doc, how: How, fresh = false) => {
  cooling = how;
  if (was && how === "go" && HARD.some((p) => !same(at(was, p), at(d, p)))) freeze();
  const l = was ? turned(was, d) : [],
    /* 除了天气，别的也变了：是整个换了一处景 */
    away = !was || l.some((k) => k !== "weather"),
    whole = how === "go" && !calm && !!was && isWhole(was, d);
  turns++;
  beat.start(whole);
  stage.room = ROOM[whole ? 1 : 0];
  if (waters.mirror) waters.mirror.rest = whole ? 2 : 0;
  lens.depart(whole ? PLAY.lens[1] : 0);
  lighter = d.area.size !== "meadow" && (lighter || was?.area.size === "meadow");
  if (how === "drag") quality.skip();
  else if (away) quality.fresh();
  if (how === "go" && d.area.size === "meadow" && was?.area.size !== "meadow") quality.brace();
  /* 都走完了，画质才重新从头试：那一下会换清晰度，正换着景的时候看得出来 */
  runTail(
    whole ? PLAY.all : 0,
    () => {},
    () => {
      stage.room = ROOM[0];
      if (waters.mirror) waters.mirror.rest = 0;
      if (lighter) quality.fresh(true);
      lighter = false;
    },
  );
  relight(d, how, { away: how === "go" && away, fresh, whole });
  if (whole) clearOut(d);
  /* 收回小块：平常水等草坡收完才退，整处换掉时新房子已经长出来了，会站在湖上。先退 */
  if (whole && now.spread && d.area.size !== "meadow") waters.set(undefined, []);
  if (how === "go" && !calm) area(d, how, swap, after);
  else
    area(d, how, () => {
      const { want } = now,
        key = groundKey(want);
      if (how === "now" || !ground.threaded || isPainted(key)) return lay(want, how);
      ground.paint(surfaceOf(want), coverSpec(want), (image) => {
        const latest = groundKey(now.want);
        if (isPainted(latest)) {
          image.close();
          lay(now.want, how);
        } else lay(latest === key ? now.want : want, how, image);
      });
    });
  breath(was, d, how);
  stage.sun.shadow.needsUpdate = true;
  stage.requestRender();
};
let opened = false;
/**
 * 换成 next 的样子。整处换景（go）先在后台备，备的时候台上照旧，备好了光、天气、东西、镜头一起走；
 * 只改了钟点、天气、调色的，当场就变；正拖着滑块的（drag）也是当场。
 * known 是早就用 foresee 备过了，细的网格不用再看一遍
 */
export const show = (next: Doc, how: How = "now", known = false) => {
  const late = lacking(next);
  owed = late && next;
  if (late) return void late.then(() => owed === next && show(next, how, known));
  const was = opened ? now.want : undefined,
    d = copy(next),
    l = was ? turned(was, d) : [],
    only = l.length > 0 && l.every((k) => LIGHT.has(k));
  opened = true;
  if (was && only && how !== "now") {
    /* 正备着别处：先照到眼前这一处上，备好的那一处开场时也是这样 */
    const old = now.here;
    now.want = d;
    if (wait) wait.fresh ||= restarting();
    if (wait) now.held = { ...old, ...Object.fromEntries(l.map((k) => [k, d[k]])) };
    cooling = how;
    if (how === "go" && HARD.some((p) => !same(at(old, p), at(now.here, p)))) freeze();
    relight(now.here, how, { away: how === "go" && l.some((k) => k !== "weather"), fresh: restarting() });
    breath(old, now.here, how);
    stage.sun.shadow.needsUpdate = true;
    return stage.requestRender();
  }
  if (was && !calm && (how === "go" || (wait && how === "drag"))) {
    now.held = now.here;
    now.want = d;
    return getReady(known);
  }
  /* 当场换：正备着的不要了 */
  const from = opened ? now.here : undefined;
  wait = undefined;
  now.held = undefined;
  now.want = d;
  lens.wait(false);
  tell(false, 0);
  enter(was && from, d, how, restarting());
};

/** 开场：先是一片泥地，草色从 (x, z) 漫开，草跟着长出来 */
export const sprout = (x: number, z: number, ms: number) => {
  if (calm) return;
  const d = now.want,
    { order } = makeOrder(d, d, [x, z]),
    way: Way = { order, ms, local: 0.36, bounce: 1.35 };
  openGround(way, new T.Color(surfaceOf(d).soil));
  sproutMeadow(ms);
  /* 自己长的灌木、树、石头也从地里长出来，离得越远越晚 */
  things.sprout((x, z) => ms * 0.3 + Math.hypot(x, z) * (now.spread ? 58 : 220));
  morph.set([]);
  morph.go(casts(), way, gone);
  growOn();
};
/** 所有过渡都走完了没有 */
export const settled = () => idle() && !morph.busy && !ground.waiting && !isPreparing() && !herbs.busy;

/** 测试用：把所有会自己动的东西停在固定的一刻，画一帧，返回图片。两次结果应当逐像素一样 */
export const still = () => {
  shared.uWindWent.value = 0.8;
  drift.tree = 2.3;
  drift.cloud.set(0, 0);
  mood.freeze(12);
  flies.freeze(31);
  weather.freeze(31);
  life.still();
  const clock = performance.now;
  performance.now = () => 50000;
  stage.sun.shadow.needsUpdate = true;
  cast.renew();
  stage.render();
  const image = stage.canvas.toDataURL("image/png");
  performance.now = clock;
  return image;
};
