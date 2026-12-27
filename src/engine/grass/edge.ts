import * as T from "three";
import type { GrassSet, GroundSet, RuleSet } from "../params";
import { toU, toV } from "../plot";
import { hash } from "../random";
import { drapes, type Field } from "../ground/field";
import { createInk, inkAt } from "../ground/pigments";
import { sideGeometry, soilOf, type Rim } from "../ground/side";
import type { Land } from "../land";
import { createBacking, createSide } from "../material/earth";
import { createLeaf } from "../material/leaf";
import { DRAWN } from "../material/shared";
import type { Batch, Write } from "../motion/flock";
import { bladeGeometry } from "./blade";
import { instance, softOf, windOf } from "./grass";
import { moundAt } from "./layout";
import { Sward } from "./sward";

/** 沿口一圈分多少段 */
const AROUND = 240,
  /** 沿口往里这么宽的一溜草，算草帘的一部分，米 */ LIP = 0.08;

/** 一整套外沿：垂草、背后的衬底、泥土侧面 */
export type Edge = {
  /** 垂草 */ batch: Batch;
  /** 垂草的候选：各自去地上哪一点问有没有草。grow 照现在的色场告诉你它该长成什么样，不长就没有 */
  hangs: { x: number; z: number; id: number }[];
  grow(k: number, cover: Field): Write | undefined;
  /** 衬底和泥土放在这里，要伸缩就一起伸缩 */ skirt: T.Group;
  back?: T.Mesh;
  wall: T.Mesh;
  /** 沿口一圈，每一段有没有草、有没有路铺出去，0 到 1；改完要叫 trim */
  rim: Rim;
  trim(): void;
  /** 垂到多深，米 */ depth: number;
  /** 1 跟着前线长出来，-1 跟着前线收掉，0 不动 */ flow: { value: number };
  /** 泥土侧面的颜料现在就画好。不叫也行，头一次看见侧面时自己会画，只是那一帧要多花十几毫秒 */ ready(): void;
  dispose(): void;
};
type Input = {
  rules: RuleSet;
  settings: GrassSet;
  surface: GroundSet;
  leaves: GroundSet;
  cover: Field;
  land: Land;
  /** 地面的颜料：侧面最上面那一截接着它往下画 */ top: T.Texture;
};
/** 坡上的明暗：t 从坡顶 0 到沿口 1，慢慢沉下去 */
const slopeShade = (t: number, on: boolean) => (on ? 1 - 0.2 * Math.min(1, Math.max(0, t)) ** 1.6 : 1);

/** 光着的沿口上，隔这么远可能有一撮草，米 */
const TUFT = 0.3;
/** 一撮在哪、多大、从哪往外张 */
type Tuft = { x: number; z: number; r: number };
/**
 * 光着的沿口上零星几撮矮草：离草皮越近越多，一米开外就没有。草到边上才是慢慢变疏的，不是一刀切断。
 * (x, z) 在哪一撮里，t 是沿口上走到几成。东西脚下、路和水铺出去的地方不长
 */
const tuftAt = (
  land: Land,
  cover: Field,
  seed: number,
  t: number,
  x: number,
  z: number,
): Tuft | undefined => {
  const many = Math.max(1, Math.round(land.around / TUFT)),
    c = Math.floor(t * many) % many,
    luck = (k: number) => hash(c, k, seed + 1311),
    p = land.rim((c + 0.25 + luck(0) * 0.5) / many),
    inn = 0.05 + luck(1) * 0.05,
    q = { x: p.x - p.nx * inn, z: p.z - p.nz * inn, r: 0.085 + luck(2) * 0.045 };
  if (Math.hypot(x - q.x, z - q.z) > q.r) return undefined;
  const [u, v] = [toU(q.x), toV(q.z)],
    near = Math.min(1, Math.max(0, (cover.material(u, v).signed + 6.5) / 5.5));
  return luck(3) < near * 0.8 && !cover.trod?.(u, v) ? q : undefined;
};
/**
 * 草地自己长过边沿：从坡的下半段开始，绕过沿口，再顺着侧面往下。没有“一排一排”，是连续的一片。
 * 每一带（band）的编号固定，加长或缩短时，原来的草还是那几棵。
 */
const createHangs = ({ rules: r, settings: s, leaves, land }: Input) => {
  const rows = Math.round(r.rows),
    long = (rows * r.drop) / 100,
    foot = land.flat ? 0 : land.s.depth,
    steep = land.brow,
    slopeBands = land.flat ? 1 : Math.max(1, Math.round((land.s.bevel * 0.55) / 0.05)),
    thick = s.density * (0.9 / Math.max(0.6, s.width)),
    ink = createInk(leaves),
    list: { x: number; z: number; id: number; band: number; i: number; n: number }[] = [],
    /* 往下几带。最后一带只有刚好够长的那几棵留下，底边才不是一条直线 */
    hang = rows ? Math.floor(long / 0.025 + 1e-6) + 1 : 0,
    X = new T.Vector3(),
    Y = new T.Vector3(),
    Z = new T.Vector3(),
    roll = new T.Quaternion(),
    m = new T.Matrix4(),
    c = new T.Color(),
    /* 离沿口往里多远；从沿口往下多深，f 是占全长的几成 */
    spot = (band: number, i: number, n: number) => {
      const h = (k: number) => hash(i, (band + 40) * 16 + k, s.seed + 977),
        p = land.rim((i + h(0)) / n),
        onSlope = band < 0,
        inn = onSlope ? (-band - h(1)) * 0.05 : 0,
        v = onSlope ? 0 : (band + h(1)) * 0.025,
        f = onSlope ? 0 : Math.min(1, v / Math.max(long, 0.01));
      return { h, p, onSlope, inn, v, f };
    };
  for (let band = -slopeBands; band < hang; band++) {
    const n = Math.round(land.around * (band < 0 ? 26 : 50) * Math.min(1.5, thick));
    for (let i = 0; i < n; i++) {
      const { p, inn, v } = spot(band, i, n);
      if (v > long + 0.004) continue;
      list.push({
        x: p.x * 0.99 - p.nx * inn,
        z: p.z * 0.99 - p.nz * inn,
        id: (band + 40) * 65536 + i,
        band,
        i,
        n,
      });
    }
  }
  const grow = (k: number, cover: Field): Write | undefined => {
    const { band, i, n, x: gx, z: gz } = list[k],
      u0 = toU(gx),
      v0 = toV(gz),
      { inn, h: own } = spot(band, i, n);
    let tuft: Tuft | undefined;
    /* 坡上离沿口还远的，和地面上的草一样让开；沿口那一溜和侧面的归草帘 */
    if (inn > LIP ? !cover.material(u0, v0).grass : !drapes(cover, u0, v0, inn < 0.03)) {
      if (band < 0 && inn < 0.2) tuft = tuftAt(land, cover, s.seed, (i + own(0)) / n, gx, gz);
      if (!tuft) return undefined;
    }
    return (matrix, colour, flat, at) => {
      const { h, p, onSlope, inn, v, f } = spot(band, i, n),
        /* 自成一撮的往中间聚，各朝各的方向张开，中间的高 */
        dx = tuft ? p.x - p.nx * inn - tuft.x : 0,
        dz = tuft ? p.z - p.nz * inn - tuft.z : 0,
        aside = tuft ? Math.hypot(dx, dz) / tuft.r : 0,
        x = p.x - p.nx * inn - dx * 0.72,
        z = p.z - p.nz * inn - dz * 0.72,
        t = onSlope && !land.flat ? 1 - inn / land.s.bevel : 1,
        mound = Math.min(1.3, Math.max(0.6, moundAt(x, z, s))) * cover.lift(u0, v0) ** 0.7;
      /* 往哪长：坡上还朝上，过了沿口慢慢放平，到底下就垂下去。
       * 沿口的草要探出去，盖住底下那圈的根；从坡上到侧面，倾斜是一路连着变的 */
      const a = (h(2) - 0.5) * (onSlope ? 0.8 : 0.62),
        open = tuft ? Math.atan2(dz, dx) + a : Math.atan2(p.nz, p.nx) + a,
        nx = Math.cos(open),
        nz = Math.sin(open),
        brim = 0.1 + steep * 0.75 + 0.62 * (0.4 + r.lean * 0.8),
        tilt = tuft
          ? 0.12 + aside * 0.75 + h(3) * 0.2
          : (onSlope ? 0.1 + (brim - 0.1) * t ** 1.7 : brim + f ** 0.8 * (0.62 + r.lean * 0.34)) +
            (h(3) - 0.5) * (onSlope ? 0.42 : 0.5);
      /* 叶面朝外朝上，叶尖往下弯 */
      Y.set(nx * Math.sin(tilt), Math.cos(tilt), nz * Math.sin(tilt));
      Z.set(-nx * Math.cos(tilt), Math.sin(tilt), -nz * Math.cos(tilt));
      if (tilt < 0.75) Z.negate();
      Z.applyQuaternion(roll.setFromAxisAngle(Y, (h(4) - 0.5) * (onSlope ? 1.1 : 0.8)));
      X.crossVectors(Y, Z);
      const tall =
          s.height *
          mound *
          2 ** ((h(5) * 2 - 1) * Math.max(0.25, s.heightRandom)) *
          (onSlope ? 0.92 + t ** 3 * 0.1 : 1.02 - f * 0.4) *
          (h(6) > 0.93 ? 1.2 : 1) *
          (tuft ? 0.82 - aside * 0.36 : 1),
        w = s.height * (0.78 + h(7) * 0.3) * (1 - f * 0.12) * (tuft ? 0.78 : 1),
        bulge = onSlope ? 0 : 0.004 + Math.sin(Math.min(1, f * 1.1) * Math.PI) * 0.012;
      m.makeBasis(X.multiplyScalar(w), Y.multiplyScalar(tall), Z.multiplyScalar(w))
        .setPosition(x + p.nx * bulge, (onSlope ? land.height(x, z) : -foot - v) + 0.001, z + p.nz * bulge)
        .toArray(matrix, at * 16);
      /* 颜色和草地同一套算法，再乘上越往下越深的明暗；每片之间留一点差别 */
      ink(cover.tone(u0, v0) * s.colorVariation + (h(8) * 2 - 1) * (s.colorJitter + 0.1), c);
      const deep = slopeShade(t, !land.flat) * (1 - r.deep * 1.45 * f ** 0.8),
        sink = (k: number) => {
          const cold = 1 - k;
          c.r *= k * (1 - cold * 0.22);
          c.g *= k;
          c.b *= k * (1 + cold * 0.12);
          return c;
        };
      sink(deep * (0.93 + h(9) * 0.14)).toArray(colour, at * 3);
      /* 不带每片自己那点差别的：“一片一色”，和低头看融成一片时用 */
      if (!flat) return;
      ink(cover.tone(u0, v0) * s.colorVariation, c);
      sink(deep).toArray(flat, at * 3);
    };
  };
  return { list, grow };
};

/** 衬底：贴在垂草背后，从沿口往下几层，颜色跟着草一层层变深，不留缝 */
const backingGeometry = ({ rules: r, leaves, cover, land }: Input, grown: Edge["rim"]) => {
  const rows = Math.round(r.rows),
    foot = land.flat ? 0 : land.s.depth,
    under = inkAt(cover, leaves),
    c = new T.Color(),
    rim: number[] = [],
    pos: number[] = [],
    ink: number[] = [],
    idx: number[] = [];
  for (let i = 0; i < AROUND; i++) {
    const p = land.rim(i / AROUND);
    under(p.x * 0.99, p.z * 0.99, c);
    for (let row = 0; row <= rows; row++) {
      const t = row / rows,
        /* 没草的地方整条缩到地面底下，一丝绿边都不留 */
        on = grown[i].on,
        y = -0.004 * (1 - on) + (row ? -0.001 - ((row * r.drop) / 100 - 0.001) * on : 0.001 * on),
        out = 0.002 - 0.012 * (1 - on),
        k = slopeShade(1, !land.flat) * (1 - r.deep * 1.45 * t ** 0.8) * 0.62;
      pos.push(p.x + p.nx * out, y - foot, p.z + p.nz * out);
      rim.push(p.x, p.z, t);
      ink.push(c.r * k * 0.86, c.g * k, c.b * k);
      if (row < rows) {
        const a = i * (rows + 1) + row,
          b = ((i + 1) % AROUND) * (rows + 1) + row;
        idx.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("aRim", new T.Float32BufferAttribute(rim, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(ink, 3));
  g.setAttribute(
    "normal",
    new T.Float32BufferAttribute(
      pos.map((_, i) => +(i % 3 === 1)),
      3,
    ),
  );
  g.setIndex(idx);
  return g;
};

/** 造一整套外沿。大草地里没有边，不用造；坡是平的、也不要垂草时也不用 */
export const buildEdge = (i: Input): Edge | undefined => {
  const rows = Math.round(i.rules.rows),
    { land, settings: s, cover } = i;
  if (land.wide || (!rows && land.flat)) return undefined;
  const flow = { value: 0 },
    skirt = new T.Group(),
    { list, grow } = createHangs(i),
    rim = Array.from({ length: AROUND }, (_, k) => {
      const p = land.rim(k / AROUND),
        x = p.x * 0.995,
        z = p.z * 0.995,
        [u, v] = [toU(x), toV(z)];
      return { x, z, on: +drapes(cover, u, v, true), cross: +!!cover.crosses?.(u, v) };
    });
  /* 叶子弯得比草地里多一点，叶尖自然往下搭 */
  const shaped = { ...s, bend: Math.max(s.bend * 1.35, 1.6) },
    geometry = bladeGeometry(shaped),
    leaf = createLeaf({ kind: "edge", wind: windOf(s, s.wind * 0.5), soft: softOf(s) }),
    mesh = instance(geometry, leaf, 0, "edge", list.length),
    flat = new T.InstancedBufferAttribute(new Float32Array(mesh.instanceMatrix.count * 3), 3),
    ids = new Int32Array(mesh.instanceMatrix.count);
  geometry.setAttribute("aFlatInk", flat);
  list.forEach(({ id }, k) => {
    const write = grow(k, cover);
    if (!write) return;
    ids[mesh.count] = id;
    write(
      mesh.instanceMatrix.array as Float32Array,
      mesh.instanceColor!.array as Float32Array,
      flat.array as Float32Array,
      mesh.count++,
    );
  });
  const batch: Batch = { mesh, ids, kind: "edge" },
    trash: { dispose(): void }[] = [
      new Sward(batch, shaped, false),
      geometry,
      leaf.material,
      leaf.depth,
      mesh,
    ];
  let back: T.Mesh | undefined;
  if (rows) {
    const m = createBacking(flow);
    back = new T.Mesh(backingGeometry(i, rim), m);
    skirt.add(back);
    trash.push(back.geometry, m);
  }
  const { map, paint } = soilOf(i.surface),
    m = createSide(i.top, map),
    shape = () => sideGeometry(land, i.rules, rim, i.surface.seed),
    wall = new T.Mesh(shape(), m);
  wall.onBeforeRender = paint;
  skirt.add(wall);
  for (const q of [back, wall]) if (q) q.renderOrder = DRAWN.ground;
  trash.push(wall.geometry, m);
  return {
    batch,
    hangs: list,
    grow,
    skirt,
    back,
    wall,
    rim,
    trim() {
      for (const [o, g, keys] of [
        [back, back && backingGeometry(i, rim), ["position"]],
        [wall, shape(), ["position", "normal", "aRim"]],
      ] as const) {
        if (!o || !g) continue;
        for (const k of keys) {
          const p = o.geometry.attributes[k];
          p.array.set(g.attributes[k].array);
          p.needsUpdate = true;
        }
        g.dispose();
      }
    },
    depth: (rows * i.rules.drop) / 100,
    flow,
    ready: paint,
    dispose() {
      skirt.removeFromParent();
      for (const t of trash) t.dispose();
    },
  };
};
