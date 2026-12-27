/** 轻的部分：光、时辰、色调、上色规则、手感，还有风和影子自己动 */
import * as T from "three";
import { pigments } from "../engine/ground/pigments";
import { meldAt } from "../engine/material/glsl-meld";
import { shared } from "../engine/material/shared";
import { massAt } from "../engine/kit/mass";
import { crownGap, crownWind, woodFace } from "../engine/material/things";
import { calm, outCubic } from "../engine/motion/tween";
import { defaults, type Doc } from "../engine/params";
import { evenly } from "../engine/sky/pace";
import { curve } from "../engine/sky/track";
import { same } from "./doc";
import { along, PLAY } from "./beat";
import type { How } from "./lay";
import { drive, track } from "./timeline";
import {
  cast,
  castShadows,
  flies,
  garden,
  lamplight,
  land,
  meadow,
  mood,
  now,
  shade,
  stage,
  touch,
  toy,
  weather,
} from "./world";
import { cover } from "../engine/weather/overcast";

/** 泥土的深、中、浅：草坡上露出来的地、岸边、石脚沾的土，用的都是它 */
const inkSoil = (colour: string) => {
  const [soil, dark, light] = shared.uSoilInk.value;
  soil.set(colour);
  dark.set(colour).lerp(new T.Color("#9b6753"), 0.32);
  light.set(colour).lerp(new T.Color("#ffecbb"), 0.65);
};
const runLight = track(),
  runDay = track(),
  runTurn = track(),
  runTree = track(),
  runCloud = track();
/** 要不要树影：一小块和一大片各有各的开关 */
const treed = (d: Doc) => (d.area.size === "meadow" ? d.lights.canopyWide : d.lights.canopy);
/** 树影、云影开关时的渐入渐出，画之前最后乘上去 */
export const veil = { tree: 1, cloud: 1 };

/* ---------- 把一套数值照到画面上 ---------- */
let litHour = -1,
  litPhase = "",
  litSky = "";
const light = (d: Doc) => {
  const o = now.lit,
    diff = (k: keyof Doc) => !o || !same(o[k], d[k]),
    { cloudy } = weather,
    sky = cloudy.rain + "," + cloudy.snow,
    dull = cover(cloudy);
  if (
    diff("lights") ||
    diff("day") ||
    diff("look") ||
    now.hour !== litHour ||
    mood.phase !== litPhase ||
    sky !== litSky
  ) {
    litHour = now.hour;
    litPhase = mood.phase;
    litSky = sky;
    shade.set(d.lights.canopyStyle, d.lights.canopySoftness);
    now.lamp = mood.set(d.lights, { ...d.day, time: now.hour }, d.look, cloudy);
    stage.light(now.lamp);
    mood.aim(d.lights.angle);
    /* 下着雨，萤火虫躲起来大半 */
    flies.set(d.day.flies * (1 - 0.85 * dull), d.day.glow);
    lamplight.set(d.day, now.hour, mood.air.plain);
    crownGap.value.set(d.lights.gaps, d.lights.gapSize);
    shared.uFootDark.value = Math.min(1, d.lights.foot * 1.6);
    inkSoil(pigments(d.ground, d.colours).surface.soil);
    shared.uGrounded.value.set(d.lights.ground, d.lights.groundReach, d.lights.depth, 0);
    Object.assign(stage.after.tilt, {
      amount: d.look.blur,
      clear: d.look.blurClear,
      shift: d.look.blurShift,
    });
    stage.after.beam = d.day.beams * (1 - dull) * (1 + 0.3 * mood.air.dawn);
    shared.uSeason.value.set(d.look.autumn, d.look.snow, 0, 0);
    /* 夜里本来就该暗，少提一点 */
    shared.uFill.value = d.lights.fill * (1 - 0.55 * mood.air.night);
    shared.uEdge.value = d.day.edge * (1 + 1.2 * mood.air.dawn);
    shared.uRelief.value = d.lights.relief;
    woodFace.value.set(d.lights.grainy, d.lights.rubbed);
    /* 只有真正偏橙的光才算暖：黄昏给足，清晨是凉的，月光也不算 */
    const { x, z, w } = shared.uRim.value;
    crownWind.uMass.value.set(
      massAt(d.lights.mass),
      T.MathUtils.smoothstep(x - z, 0.45, 0.85) * Math.min(1, w),
    );
    /* 树冠本来就软，只跟着立体感收一点 */
    crownWind.uSoft.value = 0.45 + 0.2 * (1 - d.lights.relief);
  }
  if (diff("colours")) {
    shared.uGrade.value.set(d.colours.saturation, d.colours.contrast);
    shared.uBladeBright.value = d.colours.leafBrightness;
  }
  if (diff("rules")) shared.uRules.value.set(d.rules.flat, d.rules.whole, d.rules.crisp);
  if (diff("touch") || diff("settings") || diff("lights") || diff("day")) {
    touch.set(d.touch, d.settings.height);
    toy.set(d.touch, d.settings.height);
  }
  if (!o || o.scene.grassShadows !== d.scene.grassShadows)
    for (const b of garden.grass?.batches ?? []) b.mesh.castShadow = d.scene.grassShadows;
  /* 换景时每帧都走这里，整份照抄一遍要三四毫秒。各组的数不会就地改，只有 day.time 会（时间自己走的时候） */
  now.lit = { ...d, day: { ...d.day } };
  castShadows();
};

/** 等着照上去的那一套。钟点、调色、天气、太阳月亮换班各推各的，一帧里可能来好几次：攒到画之前只算一遍 */
let next: Doc | undefined;
const relit = (d: Doc = next ?? now.lit ?? now.here) => {
  next = d;
  stage.requestRender();
};
/** 画之前、要读这一刻的光之前叫一声 */
export const settleLight = () => {
  const d = next;
  next = undefined;
  if (d) light(d);
};

/* ---------- 低头看时草和地融成一片 ---------- */
stage.framing.push(() => {
  const { settings, scene } = now.lit ?? now.want,
    m = stage.camera.matrixWorld.elements,
    { steep, level, lay, away } = meldAt(settings.merge, defaults.settings.merge, m[9]),
    /* 画面的上方在地上是哪边 */
    k = away / (Math.hypot(m[4], m[6]) || 1),
    was = shared.uLay.value.x;
  shared.uMeld.value.set(steep, level);
  shared.uLay.value.set(lay, m[4] * k, m[6] * k);
  /* 草倒了，它自己的影子也跟着倒 */
  if (lay !== was && scene.grassShadows) stage.sun.shadow.needsUpdate = true;
});

/* ---------- 从一套走到另一套 ---------- */
const blend = <V>(a: V, b: V, k: number): V => {
  if (k >= 1 || a === b) return b;
  if (typeof a === "number" && typeof b === "number") return (a + (b - a) * k) as V;
  if (typeof b === "string" && b[0] === "#")
    return ("#" + new T.Color(a as string).lerp(new T.Color(b), k).getHexString()) as V;
  return b;
};
const between = (a: Doc, b: Doc, k: number): Doc => {
  const mix = <G extends object>(p: G, q: G) =>
    Object.fromEntries(Object.entries(q).map(([key, v]) => [key, blend(p[key as keyof G], v, k)])) as G;
  return {
    ...b,
    lights: mix(a.lights, b.lights),
    colours: mix(a.colours, b.colours),
    rules: mix(a.rules, b.rules),
    touch: mix(a.touch, b.touch),
    day: mix(a.day, b.day),
    look: mix(a.look, b.look),
    settings:
      a.settings.merge === b.settings.merge
        ? b.settings
        : { ...b.settings, merge: blend(a.settings.merge, b.settings.merge, k) },
  };
};

/** 钟面跟着走时叫一次 */
export const clock = {
  get hour() {
    return now.hour;
  },
  /** 点了时辰、换了景，太阳正自己走过去（不是手拖着） */
  get walking() {
    return bound !== undefined;
  },
  /** 谁要跟着钟点变，就加进来 */ onHour: new Set<(h: number) => void>(),
};
/**
 * 时间自己走。它是这台电脑上的开关，不属于哪一处场景：场景只记自己从几点开始。
 * minutes 是一倍速时一天走几分钟，speed 是几倍。held 是先停一停（正拖着太阳、正看简介），松开就接着走
 */
export const flow = {
  on: false,
  minutes: 16,
  speed: 1,
  held: false,
  /** 走到几成速度：起步、停下都慢慢来 */ pace: 0,
  /** 停稳了 */ onRest: undefined as (() => void) | undefined,
};
/** 深夜那一大段天色不变，走快一点；日出日落走慢一点。平均下来还是一倍 */
const RATE = [
    [0, 1.5],
    [3.6, 1.5],
    [5, 0.72],
    [7.4, 0.72],
    [9.4, 1.12],
    [15.6, 1.12],
    [17, 0.72],
    [19.6, 0.72],
    [21, 1.5],
    [24, 1.5],
  ],
  LEVEL = Array.from({ length: 240 }, (_, i) => 1 / curve(RATE, i / 10)).reduce((a, b) => a + b) / 240;
/** 攒着还没走的，小时 */
let owed = 0;
/** 太阳和月亮正在换班（mood.ts 的 turn）。钟点只管叫它开始，走多快由它自己定：拖得再急、一下跳过去，都是先暗再亮 */
let turning = false;
const turn = (jump = false) => {
  if (jump || calm) mood.turn(Infinity, now.hour, now.here.day.plain);
  if (turning || mood.turn(0, now.hour, now.here.day.plain)) return;
  turning = true;
  drive((dt) => {
    turning = !mood.turn(dt, now.hour, now.here.day.plain);
    relit();
    return turning;
  });
};
const tellHour = (h: number, jump = false) => {
  now.hour = h;
  turn(jump);
  relit();
  if (jump) settleLight();
  clock.onHour.forEach((f) => f(h));
};

/** 点了时辰，正在走过去的那个钟点 */
let bound: number | undefined,
  /** 上回要的是几点 */ asked: number | undefined,
  anew = false;
/** 整套换掉（打开一处场景）：不管时间走到哪了，从它自己的钟点开始 */
export const restart = () => {
  anew = true;
};
/** 刚才说过要从它自己的钟点开始吗。问一次就算交代过了：换景要先备一会儿，由 show.ts 记着 */
export const restarting = () => {
  const was = anew;
  anew = false;
  return was;
};
/** 时间走着走着停在了这里：这一刻就是要的那一刻 */
export const settleAt = (h: number) => {
  asked = now.want.day.time = now.here.day.time = h;
};
/**
 * away 是整个换了一处景，不只是拉了一根滑块；fresh 是不管时间走到哪了，从它自己的钟点开始；
 * whole 是跟着换景的拍子走（beat.ts）：光、钟点、天气、季节一起起步、一起到，不各走各的
 */
export const relight = (d: Doc, how: How, { away = false, fresh = false, whole = false } = {}) => {
  settleLight();
  weather.set(d.weather, how === "now", away);
  const from = now.lit,
    go = how === "go" && !!from,
    treeWas = !!from?.lights.canopy,
    treeIs = treed(d),
    cloudWas = !!from?.lights.clouds,
    cloudIs = d.lights.clouds,
    soft = !!from && how !== "now",
    /* 正在淡出的先别关，等淡完。写在 fade 前面：减少动态效果时一步到位，当场就要用 */
    linger = (x: Doc): Doc => ({
      ...x,
      lights: {
        ...x.lights,
        clouds: x.lights.clouds || (soft && cloudWas && !cloudIs && veil.cloud < 1),
        canopy: treed(x) || (soft && treeWas && !treeIs && veil.tree < 1),
      },
    }),
    fade = (run: ReturnType<typeof track>, k: "tree" | "cloud", was: boolean, is: boolean) => {
      if (!soft || was === is) return;
      const a = was ? veil[k] : 0;
      run(
        whole ? PLAY.all : 700,
        (t) => {
          veil[k] = a + (+is - a) * (whole ? along(t) : outCubic(t));
        },
        () => {
          veil[k] = 1;
          relit(linger(now.here));
        },
      );
    };
  fade(runCloud, "cloud", cloudWas, cloudIs);
  fade(runTree, "tree", treeWas, treeIs);
  if (go)
    runLight(whole ? PLAY.all : 560, (t) => {
      const k = whole ? along(t) : outCubic(t);
      if (whole) weather.ride(k);
      relit(linger(between(from, now.here, k)));
    });
  else runLight(0, () => relit(linger(now.here)));
  if (how === "now") settleLight();

  /* 时辰：点一下就让太阳一路走过去；拖着就跟手 */
  const to = d.day.time,
    /* 时间自己在走，改的又不是钟点：接着走，不拉回起点 */
    going = (flow.on || flow.pace > 0) && how !== "now" && !fresh && to === asked;
  asked = to;
  if (!going && (to !== now.hour || how === "now")) {
    /* 已经在往那儿走了，别的什么又变了一下：接着走，不从头起步 */
    if (go && bound === to) return turnHeads(d, go);
    bound = go ? to : undefined;
    const a = now.hour,
      span = ((((to - a + 12) % 24) + 24) % 24) - 12;
    const way = whole ? evenly(a, span) : undefined;
    if (go)
      runDay(
        /* 先快后慢：太阳大步走过去，快到了慢慢停稳，收尾那一段的光色才看得清 */
        whole ? PLAY.all : 600 + Math.abs(span) * 170,
        (t) => {
          const u = 1 - (1 - t) ** 1.5,
            k = whole ? along(t) : u * u * (3 - 2 * u);
          tellHour(k >= 1 ? now.here.day.time : (way?.(k) ?? (a + span * k + 24) % 24));
        },
        () => {
          bound = undefined;
        },
      );
    else {
      /* 跟手。拖得太急、或者吸到“入夜”那几个点上，一格就跨出去老远：也要几帧赶过去 */
      const far = how !== "now" && Math.abs(span) > 0.12;
      runDay(far ? 120 + Math.abs(span) * 50 : 0, (t) =>
        tellHour(t >= 1 ? now.here.day.time : (a + span * t * (2 - t) + 24) % 24, how === "now"),
      );
    }
  }
  /* 开关默认光：钟点留在原处，两套光之间化过去 */
  turn(how === "now");
  /* 开关默认光，钟点没变，也要说一声 */
  if (from?.day.plain !== d.day.plain) clock.onHour.forEach((f) => f(now.hour));
  /* 一步到位的（刚打开、系统里关了动画）没有人接着画，这里补一遍 */
  if (mood.phase !== litPhase) relit();
  if (how === "now") settleLight();
  turnHeads(d, go);
};
/** 花头最多转多少 */
const turnHeads = (d: Doc, go: boolean) => {
  const turn = d.plants.headFacing ? T.MathUtils.degToRad(d.plants.headAngle) : 0,
    turned = shared.uHeadTurn.value;
  if (turn !== turned)
    runTurn(go ? 420 : 0, (t) => {
      shared.uHeadTurn.value = turned + (turn - turned) * outCubic(t);
      stage.sun.shadow.needsUpdate = true;
    });
};

/* ---------- 自己会动的 ---------- */
/** 风、树影、云影：going 是开着，pace 是吹到几成（开关时慢慢起、慢慢停） */
const airs = {
  wind: { going: false, pace: 0, run: track() },
  shade: { going: false, pace: 0, run: track() },
  cloud: { going: false, pace: 0, run: track() },
};
/** 树影晃到哪、云飘到哪 */
export const drift = { tree: 0, cloud: new T.Vector2() };

export const breathe = (k: keyof typeof airs, on: boolean, how: How, ms = on ? 900 : 1100) => {
  const a = airs[k],
    from = a.pace;
  if (on) a.going = true;
  a.run(
    how === "now" ? 0 : ms,
    (t) => {
      a.pace = from + (+on - from) * (on ? t * t * (3 - 2 * t) : outCubic(t));
    },
    () => {
      a.going = on;
    },
  );
  stage.requestRender();
};
/**
 * 台上先静下来。换的那一处头一回用到的着色器要现备，一份停几十到几百毫秒，躲不掉；
 * 画面本来就一动不动，停了也看不出来。换过去的那一刻风再起，见 show.ts 的 breath
 */
export const lull = { on: false, since: 0 };
export const hush = () => {
  if (lull.on) return;
  Object.assign(lull, { on: true, since: performance.now() });
  for (const k of ["wind", "shade", "cloud"] as const) if (airs[k].going) breathe(k, false, "go", 420);
};
/** 风再起来，照 to 说的 */
export const rouse = (to: { wind: boolean; shade: boolean; cloud: boolean }) => {
  if (!lull.on) return;
  lull.on = false;
  for (const k of ["wind", "shade", "cloud"] as const) breathe(k, to[k], "go");
};
/** 静下来了没有。总有别的在动的时候也不死等 */
export const isStill = () =>
  !lull.on || !Object.values(airs).some((a) => a.going) || performance.now() - lull.since > 900;
/** 花草的影子歇了几帧 */
let rests = 0;
stage.movers.push(
  /* 风 */
  (dt) => {
    const s = (now.laid ?? now.want).settings,
      p = now.here.plants,
      speed = airs.wind.going ? s.windSpeed * airs.wind.pace : 0;
    if (s.wind <= 0 || !airs.wind.going || s.windSpeed <= 0) return false;
    shared.uWindWent.value += dt * speed;
    /* 花草的影子跟着风晃，和摆件的影子一样隔几帧跟一次 */
    if (
      (now.here.scene.grassShadows || (p.shadows && p.windResponse > 0)) &&
      ++rests >= Math.min(3, cast.pace)
    ) {
      rests = 0;
      stage.sun.shadow.needsUpdate = true;
    }
    return true;
  },
  /* 树影 */
  (dt) => {
    const L = (now.lit ?? now.here).lights;
    if (!airs.shade.going || !L.canopy || L.canopySway <= 0 || L.canopySpeed <= 0) return false;
    drift.tree += dt * L.canopySpeed * airs.shade.pace;
    return true;
  },
  /* 云影 */
  (dt) => {
    const L = now.here.lights;
    if (!airs.cloud.going || !L.clouds || L.cloudOpacity <= 0 || L.cloudSpeed <= 0) return false;
    const a = (L.cloudDirection * Math.PI) / 180,
      far = dt * L.cloudSpeed * airs.cloud.pace;
    drift.cloud.x += Math.cos(a) * far;
    drift.cloud.y += Math.sin(a) * far;
    return true;
  },
  /* 雨雪下起来、停下去：天色跟着变 */
  (dt) => {
    if (!weather.tick(dt)) return false;
    if (weather.cloudy.rain + "," + weather.cloudy.snow !== litSky) relit();
    return true;
  },
  /* 雾、天上的云、萤火虫。球和手靠近，萤火虫就躲开 */
  (dt) => {
    if (!flies.awake && !mood.awake(meadow.wide)) return false;
    mood.drift(dt);
    const b = toy.ball,
      h = toy.hand,
      near = [];
    if (b.visible) near.push({ x: b.position.x, y: b.position.y, z: b.position.z, r: b.scale.x });
    if (h.on > 0.1) near.push({ x: h.x, y: land.height(h.x, h.z) + 0.12, z: h.z, r: 0.16 });
    flies.tick(dt, near);
    return true;
  },
  /* 让时间自己走 */
  (dt) => {
    const go = flow.on && !flow.held && !now.here.day.plain && bound === undefined;
    const was = flow.pace;
    flow.pace = Math.min(1, Math.max(0, was + (go ? dt : -dt) / 0.6));
    if (was && !flow.pace) flow.onRest?.();
    if (!flow.pace || now.here.day.plain) return false;
    const rate = curve(RATE, now.hour) * LEVEL;
    owed += ((dt * 24) / (flow.minutes * 60)) * flow.speed * rate * flow.pace;
    /* 走得慢时不用每帧都重算光和影子：太阳挪不到十分之一度，看不出来 */
    if (owed < 0.006) return true;
    tellHour((now.hour + owed) % 24);
    owed = 0;
    return true;
  },
);
