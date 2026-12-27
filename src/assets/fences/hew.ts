import * as T from "three";
import { blend, dice, ink, smooth, Solid, type Stuff, type V3 } from "../../engine/kit/clay";
import { carve, chisel, type Block, type BlockLook, type Cut } from "../../engine/kit/stone";
import type { WoodInk } from "../../engine/kit/limb";

/**
 * 方料：先按几个平面切出毛坯，再把棱和角各敲掉一点。
 * 砖、墙石、拱石、台阶、木条、门板都是这样来的，只是敲的深浅和颜色不同。
 */
export type Rough = {
  /** 半长、半高、半厚，米 */ half: V3;
  /** 另外要切的面：斜口、尖头、楔形 */ planes?: Cut[];
  /** 敲几下。先敲要紧的，所以远处少敲几下，样子还是那一块 */ knocks: number;
  /** 敲多深，米 */ depth: number;
  seed: number;
  /** 这条棱（或这个角）敲多重：1 是平常，0 是不敲。数大的先敲 */ weigh?(
    n: T.Vector3,
    kind: "edge" | "corner",
  ): number;
};
/** 石块的敲法：正面看过去的四个角最圆，正面一圈次之，顶和底的横棱留着 */
export const pillow = (n: T.Vector3, kind: "edge" | "corner") =>
  kind === "corner" ? 0.35 : Math.abs(n.z) < 0.3 ? 1.5 : n.y > 0.3 ? 1 : 0.75;
/** 木头的敲法：只在角上磕掉一点 */
export const nick = (_: T.Vector3, kind: "edge" | "corner") => (kind === "corner" ? 1 : 0);

export const hew = (s: Rough): Block => {
  const planes = s.planes ?? [],
    r = dice(s.seed),
    raw = carve(s.half, planes),
    edges = new Map<string, { a: number; b: number; n: T.Vector3[] }>(),
    corners = new Map<number, T.Vector3>(),
    cuts: (Cut & { first: number })[] = [],
    weigh = s.weigh ?? (() => 1);
  for (const f of raw.faces)
    f.ring.forEach((a, i) => {
      const b = f.ring[(i + 1) % f.ring.length],
        k = a < b ? `${a},${b}` : `${b},${a}`,
        e = edges.get(k);
      if (e) e.n.push(f.n);
      else edges.set(k, { a, b, n: [f.n] });
      const c = corners.get(a);
      if (c) c.add(f.n);
      else corners.set(a, f.n.clone());
    });
  for (const e of edges.values()) {
    /* 两个面几乎是平的，中间那条不算棱；硬要敲会把整面削掉一层 */
    if (e.n[0].dot(e.n[1]) > 0.86) continue;
    const [p, q] = [raw.points[e.a], raw.points[e.b]],
      long = p.distanceTo(q),
      flat = e.n[0].clone().add(e.n[1]).normalize(),
      w = weigh(flat, "edge"),
      luck = [r(), r(), r()],
      deep = s.depth * w * (0.5 + luck[0] * 0.9);
    if (w <= 0) continue;
    /* 削得一边宽一边窄，再顺着棱歪一点，两头差不超过一刀的深浅 */
    const n = e.n[0]
      .clone()
      .multiplyScalar(0.72 + luck[1] * 0.56)
      .addScaledVector(e.n[1], 1.28 - luck[1] * 0.56)
      .normalize()
      .addScaledVector(q.clone().sub(p).normalize(), ((luck[2] - 0.5) * 1.1 * deep) / long)
      .normalize();
    cuts.push({ n, d: p.clone().add(q).multiplyScalar(0.5).dot(n) - deep, first: w * (0.8 + luck[0] * 0.4) });
  }
  for (const [k, n] of corners) {
    n.normalize();
    const w = weigh(n, "corner"),
      luck = r(),
      deep = s.depth * 1.6 * w * (0.4 + luck * 1.4),
      tilt = new T.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(0.5);
    if (w <= 0) continue;
    n.add(tilt).normalize();
    cuts.push({ n, d: raw.points[k].dot(n) - deep, first: w * (0.4 + luck * 1.2) });
  }
  cuts.sort((a, b) => b.first - a.first);
  return carve(s.half, [...planes, ...cuts.slice(0, s.knocks)]);
};

/**
 * 削浅边。两个面几乎平行时，浅边算出来会飞得老远，长出一根刺；
 * 每条浅边的宽窄是按种子抽的，换个种子再来一次就好，实在不行就不要浅边。
 */
export const trim = (b: Block, look: BlockLook, into = new Solid()): Solid => {
  const reach = b.faces.reduce(
    (m, f) => f.ring.reduce((k, i) => Math.max(k, ...b.points[i].toArray().map(Math.abs)), m),
    0,
  );
  for (let k = 0; k < 6 && look.bevel > 0; k++) {
    const made = chisel(b, { ...look, seed: look.seed + k * 101 });
    if (made.pos.every((v) => Math.abs(v) < reach + look.bevel * 0.5)) return into.add(made);
  }
  return into.add(chisel(b, { ...look, bevel: 0 }));
};

export type StoneTone = { base: string; light: string; shade: string; edge: string };
/** 墙上的一块石头：正面一个主色，朝上的亮，贴着下沿的地方暗一点，缝才压得下去 */
export const block = (
  s: Rough,
  c: StoneTone,
  o: { bevel: number; stuff?: Stuff; round?: number; /** 下沿多暗，0 不暗 */ foot?: number },
  into?: Solid,
): Solid => {
  const base = ink(c.base),
    light = ink(c.light),
    shade = ink(c.shade),
    edge = ink(c.edge),
    H = s.half[1],
    foot = o.foot ?? 0.4;
  return trim(
    hew(s),
    {
      stuff: o.stuff ?? "stone",
      round: o.round ?? 0.3,
      bevel: o.bevel,
      seed: s.seed * 7 + 3,
      face: (n, _, luck) => {
        const up = smooth(0.05, 0.95, n.y),
          down = smooth(0.1, -0.8, n.y);
        return blend(blend(base, light, up * 0.9), shade, down * 0.7).multiplyScalar(0.95 + luck * 0.1);
      },
      edge: (n, _, luck) => blend(edge, base, 0.25 + luck * 0.3 + smooth(0.2, -0.6, n.y) * 0.45),
      open: (p) => 1 - foot * (1 - smooth(-H, -H * 0.1, p.y)),
    },
    into,
  );
};
/** 一根竖着的木条、一块门板：木纹顺着高的方向 */
export const board = (s: Rough, c: WoodInk, o: { bevel: number; foot?: number }, into?: Solid): Solid => {
  const r = dice(s.seed + 5),
    tone = 0.94 + r() * 0.12,
    base = blend(ink(c.base), ink(c.light), r() * 0.3).multiplyScalar(tone),
    light = ink(c.light).multiplyScalar(tone),
    shade = ink(c.shade).multiplyScalar(tone),
    edge = blend(light, ink("#fff4dc"), 0.2),
    H = s.half[1];
  return trim(
    hew(s),
    {
      stuff: "wood",
      round: 0.12,
      bevel: o.bevel,
      seed: s.seed * 7 + 3,
      face: (n) => blend(blend(base, light, smooth(0.1, 0.9, n.y) * 0.8), shade, smooth(0, -0.8, n.y) * 0.8),
      edge: (n) => blend(edge, base, 0.2 + smooth(0.3, -0.5, n.y) * 0.5),
      open: (p) => 1 - (o.foot ?? 0.35) * (1 - smooth(-H, -H + 0.16, p.y)),
    },
    into,
  );
};
/** 缝里垫的一块：石墙是暗的，砖墙是灰浆。只有六个面，没有浅边 */
export const filler = (
  half: V3,
  colour: string,
  open: number,
  o: { planes?: Cut[]; /** 斜口往里退多少 */ inset?: number; into?: Solid } = {},
): Solid => {
  const c = ink(colour),
    into = o.into ?? new Solid(),
    b = carve(
      half,
      (o.planes ?? []).map((p) => ({ n: p.n, d: p.d - (o.inset ?? 0) })),
    );
  return chisel(b, { stuff: "plaster", bevel: 0, seed: 1, face: () => c, open: () => open }, into);
};
/** 去掉朝某些方向的面：远处看不见、又被邻居挡住的，不必画 */
export const without = (s: Solid, hidden: (n: T.Vector3) => boolean): Solid => {
  const at = (i: number) => new T.Vector3(s.pos[i * 3], s.pos[i * 3 + 1], s.pos[i * 3 + 2]),
    kept = new Solid();
  kept.add(s);
  kept.idx.length = 0;
  for (let i = 0; i < s.idx.length; i += 3) {
    const [a, b, c] = [s.idx[i], s.idx[i + 1], s.idx[i + 2]],
      o = at(a),
      n = at(b).sub(o).cross(at(c).sub(o)).normalize();
    if (!hidden(n)) kept.tri(a, b, c);
  }
  return kept;
};
/** 摆位置：物体自己的 x 轴朝着 (tx, tz)，再顺着坡抬起 rise 弧度 */
export const along = (
  at: V3,
  tx: number,
  tz: number,
  o: { rise?: number; yaw?: number; roll?: number; scale?: V3 } = {},
) =>
  new T.Matrix4().compose(
    new T.Vector3(...at),
    new T.Quaternion().setFromEuler(
      new T.Euler(o.roll ?? 0, -Math.atan2(tz, tx) + (o.yaw ?? 0), o.rise ?? 0, "YZX"),
    ),
    new T.Vector3(...(o.scale ?? [1, 1, 1])),
  );
