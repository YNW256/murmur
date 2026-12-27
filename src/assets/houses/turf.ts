import { blend, dice, ink, smooth, SOD, type Lump } from "../../engine/kit/clay";
import type { Detail } from "../../engine/things/types";
import { blossom } from "../props/greens";
import type { Skin } from "./roof";
import { vec } from "./slab";

export type Turf = {
  skin: Skin;
  /** 草皮多厚，草长多高，米 */ thick: number;
  tall: number;
  /** 小花多密，0 到 1 */ bloom: number;
  colour: string;
  seed: number;
  detail: Detail;
  /** 草丛隔得开几倍：侧屋、尖顶这些小片的，用不着那么密 */ sparse?: number;
  /** 两边接着别的草皮（一间接一间的长屋），那两边不收圆；写了是哪一边就只有那一边 */ joined?: "both" | 0 | 1;
  /** 花和草的深浅另掷一次 */ tone?: number;
};
const TINTS = ["#fff6e4", "#f6cf5c", "#f2a7b8", "#fff6e4", "#c6a5dc"];

/**
 * 草皮顶：一层厚厚的草皮像垫子一样铺在坡上，四边收圆，边上露一点土；
 * 上面长着一丛丛短草，檐口的草往下垂，零星开几朵小花。都是叶子，会跟着风动，秋天一起黄。
 */
export function* turfing(l: Lump, o: Turf): Generator<void, void> {
  const { skin, thick, detail } = o,
    /* 远处没有一片片的草，草皮自己亮一点，颜色才接得上 */
    into = l.leafy,
    far = detail === 2,
    r = dice(o.seed * 29 + 13),
    hue = dice((o.tone ?? o.seed) * 31 + 3),
    main = ink(o.colour),
    light = blend(main, ink("#e2ec8a"), 0.46),
    deep = blend(main.clone().multiplyScalar(0.6), ink("#2f7a5e"), 0.42),
    soil = ink("#9a7a5c"),
    long = skin.at(0.5, 0).distanceTo(skin.at(0.5, 1)),
    wide = Math.max(0.1, ruler(skin, 0)),
    /* 边上收圆的那一段多宽 */
    bank = Math.min(0.075, thick * 1.05),
    open = [0, 1].map((e) => !skin.closed && o.joined !== "both" && o.joined !== e),
    look = (u: number, t: number) => {
      const e = 0.004,
        q = Math.min(0.985, Math.max(0, t)),
        U = skin
          .at(skin.closed ? u + e : Math.min(1, u + e), q)
          .sub(skin.at(skin.closed ? u - e : Math.max(0, u - e), q)),
        V = skin.at(u, Math.min(0.999, q + e)).sub(skin.at(u, Math.max(0, q - e))),
        N = U.cross(V).normalize();
      return { p: skin.at(u, Math.min(1, Math.max(0, t))), N, down: V.normalize().negate() };
    },
    /* 接着隔壁那间的地方，起伏、深浅都收回到零，两间才接得上 */
    calm = (u: number) =>
      Math.min(
        o.joined === "both" || o.joined === 0 ? smooth(0, 0.14, u * wide) : 1,
        o.joined === "both" || o.joined === 1 ? smooth(0, 0.14, (1 - u) * wide) : 1,
      ),
    /** 横着走到 u 时的相位。一圈的要正好转整数圈，首尾才接得上 */
    way = (u: number, f: number) =>
      u * (skin.closed ? Math.PI * 2 * Math.max(1, Math.round((f * wide) / (Math.PI * 2))) : wide * f),
    wave = (u: number, k: number) =>
      calm(u) *
      (0.5 * Math.sin(way(u, 9.1 * k) + o.seed * 1.7) + 0.5 * Math.sin(way(u, 21.3 * k) + o.seed * 3.1)),
    /* 离边多远，草皮就有多高：边上从零鼓起来 */
    height = (u: number, t: number) => {
      const edge = Math.min(t * long, open[0] ? u * wide : 9, open[1] ? (1 - u) * wide : 9),
        k = Math.min(1, edge / bank),
        round = Math.sqrt(Math.max(0, 1 - (1 - k) ** 2)),
        lump = far
          ? 0
          : calm(u) *
            (0.09 * Math.sin(way(u, 13) + t * long * 7 + o.seed) +
              0.07 * Math.sin(t * long * 17 - way(u, 5)));
      return { k, up: thick * round * (1 + lump * k) };
    },
    lay = (u: number, t: number) => {
      const f = look(u, t),
        h = height(u, t),
        /* 快到屋脊时改往正上方抬，两面坡在顶上才合得拢 */
        ridge = skin.closed ? 0 : smooth(0.86, 1, t),
        rise = f.N.clone().lerp(vec(0, 1 / Math.max(0.45, f.N.y), 0), ridge);
      return {
        ...f,
        k: h.k,
        top: f.p
          .clone()
          .addScaledVector(rise, h.up)
          .addScaledVector(f.down, t <= 0 ? 0.012 + 0.012 * wave(u, 1) : 0),
      };
    },
    us = far
      ? spread(skin.closed ? 14 : 3, [])
      : spread(Math.max(4, Math.round(wide / (detail ? 0.22 : 0.12))), [
          ...(open[0] ? [bank * 0.22, bank * 0.6, bank] : []).map((d) => d / wide),
          ...(open[1] ? [bank, bank * 0.6, bank * 0.22] : []).map((d) => 1 - d / wide),
        ]),
    ts = spread(
      far ? 3 : detail ? 5 : 8,
      (far ? [bank * 0.6] : [bank * 0.16, bank * 0.5, bank]).map((d) => d / long),
    );
  into.cut("roof");
  const grid = ts.map((t) =>
    us.map((u) => {
      const f = lay(u, t),
        spot =
          0.5 +
          0.5 *
            calm(u) *
            Math.sin(way(u, 8) + t * long * 11 + o.seed * 2) *
            Math.cos(t * long * 6 - way(u, 4)),
        green = blend(blend(deep, main, (far ? 0.7 : 0.4) + 0.3 * t), light, (far ? 0.42 : 0.2) * spot),
        n = f.N.clone()
          .addScaledVector(f.down, 0.6 * (1 - f.k))
          .add(vec(0, 0.35, 0))
          .normalize();
      return into.put(
        {
          p: [f.top.x, f.top.y, f.top.z],
          n: [n.x, n.y, n.z],
          ink: blend(green, soil, (far ? 0 : 0.5) * (1 - smooth(0.02, 0.2, f.k))),
          side: 0.42,
        },
        [f.p.x, f.p.y, f.p.z],
        0,
        0.3,
        SOD + 0.4,
      );
    }),
  );
  for (let j = 0; j + 1 < grid.length; j++)
    for (let i = 0; i + 1 < us.length; i++) {
      into.tri(grid[j][i], grid[j][i + 1], grid[j + 1][i + 1]);
      into.tri(grid[j][i], grid[j + 1][i + 1], grid[j + 1][i]);
    }
  yield;
  /** 一片草：顺着坡往下搭，像梳过的毛；檐口的整片垂下去。edge 写了，就是山墙那条边上的，往外探 */
  const blade = (at: number, t: number, size: number, hang: number, edge?: 0 | 1) => {
    const u = skin.closed ? at : Math.min(0.985, Math.max(0.015, at)),
      f = lay(u, t),
      side = f.N.clone().cross(f.down).normalize(),
      /* 一片一片地换颜色，和地上的草一样，不是每片各掷一次 */
      patch = 0.5 + 0.5 * Math.sin(way(u, 5.3) + o.seed * 2.3 + 2 * Math.sin(t * long * 4.1 + o.seed)),
      lit = 0.14 + 0.62 * patch + 0.24 * r(),
      /* 朝边外的方向 */
      away =
        edge === undefined
          ? undefined
          : skin
              .at(edge, t)
              .sub(skin.at(edge ? 0.94 : 0.06, t))
              .normalize(),
      dir = (
        away
          ? away
              .clone()
              .multiplyScalar(r.of(0.7, 1))
              .addScaledVector(f.N, r.of(0.05, 0.42))
              .addScaledVector(f.down, r.of(0.1, 0.75))
          : f.N.clone()
              .lerp(vec(0, 1, 0), 0.4)
              .multiplyScalar(0.62 - hang * 0.7)
              .addScaledVector(f.down, 0.66 + hang * 0.4)
              .addScaledVector(side, r.of(-0.4, 0.4))
      )
        /* 檐口坡再缓，搭出去的草也是往地上垂的 */
        .add(vec(0, -0.55 * hang, 0))
        .normalize(),
      broad = away ? f.down : side,
      across = broad.clone().addScaledVector(dir, -broad.dot(dir)).normalize(),
      s = size * r.of(0.78, 1.22),
      half = s * 0.21,
      bend = r.of(-0.1, 0.1) * s,
      root = f.top.clone().addScaledVector(f.N, -0.012),
      n = f.N.clone()
        .add(vec(0, 0.7, 0))
        .normalize(),
      body = blend(blend(deep, main, 0.34 + 0.66 * lit), light, 0.5 * lit),
      low = blend(body, deep, 0.5),
      high = blend(body, light, 0.32),
      luck = r() + SOD,
      put = (k: number, w: number) => {
        const p = root
          .clone()
          .addScaledVector(dir, s * k)
          .addScaledVector(across, half * w + bend * k * k)
          .addScaledVector(f.N, -(0.27 + 0.12 * hang) * s * k * k);
        return into.put(
          {
            p: [p.x, p.y, p.z],
            n: [n.x, n.y, n.z],
            ink: blend(low, high, smooth(0, 0.9, k)),
            side: Math.abs(w),
          },
          [root.x, root.y, root.z],
          0.5,
          k,
          luck,
        );
      };
    into.cut("roof");
    const a = [put(0, -0.55), put(0, 0.55)],
      b = [put(0.5, -1), put(0.5, 1)],
      c = [put(0.84, -0.72), put(0.84, 0.72)],
      tip = put(1, 0);
    into.tri(a[0], a[1], b[1]);
    into.tri(a[0], b[1], b[0]);
    into.tri(b[0], b[1], c[1]);
    into.tri(b[0], c[1], c[0]);
    into.tri(c[0], c[1], tip);
  };
  if (o.tall > 0.01 && !far) {
    /* 一排排错开着撒，后一排的草尖搭在前一排的草根上，底下的草皮就不露出来 */
    const k =
        (detail ? 1.5 : 1) *
        (o.sparse ?? 1) *
        Math.max(1, Math.sqrt((wide * long) / (skin.closed ? 5 : 1.5))),
      gap = Math.max(0.045, o.tall * 0.44) * k,
      rows = Math.max(2, Math.round(long / Math.max(0.05, o.tall * 0.56) / k)),
      /* 很大的顶上草长得开一点，不然光草就上万个面 */
      size = o.tall * (detail ? 1.35 : 1) * Math.min(1.25, k / (detail ? 1.5 : 1));
    for (let j = 0; j < rows; j++) {
      if (j % 2) yield;
      const t = ((j + 0.8) / rows) * (skin.closed ? 0.95 : 1),
        n = Math.max(2, Math.round(ruler(skin, Math.min(0.97, t)) / gap));
      for (let i = 0; i < n; i++)
        blade(
          (i + 0.5 + (j % 2 ? 0.25 : -0.25) + r.of(-0.3, 0.3)) / n,
          Math.min(0.995, Math.max(0.03, t + r.of(-0.3, 0.3) / rows)),
          size,
          0,
        );
    }
    yield;
    /* 檐口垂下来一排 */
    const n = Math.round(wide / (0.042 * k));
    for (let i = 0; i < n; i++)
      blade((i + 0.5 + r.of(-0.3, 0.3)) / n, (bank * r.of(0.1, 0.45)) / long, size * r.of(0.7, 1), 0.8);
  }
  if (o.tall > 0.01 && !far)
    for (const e of [0, 1] as const) {
      if (!open[e]) continue;
      yield;
      /* 山墙那条边：里外两排往外探，长长短短，把收圆的草皮边盖住 */
      const k = detail ? 1.5 : 1,
        size = o.tall * (detail ? 1.35 : 1);
      for (const [row, gap] of [0.052, 0.046].entries()) {
        const n = Math.round(long / (gap * k));
        for (let i = 0; i < n; i++) {
          const d = (bank * (row ? r.of(0.12, 0.4) : r.of(0.6, 1.05))) / wide;
          blade(
            e ? 1 - d : d,
            Math.min(0.99, (i + 0.5 + r.of(-0.35, 0.35)) / n),
            size * r.of(0.62, 1),
            row ? 0.42 : 0.12,
            e,
          );
        }
      }
    }
  if (far || o.bloom <= 0) return;
  yield;
  const n = Math.round(o.bloom * wide * long * 9);
  for (let i = 0; i < n; i++) {
    const f = lay(hue(), 0.08 + 0.84 * hue());
    into.cut("roof");
    blossom(
      {
        at: f.top.clone().addScaledVector(f.N, 0.018 + o.tall * 0.24),
        dir: f.N.clone()
          .add(vec(0, 0.8, 0))
          .normalize(),
        size: 0.036 * (0.85 + hue() * 0.35),
        colour: TINTS[Math.floor(hue() * TINTS.length)],
        seed: i + o.seed * 9,
        detail: 1,
      },
      l,
    );
  }
}
/** 0 到 1 均匀分 n 格，再插进几个专门的位置 */
const spread = (n: number, more: number[]) => {
  const all = [...Array.from({ length: n + 1 }, (_, i) => i / n), ...more.filter((x) => x > 0 && x < 1)].sort(
    (a, b) => a - b,
  );
  return all.filter((x, i) => !i || i === all.length - 1 || x - all[i - 1] > 0.004);
};
/** 这么高的一圈有多长 */
const ruler = (skin: Skin, t: number) => {
  let s = 0,
    last = skin.at(0, t);
  for (let i = 1; i <= 24; i++) {
    const p = skin.at(i / 24, t);
    s += p.distanceTo(last);
    last = p;
  }
  return s;
};
