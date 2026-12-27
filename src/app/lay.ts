/** 重的部分：草、花、外沿、地面。算出新的，再从眼前的样子接过去 */
import * as T from "three";
import { buildEdge, type Edge } from "../engine/grass/edge";
import { windOf } from "../engine/grass/grass";
import { ASKS } from "../engine/grass/layout";
import { pigments } from "../engine/ground/pigments";
import { inkGrass } from "../engine/meadow/meadow";
import { blowLawn } from "../engine/material/things";
import type { Cast, Way } from "../engine/motion/morph";
import { calm, outCubic } from "../engine/motion/tween";
import { PLOT } from "../engine/plot";
import type { Doc } from "../engine/params";
import { plantVisible } from "../engine/plants/layout";
import { beat, PLAY, sinkAt, wildAt } from "./beat";
import { copy, same } from "./doc";
import { allFeet, allThings, coverOf, coverSpec, landOf, pastOf, poolsIn, routeOf, settling } from "./order";
import type { Placed } from "../engine/things/things";
import type { Foot } from "../engine/things/types";
import { decode } from "../engine/paint/strokes";
import { growHerbs, landing } from "./herbs";
import { gone, later, retire } from "./retire";
import { SOWN } from "./wild";
import { drive, track } from "./timeline";
import {
  castShadows,
  garden,
  ground,
  land,
  meadow,
  morph,
  now,
  stage,
  things,
  toy,
  turf,
  waters,
} from "./world";

/**
 * now  直接换上（第一次打开）
 * drag 正在拖滑块：连续换本身就连贯，只有草多了少了才补一小段生长
 * go   点了一下就变很多（开关、复位、撤销、换照片）：完整地衔接过去
 */
export type How = "now" | "drag" | "go";

export const surfaceOf = (d: Doc) => pigments(d.ground, d.colours).surface;
/** 地面的颜料由什么决定。没变就不用重画 */
export const groundKey = (d: Doc) => JSON.stringify([surfaceOf(d), { ...coverSpec(d), lift: 0 }]);
let painted = "",
  edgeKey = "",
  laidWide = false;
export const isPainted = (key: string) => key === painted;

const runGround = track(),
  runContact = track(),
  runSkirt = track(),
  runLand = track();

/** 种草要的那几样 */
export const sowInput = (d: Doc) => {
  const { leaves } = pigments(d.ground, d.colours);
  return {
    settings: d.settings,
    leaves,
    cover: coverOf(d, leaves),
    plants: d.plants,
    clump: d.plant,
    feet: coverSpec(d).feet ?? [],
  };
};
/** 整块重种用的，多带一个名字：草长在哪由它认 */
const wholeInput = (d: Doc) => {
  const i = sowInput(d);
  return { ...i, key: JSON.stringify([ASKS.map((k) => d.settings[k]), i.leaves, coverSpec(d)]) };
};
/** 台上现在有哪些草和植物 */
export const casts = (): Cast[] => [
  ...(garden.grass?.batches ?? []).map((b) => ({ ...b, shown: true })),
  ...(garden.plants?.batches ?? []).map((b) => ({
    ...b,
    shown: plantVisible(b.kind, (now.laid ?? now.want).plants),
  })),
  ...(now.edge ? [{ ...now.edge.batch, shown: true }] : []),
];

/** 重摆之前、摆好以后，别处要跟着做的事 */
export const hooks = {
  /** 笔刷先放手 */ before: () => {},
  /** 大草地照着中间的花再撒一遍 */ after: () => {},
};

/** 台上的地还不是 d 要的那种：草坡正在收，或者正要铺。等地换过来，spread.ts 会再摆一次，现在摆了边就对不上 */
export const unready = (d: Doc) => !!land.wide !== (d.area.size === "meadow");
/** soon 是“留到下一帧再做”。不给就一口气做完 */
export const lay = (d: Doc, how: How, image?: ImageBitmap, soon?: (f: () => void) => void) => {
  if (unready(d)) return image?.close();
  const still = how === "now" || calm;
  if (!still) cue(d);
  /* 脚下的暗要和花的一起换，所以先告诉它有哪些脚 */
  garden.contact.feet = allFeet(d);
  const first = !now.laid;
  arrange(d, how, image);
  if (first) performance.mark("lay-arranged");
  /* 草和地面换过去已经够这一帧忙的了，东西下一帧再摆。中间又改了主意，就摆最新的 */
  if (soon) soon(() => unready(now.want) || dress(now.want, still, how === "drag", soon));
  else dress(d, still, how === "drag");
};
/** 新来的什么时候冒头。一下子来好几样：一样接一样地长出来，像有人在摆 */
const cue = (d: Doc) => {
  const fresh = allThings(d).filter((p) => !things.holds(p.id)),
    mine = fresh.filter((p) => !p.wild),
    n = mine.length,
    [a, b] = PLAY.rise,
    whole = beat.on;
  mine.forEach(
    (p, i) =>
      (p.late = whole
        ? beat.left(a + (i / Math.max(1, n - 1)) * Math.min(b - a, n * 130))
        : n > 3
          ? 240 + (i / n) * Math.min(1700, n * 95)
          : 0),
  );
  /* 自己长的那些存着重复用，上回换景时的晚多少要改回来 */
  for (const p of fresh)
    if (p.wild)
      p.late = whole
        ? beat.left(wildAt(p.wild.x, p.wild.z))
        : p.mass
          ? Math.hypot(p.wild.x, p.wild.z) * SOWN
          : 0;
};
/** 换景开场的头一步：往后没有的先沉下去 */
export const clearOut = (d: Doc) => {
  /*
   * 两处里都有的，编号碰巧也会一样：还站在原地的才算同一件，留着。挪了地方、换了一种树的，旧的沉下去，新的另长，
   * 不然它不等拍子，当场就从一头跳到另一头
   */
  const stays = (p: Placed) => {
      const was = things.placed(p.id),
        [a, b] = [was, p].map((q) => q?.laid.puts[0]?.m.elements);
      if (was?.asset !== p.asset || was?.wild?.r !== p.wild?.r) return false;
      return a === b || (!!a && !!b && Math.hypot(a[12] - b[12], a[14] - b[14]) < 0.02);
    },
    keep = allThings(d).filter(stays);
  things.leave(new Set(keep.map((p) => p.id)), sinkAt(!!land.wide && d.area.size !== "meadow"));
};
let dressed = false;
const dress = (d: Doc, still: boolean, swap: boolean, soon = (f: () => void) => f()) => {
  const first = !dressed;
  dressed = true;
  const placed = allThings(d),
    feet = allFeet(d);
  /* 一样一帧：水，摆着的东西，远处的花和脚边的小草，挤在一起画面会顿。这中间又换了一处，剩下的就由新的那次来做（show.ts 的 after） */
  const wet = waters.set(poolsIn(d), placed, still, pastOf(d));
  if (first) performance.mark("lay-water");
  soon(() => {
    /* 正拖着滑块：改了的当场换掉，不缩也不长，不然上一刻的瓦片会留在半空 */
    things.set(placed, still, swap);
    if (first) performance.mark("lay-things");
    /* 球脚下忽然有了水（或者水没了），重新找一次落脚的高低 */
    if (wet) toy.settle();
    treadShade(feet, still);
    soon(() => {
      hooks.after();
      meadow.blooms.tread(feet);
      growHerbs(d, still || swap ? { still: true } : landing(placed));
      castShadows();
      if (first) performance.mark("lay-herbs");
    });
  });
};
/** 草长什么样由哪些数决定。成片感只在着色器里，拖它不用重种 */
const rooted = (d: Doc) => ({ ...d.settings, merge: 0 });
/** 从台上现在的样子到 d，哪几样要重来 */
const changes = (o: Doc | undefined, d: Doc) => {
  const diff = (k: keyof Doc) => !o || !same(o[k], d[k]),
    key = groundKey(d),
    repaint = !isPainted(key),
    recover = !o || !same(coverSpec(o), coverSpec(d)),
    recolour = !o || !same(pigments(o.ground, o.colours), pigments(d.ground, d.colours)),
    clumped = diff("plant") && ((o?.plant.amount ?? 0) > 0 || d.plant.amount > 0),
    shaped = diff("land") || laidWide !== (d.area.size === "meadow"),
    regrow = !o || !same(rooted(o), rooted(d)) || diff("ground") || recover || recolour || shaped,
    replant = diff("plants") || !same({ ...o?.paint, cap: 0 }, { ...d.paint, cap: 0 }),
    rim = rimKey(d);
  return {
    key,
    repaint,
    clumped,
    shaped,
    regrow,
    replant,
    rim,
    none: !!o && !regrow && !replant && !clumped && !repaint && rim === edgeKey,
  };
};
const arrange = (d: Doc, how: How, image?: ImageBitmap) => {
  const o = now.laid,
    first = !o,
    go = how === "go" && !first,
    { surface, leaves } = pigments(d.ground, d.colours),
    { key, repaint, clumped, shaped, regrow, replant, rim, none } = changes(o, d);
  if (none) {
    now.laid = copy(d);
    return;
  }
  hooks.before();
  inkGrass({ settings: d.settings, leaves, bright: d.colours.leafBrightness });
  const blades = () => garden.grass?.batches.reduce((n, b) => n + b.mesh.count, 0) ?? 0,
    count = blades(),
    shade0 = garden.contact.pixels.slice(),
    { order, cover } = go ? routeOf(o!, d) : { order: undefined, cover: 0 };

  /* 地面 */
  if (repaint) {
    if (!first) ground.keep();
    if (image) ground.put(image);
    else if (first && ground.threaded)
      /* 开场：幕还没拉开，交给后台画，画好了再开幕（见 ui.ts） */
      ground.paint(surface, coverSpec(d), (late) => (painted === key ? ground.put(late) : late.close()));
    else ground.paintNow(surface, coverSpec(d));
    painted = key;
  }
  if (first) performance.mark("lay-ground");
  /** 草和地面还有多久可走 */
  const folds = laidWide && d.area.size !== "meadow",
    span = beat.on ? beat.left(folds ? PLAY.rim : PLAY.grass[1], 900) : 0;
  if (shaped) shapeLand(d, go ? span || BEND : 0);

  /* 花先种，草再让开它们 */
  const old: T.InstancedMesh[] = [],
    out = (b: { batches: { mesh: T.InstancedMesh }[]; dispose(): void } | undefined) => {
      if (!b) return;
      const meshes = b.batches.map((x) => x.mesh);
      retire(meshes, () => b.dispose());
      old.push(...meshes);
    };
  if (regrow || replant) {
    out(garden.plant(d.plants, d.ground, d.settings, d.paint, coverSpec(d).feet));
    /* 灌木硬一点，摆得只有花的一半 */
    blowLawn(windOf(d.settings, d.settings.wind * d.plants.windResponse * 0.5, 1));
  }
  if (shaped && !first) garden.plants!.seat(land);
  if (regrow || clumped || (replant && garden.crowded(d.plants, coverSpec(d).feet ?? []))) {
    out(garden.sow(wholeInput(d)));
    for (const b of garden.grass!.batches) b.mesh.castShadow = now.want.scene.grassShadows;
  }
  if (first) performance.mark("lay-grass");
  /* 外沿 */
  let lastEdge: Edge | undefined;
  const hadEdge = !!now.edge;
  if (rim !== edgeKey) {
    edgeKey = rim;
    lastEdge = now.edge;
    now.edge = sideOf(d, rim);
    if (now.edge) stage.scene.add(now.edge.skirt);
    if (now.edge) stage.scene.add(now.edge.batch.mesh);
    if (lastEdge) {
      const e = lastEdge;
      e.back?.layers.set(0);
      e.wall.layers.set(0);
      retire([e.batch.mesh], () => e.dispose());
      old.push(e.batch.mesh);
    }
  }
  now.laid = copy(d);

  const next = casts();
  if (first || calm || (!go && !(how === "drag" && (repaint || blades() !== count)))) {
    morph.set(next);
    for (const m of old) if (!morph.keeps(m)) gone(m);
    if (repaint) ground.at(1);
    lastEdge?.skirt.removeFromParent();
  } else {
    const wide = Math.abs(cover) > 0.02,
      /* 覆盖范围变了：慢慢漫过去。别的变化：从中间一圈圈传开 */
      way: Way = !go
        ? { ms: 260, local: 1, bounce: 0.6 }
        : wide
          ? { order, ms: span || 900 + 900 * Math.sqrt(Math.abs(cover)), local: 0.34, bounce: 1.25 }
          : { order, ms: span || 950, local: span ? 0.42 : 0.55, bounce: 1.1 };
    morph.go(next, way, gone);
    growOn();
    if (repaint) turnGround(way, cover);
    fadeContact(shade0, way.ms * 0.8);
    if (lastEdge || now.edge)
      moveSkirt(
        lastEdge,
        now.edge,
        way.ms,
        repaint && wide ? Math.sign(cover) : 0,
        !hadEdge,
        d.area.size === "meadow",
        shaped,
      );
  }
  laidWide = d.area.size === "meadow";
  castShadows();
  stage.requestRender();
};

/** 提前造好、还没换上去的那套外沿 */
let side: { key: string; made: Edge | undefined } | undefined;
const sideOf = (d: Doc, key: string) => {
  const early = side;
  side = undefined;
  if (early?.key === key) return early.made;
  early?.made?.dispose();
  const { surface, leaves } = pigments(d.ground, d.colours);
  return buildEdge({
    rules: d.rules,
    settings: d.settings,
    surface,
    leaves,
    cover: coverOf(d, leaves),
    land: landOf(d),
    top: ground.paints,
  });
};
/**
 * 换一处景要算的东西很多：东西摆在哪、草一格格怎么让、外沿、花……一口气算完画面要停住四分之一秒。
 * 后台画地面的那会儿前台正闲着，先一小段一小段算好存着，真换的时候（arrange）直接拿来用。
 * 这里漏算了什么、算到一半又改了主意，都不要紧：arrange 找不到现成的就自己算，结果一样。
 */
export function* preparing(d: Doc): Generator<void, unknown> {
  const { feet } = yield* settling(d),
    from = now.laid;
  yield;
  if (d.area.size === "meadow") {
    const { strokes, base } = d.paint;
    yield* meadow.prepare(d.settings);
    yield* turf.prepare(decode(strokes), strokes, base === "bare", d.area.far, feet);
  }
  poolsIn(d);
  yield;
  pastOf(d);
  yield;
  const { none, regrow, replant, clumped } = changes(from, d);
  if (!from || none) return undefined;
  routeOf(from, d);
  yield;
  if (regrow || replant || clumped)
    yield* garden.prepare(wholeInput(d), d.ground, d.paint, coverSpec(d).feet ?? [], landOf(d));
  const key = rimKey(d);
  if (key !== edgeKey && side?.key !== key) side = { key, made: sideOf(d, key) };
  yield;
  side?.made?.ready();
  return undefined;
}

/* ---------- 外沿的衬底和泥土侧面：看不见就不画 ---------- */
/** 四边各占哪一块：朝哪边，切成一段段的盒子。整条拿去量，斜着看时总说碰得到 */
const W = PLOT.width / 2,
  D = PLOT.depth / 2,
  SIDES = (
    [
      ["x", 1],
      ["x", -1],
      ["z", 1],
      ["z", -1],
    ] as const
  ).map(([axis, way]) => {
    const [out, long, along] = axis === "x" ? ([W, D, "z"] as const) : ([D, W, "x"] as const),
      boxes = Array.from({ length: 12 }, (_, i) => {
        const box = new T.Box3(new T.Vector3(0, -1.6, 0), new T.Vector3(0, 0.02, 0));
        box.min[axis] = way > 0 ? out - 0.3 : -out - 0.06;
        box.max[axis] = way > 0 ? out + 0.06 : -out + 0.3;
        box.min[along] = (i / 6 - 1) * (long + 0.06);
        box.max[along] = ((i + 1) / 6 - 1) * (long + 0.06);
        return box;
      });
    return { axis, way, from: out - 0.3, boxes };
  }),
  VIEW = new T.Matrix4(),
  FRUSTUM = new T.Frustum();
/** 凑近看草的时候，镜头底下全是草，四边一面也看不见；可是 three 拿一个大球罩着整圈去量，总当它看得见 */
const skirtSeen = (cam: T.PerspectiveCamera, deep: number) => {
  FRUSTUM.setFromProjectionMatrix(VIEW.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
  /* 镜头在地面以下时什么都可能看见；站在这一边的里头，它就被地面挡着 */
  return (
    cam.position.y < 0.05 ||
    SIDES.some(
      ({ axis, way, from, boxes }) =>
        cam.position[axis] * way > from &&
        boxes.some((b) => {
          b.min.y = -deep;
          return FRUSTUM.intersectsBox(b);
        }),
    )
  );
};
stage.framing.push(() => {
  if (!now.edge) return;
  /* 泥土比草帘再深两拃，坡沿本身还低一截 */
  const seen = skirtSeen(stage.camera, now.edge.depth + 0.32 + Math.max(now.want.land.depth, land.s.depth));
  for (const k of ["back", "wall"] as const) now.edge[k]?.layers.set(seen ? 0 : 31);
});

/** 外沿由什么决定 */
const rimKey = (d: Doc) => {
  const { rows, drop, deep, lean } = d.rules,
    { surface, leaves } = pigments(d.ground, d.colours);
  return JSON.stringify([
    [rows, drop, deep, lean],
    [d.land, d.area.size === "meadow"],
    coverSpec(d),
    [surface, leaves],
    rows ? rooted(d) : 0,
  ]);
};
/** 笔刷已经一点一点改好了，就当是照 d 摆出来的，下次不用重摆 */
export const adopt = (d: Doc) => {
  now.laid = copy(d);
  painted = groundKey(d);
  edgeKey = rimKey(d);
  garden.adopt(d.plants, d.ground, d.settings, d.paint, coverSpec(d).feet);
};
/** 笔刷要接手了：正在走的过渡先收好。返回地面还没翻完的那一截 */
export const yieldToBrush = () => {
  morph.settle(casts().map((c) => c.mesh));
  for (const t of [runSkirt, runContact, runLand]) t.finish();
  return runGround.stop();
};

/** 草一棵棵变过去 */
export const growOn = () =>
  drive((dt) => {
    const on = morph.tick(dt);
    castShadows();
    return on;
  });

/** 地面的前线和草的前线对齐：铺开时草一冒头地就绿，收回时草快缩没了地才变回沙 */
const turnGround = (way: Way, cover: number) => {
  const w = way.local,
    rest = 1 - w;
  if (!way.order) ground.flow(undefined, 0.6, [-0.32, 0.36]);
  else if (cover < -0.02)
    ground.flow(way.order, 0.1, [(-0.72 * w * 1.12) / rest - 0.06, ((1 - 0.72 * w) * 1.12) / rest - 0.06]);
  else if (cover > 0.02) ground.flow(way.order, 0.1, [0.01, 1.12 / rest]);
  else ground.flow(way.order, 0.3, [-0.2 - (0.3 * w) / rest, 1.2 + (0.7 * w) / rest]);
  runGround(way.ms, (t) => ground.at(t));
};
/** 开场用：整块地从泥土翻成草地 */
export const openGround = (way: Way, bare: T.Color) => {
  ground.keep(bare);
  ground.flow(way.order, 0.1, [0.01, 1.12 / (1 - way.local)]);
  runGround(way.ms, (t) => ground.at(t));
};

/** 摆的东西变了，脚下的暗跟着淡进淡出 */
export const treadShade = (feet: Foot[], still: boolean, ms = 360) => {
  /* 整片重摆时已经和花一起换了，正慢慢淡过去，别打断它 */
  if (garden.contact.shows(feet)) return;
  const from = garden.contact.pixels.slice();
  /* 上一次还没淡完的先走到头：图上只重画动过的一小块，别处得是最后的样子 */
  runContact.finish();
  garden.contact.tread(feet);
  if (!still) fadeContact(from, ms);
};
/** 植物根部的暗，从旧的淡到新的 */
export const fadeContact = (from: Uint8Array, ms: number) => {
  const c = garden.contact,
    px = c.pixels,
    to = px.slice();
  if (from.every((v, i) => v === to[i])) return;
  runContact(ms, (t) => {
    const k = outCubic(t);
    if (t >= 1) px.set(to);
    else for (let i = 0; i < px.length; i++) px[i] = from[i] + (to[i] - from[i]) * k;
    c.touch();
  });
};

/**
 * 外沿的衬底和泥土侧面，从 a 换成 b。
 * front 不是 0：草的范围变了，衬底跟着前线一段一段地长（1）或收（-1），泥土慢慢挪到新样子。
 * front 是 0：只是层数变了，整圈一起伸缩。fresh 是原来根本没有外沿。
 * sink 是铺成草坡了：不等草慢慢变完，四边当场沉下去，不然新来的湖里会露出一圈泥框。
 * bent 是地块的形状变了：侧面和衬底跟着地面一起弯过去，不然中间那一秒，沿口和侧面对不上。
 */
const moveSkirt = (
  a: Edge | undefined,
  b: Edge | undefined,
  ms: number,
  front: number,
  fresh: boolean,
  sink: boolean,
  bent: boolean,
) => {
  const walk = a && b ? front : 0,
    /** 一个点一个点地从旧的挪到新的。两边点数一样才挪得动 */
    glide = (is?: T.Mesh, was?: T.Mesh) => {
      const place = is?.geometry.attributes.position as T.BufferAttribute | undefined,
        old = was?.geometry.attributes.position;
      if (!place || old?.count !== place.count) return undefined;
      const from = (old.array as Float32Array).slice(),
        to = (place.array as Float32Array).slice();
      return (k: number) => {
        const p = place.array;
        for (let i = 0; i < p.length; i++) p[i] = k >= 1 ? to[i] : from[i] + (to[i] - from[i]) * k;
        place.needsUpdate = true;
      };
    },
    slides = walk || bent ? [glide(b?.wall, a?.wall), bent ? glide(b?.back, a?.back) : undefined] : [],
    s0 = a?.skirt.scale.y ?? 1,
    /* 新的从旧的那么深开始伸 */
    start = a && b ? ((a.depth + 0.1) / (b.depth + 0.1)) * s0 : 0;
  if (a && b) {
    if (walk && a.back) {
      a.wall.visible = false;
      if (walk < 0) a.flow.value = -1;
      else b.flow.value = 1;
    } else a.skirt.removeFromParent();
  }
  runSkirt(
    sink ? 340 : ms,
    (t) => {
      if (b && !walk && (a || fresh)) {
        const s = b.skirt;
        s.scale.y = Math.max(0.001, start + (1 - start) * outCubic(Math.max(0, (t - 0.25) / 0.75)));
        s.visible = s.scale.y > 0.02;
      } else if (a && sink) {
        /* 草坡先盖过来，再沉：不然垂草后面空了，会透出背景 */
        const k = Math.max(0, (t - 0.4) / 0.6);
        a.skirt.position.y = -0.7 * k * k;
      } else if (a && !b) a.skirt.scale.y = Math.max(0.001, s0 * (1 - outCubic(t)));
      /* 弯的时候和地面走同一条快慢，见 shapeLand */
      const k = bent ? outCubic(Math.min(1, (t * ms) / BEND)) : t * t * (3 - 2 * t);
      for (const f of slides) f?.(k);
    },
    () => {
      if (b) {
        b.flow.value = 0;
        b.skirt.scale.y = 1;
        b.skirt.visible = true;
        for (const f of slides) f?.(1);
      }
      a?.skirt.removeFromParent();
    },
  );
};

/** 地块的形状多久弯过去，毫秒 */
const BEND = 900;
/** 换地块的形状。ms 大于 0 就慢慢弯过去 */
const plate = ground.mesh.geometry;
const shapeLand = (d: Doc, ms: number) => {
  const old = ground.mesh.geometry;
  land.set(d.land);
  const next = land.flat && !land.s.corner ? plate : land.geometry(),
    a = old.attributes.position,
    b = next.attributes.position;
  if (old !== plate) later(() => old.dispose());
  ground.mesh.geometry = next;
  toy.settle();
  if (ms <= 0 || a.count !== b.count || next === plate) return runLand(0, () => {});
  const from = (a.array as Float32Array).slice(),
    to = (b.array as Float32Array).slice();
  runLand(ms, (t) => {
    const k = outCubic(t);
    for (let i = 0; i < to.length; i++) b.array[i] = from[i] + (to[i] - from[i]) * k;
    b.needsUpdate = true;
  });
};
