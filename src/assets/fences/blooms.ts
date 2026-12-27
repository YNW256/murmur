import * as T from "three";
import { blend, dice, ink, smooth, type Leafy, type V3 } from "../../engine/kit/clay";
import type { Detail } from "../../engine/things/types";

/** 藤上开什么花。five 是 vine.ts 里原来那种五瓣小花 */
export type BloomKind = "five" | "rose" | "bell" | "star" | "drape";
export const BLOOMS: [BloomKind, string][] = [
  ["five", "五瓣小花"],
  ["rose", "小蔷薇"],
  ["bell", "牵牛"],
  ["star", "一簇簇小星"],
  ["drape", "垂下来的紫藤"],
];
type Bloom = {
  at: T.Vector3;
  face: T.Vector3;
  size: number;
  colour: string;
  seed: number;
  sway: number;
  detail: Detail;
};
/** 花自己的坐标：y 朝外，x、z 在花面上。单位是花的大小 */
const petals = (into: Leafy, o: Bloom, luck: number) => {
  const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), o.face.clone().normalize()),
    hub: V3 = [o.at.x, o.at.y, o.at.z];
  return (x: number, y: number, z: number, c: T.Color, t: number, out = 0.5) => {
    const p = new T.Vector3(x, y, z).multiplyScalar(o.size).applyQuaternion(q).add(o.at),
      n = new T.Vector3(x * out, 1, z * out).normalize().applyQuaternion(q);
    return into.put({ p: [p.x, p.y, p.z], n: [n.x, n.y, n.z], ink: c }, hub, o.sway, t, luck);
  };
};
/** 小蔷薇：外面五片大的摊开，里面一圈小的兜着，正中一个小卷 */
const rose = (into: Leafy, o: Bloom) => {
  const r = dice(o.seed),
    put = petals(into, o, r()),
    base = ink(o.colour).multiplyScalar(0.97 + r() * 0.06),
    pale = blend(base, ink("#fff4ec"), 0.45),
    deep = blend(base, ink("#b8506a"), 0.3),
    turn = r() * 6.28,
    layers: [n: number, from: number, to: number, y0: number, y1: number, c0: T.Color, c1: T.Color][] =
      o.detail === 2
        ? [[5, 0.1, 0.95, 0.1, 0.3, base, pale]]
        : [
            [5, 0.15, 0.95, 0.02, 0.24, deep, pale],
            [4, 0.12, 0.62, 0.1, 0.52, deep, base],
          ];
  layers.forEach(([n, from, to, y0, y1, c0, c1], k) => {
    for (let i = 0; i < n; i++) {
      const a = turn + ((i + k * 0.5) / n) * Math.PI * 2 + (r() - 0.5) * 0.14,
        half = (Math.PI / n) * 1.16,
        at = (d: number, w: number, y: number, c: T.Color) =>
          put(Math.cos(a + w) * d, y, Math.sin(a + w) * d, c, d, 0.7),
        root = at(from, 0, y0, c0),
        l = at(to * 0.86, -half, y1 * 0.8, c1),
        r0 = at(to * 0.86, half, y1 * 0.8, c1),
        tl = at(to, -half * 0.42, y1, c1),
        tr = at(to, half * 0.42, y1, c1);
      into.tri(root, tl, l);
      into.tri(root, tr, tl);
      into.tri(root, r0, tr);
    }
  });
  const n = o.detail === 0 ? 6 : 4,
    top = put(0, 0.5, 0, blend(deep, base, 0.4), 0),
    ring = Array.from({ length: n }, (_, i) =>
      put(Math.cos((i / n) * 6.283) * 0.3, 0.34, Math.sin((i / n) * 6.283) * 0.3, deep, 0, 1.6),
    );
  ring.forEach((k, i) => into.tri(top, ring[(i + 1) % n], k));
};
/** 牵牛：一只浅口的喇叭，五道浅色的筋，口沿深 */
const bell = (into: Leafy, o: Bloom) => {
  const r = dice(o.seed),
    put = petals(into, o, r()),
    base = ink(o.colour).multiplyScalar(0.97 + r() * 0.06),
    pale = blend(base, ink("#fffdf4"), 0.78),
    turn = r() * 6.28,
    n = o.detail === 2 ? 5 : 10,
    heart = put(0, -0.28, 0, ink("#fff3c4"), 0),
    ring = (d: number, y: number, c: (i: number) => T.Color) =>
      Array.from({ length: n }, (_, i) => {
        const a = turn + (i / n) * Math.PI * 2,
          k = n === 10 && i % 2 ? 0.93 : 1.03;
        return put(Math.cos(a) * d * k, y, Math.sin(a) * d * k, c(i), d, 0.4);
      }),
    mid = ring(0.34, 0, () => pale),
    rim = ring(0.95, 0.22, (i) => (n === 10 && i % 2 === 0 ? blend(base, pale, 0.3) : base));
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    into.tri(heart, mid[j], mid[i]);
    into.tri(mid[i], mid[j], rim[j]);
    into.tri(mid[i], rim[j], rim[i]);
  }
};
/** 一簇簇小星：茉莉、素馨那样，几朵小白花挤在一起 */
const star = (into: Leafy, o: Bloom, one: (into: Leafy, o: Bloom) => void) => {
  const r = dice(o.seed),
    n = o.detail === 2 ? 3 : 5,
    f = o.face.clone().normalize(),
    u = new T.Vector3()
      .crossVectors(f, Math.abs(f.y) > 0.9 ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 1, 0))
      .normalize(),
    w = new T.Vector3().crossVectors(f, u);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283 + r() * 0.8,
      d = i ? 0.82 : 0.12,
      side = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(w, Math.sin(a));
    one(into, {
      ...o,
      at: o.at
        .clone()
        .addScaledVector(side, d * o.size)
        .addScaledVector(f, (i ? 0 : 0.3) * o.size),
      face: f.clone().addScaledVector(side, d * 0.7),
      size: o.size * r.of(0.5, 0.62),
      detail: 2,
      seed: o.seed + i * 7,
    });
  }
};
/** 紫藤：一串小花瓣从枝上直直垂下来，上粗下细，越往下越深 */
const drape = (into: Leafy, o: Bloom) => {
  const r = dice(o.seed),
    long = o.size * r.of(2.7, 4),
    rows = [7, 5, 4][o.detail],
    each = [5, 4, 3][o.detail],
    base = ink(o.colour),
    pale = blend(base, ink("#fffaf4"), 0.6),
    deep = blend(base, ink("#6a5bb0"), 0.42),
    top = o.at.clone(),
    hub: V3 = [top.x, top.y, top.z],
    luck = r(),
    fat = o.size * 0.62;
  for (let i = 0; i < rows; i++) {
    const t = i / (rows - 1),
      wide = fat * (t < 0.2 ? 0.7 + t * 1.5 : 1 - 0.78 * ((t - 0.2) / 0.8) ** 1.2),
      y = top.y - long * t;
    for (let j = 0; j < each; j++) {
      const a = ((j + (i % 2) * 0.5) / each) * 6.283 + r() * 0.5,
        n: V3 = [Math.cos(a) * 0.9, 0.42, Math.sin(a) * 0.9],
        c = blend(blend(pale, base, smooth(0, 0.5, t)), deep, smooth(0.45, 1, t) * 0.8).multiplyScalar(
          r.of(0.95, 1.05),
        ),
        size = o.size * (0.62 - 0.26 * t) * (o.detail === 2 ? 1.35 : 1),
        side = new T.Vector3(-Math.sin(a), 0, Math.cos(a)),
        out = new T.Vector3(Math.cos(a), 0, Math.sin(a)),
        P = (o1: number, s: number, up: number) => {
          const p = new T.Vector3(top.x, y, top.z)
            .addScaledVector(out, wide * 0.25 + o1 * wide * 0.75)
            .addScaledVector(side, s * size * 0.62)
            .add(new T.Vector3(0, up * size, 0));
          return into.put(
            { p: p.toArray(), n, ink: up < 0 ? c.clone().multiplyScalar(0.93) : c },
            hub,
            o.sway * 1.6,
            0.3 + t * 0.7,
            luck,
          );
        },
        q = [P(0.2, 0, 0.55), P(1, -1, 0.05), P(0.75, 0, -0.75), P(1, 1, 0.05)];
      into.tri(q[0], q[2], q[1]);
      into.tri(q[0], q[3], q[2]);
    }
  }
};
export const bloomOf = (kind: BloomKind, into: Leafy, o: Bloom, five: (into: Leafy, o: Bloom) => void) => {
  if (kind === "rose") rose(into, { ...o, size: o.size * 0.92 });
  else if (kind === "bell") bell(into, { ...o, size: o.size * 0.98 });
  else if (kind === "star") star(into, o, five);
  else if (kind === "drape") drape(into, { ...o, size: o.size * 0.86 });
  else five(into, o);
};
