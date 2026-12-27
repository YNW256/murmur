import * as T from "three";
import { blend, dice, ink, smooth, type Solid } from "../../engine/kit/clay";
import { limb } from "../../engine/kit/limb";
import { drain } from "../../engine/motion/slices";
import type { Detail } from "../../engine/things/types";
import type { Skin } from "./roof";
import { vec } from "./slab";

/** 茅草只给一个主色：晒得发白的、压在底下发暗的跟着它走 */
export const strawInk = (base: string) => {
  const b = ink(base);
  return {
    base: b,
    light: blend(b, ink("#fff0c4"), 0.42),
    dark: blend(b.clone().multiplyScalar(0.62), ink("#8a5a48"), 0.25),
    deep: blend(b.clone().multiplyScalar(0.34), ink("#5a4048"), 0.35),
  };
};
export type Thatch = {
  /** 沿着哪张坡面铺 */ skin: Skin;
  /** 从多高铺到多高：0 檐口，1 屋脊 */ from: number;
  to: number;
  /** 草多厚，上头收薄到几成 */ thick: number;
  thin: number;
  /** 下沿剪得多不齐，米 */ ragged: number;
  colour: string;
  /** 一圈分几绺 */ locks: number;
  rows: number;
  seed: number;
  detail: Detail;
  /** 底面也铺（檐口那一层） */ under?: boolean;
  /** 两边还接着别的草顶：接缝处厚薄、剪口都用同一个数，才对得上 */ joined?: boolean;
  /** 每绺的尖比两边长出多少，米。小了剪口就是平的 */ tooth?: number;
  /** 深浅另掷一次，剪口的起伏不变 */ tone?: number;
};
type Seen = Record<"p" | "N" | "down", T.Vector3>;
/**
 * 一层茅草：一绺一绺顺着坡往下梳，每绺深浅、厚薄都差一点；
 * 下沿齐齐剪断，露出厚厚的草茬。上一层压着下一层。
 */
export const thatch = (into: Solid, o: Thatch) => drain(thatching(into, o));
/** 同上，每梳十几绺歇一下：一座大草顶要十几毫秒 */
export function* thatching(into: Solid, o: Thatch): Generator<void, void> {
  const { skin, detail } = o,
    c = strawInk(o.colour),
    r = dice(o.seed * 17 + 3),
    n = o.locks,
    rows = o.rows,
    /* 两绺共用一条边：左边那绺算过的，右边那绺接着用 */
    known = new Map<number, Map<number, Seen>>(),
    seen = (u: number, t: number): Seen => {
      let l = known.get(u);
      if (!l) known.set(u, (l = new Map()));
      let q = l.get(t);
      if (!q) l.set(t, (q = look(u, t)));
      return { p: q.p.clone(), N: q.N.clone(), down: q.down.clone() };
    },
    look = (u: number, t: number): Seen => {
      const e = 0.004,
        q = Math.min(0.985, t),
        U = skin
          .at(skin.closed ? u + e : Math.min(1, u + e), q)
          .sub(skin.at(skin.closed ? u - e : Math.max(0, u - e), q)),
        V = skin.at(u, Math.min(0.999, t + e)).sub(skin.at(u, Math.max(0, t - e)));
      return { p: skin.at(u, t), N: U.cross(V).normalize(), down: V.normalize().negate() };
    },
    /* 每绺的脾气 */
    hue = o.tone === undefined ? r : dice(o.tone * 29 + 5),
    lock = Array.from({ length: n }, () => ({ tone: hue(), fat: hue.of(0.2, 1) })),
    /* 两绺之间共用一条边，厚薄和剪口都一样，才不会裂开一道缝 */
    seam = Array.from({ length: n }, (_, i) => ({
      fat: o.joined && !i ? -0.3 : r.of(-1, 0.3),
      cut: o.joined && !i ? 0 : r.of(-1, 1),
    })),
    wobble = (u: number) => 0.5 * Math.sin(u * 37.699 + o.seed) + 0.5 * Math.sin(u * 62.832 + o.seed * 2),
    put = (p: T.Vector3, m: T.Vector3, colour: T.Color, u: number, v: number, open: number, edge = 0) =>
      into.put(
        { p: [p.x, p.y, p.z], n: [m.x, m.y, m.z], ink: colour, skin: [u, v], open, edge },
        "straw",
        o.seed % 97,
      );
  /* 顺着坡的长度，笔触按它走 */
  const long = skin.at(0.1, o.from).distanceTo(skin.at(0.1, (o.from + o.to) / 2)) * 2;
  for (const [i, k] of lock.entries()) {
    if (i % 12 === 11) yield;
    into.cut();
    const u0 = i / n,
      u1 = (i + 1) / n,
      across = (q: number) => (q === 1 ? u1 : u0 + (u1 - u0) * q),
      tone = blend(blend(c.base, c.light, 0.08 + k.tone * 0.6), c.dark, Math.max(0, 0.3 - k.tone) * 1.3),
      side = (q: number) => seam[(i + Math.round(q)) % n],
      /* 每绺的尖比两边长出一点，剪口是一个个小圆齿 */
      cut = (u: number, q: number) =>
        (o.ragged * (wobble(u) * 0.6 + (q === 0.5 ? (side(0).cut + side(1).cut) / 2 : side(q).cut) * 0.5) -
          (q === 0.5 ? (o.tooth ?? 0.011) : 0)) /
        long,
      up = (t: number, q: number) => {
        /* 越往上越薄；一绺中间鼓两边凹；下沿往里抿一点，边是圆的 */
        const s = (t - o.from) / (o.to - o.from),
          round = 1 - 0.42 * smooth(0.13, 0, s);
        return (
          (o.thick * (1 - (1 - o.thin) * smooth(0.05, 1, s)) +
            (q === 0.5 ? k.fat : side(q).fat) * 0.008 * (1 - s)) *
            round +
          (q === 0 || q === 1 ? -0.004 : 0.004) * (1 - 0.6 * s)
        );
      },
      qs = detail === 0 ? [0, 0.5, 1] : [0, 1],
      face: number[][] = [];
    for (const u of known.keys()) if (u !== u0) known.delete(u);
    for (let j = 0; j <= rows; j++) {
      const s = (j / rows) ** 1.35;
      face.push(
        qs.map((q) => {
          const u = across(q),
            t = o.from + (o.to - o.from) * s + (j ? 0 : cut(u, q)),
            f = seen(u, Math.max(o.from * 0.9, t)),
            /* 下沿：朝向转过去朝外朝下，边才圆 */
            m = f.N.clone()
              .addScaledVector(f.down, 0.75 * smooth(0.16, 0, s))
              .normalize(),
            p = f.p.addScaledVector(f.N, up(t, q)),
            /* 往下越晒越亮，被上一层压着的地方暗 */
            lit = blend(blend(tone, c.dark, 0.35 * smooth(0.6, 1, s)), c.light, 0.3 * smooth(0.22, 0.02, s));
          /* 两绺之间是一道浅沟，暗一点，一绺一绺才分得开 */
          if (q !== 0.5 && detail === 0) lit.lerp(c.dark, 0.3 * (0.4 + 0.6 * k.tone));
          return put(p, m, lit, u * n * 0.05, s * long, 1 - 0.45 * smooth(0.72, 1, s));
        }),
      );
    }
    for (let j = 0; j < rows; j++)
      for (let q = 0; q + 1 < qs.length; q++)
        into.quad(face[j][q], face[j][q + 1], face[j + 1][q + 1], face[j + 1][q]);
    /* 剪齐的草茬：从面上折下来，一直到底。和面上的点一一对着，才不会漏出黑缝 */
    const stub = qs.map((q) => {
      const u = across(q),
        t = o.from + cut(u, q),
        f = seen(u, Math.max(o.from * 0.9, t)),
        a = f.p.clone().addScaledVector(f.N, up(t, q)),
        b = f.p
          .clone()
          .addScaledVector(f.N, o.under ? 0 : -0.01)
          .addScaledVector(f.down, -0.02),
        m = f.down.clone().addScaledVector(f.N, 0.15).normalize();
      return [a, a.clone().lerp(b, 0.45), b].map((p, e) =>
        put(
          p,
          m,
          blend(blend(tone, c.light, 0.2), c.dark, [0.05, 0.4, 0.8][e]),
          u * n * 0.05,
          e * 0.05,
          [1, 0.8, 0.5][e],
        ),
      );
    });
    for (let q = 0; q + 1 < qs.length; q++)
      for (let e = 0; e < 2; e++) into.quad(stub[q][e + 1], stub[q + 1][e + 1], stub[q + 1][e], stub[q][e]);
  }
  if (!o.under) return;
  into.cut();
  /* 檐底：暗暗的一片，从草茬往里收到墙 */
  const m = Math.max(12, Math.round(n / 3)),
    ring = [0, 0.5].map((t) =>
      Array.from({ length: m + 1 }, (_, i) => {
        const f = seen(i / m, o.from + t * (o.to - o.from) + 0.01),
          N = f.N.clone().negate();
        return put(f.p.addScaledVector(f.N, -0.004), N, c.deep, i * 0.1, t, 0.55);
      }),
    );
  for (let i = 0; i < m; i++) into.quad(ring[0][i + 1], ring[0][i], ring[1][i], ring[1][i + 1]);
}
/** 屋脊上压着的一条草辫：两股拧在一起 */
export const braid = (
  into: Solid,
  line: T.Vector3[],
  o: { thick: number; colour: string; seed: number; detail: Detail; twists: number },
) => {
  const c = o.colour,
    b = strawInk(c),
    hex = (k: T.Color) => "#" + k.getHexString();
  limb(
    {
      path: line,
      radius: (t) =>
        o.thick *
        (0.55 + 0.45 * Math.min(1, Math.sin(Math.PI * Math.min(1, Math.max(0, t * 0.94 + 0.03))) * 4)),
      lobe: (a, t) => 1 + (o.detail === 2 ? 0 : 0.42 * Math.abs(Math.cos(a - t * Math.PI * o.twists)) - 0.24),
      around: [12, 8, 5][o.detail],
      rows: [Math.round(o.twists * 6), Math.round(o.twists * 3), 4][o.detail],
      cap: true,
      stuff: "straw",
      colours: { base: hex(blend(b.base, b.light, 0.25)), light: hex(b.light), shade: hex(b.dark) },
      seed: o.seed,
    },
    into,
  );
  const [first, second] = line;
  /* 起头那边也封上 */
  const n = first.clone().sub(second).normalize(),
    hub = into.put(
      { p: [first.x, first.y, first.z], n: [n.x, n.y, n.z], ink: b.light, skin: [0, 0] },
      "straw",
    ),
    side = vec(0, 1, 0).cross(n).normalize(),
    up = new T.Vector3().crossVectors(n, side),
    ids = Array.from({ length: 8 }, (_, i) => {
      const a = (i / 8) * Math.PI * 2,
        p = first
          .clone()
          .addScaledVector(side, Math.cos(a) * o.thick * 0.62)
          .addScaledVector(up, Math.sin(a) * o.thick * 0.62);
      return into.put({ p: [p.x, p.y, p.z], n: [n.x, n.y, n.z], ink: b.base, skin: [0, 0] }, "straw");
    });
  for (let i = 0; i < 8; i++) into.tri(hub, ids[i], ids[(i + 1) % 8]);
};
