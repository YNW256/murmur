/**
 * 正在画的这一笔。笔走到哪，就只重算哪里的草、地面、外沿和花，所以跟得上手；
 * 画完以后，台上的东西和照着笔画整片重摆出来的一样。
 */
import { cover, createCover, traced, underField, type Cover } from "../engine/paint/cover";
import { changedFeet, LOW, nearFeet, outsideFeet, underFeet } from "../engine/things/feet";
import { tideOf } from "../engine/things/lot";
import type { Drop, Placed } from "../engine/things/things";
import type { Foot } from "../engine/things/types";
import type { Flood } from "../engine/water/waters";
import { plotEdge } from "../engine/water/course";
import { herbed, Herbage, isHerb } from "../engine/paint/herbage";
import type { Mask } from "../engine/paint/mask";
import { takes } from "../engine/paint/planting";
import { encode, snap, toSegment, type Soft, type Stroke, type Tool } from "../engine/paint/strokes";
import type { Sower } from "../engine/grass/grass";
import { CELLS, cellId, rootOf } from "../engine/grass/layout";
import { REACH as CROWD } from "../engine/grass/avoid";
import { tidySwards } from "../engine/grass/sward";
import { DUE } from "../engine/ground/ground";
import { drapes, type Field } from "../engine/ground/field";
import { pigments } from "../engine/ground/pigments";
import { drain } from "../engine/motion/slices";
import { Flock, type Batch, type Write } from "../engine/motion/flock";
import { calm, outCubic } from "../engine/motion/tween";
import type { Doc, GroundSet } from "../engine/params";
import { toU, toV } from "../engine/plot";
import { plantRadius, plantVisible, withDrawn, type Plant } from "../engine/plants/layout";
import { onPlot, placePlant, writePlant } from "../engine/plants/plants";
import { hash } from "../engine/random";
import { isShrub, uproot, wipes } from "./bushes";
import { copy, same } from "./doc";
import { adoptHerbs, brushHerbs, growHerbs } from "./herbs";
import { adopt, fadeContact, treadShade, hooks, sowInput, unready, yieldToBrush } from "./lay";
import { allFeet, allThings, coverSpec, pastOf, placedIn, poolsIn } from "./order";
import { isPreparing, pending, show } from "./show";
import { lacking } from "./supply";
import {
  castShadows,
  garden,
  ground,
  land,
  meadow,
  morph,
  now,
  rehearsal,
  stage,
  things,
  turf,
  waters,
} from "./world";

/** 哪些笔会改地面的颜料，哪些会改花 */
const INKS = new Set<Tool>(["grass", "soil", "light", "deep", "eraser"]),
  PLANTS = new Set<Tool>(["soil", "mixed", "white", "pink", "yellow", "foliage", "eraser"]);
/** 只种东西、不改草的 */
const PLANTED = new Set<Tool>(["mixed", "white", "pink", "yellow", "foliage"]);
const WIPES = new Set<Tool>(["soil", "eraser"]);
/** 从笔尖漫到笔边要多久，毫秒 */
const CREEP = 160;

type Leaf = { on: number; cross: number };
type Rim = { k: number; from: Leaf; to: Leaf; at: number };
/** 一笔里要用到的东西 */
/** 改一小块要用到的：照什么改，改哪里 */
type Spot = {
  doc: Doc;
  field: Field;
  sower: Sower;
  /** (x, z) 在不在要改的地方 */ hit(x: number, z: number): boolean;
  /** 一整片正从边往中间铺着、收着：远没轮到的草先别变样 */ slow?: boolean;
};
type Live = Spot & {
  stroke: Stroke;
  /** 前面那些笔画 */ before: string;
  surface: GroundSet;
  spec: Cover;
  mask: Mask;
  /** 刷出来的小草 */ herbage: Herbage;
  /** 这一笔真的改了什么没有 */ changed: boolean;
  /** 画到一半，台上被整片重摆过：收笔以后也得再摆一次 */ stale: boolean;
};
let live: Live | undefined,
  rims: Rim[] = [];
const flocks = new Map<Batch, Flock>(),
  flockOf = (b: Batch, bounce?: number) => {
    let f = flocks.get(b);
    if (!f) flocks.set(b, (f = new Flock(b, bounce)));
    return f;
  };
const textOf = (l: Live) => (l.before ? l.before + ";" : "") + encode([l.stroke]);

export const isBrushing = () => !!live;
/** 画过的地方还在长 */
export const isGrowing = () =>
  !!job || rims.length > 0 || ground.stroking || turf.busy || [...flocks.values()].some((f) => f.busy);
/** 起笔 */
export const beginStroke = (tool: Tool, r: number, x: number, z: number, how: { soft?: Soft } = {}) => {
  const doc = copy(now.want),
    { surface, leaves } = pigments(doc.ground, doc.colours),
    spec = coverSpec(doc),
    mask = traced(spec.strokes).copy(),
    herbage = herbed(spec.strokes)?.copy() ?? new Herbage(),
    field = underFeet(
      cover(underField(leaves, spec.base), mask, leaves, spec, herbage),
      spec.feet ?? [],
      leaves.edgeWidth,
    );
  mask.begin();
  live = {
    doc,
    stroke: { tool, r: snap(r), a: 1, soft: how.soft, points: [] },
    before: spec.strokes,
    surface,
    spec,
    mask,
    herbage,
    field,
    hit: (x, z) => mask.wasTouched(x, z),
    sower: garden.sower({ ...sowInput(doc), cover: field }),
    changed: false,
    stale: ground.repainting || isPreparing(),
  };
  ground.beginStroke(performance.now(), yieldToBrush());
  if (now.spread) turf.begin();
  strokeTo(x, z);
};
/** 笔走到这里 */
export const strokeTo = (x: number, z: number) => {
  const l = live;
  if (!l) return;
  const { points, r } = l.stroke,
    p: [number, number] = [snap(x), snap(z)],
    last = points[points.length - 1];
  /* 挪得太少就先不算，免得一笔里几千个点 */
  if (last && Math.hypot(p[0] - last[0], p[1] - last[1]) < Math.max(0.015, r * 0.1)) return;
  points.push(p);
  paint(l, last ?? p, p);
  stage.requestRender();
};
/** 收笔。返回新的一串笔画；什么都没改就返回 undefined */
export const endStroke = () => {
  const l = live;
  live = undefined;
  if (!l) return undefined;
  /* 擦到的灌木是一件件摆件，从笔画里拿掉。台上的已经先缩回去了，说不定一件都不剩 */
  const wipe = WIPES.has(l.stroke.tool),
    left = wipe ? uproot(l.before, l.stroke) : l.before,
    pulled = left !== l.before,
    trod = wipe && (things.any || pulled);
  l.before = left;
  l.changed ||= pulled;
  const strokes = textOf(l),
    d = { ...l.doc, paint: { ...l.doc.paint, strokes } };
  /* 草没变，但可能擦到了摆着的东西 */
  if (!l.changed && trod)
    l.changed = JSON.stringify(coverSpec(l.doc).feet) !== JSON.stringify(coverSpec(d).feet);
  if (!l.changed) return undefined;
  /* 马上记账，紧接着的下一笔才接得上 */
  now.want = d;
  if (l.herbage.any || isHerb(l.stroke.tool)) adoptHerbs(d);
  /* 橡皮和泥土也会收走摆着的东西，它们脚下的草要长回来 */
  if (trod && !l.stale) {
    adopt(d);
    if (now.spread) {
      meadow.adopt(d.plants, strokes);
      turf.adopt(strokes, d.paint.base === "bare");
    }
    refoot(l.doc, d);
    return strokes;
  }
  /* 位置不够、没装下的，收笔以后整片重摆一次 */
  if (!l.stale && ![...flocks.values()].some((f) => f.full)) {
    adopt(d);
    if (now.spread) {
      meadow.adopt(d.plants, strokes);
      turf.adopt(strokes, d.paint.base === "bare");
    }
  }
  return strokes;
};

/** 这一笔不要了：把它当成画好的，再退回画之前的样子，就会慢慢变回去 */
export const cancelStroke = () => {
  const l = live;
  if (!l) return;
  const before = l.doc;
  if (endStroke() === undefined) return;
  show(before, "go");
};

/** 橡皮、泥土碰到的灌木当场缩回去。收笔的时候才真的拿掉 */
const hide = ({ stroke }: Live, a: [number, number], b: [number, number]) => {
  const list = things.list,
    left = list.filter((p) => {
      const f = isShrub(p.asset) && p.laid.feet[0];
      return !f || toSegment(f.x, f.z, a, b) > stroke.r + 0.04 || !wipes(stroke, f.x, f.z);
    });
  if (left.length < list.length) things.set(left, calm);
};
/** 画从 a 到 b 的一段 */
const paint = (l: Live, a: [number, number], b: [number, number]) => {
  const { stroke, mask } = l,
    { tool, r } = stroke,
    t = performance.now(),
    /* 从笔尖往外漫：离得越远越晚 */
    due = (x: number, z: number) => t + 10 + Math.min(1.2, toSegment(x, z, a, b) / r) * CREEP,
    dirty = mask.stamp(stroke, a, b),
    cells = new Set<number>();
  if (dirty) {
    let [i0, j0, i1, j1] = [1e9, 1e9, -1, -1];
    const late = tool === "soil" ? 60 : 0,
      ox = (mask.w - DUE.w) / 2,
      oz = (mask.h - DUE.h) / 2,
      inks = INKS.has(tool);
    for (let j = dirty.j0; j <= dirty.j1; j++)
      for (let i = dirty.i0; i <= dirty.i1; i++) {
        if (!mask.touched[j * mask.w + i]) continue;
        l.changed = true;
        i0 = Math.min(i0, i);
        i1 = Math.max(i1, i);
        j0 = Math.min(j0, j);
        j1 = Math.max(j1, j);
        const u = i - ox,
          v = j - oz;
        if (inks && u >= 0 && v >= 0 && u < DUE.w && v < DUE.h)
          ground.flipAt(u, v, due(mask.x(i), mask.z(j)) + late);
      }
    if (i1 >= i0) {
      const x0 = mask.x(i0) - 0.05,
        x1 = mask.x(i1) + 0.05,
        z0 = mask.z(j0) - 0.05,
        z1 = mask.z(j1) + 0.05;
      if (inks) {
        const u = toU(x0) - 0.3,
          v = toV(z0) - 0.3;
        ground.patch(
          l.surface,
          { ...l.spec, strokes: textOf(l) },
          { x: u, y: v, width: toU(x1) + 0.3 - u, height: toV(z1) + 0.3 - v },
        );
      }
      eachCell(l, x0, z0, x1, z1, (row, col, x, z) => {
        if (mask.wasTouched(x, z)) cells.add(row * 4096 + col);
      });
      growRim(l, due, t);
    }
  }
  const patch = l.herbage.add(stroke, stroke.points.length - 1);
  if (patch) {
    l.changed = true;
    brushHerbs(l.doc, l.herbage, patch, due);
    /* 小草长出来，草让开；小草收走，草长回来 */
    eachCell(l, patch.x0, patch.z0, patch.x1, patch.z1, (row, col, x, z) => {
      if (toSegment(x, z, a, b) <= r + 0.1) cells.add(row * 4096 + col);
    });
  }
  if (now.spread && !PLANTED.has(tool)) {
    turf.add(stroke, a, b, t);
    l.changed = true;
  }
  if (PLANTS.has(tool)) {
    const moved = replant(l, textOf(l), due, t, WIPES.has(tool) ? stroke : undefined);
    if (moved.length) l.changed = true;
    for (const p of moved) crowd(l, p, cells);
  }
  if (WIPES.has(tool)) hide(l, a, b);
  regrowAll(l, cells, due, t);
  mask.clean();
  for (const f of flocks.values()) f.flush();
};
/** 这一块里的每一格草 */
const eachCell = (
  l: Spot,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  fn: (row: number, col: number, x: number, z: number) => void,
) => {
  const row1 = Math.min(CELLS.row1 - 1, Math.ceil(CELLS.row(z1))),
    col1 = Math.min(CELLS.col1 - 1, Math.ceil(CELLS.col(x1)));
  for (let row = Math.max(CELLS.row0, Math.floor(CELLS.row(z0)) - 1); row <= row1; row++)
    for (let col = Math.max(CELLS.col0, Math.floor(CELLS.col(x0)) - 1); col <= col1; col++) {
      const { x, z } = rootOf(l.doc.settings, row, col);
      fn(row, col, x, z);
    }
};
const regrowAll = (l: Spot, cells: Iterable<number>, due: (x: number, z: number) => number, t: number) => {
  for (const k of cells) {
    const col = ((k % 4096) + 4096) % 4096,
      c = col > 2048 ? col - 4096 : col,
      row = (k - c) / 4096,
      { x, z } = rootOf(l.doc.settings, row, c);
    regrow(l, row, c, due(x, z) + hash(row, c, 71) * 70, t);
  }
};
/** 这一格现在该长哪几片：多了的缩回去，少了的长出来，换了样子的挪过去 */
const regrow = (l: Spot, row: number, col: number, at: number, t: number) => {
  const [inner, edge] = garden.grass!.batches.map((b) => flockOf(b, 1.25)),
    want = l.sower.cell(row, col),
    base = cellId(row, col) * 3;
  for (let j = 0; j < 3; j++) {
    const id = base + j,
      b = want.find((q) => q.id === id);
    if (!b) {
      inner.drop(id, at, t);
      edge.drop(id, at, t);
      continue;
    }
    const [to, from] = b.edge ? [edge, inner] : [inner, edge];
    /* 从草皮里头换到边上（或者反过来）的，平常当场接着长；还要等的就留到那时候再换 */
    if (l.slow && from.has(id)) {
      from.drop(id, at, t, 220);
      to.put(id, l.sower.write(b), at, t, 440);
    } else to.put(id, l.sower.write(b), at, t, 440, from.take(id, t));
  }
};
/** 外沿：垂草一棵棵长，衬底和泥土一段段换 */
const growRim = (l: Spot, due: (x: number, z: number) => number, t: number) => {
  const e = now.edge;
  if (!e) return;
  const f = flockOf(e.batch, 1.1);
  e.hangs.forEach(({ x, z, id }, k) => {
    if (!l.hit(x, z)) return;
    const w = e.grow(k, l.field);
    if (w) f.put(id, w, due(x, z) + hash(id, 5, 71) * 90, t, 460);
    else f.drop(id, due(x, z), t);
  });
  e.rim.forEach((q, k) => {
    if (!l.hit(q.x, q.z)) return;
    const [u, v] = [toU(q.x), toV(q.z)],
      to = { on: +drapes(l.field, u, v, true), cross: +!!l.field.crosses?.(u, v) },
      old = rims.find((o) => o.k === k),
      was = old?.to ?? q;
    if (was.on === to.on && was.cross === to.cross) return;
    rims = rims.filter((o) => o !== old);
    rims.push({ k, from: { on: q.on, cross: q.cross }, to, at: due(q.x, q.z) + (to.on ? 60 : 0) });
  });
};
/** 花：多了的长出来，没了的缩回去。返回变了的那几棵 */
const replant = (
  l: Spot,
  strokes: string,
  due: (x: number, z: number) => number,
  t: number,
  wipe?: Stroke,
) => {
  const p = garden.plants!,
    { plants: set, paint: paints } = l.doc,
    next = withDrawn(p.wild, set, { ...paints, strokes }, coverSpec(l.doc).feet),
    was = new Map(p.layout.map((q) => [q.id, q])),
    is = new Map(next.map((q) => [q.id, q])),
    gone = p.layout.filter((q) => is.get(q.id)?.kind !== q.kind),
    born = next.filter((q) => was.get(q.id)?.kind !== q.kind);
  if (now.spread && wipe) wipeFar(wipe, due, t);
  if (!gone.length && !born.length) return [];
  p.layout = next;
  const batch = (q: Plant) =>
    (onPlot(q) ? p.batches : now.spread ? meadow.blooms.batches : []).find((b) => b.kind === q.kind);
  for (const q of gone) {
    const b = batch(q);
    if (b) flockOf(b, 1.9).drop(q.id, due(q.x, q.z), t, 260);
  }
  for (const q of born) {
    const b = batch(q);
    if (b && plantVisible(q.kind, set))
      flockOf(b, 1.9).put(
        q.id,
        onPlot(q) ? placePlant(q, land) : placeFar(q),
        due(q.x, q.z) + 60 + hash(q.id, 3, 71) * 90,
        t,
        560,
      );
  }
  /* 花一变，草让开的地方也变 */
  l.sower = garden.sower({ ...sowInput(l.doc), cover: l.field });
  const shade = garden.contact.pixels.slice();
  garden.contact.update(next, set);
  fadeContact(shade, 320);
  return [...gone, ...born];
};
/** 草坡上，画在中间那块地外面的 */
const placeFar =
  (p: Plant): Write =>
  (matrix, colour, _, k) => {
    writePlant(p, matrix, colour, k);
    matrix[k * 16 + 13] += meadow.height(p.x, p.z);
  };
/** 草坡上自己长的那些花丛，被泥土盖住或者被橡皮收走 */
const wipeFar = (s: Stroke, due: (x: number, z: number) => number, t: number) => {
  const { points, r } = s,
    b = points[points.length - 1],
    a = points[points.length - 2] ?? b;
  for (const q of meadow.blooms.batches) {
    const f = flockOf(q, 1.9),
      { array } = q.mesh.instanceMatrix;
    for (let k = q.mesh.count - 1; k >= 0; k--) {
      const x = array[k * 16 + 12],
        z = array[k * 16 + 14];
      if (toSegment(x, z, a, b) > r || !f.has(q.ids[k]) || !takes(s, x, z)) continue;
      f.drop(q.ids[k], due(x, z), t, 260);
    }
  }
};
/** 草坡上自己长的花丛，被刚摆下的东西、刚接出去的溪水占了地方，就缩回去 */
const yieldFar = (feet: Foot[], due: (x: number, z: number) => number, t: number) => {
  const free = outsideFeet(feet);
  for (const q of meadow.blooms.batches) {
    const f = flockOf(q, 1.9),
      { array: m } = q.mesh.instanceMatrix;
    for (let k = q.mesh.count - 1; k >= 0; k--) {
      const o = k * 16,
        [x, z] = [m[o + 12], m[o + 14]];
      if (free(x, z) || !f.has(q.ids[k])) continue;
      f.drop(q.ids[k], due(x, z), t, 260);
    }
  }
};
/** 这棵植物脚下的几格草，要重新问一遍 */
const crowd = (l: Spot, p: Plant, cells: Set<number>) => {
  const s = l.doc.plants,
    r = plantRadius(p, s) * s.avoidRadius * CROWD;
  if (!s.avoidance) return;
  eachCell(l, p.x - r, p.z - r, p.x + r, p.z + r, (row, col, x, z) => {
    if (Math.hypot(x - p.x, z - p.z) <= r) cells.add(row * 4096 + col);
  });
};

/** 正在分几帧改的草和地面，改完是 to 的样子；next 是改完以后还要接着改到哪 */
let job: { steps: Generator<void, void>; to: Doc; next?: Doc } | undefined;
/** 一整片收走比铺下去快多少，和 things.ts 里的一样 */
const EBBING = 0.6;
/** 拖着画时，一帧花在草和地面上的时间，毫秒 */
const SLICE = 3;
/** 眼前正一步步改到 d 去，不用再从头换一遍 */
export const isReaching = (d: Doc) => !!job && same(job.next ?? job.to, d);
/** 接着改，到点就停 */
const work = (until: number) => {
  while (job && performance.now() < until) {
    const mine = job;
    if (!mine.steps.next().done || job !== mine) continue;
    job = mine.next && { steps: regrowing(mine.to, mine.next, false), to: mine.next };
  }
};
/** 没改完的一口气改完：松手记账之前，或者别的事要接手时 */
export const catchUp = () => work(Infinity);
/** (x, z) 再过多少毫秒轮到它变。不在正铺着、正收着的那几片里，就是空的 */
type Tide = { at(x: number, z: number): number | undefined; ms: number };
/**
 * 从 from 到 to，有没有哪一片整个铺上、整个收走。铺的时候石头从边往中间一块块来，草跟着它让；
 * 收的时候倒过来，石头走到哪，草跟着长到哪。没有就是空的
 */
export const tideFrom = (from: Doc, to: Doc): Tide | undefined => {
  const [a, b] = [placedIn(from), placedIn(to)].map((l) => l.filter((p) => p.laid.lot)),
    has = (l: Placed[], p: Placed) =>
      l.some((q) => {
        const [m, n] = [p.laid.lot!, q.laid.lot!];
        return q.asset === p.asset && n.key === m.key && same([n.out(0, 0), n.turn], [m.out(0, 0), m.turn]);
      }),
    waves = [
      ...b.filter((p) => !has(a, p)).map((p) => ({ p, come: true })),
      ...a.filter((p) => !has(b, p)).map((p) => ({ p, come: false })),
    ].map(({ p, come }) => {
      const lot = p.laid.lot!,
        tide = tideOf(lot),
        all = tide(lot.mid.x, lot.mid.z),
        wet = !!p.laid.pools;
      return { lot, tide, all, wet, come };
    });
  if (!waves.length) return undefined;
  return {
    ms: Math.max(...waves.map((w) => w.all)) + 200,
    at(x, z) {
      for (const { lot, tide, all, wet, come } of waves) {
        const [u, v] = lot.into(x, z),
          d = lot.deep(u, v);
        if (d < -0.02) continue;
        /* 水是从岸边漫过来的，见 engine/water；退水的快慢由它自己说 */
        if (wet) return come ? Math.max(0, (d / lot.most) * 700 - 80) : 0;
        /* 草赶在石头落下来之前让开；石头收走了，草再长 */
        return come ? Math.max(0, tide(u, v) - 90) : (all - tide(u, v)) * EBBING + 130;
      }
      return undefined;
    },
  };
};

/** 照 now.want 放水。水一来，地面要换一份着色器：没备好就晚一点再来，不停下来等 */
const flood = (how: Flood) => {
  const { want } = now,
    basin = poolsIn(want);
  if (basin && !waters.wet && !rehearsal.need({ water: true }, () => now.want === want && flood(how))) return;
  waters.set(basin, allThings(want), calm || how, pastOf(want));
};

/**
 * 东西的脚变了：草让到哪、长回哪，地面跟着露土或者变绿。只改脚边那一小块。
 * swap 是正拖着滑块调样子：改过的零件当场换掉，不缩也不长。drop 是新来的那件从手里放下来
 */
export const refoot = (from: Doc, to: Doc, how: Flood = false, swap = false, drop?: Drop) => {
  const follow = how === "follow" && !calm,
    start = performance.now();
  if (!follow) catchUp();
  /* 草坡正在收、正要铺，或者台上正要换一处：等地换过来，和别的一起整个摆 */
  if (unready(to) || pending.on || lacking(to)) return show(to, "go");
  const tide = how === false && !calm ? tideFrom(from, to) : undefined;
  now.want = to;
  const placed = allThings(to);
  things.set(placed, calm || how === true, swap, { draw: how === "follow" && !swap, drop });
  flood(how);
  /* 正拖着画：水和石头当场跟上，草和地面分到后面几帧里改，一步才不会占太久。画得快时中间几步并成一步 */
  if (tide) job = { steps: regrowing(from, to, false, tide), to };
  /* 从手里放下的：等它碰到地，草才往外让 */ else if (drop && !calm)
    job = { steps: regrowing(from, to, false, undefined, drop.small ? 130 : 60), to };
  else if (!follow) drain(regrowing(from, to, how === true));
  else if (job) job.next = to;
  else job = { steps: regrowing(from, to, false), to };
  stage.used += performance.now() - start;
  stage.requestRender();
};
/** late 是再等多少毫秒才开始让 */
const regrowing = function* (
  from: Doc,
  to: Doc,
  still: boolean,
  tide?: Tide,
  late = 0,
): Generator<void, void> {
  const t = performance.now(),
    moved = changedFeet(coverSpec(from).feet ?? [], coverSpec(to).feet ?? []),
    feet = allFeet(to);
  yield;
  treadShade(feet, calm || still, tide?.ms);
  if (now.spread) meadow.blooms.tread(feet);
  yield;
  growHerbs(to, {
    still: calm,
    quick: still,
    due: (x, z) => t + late + Math.max(still ? 0 : 60, tide?.at(x, z) ?? 0, waters.leaves(x, z)),
  });
  if (!moved.length) return adopt(to);
  /* 台上正在整片重摆，或者一次动得太多，就交给整片的过渡 */
  if (ground.repainting || isPreparing() || !garden.grass || moved.length > 700) return show(now.want, "go");
  yield;
  const { surface, leaves } = pigments(to.ground, to.colours),
    spec = coverSpec(to),
    field = createCover(leaves, spec),
    { avoidance, avoidRadius } = to.plants,
    reach = (f: Foot) =>
      f.leafy
        ? Math.max(0.05, avoidance ? f.leafy * avoidRadius * CROWD : 0)
        : Math.max(f.rx, f.rz) + (f.bare ?? 0) + (f.low ? LOW * 1.6 : 0.4),
    nearest = nearFeet(moved, reach),
    hit = (x: number, z: number) => nearest(x, z) <= 1,
    /* 水退到哪，草才长到哪，不然草会从水里冒出来 */
    due = (x: number, z: number) =>
      t + 10 + late + Math.max(tide?.at(x, z) ?? Math.min(1.2, nearest(x, z)) * 190, waters.leaves(x, z)),
    l: Spot = {
      doc: to,
      field,
      hit,
      sower: garden.sower({ ...sowInput(to), cover: field }),
      slow: !!tide,
    },
    box = { x0: 1e9, z0: 1e9, x1: -1e9, z1: -1e9 };
  for (const f of moved) {
    const R = reach(f);
    box.x0 = Math.min(box.x0, f.x - R);
    box.x1 = Math.max(box.x1, f.x + R);
    box.z0 = Math.min(box.z0, f.z - R);
    box.z1 = Math.max(box.z1, f.z + R);
  }
  yield;
  ground.beginStroke(t, yieldToBrush());
  const [i0, j0] = DUE.cell(box.x0, box.z0),
    [i1, j1] = DUE.cell(box.x1, box.z1);
  for (let j = j0; j <= j1; j++)
    for (let i = i0; i <= i1; i++) {
      const [x, z] = DUE.at(i, j),
        near = nearest(x, z);
      if (near <= 1)
        ground.flipAt(i, j, t + 50 + late + Math.max(tide?.at(x, z) ?? near * 190, waters.leaves(x, z)));
    }
  yield;
  const u = toU(box.x0) - 0.3,
    v = toV(box.z0) - 0.3;
  ground.patch(surface, spec, {
    x: u,
    y: v,
    width: toU(box.x1) + 0.3 - u,
    height: toV(box.z1) + 0.3 - v,
  });
  yield;
  const cells = new Set<number>();
  eachCell(l, box.x0, box.z0, box.x1, box.z1, (row, col, x, z) => {
    if (hit(x, z)) cells.add(row * 4096 + col);
  });
  yield;
  growRim(l, due, t);
  yield;
  for (const p of replant(l, to.paint.strokes, due, t)) crowd(l, p, cells);
  let all = [...cells];
  /* 分好多帧才种得完：先变的先种，不然边上的石头都铺好了，底下的草还没让 */
  if (tide) {
    const order = new Map(
      all.map((k) => {
        const col = ((k % 4096) + 4096) % 4096,
          c = col > 2048 ? col - 4096 : col,
          { x, z } = rootOf(l.doc.settings, (k - c) / 4096, c);
        return [k, due(x, z)];
      }),
    );
    all = all.sort((a, b) => order.get(a)! - order.get(b)!);
  }
  for (let i = 0; i < all.length; i += 60) {
    yield;
    regrowAll(l, all.slice(i, i + 60), due, t);
  }
  for (const f of flocks.values()) f.flush();
  if ([...flocks.values()].some((f) => f.full)) return show(now.want, "go");
  yield;
  adopt(to);
  if (now.spread) {
    const here = new Set(feet),
      fresh = moved.filter((f) => here.has(f) && plotEdge(f.x, f.z).d < 0);
    if (fresh.length) {
      yieldFar(fresh, due, t);
      for (const f of flocks.values()) f.flush();
    }
    meadow.adopt(to.plants, to.paint.strokes);
    /* 外面自己长的树也可能让了位，一起比 */
    turf.step(feet, changedFeet(turf.standing, feet), t, calm || still, tide?.at);
    turf.adopt(to.paint.strokes, to.paint.base === "bare");
  }
  stage.requestRender();
};

/* 每画一帧推一步 */
let wasBusy = false,
  /** 草的次序乱着，还没重新排 */ messy = false;
stage.movers.push(() => {
  const t = calm ? 1e12 : performance.now();
  let busy = !!job;
  if (job) work(stage.until(SLICE, 0.6));
  for (const f of flocks.values()) if (f.tick(t)) busy = true;
  if (rims.length && now.edge) {
    for (const q of rims) {
      const p = outCubic(Math.min(1, Math.max(0, (t - q.at) / 300))),
        r = now.edge.rim[q.k];
      r.on = q.from.on + (q.to.on - q.from.on) * p;
      r.cross = q.from.cross + (q.to.cross - q.from.cross) * p;
    }
    rims = rims.filter((q) => t < q.at + 300);
    now.edge.trim();
    busy = true;
  }
  if (ground.tickStroke(t, !!live)) busy = true;
  if (turf.tick(t)) busy = true;
  if (busy || wasBusy) castShadows();
  if (wasBusy && !busy && !live) rest();
  wasBusy = busy;
  /* 正换着别的样子的时候，草的次序有人用着，等一等 */
  if (messy && !busy && !live && !morph.busy) {
    messy = false;
    tidySwards();
  }
  return busy || !!live || messy;
});
/** 都长完了 */
const rest = () => {
  if (now.spread) meadow.blooms.absorb();
  flocks.clear();
  messy = true;
};
/* 要整片重摆了：笔刷放手，眼前这一刻的样子交给过渡去接 */
hooks.before = () => {
  if (live) live.stale = true;
  job = undefined;
  flocks.clear();
  rims = [];
};
