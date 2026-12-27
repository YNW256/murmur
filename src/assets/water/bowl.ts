import * as T from "three";
import { blend, dice, ink, smooth, Solid, type Lump } from "../../engine/kit/clay";
import { carve, type StoneInk } from "../../engine/kit/stone";
import type { WoodInk } from "../../engine/kit/limb";
import type { Detail } from "../../engine/things/types";
import { limb } from "../../engine/kit/limb";
import { pole } from "../scenes/common";
import { ringStone, water } from "../scenes/stonework";
import { askew, dome, hew, hull, rockLook, slabBlock, soften } from "../stones/rock";
import { mossOver, cutsOf } from "../stones/traits";
import { blossom } from "../props/greens";

/* 石头凿的水钵，和竹子做的水勺、水筒。石水钵、惊鹿都用它 */

const UP = new T.Vector3(0, 1, 0);
export const BOWLS: [string, string][] = [
  ["rock", "天然石"],
  ["square", "方石"],
  ["round", "圆钵"],
  ["lotus", "莲瓣"],
];
export const BAMBOO: WoodInk = { base: "#a9b45f", light: "#d3d68c", shade: "#75854c" };
/** 一只水钵。R 是半宽，H 是多高，hole 是水面的半径。返回水面有多高 */
export const bowl = (
  l: Lump,
  o: {
    kind: string;
    R: number;
    H: number;
    hole: number;
    stone: StoneInk;
    water: string;
    cover: number;
    seed: number;
    detail: Detail;
  },
): number => {
  const { kind, R, H, detail, seed } = o,
    into = l.solid,
    far = detail === 2,
    r = dice(seed * 41 + 3),
    hole = Math.min(o.hole, R * 0.78),
    level = H - Math.min(0.035, H * 0.16);
  if (kind === "round" || kind === "lotus") {
    const sides = kind === "lotus" ? 16 : 13,
      lip = R - hole;
    ringStone(
      into,
      [
        { r: R * 0.62, y: -0.05 },
        { r: R * 0.64, y: H * 0.1 },
        { r: R * (kind === "lotus" ? 0.8 : 0.93), y: H * 0.42 },
        { r: R, y: H * 0.78 },
        { r: R * 0.985, y: H - 0.008 },
        { r: R - lip * 0.18, y: H, tag: "top" },
        { r: hole, y: H - 0.004, tag: "in" },
        { r: hole * 0.92, y: H - 0.07, tag: "in" },
      ],
      { sides, stone: o.stone, height: H, seed, detail },
    );
    if (kind === "lotus" && !far)
      /* 外面一圈莲瓣：一片片鼓起来的小石瓣，贴着钵身 */
      for (let k = 0; k < 8; k++) {
        const a = ((k + 0.5) / 8) * 6.283,
          m = new T.Matrix4()
            .makeRotationY(-a)
            .multiply(new T.Matrix4().makeTranslation(R * 0.83, H * 0.47, 0))
            .multiply(new T.Matrix4().makeRotationZ(-0.3))
            .multiply(new T.Matrix4().makeScale(R * 0.16, H * 0.4, R * 0.33)),
          petal = carve(
            [1, 1, 1],
            [
              { n: new T.Vector3(1, 0.1, 0.55).normalize(), d: 0.72 },
              { n: new T.Vector3(1, 0.1, -0.55).normalize(), d: 0.72 },
              { n: new T.Vector3(0.2, 0.75, 1).normalize(), d: 0.72 },
              { n: new T.Vector3(0.2, 0.75, -1).normalize(), d: 0.72 },
              { n: new T.Vector3(0.6, -1, 0).normalize(), d: 0.86 },
            ],
          ),
          points = petal.points.map((p) => p.clone().applyMatrix4(m)),
          N = new T.Matrix3().getNormalMatrix(m),
          b = {
            points,
            faces: petal.faces.map((f) => ({ ring: f.ring, n: f.n.clone().applyMatrix3(N).normalize() })),
          };
        hew(
          b,
          { ...rockLook(o.stone, { height: H, seed: seed + k, round: 0.1 }), hideBelow: undefined },
          into,
        );
      }
  } else {
    /* 整块石头，顶上削平，掏一个圆坑 */
    const raw =
        kind === "square"
          ? slabBlock({
              outline: soften(
                [
                  [-R, -R],
                  [R, -R],
                  [R, R],
                  [-R, R],
                ].map(([x, z]): [number, number] => [x * r.of(0.95, 1.03), z * r.of(0.9, 1)]),
                0.14,
                r,
              ),
              height: H,
              slope: 0.05,
              facets: 0,
              worn: far ? 0 : 0.01,
              chips: far ? 0 : 4,
              deep: 0.06,
              seed,
            })
          : hull({
              size: [R * r.of(1.02, 1.16), H * 1.35, R * r.of(0.92, 1.05)],
              profile: dome(3.4, 0.5),
              cuts: far ? 14 : 26,
              uneven: 0.5,
              chips: far ? 0 : 8,
              seed,
            }),
      n = kind === "square" ? UP.clone() : askew(UP, 0.03, r() * 6.283),
      m = 2 * Math.max(R, H),
      block = kind === "square" ? raw : carve([m, m, m], [...cutsOf(raw), { n, d: H * n.y }]),
      look = rockLook(o.stone, { height: H, seed, round: kind === "square" ? 0.08 : 0.25 }),
      top = block.faces.reduce((a, f) =>
        f.n.y > a.n.y + 1e-6 || (Math.abs(f.n.y - a.n.y) < 1e-6 && f.ring.length > a.ring.length) ? f : a,
      ),
      isTop = (f: T.Vector3) => f.dot(top.n) > 0.9999;
    hew(block, { ...look, hide: (f, at) => isTop(f) && at.y > H * 0.8 }, into);
    /* 顶面：外圈是石头的边，里圈是坑的口。先各自排成一圈，再缝起来 */
    const rim = top.ring.map((k) => block.points[k]),
      mid = rim.reduce((s, p) => s.add(p), new T.Vector3()).divideScalar(rim.length),
      count = [20, 14, 9][detail],
      least = Math.min(...rim.map((p) => Math.hypot(p.x - mid.x, p.z - mid.z))),
      q = Math.min(hole, least * 0.86),
      inner = Array.from({ length: count }, (_, k) => {
        const a = (k / count) * 6.283,
          w = q * (kind === "rock" ? 1 + 0.05 * Math.sin(a * 3 + seed) : 1);
        return new T.Vector2(mid.x + Math.cos(a) * w, mid.z + Math.sin(a) * w);
      }),
      outer = rim.map((p) => new T.Vector2(p.x, p.z)),
      flat = [...outer, ...inner],
      colour = look.face(UP, new T.Vector3(0, H, 0), 0.5),
      ids = flat.map((p) =>
        into.put({ p: [p.x, H, p.y], n: [0, 1, 0], ink: colour, skin: [p.x, p.y] }, "stone", seed + 7),
      );
    for (let k = 0; k < rim.length; k++) into.pos[ids[k] * 3 + 1] = rim[k].y;
    for (const [a, b, c] of T.ShapeUtils.triangulateShape(outer, [inner])) {
      const [p, s, t] = [flat[a], flat[b], flat[c]],
        up = (s.x - p.x) * (t.y - p.y) - (s.y - p.y) * (t.x - p.x) < 0;
      if (up) into.tri(ids[a], ids[b], ids[c]);
      else into.tri(ids[a], ids[c], ids[b]);
    }
    /* 坑壁 */
    const wall = ink(o.stone.shade),
      lip = inner.map((p) =>
        into.put(
          {
            p: [p.x, H, p.y],
            n: [(mid.x - p.x) / q, 0.4, (mid.z - p.y) / q],
            ink: blend(wall, colour, 0.45),
            skin: [p.x, 0],
          },
          "mortar",
          3,
        ),
      ),
      low = inner.map((p) =>
        into.put(
          {
            p: [p.x, level - 0.02, p.y],
            n: [(mid.x - p.x) / q, 0.4, (mid.z - p.y) / q],
            ink: wall,
            skin: [p.x, 0.1],
            open: 0.75,
          },
          "mortar",
          3,
        ),
      );
    for (let k = 0; k < count; k++) {
      const e = (k + 1) % count;
      into.quad(lip[k], low[k], low[e], lip[e]);
      into.quad(lip[k], lip[e], low[e], low[k]);
    }
    if (o.cover > 0.04) {
      const green = new Solid(),
        { pos, idx } = green;
      mossOver(green, block, o.cover * 0.7, H * 1.1, seed, detail === 0 ? 1 : detail);
      /* 坑口上的不要：苔从石头边上搭下去，不盖在水面上 */
      const open = (i: number) =>
        Math.hypot(pos[i * 3] - mid.x, pos[i * 3 + 2] - mid.z) < q * 1.02 && pos[i * 3 + 1] > H * 0.8;
      idx.splice(0, idx.length, ...idx.filter((_, i) => ![0, 1, 2].some((k) => open(idx[i - (i % 3) + k]))));
      into.add(green);
    }
    const pool = new Solid();
    water(pool, { r: q * 1.0, y: level, colour: o.water, seed, detail });
    into.add(pool, new T.Matrix4().makeTranslation(mid.x, 0, mid.z));
    return level;
  }
  water(into, { r: hole * 0.97, y: level, colour: o.water, seed, detail });
  return level;
};
/** 水上漂着的几朵花 */
export const afloat = (
  l: Lump,
  y: number,
  R: number,
  many: number,
  colour: string,
  seed: number,
  detail: Detail,
) => {
  const r = dice(seed * 13 + 5);
  for (let k = 0; k < many; k++) {
    const a = r() * 6.283 + k * 2.1,
      far = R * r.of(0.2, 0.62);
    blossom(
      {
        at: new T.Vector3(Math.cos(a) * far, y + 0.005, Math.sin(a) * far),
        dir: new T.Vector3(r.of(-0.1, 0.1), 1, r.of(-0.1, 0.1)).normalize(),
        size: 0.034 * r.of(0.85, 1.2),
        colour,
        seed: seed * 7 + k,
        detail: detail === 0 ? 1 : 2,
      },
      l,
    );
  }
};
/** 一截竹筒：一节一节的，节上鼓一道，削口是浅的 */
export const bamboo = (
  into: Solid,
  a: T.Vector3,
  b: T.Vector3,
  o: {
    r: number;
    colours?: WoodInk;
    seed: number;
    detail: Detail;
    /** 斜着削开的口，朝哪一头 */ cut?: boolean;
  },
) => {
  const c = o.colours ?? BAMBOO,
    long = a.distanceTo(b),
    joints = Math.max(1, Math.round(long / 0.16)),
    far = o.detail === 2,
    rows = far ? 1 : joints * 6;
  limb(
    {
      path: [a, a.clone().lerp(b, 0.5), b],
      radius: (t) => {
        if (far) return o.r;
        /* 离最近的节多远 */
        const k = (t * joints) % 1,
          d = Math.min(k, 1 - k);
        return o.r * (1 + 0.13 * Math.exp(-((d / 0.05) ** 2)) - 0.03 * smooth(0.5, 0.1, d));
      },
      around: [9, 7, 5][o.detail],
      rows,
      colours: c,
      stuff: "cane",
      seed: o.seed,
    },
    into,
  );
  /* 两头封上，里面是空的，看得见一圈浅口 */
  const dir = b.clone().sub(a).normalize(),
    side = new T.Vector3().crossVectors(dir, Math.abs(dir.y) > 0.9 ? new T.Vector3(1, 0, 0) : UP).normalize(),
    up = new T.Vector3().crossVectors(side, dir),
    n = far ? 5 : 9,
    ring = (at: T.Vector3, w: number, col: T.Color, face: T.Vector3) =>
      Array.from({ length: n }, (_, k) => {
        const q = (k / n) * 6.283,
          p = at
            .clone()
            .addScaledVector(side, Math.cos(q) * w)
            .addScaledVector(up, Math.sin(q) * w);
        return into.put(
          { p: [p.x, p.y, p.z], n: [face.x, face.y, face.z], ink: col, skin: [q, w] },
          "cane",
          2,
        );
      }),
    pale = blend(ink(c.light), ink("#fff3d0"), 0.5),
    dark = blend(ink(c.shade), ink("#4d4a3c"), 0.5);
  for (const [at, face] of [
    [a, dir.clone().negate()],
    [b, dir],
  ] as const) {
    const p = at.clone().addScaledVector(face, 0.0015),
      out = ring(p, o.r * 1.0, pale, face),
      inn = ring(p, o.r * 0.7, pale, face),
      hole = ring(p, o.r * 0.7, dark, face),
      mid = into.put({ p: [p.x, p.y, p.z], n: [face.x, face.y, face.z], ink: dark, skin: [0, 0] }, "cane", 2),
      flip = face !== dir;
    for (let k = 0; k < n; k++) {
      const e = (k + 1) % n;
      if (flip) {
        into.quad(out[k], inn[k], inn[e], out[e]);
        into.tri(mid, hole[e], hole[k]);
      } else {
        into.quad(out[k], out[e], inn[e], inn[k]);
        into.tri(mid, hole[k], hole[e]);
      }
    }
  }
};
/** 细细一股水，从 a 弯下去落到 b */
export const trickle = (
  into: Solid,
  a: T.Vector3,
  b: T.Vector3,
  wide: number,
  colour: string,
  detail: Detail,
) => {
  const base = ink(colour),
    pale = blend(base, ink("#f2fcfa"), 0.65),
    rows = [8, 5, 3][detail],
    n = detail === 2 ? 3 : 5,
    side = new T.Vector3(b.z - a.z, 0, a.x - b.x);
  if (side.lengthSq() < 1e-8) side.set(1, 0, 0);
  side.normalize();
  const ahead = new T.Vector3().crossVectors(UP, side),
    ids = Array.from({ length: rows + 1 }, (_, i) => {
      const t = i / rows,
        p = new T.Vector3(
          a.x + (b.x - a.x) * Math.sqrt(t),
          a.y + (b.y - a.y) * t ** 1.5,
          a.z + (b.z - a.z) * Math.sqrt(t),
        ),
        w = wide * (1 - 0.4 * Math.sin(Math.PI * Math.min(1, t * 1.05)) + 0.25 * t ** 5);
      return Array.from({ length: n + 1 }, (_, k) => {
        const q = (k / n) * 6.283,
          m = side.clone().multiplyScalar(Math.cos(q)).addScaledVector(ahead, Math.sin(q));
        return into.put(
          {
            p: [p.x + m.x * w, p.y, p.z + m.z * w],
            n: [m.x, 0.35, m.z],
            ink: blend(base, pale, 0.35 + 0.35 * Math.abs(Math.cos(q)) + 0.3 * t ** 3),
            skin: [q * w, t],
            edge: 1,
          },
          "plaster",
        );
      });
    });
  for (let i = 0; i < rows; i++)
    for (let k = 0; k < n; k++) {
      into.quad(ids[i][k], ids[i][k + 1], ids[i + 1][k + 1], ids[i + 1][k]);
      into.quad(ids[i][k], ids[i + 1][k], ids[i + 1][k + 1], ids[i][k + 1]);
    }
  if (detail === 2) return;
  /* 落点：一小圈白沫，外头一圈涟漪 */
  const white = ink("#f7fffd"),
    m = 12,
    ring = (far: number, y: number, col: T.Color) =>
      Array.from({ length: m }, (_, k) => {
        const q = (k / m) * 6.283,
          w = far * (1 + 0.1 * Math.sin(q * 4));
        return into.put(
          {
            p: [b.x + Math.sin(q) * w, b.y + y, b.z + Math.cos(q) * w],
            n: [0, 1, 0],
            ink: col,
            skin: [0, 0],
            edge: 1,
          },
          "plaster",
        );
      }),
    foam = ring(wide * 2.1, 0.0045, white),
    hub = into.put(
      { p: [b.x, b.y + 0.008, b.z], n: [0, 1, 0], ink: white, skin: [0, 0], edge: 1 },
      "plaster",
    ),
    [r0, r1] = [ring(wide * 3.4, 0.0025, pale), ring(wide * 3.9, 0.0025, pale)];
  for (let k = 0; k < m; k++) {
    const e = (k + 1) % m;
    into.tri(hub, foam[k], foam[e]);
    into.quad(r0[k], r1[k], r1[e], r0[e]);
  }
};
/** 一只长柄竹勺，横搁在钵口上：勺头悬在水面上边，柄搭在沿上 */
export const ladle = (into: Solid, y: number, R: number, yaw: number, seed: number, detail: Detail) => {
  const c = Math.cos(yaw),
    s = Math.sin(yaw),
    P = (f: number, q: number, h: number) => new T.Vector3(c * f - s * q, y + h, s * f + c * q),
    cup = 0.038;
  pole(into, P(-R * 0.35, 0.02, 0.022), P(R * 1.55, 0.05, 0.026), {
    from: 0.0095,
    to: 0.008,
    colours: BAMBOO,
    seed,
    detail,
    sides: 6,
    ends: "both",
  });
  bamboo(into, P(-R * 0.45, 0.02 - cup * 0.2, -0.01), P(-R * 0.45, 0.02 - cup * 0.2, 0.05), {
    r: cup,
    seed: seed + 1,
    detail,
  });
};
