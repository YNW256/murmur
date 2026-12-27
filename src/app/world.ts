import { Vector3, type ShaderMaterial } from "three";
import { Lens } from "../engine/camera";
import type { Edge } from "../engine/grass/edge";
import { Garden } from "../engine/garden";
import { Gauge } from "../engine/gauge";
import { Herbs } from "../engine/grass/herbs/herbs";
import { Ground } from "../engine/ground/ground";
import { Land } from "../engine/land";
import { Lean } from "../engine/material/lean";
import { Meadow } from "../engine/meadow/meadow";
import { Turf } from "../engine/meadow/turf";
import { Morph } from "../engine/motion/morph";
import type { Doc, LightSet } from "../engine/params";
import { grain } from "../engine/material/things";
import { Quality } from "../engine/quality";
import { Fireflies } from "../engine/sky/fireflies";
import { Cast } from "../engine/sky/cast";
import { Lamplight } from "../engine/sky/lamplight";
import { Mood } from "../engine/sky/mood";
import { Shade } from "../engine/sky/shade";
import { Stage } from "../engine/stage";
import { Rehearsal } from "../engine/things/rehearsal";
import { Things } from "../engine/things/things";
import { Play } from "../engine/touch/play";
import { Touch } from "../engine/touch/field";
import { Waters } from "../engine/water/waters";
import { Weather } from "../engine/weather/weather";
import { Xray } from "../engine/xray";
import { clone, origin } from "./doc";

/* 画面里的东西，整个作品各一份 */
export const stage = new Stage(document.querySelector<HTMLCanvasElement>("#view")!),
  lens = new Lens(stage),
  land = new Land(),
  ground = new Ground(stage),
  garden = new Garden(stage, land),
  /** 东西脚边和刷出来的小草 */
  herbs = new Herbs(stage, land),
  meadow = new Meadow(stage),
  turf = new Turf(stage),
  morph = new Morph(stage.scene),
  touch = new Touch(stage),
  toy = new Play(stage, lens, touch, land),
  things = new Things(stage, {
    height: (x, z) => land.rest(x, z),
    inside: (x, z) => land.inside(x, z) > 0,
  }),
  /** 跟着光标走、还没放下的那一件 */
  ghost = new Things(stage, {
    height: (x, z) => land.rest(x, z),
    inside: (x, z) => land.inside(x, z) > 0,
  }),
  waters = new Waters(stage, ground.mesh.material as ShaderMaterial, meadow.floor, things),
  cast = new Cast(stage, things),
  shade = new Shade(),
  mood = new Mood(stage),
  flies = new Fireflies(
    stage,
    mood,
    () => ({
      ...lens.ahead(meadow.wide > 0.3 ? 7 : 0),
      nx: lens.spot.x,
      nz: lens.spot.z,
      wide: meadow.wide,
    }),
    (ground.mesh.material as ShaderMaterial).uniforms.uMap,
  ),
  lamplight = new Lamplight(stage, things, (x, z) => land.rest(x, z), flies),
  weather = new Weather(stage, things, (ground.mesh.material as ShaderMaterial).uniforms.uMap, () => ({
    wide: now.spread,
    hour: now.hour,
    night: mood.air.night,
    sun: mood.air.sunC,
    grass: (now.laid ?? now.want).settings,
    blowing: now.here.scene.wind ? 1 : 0,
    white: now.here.look.snow,
    spot: lens.spot,
    water: !!waters.basin,
  }));

things.guest = ghost;
/** 开场以后，把以后要用的着色器趁闲着备好 */
export const rehearsal = new Rehearsal(stage, {
  water: (on) => waters.rehearse(on),
  bake: () => cast.bake(),
  tiles: () => meadow.samples(),
  chores: [() => things.touchUp(), () => now.edge?.ready()],
});
things.stocked = ghost.stocked = () => rehearsal.need({ things: true });
/** 没有雨雪、没有灯的时候，换上省着算的着色器 */
export const lean = new Lean(stage);
/** 画质，见 engine/quality.ts */
export const quality = new Quality({
  stage,
  things,
  meadow,
  cast,
  mirror: waters.mirror,
  lamplight,
  grain,
  stars: mood.stars,
});

/** 线框、按级别上色，简介里才用 */
export const xray = new Xray(stage, meadow, things);

/** 量快慢，有人看才工作 */
export const gauge = new Gauge(stage, quality, () => ({
  /* 中间那块地上的、垂在外沿的，加上草坡上这一刻画着的 */
  blades:
    (garden.grass?.batches ?? []).reduce((s, b) => s + (b.mesh.visible ? b.mesh.count : 0), 0) +
    (meadow.wide > 0 ? meadow.stats.blades.reduce((s, n) => s + n, 0) : 0),
  things: things.many,
}));

/** 大家都要看的几件事 */
export const now = {
  /** 要变成的样子 */ want: clone(origin),
  /** 换景还在后台备着（show.ts），台上照旧演的那一份。平时是空的 */ held: undefined as Doc | undefined,
  /** 台上这会儿照着演的：光、天气、风、手感都看它 */
  get here(): Doc {
    return this.held ?? this.want;
  },
  /** 草、花、地面已经摆成的样子。还没摆过就是空 */ laid: undefined as Doc | undefined,
  /** 光、色调、手感已经调成的样子 */ lit: undefined as Doc | undefined,
  /** 这一刻真正打的灯（正午的数乘上时辰） */ lamp: { ...origin.lights } as LightSet,
  /** 画面上现在是几点。点时辰时，它会一路走过去 */ hour: origin.day.time,
  /** 大草地打开了（正在收回时已经是 false） */ spread: false,
  /** 现在的外沿 */ edge: undefined as Edge | undefined,
};
/** 有没有东西要投影子。没有就整个关掉，省一遍绘制 */
export const castShadows = () => {
  const {
      scene,
      plants: { shadows },
    } = now.here,
    plants = garden.plants?.batches.some((b) => b.mesh.visible && b.mesh.castShadow);
  things.shady = ghost.shady = shadows;
  stage.sun.castShadow =
    scene.grassShadows ||
    scene.ball ||
    !!plants ||
    morph.casting ||
    (shadows && (herbs.any || things.any || ghost.any));
  stage.sun.shadow.needsUpdate = true;
};
/* 花头朝着镜头转：镜头一动，它们的影子也要重画 */
stage.onEye = () => {
  const p = now.here.plants;
  if (p.headFacing && p.flowers && p.shadows) stage.sun.shadow.needsUpdate = true;
};
lens.onMove = () => toy.follow();
/* 水停着的时候，球也不往下漂 */
toy.pool = (x, z) => {
  const w = waters.at(x, z);
  if (!w) return undefined;
  const ice = waters.solid(x, z);
  if (ice || !waters.going) return { ...w, flow: [0, 0], ice };
  /* 塘水不流，可是有风：浮着的球慢慢漂开，漂到岸边浅的地方就停下 */
  const { wind, windDirection } = (now.laid ?? now.want).settings,
    k = now.here.scene.wind && w.d > 0.13 && Math.hypot(...w.flow) < 0.02 ? wind * 0.25 : 0,
    a = (windDirection * Math.PI) / 180;
  return k ? { ...w, flow: [w.flow[0] + Math.cos(a) * k, w.flow[1] + Math.sin(a) * k] } : w;
};
/* 草坡上转镜头：挡在跟前的树让开，镜头也不钻进草里 */
const aim = new Vector3();
things.aim = () => lens.aim(aim);
lens.solid = (x, y, z) => things.within(x, y, z);
lens.least = () => 0.05 + 1.7 * (now.laid ?? now.want).settings.height;
toy.home = () => (now.spread ? { x: lens.spot.x, z: lens.spot.z } : { x: 0.1, z: 0.55 });

/** 几个现成的镜头：[镜头在哪, 看着哪] */
export const views: Record<string, [number[], number[]]> = {
  近看: [
    [0.95, 0.95, 1.95],
    [0.55, 0.06, 0.35],
  ],
  平视: [
    [-1.5, 0.5, 2.3],
    [-0.2, 0.12, 0],
  ],
  外沿: [
    [1.35, 0.62, 3.35],
    [0.75, 0, 1.6],
  ],
  远望: [
    [4.5, 2.1, 7.6],
    [0, 0.35, -1],
  ],
  整块: [
    [3.35, 4.1, 6.45],
    [0, -0.05, 0.1],
  ],
  俯视: [
    [0, 5.2, 1.3],
    [0, 0, 0.05],
  ],
};
