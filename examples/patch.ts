/**
 * 一块能摸的草地，要接的都在这一个文件里：没有界面，只用引擎。几个小例子共用它。
 *
 * 想把这片草搬进自己的项目，从这里看起。三步：
 *   一、造台子、地、草、光、触摸，各是一个独立的类，互相只通过参数说话；
 *   二、给一套数（engine/params.ts 的 defaults），照它画地面、种花、种草、打光；
 *   三、每一帧往前推风，画之前把光影对好。
 */
import { Vector2, type ShaderMaterial } from "three";
import { Lens } from "../src/engine/camera";
import { Garden } from "../src/engine/garden";
import { buildEdge } from "../src/engine/grass/edge";
import { frameSwards } from "../src/engine/grass/sward";
import { Ground } from "../src/engine/ground/ground";
import { pigments } from "../src/engine/ground/pigments";
import { Land } from "../src/engine/land";
import { shared } from "../src/engine/material/shared";
import { createCover, type Cover } from "../src/engine/paint/cover";
import { defaults, type Doc } from "../src/engine/params";
import { Mood } from "../src/engine/sky/mood";
import { Shade } from "../src/engine/sky/shade";
import { Stage } from "../src/engine/stage";
import { Touch } from "../src/engine/touch/field";
import { Play } from "../src/engine/touch/play";
import { Cast } from "../src/engine/sky/cast";
import { paintPatina } from "../src/engine/material/patina";
import { feetOf } from "../src/engine/things/placing";
import { Things, type Placed } from "../src/engine/things/things";

/** 从默认的那一套数改起 */
export const params = (change: (d: Doc) => void = () => {}): Doc => {
  const d = structuredClone(defaults) as Doc;
  /* 跟着钟点走。写 true 就是不分时辰的“默认光” */
  d.day.plain = false;
  change(d);
  return d;
};

export const patch = (canvas: HTMLCanvasElement, set: Doc) => {
  /* 一、各样东西 */
  const stage = new Stage(canvas),
    lens = new Lens(stage),
    land = new Land(),
    ground = new Ground(stage),
    garden = new Garden(stage, land),
    mood = new Mood(stage),
    shade = new Shade(),
    touch = new Touch(stage),
    play = new Play(stage, lens, touch, land),
    things = new Things(stage, {
      height: (x, z) => land.rest(x, z),
      inside: (x, z) => land.inside(x, z) > 0,
    }),
    cast = new Cast(stage, things);
  lens.onMove = () => play.follow();

  /* 二、照着数摆上去 */
  const { surface, leaves } = pigments(set.ground, set.colours);
  land.set(set.land);
  ground.mesh.geometry = land.geometry();
  let edge: ReturnType<typeof buildEdge>;
  /** 种草。list 是地上摆着的东西：脚下不长草，脚边的草让开 */
  const sow = (list: Placed[] = []) => {
    const feet = feetOf(list),
      /* 整块铺满。想让它只长一片，把 base 换成 "patch" */
      cover: Cover = { ...set.paint, base: "full", ...(feet.length && { feet }) },
      field = createCover(leaves, cover);
    ground.paintNow(surface, cover);
    /* 先种花，草再让开它们。换下来的那一套扔掉 */
    const flowers = garden.plant(set.plants, set.ground, set.settings, set.paint, feet),
      grass = garden.sow({
        key: JSON.stringify(cover),
        settings: set.settings,
        leaves,
        cover: field,
        plants: set.plants,
        clump: set.plant,
        feet,
      });
    for (const old of [flowers, grass]) {
      old?.batches.forEach((b) => b.mesh.removeFromParent());
      old?.dispose();
    }
    garden.contact.tread(feet);
    /* 草皮的侧面，和从边上垂下来的草 */
    edge?.skirt.removeFromParent();
    edge?.batch.mesh.removeFromParent();
    edge?.dispose();
    edge = buildEdge({
      rules: set.rules,
      settings: set.settings,
      surface,
      leaves,
      cover: field,
      land,
      top: ground.paints,
    });
    if (edge) stage.scene.add(edge.skirt, edge.batch.mesh);
    things.set(list);
    stage.requestRender();
  };
  /** 打光：太阳在哪、多亮、天什么颜色，都从钟点来 */
  const light = (hour = set.day.time) => {
    set.day.time = hour;
    mood.turn(Infinity, hour);
    stage.light(mood.set(set.lights, set.day, set.look));
    mood.aim(set.lights.angle);
    stage.requestRender();
  };
  sow();
  light();
  shade.set(set.lights.canopyStyle, set.lights.canopySoftness);
  shared.uGrade.value.set(set.colours.saturation, set.colours.contrast);
  shared.uBladeBright.value = set.colours.leafBrightness;
  shared.uRules.value.set(set.rules.flat, set.rules.whole, set.rules.crisp);
  stage.sun.castShadow = true;
  /* 石头、木头上的旧痕 */
  paintPatina(() => stage.requestRender());

  /* 手划过、球滚过，草照着倒，再站起来 */
  touch.set(set.touch, set.settings.height);
  play.set(set.touch, set.settings.height);
  play.show(set.scene.ball);

  /* 三、每一帧。返回 true 是还在动，要接着画；都停了，台子自己就歇下来，不占显卡 */
  const drift = { tree: 0, cloud: new Vector2() };
  stage.movers.push((dt) => {
    shared.uWindWent.value += dt * set.settings.windSpeed;
    drift.tree += dt * set.lights.canopySpeed;
    drift.cloud.x += dt * set.lights.cloudSpeed;
    mood.drift(dt);
    stage.sun.shadow.needsUpdate = true;
    return true;
  });
  stage.before = () => {
    const { air } = mood,
      taper = set.day.taper * air.high;
    shade.puff();
    shade.frame(set.lights, stage.sun.position, set.day.tree, 1, drift.tree, drift.cloud, 0, air.melt, taper);
    cast.frame({
      wide: false,
      spot: lens.spot,
      height: (x, z) => land.height(x, z),
      blow: shared.uWindWent.value,
      soft: air.melt,
      taper,
      wet: false,
    });
    mood.frame(performance.now() / 1000, 0, 0, lens.spot.dist, 0);
    /* 草离镜头多远，用多细的叶子 */
    frameSwards(stage.camera);
  };
  const world = {
    height: (x: number, z: number) => land.rest(x, z),
    inside: (x: number, z: number) => land.inside(x, z) > 0,
  };
  return {
    stage,
    lens,
    land,
    things,
    play,
    sow,
    light,
    world,
    ground: ground.mesh.material as ShaderMaterial,
  };
};
