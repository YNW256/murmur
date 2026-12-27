import * as T from "three";
import { blend, dice, ink, type Leafy, type Lump, smooth, type V3 } from "../../engine/kit/clay";
import { Curve } from "../../engine/kit/curve";
import { lightSprays, type LeafInk, type Spray } from "../../engine/kit/leaves";
import { limb, type WoodInk } from "../../engine/kit/limb";
import type { Detail } from "../../engine/things/types";
import { bloomOf, type BloomKind } from "./blooms";

/**
 * 藤。谁要长藤，就给一串抓手：表面上的点，和那里朝外的方向。墙、拱门、花架、房子都一样用。
 *   creep  在一块面上自己走出一串抓手：往上爬，或者从上面垂下来
 *   vine   沿着一串抓手长出藤、叶子、嫩梢，要开花就开花
 */
export type Grip = { p: T.Vector3; n: T.Vector3 };
/** 一块面：u 横着走几米，v 往上几米，返回那里的抓手。走出去了就返回空 */
export type Face = (u: number, v: number) => Grip | undefined;

export type VineLook = {
  /** 叶子多长，米 */ leaf: number;
  ink: LeafInk;
  bark: WoodInk;
  /** 开多少花，0 不开，1 一路都是 */ bloom: number;
  petal: string;
  /** 开的是哪种花，不写是五瓣小花 */ kind?: BloomKind;
};
export const VINE: VineLook = {
  leaf: 0.085,
  ink: { deep: "#55905a", main: "#86b75c", light: "#b9d87a" },
  bark: { base: "#94765a", light: "#b3936f", shade: "#6d5848" },
  bloom: 0,
  petal: "#f3a9b8",
};

/** 心形的半边轮廓：第一个数顺着叶子走，第二个数往旁边。叶柄在 (0, 0)，两个圆肩膀在它后面 */
const HALF: [number, number][][] = [
  [
    [-0.13, 0.15],
    [-0.13, 0.33],
    [0.02, 0.47],
    [0.24, 0.49],
    [0.5, 0.36],
    [0.78, 0.15],
  ],
  [
    [-0.13, 0.22],
    [0, 0.45],
    [0.28, 0.49],
    [0.62, 0.28],
  ],
  [
    [-0.12, 0.28],
    [0.2, 0.52],
  ],
];
/** 一片心形叶。x 朝叶尖，y 是正面朝哪 */
export const heart = (
  into: Leafy,
  o: {
    at: T.Vector3;
    tip: T.Vector3;
    face: T.Vector3;
    size: number;
    root: T.Color;
    end: T.Color;
    /** 整丛受光的朝外方向 */ puff: T.Vector3;
    hub: T.Vector3;
    sway: number;
    luck: number;
    detail: Detail;
    /** 叶尖往下弯多少，占长度几成 */ bow?: number;
  },
) => {
  const X = o.tip.clone().normalize(),
    Y = o.face.clone().addScaledVector(X, -o.face.dot(X)).normalize(),
    Z = new T.Vector3().crossVectors(X, Y),
    bow = o.bow ?? 0.16,
    half = HALF[o.detail],
    c = new T.Color(),
    put = (a: number, b: number) => {
      /* 中间一道浅浅的折，两边往上翘；叶尖往下弯 */
      const lift = Math.abs(b) * 0.3 - bow * Math.max(0, a) ** 2,
        p = o.at
          .clone()
          .addScaledVector(X, a * o.size)
          .addScaledVector(Z, b * o.size)
          .addScaledVector(Y, lift * o.size),
        n = Y.clone()
          .addScaledVector(Z, -Math.sign(b) * 0.3)
          .addScaledVector(X, bow * 1.5 * Math.max(0, a))
          .normalize()
          .lerp(o.puff, 0.55)
          .normalize();
      c.copy(o.root).lerp(o.end, smooth(-0.1, 0.75, a));
      /* 折痕两边差一点点，叶子才是“折”的 */
      c.multiplyScalar(b > 0 ? 1.035 : b < 0 ? 0.965 : 1);
      return into.put(
        { p: [p.x, p.y, p.z], n: [n.x, n.y, n.z], ink: c },
        [o.hub.x, o.hub.y, o.hub.z],
        o.sway,
        Math.max(0, a),
        o.luck,
      );
    },
    stalk = put(0, 0),
    tip = put(1, 0),
    mid = o.detail === 2 ? undefined : put(0.42, 0);
  for (const q of [1, -1]) {
    const rim = half.map(([a, b]) => put(a, b * q)),
      tri = (a: number, b: number, d: number) => (q > 0 ? into.tri(a, d, b) : into.tri(a, b, d));
    if (mid === undefined) {
      tri(stalk, rim[0], rim[1]);
      tri(stalk, rim[1], tip);
      continue;
    }
    const turn = Math.ceil(rim.length * 0.6);
    for (let i = 0; i + 1 < rim.length; i++) tri(i < turn - 1 ? stalk : mid, rim[i], rim[i + 1]);
    tri(stalk, rim[turn - 1], mid);
    tri(mid, rim[rim.length - 1], tip);
  }
};

/** 一朵五瓣小花，正面朝 face */
export const blossom = (
  into: Leafy,
  o: {
    at: T.Vector3;
    face: T.Vector3;
    size: number;
    colour: string;
    seed: number;
    sway: number;
    detail: Detail;
  },
) => {
  const r = dice(o.seed),
    q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), o.face.clone().normalize()),
    base = ink(o.colour).multiplyScalar(0.96 + r() * 0.08),
    pale = blend(base, ink("#fff6ee"), 0.42),
    deep = blend(base, ink("#d9697f"), 0.38),
    gold = ink("#f4cf62"),
    hub: V3 = [o.at.x, o.at.y, o.at.z],
    luck = r(),
    put = (x: number, y: number, z: number, c: T.Color, t: number, out = 0) => {
      const p = new T.Vector3(x, y, z).multiplyScalar(o.size).applyQuaternion(q).add(o.at),
        n = new T.Vector3(x * out, 1, z * out).normalize().applyQuaternion(q);
      return into.put({ p: [p.x, p.y, p.z], n: [n.x, n.y, n.z], ink: c }, hub, o.sway, t, luck);
    },
    turn = r() * 6.28,
    rim: [number, number][] =
      o.detail === 0
        ? [
            [0.18, 0.12],
            [0.46, 0.31],
            [0.76, 0.35],
            [0.97, 0.19],
          ]
        : [
            [0.38, 0.27],
            [0.86, 0.31],
          ];
  for (let i = 0; i < 5; i++) {
    const a = turn + (i / 5) * Math.PI * 2 + (r() - 0.5) * 0.12,
      c = Math.cos(a),
      s = Math.sin(a),
      long = 0.94 + r() * 0.12,
      at = (d: number, w: number, k: T.Color) =>
        put(
          (c * d - s * w) * long,
          0.03 + d * d * 0.2 + Math.abs(w) * 0.22,
          (s * d + c * w) * long,
          k,
          d,
          0.5,
        ),
      from = at(0.05, 0, deep),
      left = rim.map(([d, w]) => at(d, w, blend(deep, pale, smooth(0.1, 0.7, d)))),
      right = rim.map(([d, w]) => at(d, -w, blend(deep, pale, smooth(0.1, 0.7, d))));
    into.tri(from, right[0], left[0]);
    for (let k = 1; k < rim.length; k++) {
      into.tri(left[k - 1], right[k - 1], left[k]);
      into.tri(right[k - 1], right[k], left[k]);
    }
  }
  /* 花心：一小颗黄的 */
  const n = o.detail === 0 ? 7 : 5,
    top = put(0, 0.2, 0, gold.clone().multiplyScalar(1.06), 0),
    ring = Array.from({ length: n }, (_, i) =>
      put(Math.cos((i / n) * 6.283) * 0.2, 0.08, Math.sin((i / n) * 6.283) * 0.2, gold, 0, 2),
    );
  ring.forEach((k, i) => into.tri(top, ring[(i + 1) % n], k));
};

/** 在一块面上走。heading 是往哪边走：0 横着，π/2 往上，-π/2 往下垂 */
export const creep = (
  face: Face,
  o: { u: number; v: number; heading: number; length: number; wander?: number; seed: number; step?: number },
): Grip[] => {
  const r = dice(o.seed),
    step = o.step ?? 0.05,
    wander = o.wander ?? 0.5,
    out: Grip[] = [],
    phase = r() * 6.28,
    beat = r.of(3.2, 5.2);
  let { u, v } = o;
  for (let s = 0; s <= o.length; s += step) {
    const g = face(u, v);
    /* 走出去了，或者脚下断开了（墙头的台阶），就停在这里 */
    if (!g || (out.length && g.p.distanceTo(out[out.length - 1].p) > step * 2.1)) break;
    out.push(g);
    /* 左右摆着走，不是一条直线 */
    const h = o.heading + Math.sin(phase + (s / 0.32) * beat * 0.5) * wander + (r() - 0.5) * wander * 0.5;
    u += Math.cos(h) * step;
    v += Math.sin(h) * step;
  }
  return out;
};

export type VineShape = {
  grips: Grip[];
  /** 根部多粗，米 */ thick?: number;
  /** 叶子多密，1 是一片挨一片 */ dense?: number;
  /** 每米分几根小杈 */ shoots?: number;
  /** 小杈最多伸多长，米。细柱子上要短，不然全戳在半空 */ sprig?: number;
  /** 压在别的藤底下的那一层有多暗，0 到 1。墙爬得很满时分两层，才看得出厚度 */ under?: number;
  /** 离开表面再垫高多少，米。上面那一层用 */ lift?: number;
  /** 往下垂着长的：叶子都顺着往下挂，梢头离开墙面 */ hang?: boolean;
  seed: number;
  detail: Detail;
};
type Bud = Spray & { tip: T.Vector3; out: T.Vector3; young: number; under: boolean };
const DOWN = new T.Vector3(0, -1, 0),
  UP = new T.Vector3(0, 1, 0);

/** 沿着一串抓手长一根藤 */
export const vine = (into: Lump, s: VineShape, look: VineLook = VINE) => {
  if (s.grips.length < 3) return;
  const r = dice(s.seed),
    size = look.leaf,
    thick = s.thick ?? 0.0085,
    dense = s.dense ?? 1,
    buds: Bud[] = [],
    roof = Math.max(...s.grips.map((g) => g.p.y)) + size * 0.3,
    flowers: { at: T.Vector3; face: T.Vector3; size: number }[] = [],
    stem = (grips: Grip[], fat: number, seed: number, main: boolean) => {
      const n = grips.length,
        pts = grips.map((g, i) => {
          const t = i / (n - 1),
            /* 贴着面走，梢头翘起来一点 */
            off =
              (s.lift ?? 0) + fat * 0.8 + 0.006 + (main && !s.hang ? 0.1 : 0.3) * size * smooth(0.72, 1, t);
          return g.p.clone().addScaledVector(g.n, off);
        }),
        curve = new Curve(pts),
        long = curve.getLength(),
        normal = (t: number) => {
          const k = Math.min(n - 1.001, t * (n - 1)),
            i = Math.floor(k);
          return grips[i].n
            .clone()
            .lerp(grips[i + 1].n, k - i)
            .normalize();
        };
      limb(
        {
          path: pts,
          radius: (t) => fat * (1 - 0.72 * t),
          around: s.detail === 0 ? 5 : s.detail === 1 ? 4 : 3,
          rows: Math.max(2, Math.round(long / (s.detail === 0 ? 0.045 : s.detail === 1 ? 0.08 : 0.16))),
          colours: look.bark,
          seed: (seed % 97) + 1,
        },
        into.solid,
      );
      /* 叶子一左一右，根部稀一点，梢头小而嫩 */
      const gap = (size * 0.68) / Math.max(0.2, dense);
      let q = r() < 0.5 ? 1 : -1;
      const marks: number[] = [];
      for (let d = main && !s.hang ? size * 0.9 : gap * 0.5; d < long - gap * 0.45; d += gap * r.of(0.8, 1.2))
        marks.push(d);
      /* 最后一片长在梢头上，不留光杆 */
      marks.push(long);
      for (const d of marks) {
        const lone = d === long,
          t = d / long,
          young = main ? smooth(0.7, 1, t) : smooth(0.25, 1, t),
          at = curve.getPointAt(Math.min(1, t)),
          go = curve.getTangentAt(Math.min(1, t)),
          out = normal(t),
          side = new T.Vector3().crossVectors(go, out).normalize().multiplyScalar(q);
        q = -q;
        const flat = smooth(0.4, 0.9, out.y),
          fall = DOWN.clone().addScaledVector(out, -DOWN.dot(out)),
          /* 叶尖：往旁边撇，也往下挂；嫩叶顺着藤往前指 */
          tip = new T.Vector3()
            .addScaledVector(side, (s.hang ? 0.62 : 0.8) * (lone ? 0.1 : 1))
            .addScaledVector(fall, (s.hang ? 0.9 : 0.62) * (1 - 0.8 * young))
            .addScaledVector(go, 0.12 + 0.75 * young + (lone ? 1 : 0))
            .addScaledVector(out, 0.12 + r() * 0.2)
            .addScaledVector(side, (r() - 0.5) * 0.5)
            .addScaledVector(go, (r() - 0.5) * 0.5)
            /* 趴在墙头上的，叶尖耷拉下来，从旁边才看得见叶面 */
            .addScaledVector(DOWN, 0.42 * flat)
            .normalize(),
          k = size * (1 - 0.5 * young) * r.of(0.86, 1.14);
        buds.push({
          at: at
            .clone()
            .addScaledVector(side, k * r.of(0.2, 0.42))
            .addScaledVector(out, fat * 0.7 + size * (r.of(0.06, 0.2) + 0.24 * flat)),
          dir: out.clone().addScaledVector(UP, 0.35).normalize(),
          tip,
          out,
          lit: 1,
          size: k,
          young,
          under: false,
          seed: Math.floor(r() * 1e6),
        });
        /* 密的地方，底下再垫一片深的，叶缝里才有层次 */
        const [dice1, dice2, dice3] = [r(), r.of(0.1, 0.45), r()];
        /* 三级网格的随机数要一样多，不然换级的时候整根藤会变样 */
        if (s.detail < 2 && dense > 0.75 && young < 0.5 && dice1 < dense * 0.55)
          buds.push({
            at: at
              .clone()
              .addScaledVector(side, -k * dice2)
              .addScaledVector(out, fat * 0.5 + size * 0.03),
            dir: out.clone(),
            tip: tip.clone().addScaledVector(side, -1.5).normalize(),
            out,
            lit: 1,
            size: k * 0.95,
            young: 0,
            under: true,
            seed: Math.floor(dice3 * 1e6),
          });
        if (look.bloom > 0 && young < 0.8 && r() < look.bloom * 0.4)
          flowers.push({
            at: at
              .clone()
              .addScaledVector(side, -size * r.of(0.1, 0.35))
              .addScaledVector(out, size * r.of(0.6, 0.74)),
            face: out
              .clone()
              .addScaledVector(UP, r.of(0.1, 0.5))
              .addScaledVector(side, r.of(-0.35, 0.35))
              .normalize(),
            size: size * r.of(0.5, 0.64),
          });
        /* 小杈 */
        if (main && t > 0.12 && t < 0.86 && r() < (s.shoots ?? 2.2) * gap) {
          const lean = r.of(0.5, 0.95) * (r() < 0.5 ? 1 : -1),
            /* 不伸到整根藤的最高处上面去，免得一根光杆戳在天上 */
            long2 = Math.max(
              size * 0.9,
              Math.min(s.sprig ?? 0.2, size * r.of(1.5, 2.9), s.hang ? 1 : roof - at.y),
            ),
            /* 梢头往上翘或往下挂，但只在墙面里走，不往空中飘 */
            pull = (s.hang ? DOWN : UP).clone(),
            dir = go
              .clone()
              .multiplyScalar(Math.cos(lean))
              .addScaledVector(new T.Vector3().crossVectors(go, out).normalize(), Math.sin(lean));
          pull.addScaledVector(out, -pull.dot(out));
          stem(
            [0, 0.33, 0.66, 1].map((u) => ({
              p: at
                .clone()
                .addScaledVector(dir, u * long2)
                .addScaledVector(pull, 0.26 * u * u * long2)
                .addScaledVector(out, size * 0.1 * u),
              n: out,
            })),
            fat * 0.5,
            seed + 7,
            false,
          );
        }
      }
    };
  stem(s.grips, thick, s.seed, true);
  lightSprays(buds, { reach: 0.9, strength: 0.34, floor: 0.12 });
  const deep = ink(look.ink.deep),
    main = ink(look.ink.main),
    light = ink(look.ink.light);
  buds.forEach((b) => {
    const lr = dice(b.seed),
      k = Math.min(
        1,
        b.lit * (b.under ? 0.32 : 1) * (1 - 0.7 * (s.under ?? 0)) + b.young * 0.3 + (lr() - 0.5) * 0.5,
      ),
      body = k < 0.5 ? blend(deep, main, k * 2) : blend(main, light, k * 2 - 1),
      face = b.out
        .clone()
        .addScaledVector(UP, 0.28 + lr() * 0.3)
        .addScaledVector(b.tip, -0.1);
    heart(into.leafy, {
      at: b.at,
      tip: b.tip,
      face,
      /* 远处少了底下那层，叶子大一点补上 */
      size: b.size * (s.detail === 2 ? 1.12 : 1),
      root: blend(body, deep, 0.6),
      end: blend(body, light, 0.2 + 0.4 * k),
      puff: b.dir,
      hub: b.at,
      sway: s.hang ? 0.5 : 0.22,
      luck: lr(),
      detail: s.detail,
      bow: 0.1 + lr() * 0.14,
    });
  });
  flowers.forEach((f, i) =>
    bloomOf(
      look.kind ?? "five",
      into.leafy,
      {
        ...f,
        size: f.size * (s.detail === 2 ? 1.15 : 1),
        colour: look.petal,
        seed: s.seed + i * 13,
        sway: 0.22,
        detail: s.detail,
      },
      blossom,
    ),
  );
};
