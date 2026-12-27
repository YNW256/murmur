import * as T from "three";
import { blend, dice, ink, smooth, type Lump, type Solid, type Stuff } from "../../../engine/kit/clay";
import { Curve } from "../../../engine/kit/curve";
import { limb, type WoodInk } from "../../../engine/kit/limb";
import type { Detail, Knob } from "../../../engine/things/types";
import { creep, VINE, vine, type Grip, type VineLook } from "../../fences/vine";
import { moss } from "../../props/parts";
import { ball } from "./ball";
import { branch } from "./trunk";

const vec = (x: number, y: number, z: number) => new T.Vector3(x, y, z),
  UP = vec(0, 1, 0);
/** 绕竖轴 a 的方向 */
export const flat = (a: number, k = 1, y = 0) => vec(Math.cos(a) * k, y, Math.sin(a) * k);

/**
 * 树干的皮。先把树干造好，再问它“离地 y 米、朝 a 这边，皮在哪、朝哪”，
 * 树洞、苔藓、藤、蘑菇就都贴得住，不管树干弯成什么样、起了几道棱。
 */
export class Bark {
  readonly curve: Curve;
  readonly thick: number;
  /** from 是这根树干的面在泥里从第几个开始；加一根记一根，后来加上去的不算 */
  constructor(
    readonly into: Solid,
    path: T.Vector3[],
    readonly colours: WoodInk,
    private readonly from: number,
    readonly detail: Detail,
    private readonly to = into.idx.length,
  ) {
    this.curve = new Curve(path);
    this.thick = this.on(Math.max(0.2, this.curve.points.at(-1)!.y * 0.35), 0)?.far ?? 0.1;
  }
  /** 树心那条线在 y 高的地方 */
  core(y: number) {
    let [a, b] = [0, 1];
    for (let i = 0; i < 14; i++) {
      const m = (a + b) / 2;
      if (this.curve.getPoint(m).y < y) a = m;
      else b = m;
    }
    return this.curve.getPoint((a + b) / 2);
  }
  /** 离地 y、朝 a 这边的皮。far 是离树心多远 */
  on(y: number, a: number) {
    return this.hit(this.core(y), flat(a));
  }
  /** 从 p 往 d 看过去，最先碰到的皮 */
  hit(p: T.Vector3, d: T.Vector3): (Grip & { far: number }) | undefined {
    const { pos, nor, idx } = this.into;
    let far = Infinity,
      n: T.Vector3 | undefined;
    for (let i = this.from; i < this.to; i += 3) {
      const a = idx[i] * 3,
        b = idx[i + 1] * 3,
        c = idx[i + 2] * 3;
      /* 平着看出去的，高低都够不着的面先跳过，省一大半 */
      if (
        !d.y &&
        ((pos[a + 1] < p.y && pos[b + 1] < p.y && pos[c + 1] < p.y) ||
          (pos[a + 1] > p.y && pos[b + 1] > p.y && pos[c + 1] > p.y))
      )
        continue;
      const ex = pos[b] - pos[a],
        ey = pos[b + 1] - pos[a + 1],
        ez = pos[b + 2] - pos[a + 2],
        fx = pos[c] - pos[a],
        fy = pos[c + 1] - pos[a + 1],
        fz = pos[c + 2] - pos[a + 2],
        px = d.y * fz - d.z * fy,
        py = d.z * fx - d.x * fz,
        pz = d.x * fy - d.y * fx,
        det = ex * px + ey * py + ez * pz;
      if (Math.abs(det) < 1e-12) continue;
      const sx = p.x - pos[a],
        sy = p.y - pos[a + 1],
        sz = p.z - pos[a + 2],
        u = (sx * px + sy * py + sz * pz) / det;
      if (u < -1e-5 || u > 1.00001) continue;
      const qx = sy * ez - sz * ey,
        qy = sz * ex - sx * ez,
        qz = sx * ey - sy * ex,
        v = (d.x * qx + d.y * qy + d.z * qz) / det;
      if (v < -1e-5 || u + v > 1.00001) continue;
      const t = (fx * qx + fy * qy + fz * qz) / det;
      if (t < 1e-4 || t >= far) continue;
      far = t;
      const w = 1 - u - v;
      n = vec(
        nor[a] * w + nor[b] * u + nor[c] * v,
        nor[a + 1] * w + nor[b + 1] * u + nor[c + 1] * v,
        nor[a + 2] * w + nor[b + 2] * u + nor[c + 2] * v,
      );
    }
    return n && { p: p.clone().addScaledVector(d, far), n: n.normalize(), far };
  }
  /** 洞后头的皮往里收：树干自己有棱，不收会从洞里戳出亮的一小片来。洞和围着的老皮都做好以后再叫 */
  sink(o: { y: number; a: number; wide: number; tall: number }, deep = 0.035) {
    const g = this.on(o.y, o.a);
    if (!g) return;
    const { pos, idx } = this.into,
      out = flat(o.a),
      side = vec(-out.z, 0, out.x),
      d = vec(0, 0, 0),
      done = new Set<number>();
    for (let i = this.from; i < this.to; i++) {
      const k = idx[i] * 3;
      if (done.has(k)) continue;
      done.add(k);
      d.fromArray(pos, k).sub(g.p);
      const far = Math.hypot(d.dot(side) / o.wide, d.y / o.tall);
      if (far > 1 || d.dot(out) < -g.far * 0.8) continue;
      const by = deep * Math.min(1, (1.06 - far) * 6);
      pos[k] -= out.x * by;
      pos[k + 2] -= out.z * by;
    }
  }
  /**
   * 树瘤：把皮往外鼓一块。直接推树干自己的点，所以没有接缝。
   * 朝向按鼓包的坡度跟着改，明暗才是圆的
   */
  swell(y: number, a: number, wide: number, high: number) {
    const g = this.on(y, a);
    if (!g) return;
    const { pos, nor, idx } = this.into,
      done = new Set<number>(),
      d = vec(0, 0, 0),
      m = vec(0, 0, 0);
    for (let i = this.from; i < this.to; i++) {
      const k = idx[i] * 3;
      if (done.has(k)) continue;
      done.add(k);
      d.fromArray(pos, k).sub(g.p);
      const up = high * Math.exp(-d.lengthSq() / (wide * wide));
      if (up < 5e-4) continue;
      d.addScaledVector(g.n, -d.dot(g.n));
      m.fromArray(nor, k)
        .addScaledVector(d, (2 * up) / (wide * wide))
        .normalize()
        .toArray(nor, k);
      pos[k] += g.n.x * up;
      pos[k + 1] += g.n.y * up;
      pos[k + 2] += g.n.z * up;
    }
  }
}

/** 贴在皮上的一块：树洞里的暗、苔藓、桦树皮上的横纹。中间鼓，边上贴住 */
export const patch = (
  bark: Bark,
  o: {
    y: number;
    a: number;
    /** 半宽、半高，米 */ wide: number;
    tall: number;
    /** 边上、中间离皮多高，米 */ edge?: number;
    lift?: number;
    /** 轮廓：绕着走的角度，返回伸出去几成 */ round?(q: number): number;
    /** 颜色。k 是离中心几成，up 是在上头还是下头，-1 到 1 */ inkOf(k: number, up: number): T.Color;
    stuff?: Stuff;
    open?: number;
    around?: number;
    rings?: number;
    seed?: number;
  },
  into = bark.into,
) => {
  const mid = bark.on(o.y, o.a);
  if (!mid) return false;
  const around = o.around ?? [14, 9, 6][bark.detail],
    rings = o.rings ?? (bark.detail === 2 ? 1 : 2),
    edge = o.edge ?? 0.003,
    lift = o.lift ?? 0.008,
    rows: Grip[][] = [];
  for (let k = 1; k <= rings; k++) {
    const row: Grip[] = [];
    for (let j = 0; j < around; j++) {
      const q = (j / around) * 6.2832,
        s = (k / rings) * (o.round?.(q) ?? 1),
        g = bark.on(o.y + Math.sin(q) * o.tall * s, o.a - (Math.cos(q) * o.wide * s) / mid.far);
      if (!g) return false;
      row.push(g);
    }
    rows.push(row);
  }
  const put = (g: Grip, k: number, up: number) => {
      const h = edge + (lift - edge) * Math.sqrt(Math.max(0, 1 - k * k)),
        p = g.p.clone().addScaledVector(g.n, h);
      return into.put(
        {
          p: [p.x, p.y, p.z],
          n: [g.n.x, g.n.y, g.n.z],
          ink: o.inkOf(k, up),
          skin: [p.x + p.z, p.y],
          open: o.open ?? 1,
        },
        o.stuff ?? "wood",
        o.seed ?? 3,
      );
    },
    centre = put(mid, 0, 0),
    ids = rows.map((row, i) => row.map((g, j) => put(g, (i + 1) / rings, Math.sin((j / around) * 6.2832))));
  for (let j = 0; j < around; j++) {
    const n = (j + 1) % around;
    into.tri(centre, ids[0][j], ids[0][n]);
    for (let i = 0; i + 1 < rings; i++) into.quad(ids[i][j], ids[i + 1][j], ids[i + 1][n], ids[i][n]);
  }
  return true;
};

/** 树洞：竖着的椭圆，里面是暖暖的暗，一圈鼓起来的老皮围着 */
export const hollow = (
  bark: Bark,
  o: { y: number; a: number; wide: number; tall: number; seed: number; /** 皮有多厚 */ lip?: number },
) => {
  const r = dice(o.seed * 7 + 3),
    lean = r.of(-0.12, 0.12),
    /* 上头圆，下头收一点 */
    round = (q: number) => 1 + 0.07 * Math.sin(q) + lean * Math.cos(q * 2) * 0.6,
    dark = blend(ink(bark.colours.shade), ink("#7a5548"), 0.62),
    deep = blend(dark, ink("#5a4146"), 0.62);
  if (
    !patch(bark, {
      ...o,
      round,
      rings: bark.detail ? undefined : 4,
      edge: 0.007,
      lift: 0.017,
      /* 越往上越深：光照得进下半截 */
      inkOf: (k, up) => blend(dark, deep, smooth(-0.9, 0.8, up + 0.25 * (1 - k))),
      open: 0.8,
      seed: o.seed,
    })
  )
    return;
  if (bark.detail === 2) return;
  const n = 13,
    far = bark.on(o.y, o.a)!.far,
    lip = o.lip ?? Math.min(0.026, o.wide * 0.3),
    ring = /* 多走一截，头尾叠在一起，接口才看不见 */ Array.from({ length: n + 2 }, (_, j) => {
      const q = ((j % n) / n) * 6.2832 - 1.57,
        s = round(q) * 1.1,
        g = bark.on(o.y + Math.sin(q) * o.tall * s, o.a - (Math.cos(q) * o.wide * s) / far);
      return g && g.p.addScaledVector(g.n, lip * 0.22);
    });
  bark.sink(o);
  if (ring.some((p) => !p)) return;
  limb(
    {
      path: ring as T.Vector3[],
      radius: (t) => lip * (0.9 + 0.16 * Math.sin(t * 6.2832 * 2 + r.at(50) * 6)),
      around: bark.detail ? 4 : 6,
      rows: bark.detail ? 12 : 22,
      colours: bark.colours,
      seed: o.seed + 5,
    },
    bark.into,
  );
};
/** 断枝：伸出来一小截，锯过的头是浅的。返回头在哪、朝哪 */
export const stub = (
  bark: Bark,
  o: { y: number; a: number; long: number; thick: number; up?: number; seed: number; shade?: number },
) => {
  const from = bark.core(o.y),
    skin = bark.on(o.y, o.a),
    stem = skin?.far ?? bark.thick,
    dir = flat(o.a, 1, o.up ?? 0.6).normalize(),
    to = from.clone().addScaledVector(dir, stem + o.long);
  branch(
    bark.into,
    {
      from,
      to,
      thick: o.thick,
      tip: 0.8,
      stem: Math.min(stem * 0.9, o.long + stem),
      sag: 0.06,
      colours: bark.colours,
      shade: o.shade ?? 1e6,
      seed: o.seed,
      cap: true,
    },
    bark.detail,
  );
  return { at: to, dir };
};
/** 一只贴着树皮长的蘑菇：半圆的，像一级小台阶。g 是长在皮上哪一点 */
export const shelf = (
  into: Solid,
  g: Grip,
  o: { R: number; colour?: string; seed: number; detail: Detail },
) => {
  const cap = ink(o.colour ?? "#e2a873"),
    rim = blend(cap, ink("#fff1d6"), 0.72),
    root = blend(cap, ink("#a8674c"), 0.5),
    under = ink("#f4e6cc"),
    m = [9, 6, 4][o.detail],
    { R } = o,
    out = g.n.clone().setY(0).normalize(),
    side = vec(-out.z, 0, out.x),
    at = g.p.clone().addScaledVector(out, -R * 0.14),
    put = (p: T.Vector3, n: T.Vector3, c: T.Color, edge = 0) =>
      into.put({ p: [p.x, p.y, p.z], n: [n.x, n.y, n.z], ink: c, skin: [p.x, p.z], edge }, "plaster", o.seed),
    on = (q: number, s: number, h: number) =>
      at
        .clone()
        .addScaledVector(side, Math.cos(q) * R * s)
        .addScaledVector(out, Math.sin(q) * R * s * 0.95)
        .setY(at.y + h * R),
    arc = Array.from({ length: m + 1 }, (_, j) => (j / m) * (Math.PI + 0.5) - 0.25),
    tilt = (q: number, up: number) =>
      side
        .clone()
        .multiplyScalar(Math.cos(q))
        .addScaledVector(out, Math.sin(q))
        .addScaledVector(UP, up)
        .normalize(),
    top = put(on(1.57, 0.06, 0.34), UP, root),
    a1 = arc.map((q) => put(on(q, 0.62, 0.3), tilt(q, 1.6), cap)),
    a2 = arc.map((q) => put(on(q, 0.96, 0.12), tilt(q, 0.7), rim, 1)),
    a3 = arc.map((q) => put(on(q, 1, 0), tilt(q, -0.2), rim, 1)),
    low = put(on(1.57, 0.06, -0.12), vec(0, -1, 0), under);
  for (let j = 0; j < m; j++) {
    into.tri(top, a1[j], a1[j + 1]);
    into.quad(a1[j], a2[j], a2[j + 1], a1[j + 1]);
    into.quad(a2[j], a3[j], a3[j + 1], a2[j + 1]);
    into.tri(low, a3[j + 1], a3[j]);
  }
};
/** 树上长的一排小蘑菇：一层层错开 */
export const shelves = (
  bark: Bark,
  o: { y: number; a: number; n: number; size: number; colour?: string; seed: number },
) => {
  const r = dice(o.seed * 13 + 1);
  for (let k = 0; k < (bark.detail === 2 ? Math.ceil(o.n / 2) : o.n); k++) {
    const y = o.y + k * o.size * r.of(0.72, 0.95),
      g = bark.on(y, o.a + (k % 2 ? 1 : -1) * r.of(0.12, 0.42)),
      R = o.size * r.of(0.72, 1.1) * (k ? 1 - 0.1 * k : 1);
    if (g) shelf(bark.into, g, { R, colour: o.colour, seed: o.seed + k, detail: bark.detail });
  }
};
/** 青藤：绕着树干往上爬 */
export const ivy = (
  l: Lump,
  bark: Bark,
  o: {
    /** 从多高爬到多高 */ from: number;
    to: number;
    /** 绕几圈，几根 */ turns: number;
    n?: number;
    a: number;
    look?: Partial<VineLook>;
    seed: number;
    dense?: number;
  },
) => {
  const n = o.n ?? 1,
    rise = o.to - o.from,
    wide = o.turns * 6.2832;
  for (let k = 0; k < n; k++) {
    const grips = creep((u, v) => (v > o.to ? undefined : bark.on(v, o.a + (k / n) * 6.2832 + u)), {
      u: 0,
      v: o.from,
      heading: Math.atan2(rise, wide),
      length: Math.hypot(rise, wide),
      wander: 0.22,
      seed: o.seed + k * 5,
      step: 0.05,
    });
    vine(
      l,
      {
        grips,
        thick: 0.008,
        dense: o.dense ?? 1,
        shoots: 1.8,
        sprig: 0.05,
        seed: o.seed + k,
        detail: bark.detail ? bark.detail : 1,
      },
      { ...VINE, leaf: 0.092, ...o.look },
    );
  }
};
/** 鸟巢：几圈细枝盘成的小碗，里面卧着蛋 */
export const nest = (
  l: Lump,
  o: { at: T.Vector3; R: number; eggs?: number; seed: number; detail: Detail; hub?: T.Vector3 },
) => {
  const r = dice(o.seed * 19 + 7),
    { R, at, detail } = o,
    straw: WoodInk[] = [
      { base: "#b99768", light: "#dcc08c", shade: "#8a6a4e" },
      { base: "#a07f58", light: "#c9a878", shade: "#745844" },
      { base: "#caa97a", light: "#ead2a0", shade: "#98785a" },
    ],
    loops = detail === 2 ? 1 : 4;
  for (let k = 0; k < loops; k++) {
    const t = loops > 1 ? k / (loops - 1) : 0.5,
      wide = R * (0.62 + 0.36 * t ** 0.7),
      y = at.y + R * 0.62 * t,
      a0 = r() * 6.28,
      tip = r.of(-0.09, 0.09),
      n = 9;
    limb(
      {
        path: Array.from({ length: n + 1 }, (_, j) => {
          const a = a0 + (j / n) * 6.2832;
          return vec(
            at.x + Math.cos(a) * wide * r.at((j % n) + 60 + k * 10) ** 0.06,
            y + Math.sin(a) * R * tip,
            at.z + Math.sin(a) * wide,
          );
        }),
        radius: (u) => R * (detail === 2 ? 0.36 : 0.19) * (1 + 0.12 * Math.sin(u * 25 + k)),
        around: [6, 4, 4][detail],
        rows: [18, 10, 7][detail],
        colours: straw[k % 3],
        seed: k + 3,
      },
      l.solid,
    );
  }
  if (detail === 2) return;
  /* 碗底 */
  const dark = ink("#7d6049"),
    put = (p: T.Vector3) =>
      l.solid.put({ p: [p.x, p.y, p.z], n: [0, 1, 0], ink: dark, skin: [p.x, p.z], open: 0.7 }, "wood", 5),
    mid = put(at.clone().setY(at.y + R * 0.22)),
    rim = Array.from({ length: 8 }, (_, j) =>
      put(at.clone().add(flat(-(j / 8) * 6.2832, R * 0.82, R * 0.36))),
    );
  for (let j = 0; j < 8; j++) l.solid.tri(mid, rim[j], rim[(j + 1) % 8]);
  const eggs = o.eggs ?? 3;
  for (let k = 0; k < eggs; k++)
    ball(l.leafy, {
      at: at.clone().add(flat((k / eggs) * 6.2832 + 0.6, eggs > 1 ? R * 0.33 : 0, R * 0.6)),
      size: R * 0.3,
      colour: ["#cfe3e2", "#e9e2cf", "#bcd8dc"][k % 3],
      shine: vec(0.4, 0.8, 0.4).normalize(),
      detail: detail === 0 ? 1 : 2,
      hub: o.hub ?? at,
      sway: 0,
      seed: o.seed + k,
    });
};
/** 贴着地爬出去的老根：从树脚伸出来，一扭一扭地钻进土里 */
export const roots = (
  into: Solid,
  o: {
    n: number;
    /** 树脚多粗，根伸多远，米 */ foot: number;
    reach: number;
    thick: number;
    turn: number;
    colours: WoodInk;
    seed: number;
    detail: Detail;
  },
) => {
  for (let k = 0; k < o.n; k++) {
    const r = dice(o.seed * 31 + k * 7 + 5),
      a = o.turn + ((k + r.of(-0.25, 0.25)) / o.n) * 6.2832,
      veer = r.of(-0.5, 0.5),
      long = o.reach * r.of(0.7, 1.1),
      fat = o.thick * r.of(0.8, 1.15);
    limb(
      {
        path: [
          flat(a, o.foot * 0.3, fat * 2.4),
          flat(a, o.foot * 0.85, fat * 1.0),
          flat(a + veer * 0.25, o.foot + long * 0.42, fat * 0.35),
          flat(a + veer * 0.8, o.foot + long * 0.8, fat * 0.12),
          flat(a + veer * 0.95, o.foot + long, -fat * 1.1),
        ],
        radius: (t) => fat * (1.35 - 0.95 * t),
        around: [7, 5, 3][o.detail],
        rows: [9, 5, 3][o.detail],
        colours: o.colours,
        open: (p) => 0.62 + 0.38 * smooth(-0.01, 0.06, p.y),
        seed: o.seed + k,
      },
      into,
    );
  }
};
/** 苔藓：几块软软的绿，贴在朝 a 这边的皮上。和圆木、石头上的苔是同一种 */
export const mossy = (
  bark: Bark,
  o: { from: number; to: number; a: number; n: number; size: number; seed: number; colour?: string },
) => {
  const r = dice(o.seed * 23 + 11),
    green = ink(o.colour ?? "#a9c86c"),
    hex = (c: T.Color) => "#" + c.getHexString();
  for (let k = 0; k < (bark.detail === 2 ? Math.min(2, o.n) : o.n); k++) {
    const size = o.size * (k ? r.of(0.35, 0.65) : 1),
      y = o.from + (o.to - o.from) * (k ? r() : 0.3),
      a = o.a + (k ? (k % 2 ? 1 : -1) * r.of(0.5, 1.3) : 0),
      far = bark.on(y, a)?.far;
    if (!far) continue;
    let last: Grip = { p: vec(0, 0, 0), n: UP };
    moss(
      {
        on: (u, v) => (last = bark.on(Math.max(0.01, y + v), a - u / far) ?? last),
        size: [size * r.of(0.8, 1), size * r.of(1, 1.4)],
        thick: 0.011,
        seed: o.seed * 11 + k,
        light: hex(blend(green, ink("#d6e79a"), 0.6)),
        deep: hex(blend(green, ink("#6fa253"), 0.5)),
        around: [k ? 8 : 13, k ? 5 : 8, 4][bark.detail],
        soft: 1,
      },
      bark.into,
    );
  }
};

/** 正脸朝哪：小图、刚种下的那棵，看见的是这一侧 */
export const FACE = 1.63;
/** 树身上能有的几样。名字给参数卡看 */
export const EXTRAS: [string, string][] = [
  ["none", "没有"],
  ["hollow", "树洞"],
  ["stub", "断枝"],
  ["ivy", "青藤"],
  ["nest", "鸟巢"],
  ["shelf", "蘑菇"],
  ["moss", "青苔"],
  ["roots", "老根"],
];
export const extraKnob = (roam: string[], only = EXTRAS.map((e) => e[0])): Knob => ({
  t: "sel",
  key: "extra",
  name: "身上有什么",
  at: "none",
  options: EXTRAS.filter(([k]) => only.includes(k)),
  zone: "trunk",
  roam,
});
/**
 * 给露着一截树干的树添一样。high 是树干露到多高，side 是哪边算正脸
 */
export const dress = (
  l: Lump,
  bark: Bark,
  kind: string,
  o: { high: number; side: number; seed: number; shade?: number },
) => {
  const { high: H, seed } = o,
    /* 鸟巢、断枝往旁边伸，看得见侧影；贴在皮上的正对着看 */
    a = o.side + (kind === "nest" || kind === "stub" ? (seed % 2 ? 1.15 : -1.15) : 0),
    r = dice(seed * 29 + 13),
    fat = bark.thick,
    { detail } = bark;
  if (kind === "hollow") {
    const w = Math.min(0.1, Math.max(0.034, fat * 0.52));
    hollow(bark, { y: Math.max(0.24, H * 0.56), a, wide: w, tall: Math.min(w * 1.45, H * 0.24), seed });
  } else if (kind === "stub") {
    stub(bark, { y: H * 0.58, a, long: 0.14 + fat * 0.4, thick: fat * 0.42, seed, shade: o.shade });
    stub(bark, {
      y: H * 0.42,
      a: a + r.of(2.2, 3.4),
      long: 0.05 + fat * 0.2,
      thick: fat * 0.34,
      up: 0.35,
      seed: seed + 1,
      shade: o.shade,
    });
    bark.swell(H * 0.36, a + 0.8, fat * 0.6, fat * 0.24);
  } else if (kind === "ivy") ivy(l, bark, { from: 0.03, to: H * 1.15, turns: r.of(1.5, 1.9), a, seed });
  else if (kind === "nest") {
    const { at, dir } = stub(bark, {
      y: H * 0.6,
      a,
      long: 0.13 + fat * 0.3,
      thick: fat * 0.4,
      up: 0.42,
      seed,
      shade: o.shade,
    });
    nest(l, { at: at.addScaledVector(dir, -0.045).add(vec(0, 0.018, 0)), R: 0.082, seed, detail });
  } else if (kind === "roots") {
    /* 根从树脚拱出来，爬出去一截再钻进土里 */
    if (detail < 2)
      roots(bark.into, {
        n: 6,
        foot: fat * 1.55,
        reach: 0.16 + fat * 1.3,
        thick: Math.max(0.026, fat * 0.27),
        turn: a + 0.5,
        colours: bark.colours,
        seed,
        detail,
      });
    bark.swell(H * 0.5, a - 0.5, fat * 0.7, fat * 0.26);
  } else if (kind === "shelf")
    shelves(bark, { y: Math.max(0.2, H * 0.36), a, n: 4, size: Math.max(0.06, fat * 0.62), seed });
  else if (kind === "moss")
    mossy(bark, { from: 0.08, to: H * 0.85, a, n: 4, size: Math.max(0.055, fat * 0.62), seed });
};
