import * as T from "three";
import { blend, dice, ink, smooth, type Dice, type Solid } from "../../engine/kit/clay";
import { STONE, type StoneInk } from "../../engine/kit/stone";
import type { Detail, Piece } from "../../engine/things/types";
import { valueNoise } from "../../engine/random";
import { clip, measure } from "./cells";
import { lapAt, type Lap } from "./sunk";
import { earthed, sheet, type Rung } from "./tread";

/**
 * 陷在土里的扁石。扁不等于空：露出来只有两厘米，可是每一处都有人打磨过的样子。从外往里：
 *   脚边一圈土潮一点、深一点，背着太阳的那边更重（damp，是颜料）；沙有的地方拱上来盖住一截（石面的“沾土”）；
 *   侧面跟着轮廓分成几个小面，各差一点点，比顶上暗、冷；
 *   沿口磨白一道，宽窄不匀，有几段断掉，往里是碎边（旧痕图，见 material/patina.ts）；
 *   顶上从偏着的一点裂开几大片，一片暖一片冷，再盖上旧痕图里一边利一边虚的色块。
 */
type P = [number, number];
const down = (l: P[]) =>
  l.reduce((s, p, i) => {
    const q = l[(i + 1) % l.length];
    return s + p[0] * q[1] - q[0] * p[1];
  }, 0) > 0
    ? l.slice().reverse()
    : l;
/**
 * 把一块地方凿成石板的轮廓。长边留着，相邻两块就还是平行的；角有的只磕掉一点，有的斜着削掉一大截，
 * 个别的边上崩了一个小口。o 是凸的
 */
export const quarried = (o: P[], r: Dice, rough = 1): P[] => {
  const wide = Math.max(...o.map((p) => Math.hypot(...p))),
    /* 太短的边先并掉，免得一个角上挤三四刀 */
    l = o.filter((p, i) => {
      const q = o[(i + 1) % o.length];
      return Math.hypot(p[0] - q[0], p[1] - q[1]) > wide * 0.14;
    }),
    cut = (l.length > 3 ? l : o).flatMap((p, i, all): P[] => {
      const a = all[(i + all.length - 1) % all.length],
        b = all[(i + 1) % all.length],
        luck = r(),
        [f, g] =
          luck < 0.42
            ? [r.of(0.05, 0.13), r.of(0.05, 0.13)]
            : luck < 0.8
              ? [r.of(0.12, 0.24), r.of(0.24, 0.4)]
              : [r.of(0.26, 0.42), r.of(0.1, 0.2)],
        k = Math.min(1.12, 0.55 + 0.45 * rough);
      return [
        [p[0] + (a[0] - p[0]) * f * k, p[1] + (a[1] - p[1]) * f * k],
        [p[0] + (b[0] - p[0]) * g * k, p[1] + (b[1] - p[1]) * g * k],
      ];
    });
  /* 长的边不是尺子画的：中间折一下，进出两三毫米 */
  const bent = cut.flatMap((p, i): P[] => {
    const q = cut[(i + 1) % cut.length],
      [dx, dz] = [q[0] - p[0], q[1] - p[1]],
      d = Math.hypot(dx, dz);
    if (d < 0.085) return [p];
    const t = r.of(0.3, 0.7),
      off = (r.of(-0.0045, 0.0045) * rough) / d;
    return [p, [p[0] + dx * t - dz * off, p[1] + dz * t + dx * off]];
  });
  /* 崩口：挑最长的两条边之一，往里咬一小口，一头陡一头缓 */
  const long = bent
    .map((p, i) => ({
      i,
      d: Math.hypot(bent[(i + 1) % bent.length][0] - p[0], bent[(i + 1) % bent.length][1] - p[1]),
    }))
    .sort((a, b) => b.d - a.d)[r() < 0.6 ? 0 : 1];
  if (r() > 0.86 * rough || long.d < 0.09) return bent;
  const [p, q] = [bent[long.i], bent[(long.i + 1) % bent.length]],
    at = r.of(0.25, 0.7),
    w = r.of(0.018, 0.034) / long.d,
    m = measure(bent),
    bite = r.of(0.005, 0.011),
    on = (t: number, deep: number): P => {
      const [x, z] = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t],
        d = Math.hypot(m.x - x, m.z - z) || 1;
      return [x + ((m.x - x) / d) * deep, z + ((m.z - z) / d) * deep];
    };
  return [
    ...bent.slice(0, long.i + 1),
    on(at, 0),
    on(at + w * 0.35, bite),
    on(at + w, 0),
    ...bent.slice(long.i + 1),
  ];
};

/** 一块砖的轮廓：方方的，角磨掉一点点，chipped 的那块少一个角。a、b 是半长、半宽 */
export const brickShape = (a: number, b: number, r: Dice, chipped = false): P[] => {
  const j = () => r.of(-0.0022, 0.0022),
    corners: P[] = [
      [-a + j(), -b + j()],
      [a + j(), -b + j()],
      [a + j(), b + j()],
      [-a + j(), b + j()],
    ],
    gone = chipped ? Math.floor(r() * 4) : -1;
  return corners.flatMap((p, k): P[] =>
    [corners[(k + 3) % 4], corners[(k + 1) % 4]].map((q): P => {
      const long = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1,
        cut = Math.min(0.42, (k === gone ? r.of(0.014, 0.034) : r.of(0.003, 0.009)) / long);
      return [p[0] + (q[0] - p[0]) * cut, p[1] + (q[1] - p[1]) * cut];
    }),
  );
};

export type Slab = {
  /** 从上往下看的轮廓 */ outline: P[];
  /** 露出地面多高 */ up: number;
  ink: StoneInk;
  seed: number;
  detail: Detail;
  /** 颜色有几成是自己的，剩下的往平常的灰石头靠。砖是 1 */ own?: number;
  /** 沿口只有一两处磨白（砖）。不写就是一圈断断续续的 */ few?: boolean;
  /** 有一大片磨掉了皮，露出浅的 */ bald?: boolean;
  /** 拳头大的：少一圈面，磨白从边上一路淡到中间 */ plain?: boolean;
  /** 沿口磨白多宽，1 是石板那么宽 */ rim?: number;
  /** 偏浅几成、偏暖几成，-1 到 1 */ lit?: number;
  warm?: number;
  /** 土从哪条边漫上来，见 sunk.ts */ lap?: Lap;
};
const WORN = 0.5;
export const slab = (into: Solid, o: Slab) => {
  const r = dice(o.seed * 41 + 3),
    l = down(o.outline),
    n = l.length,
    m = measure(l),
    { up } = o,
    /* 各种颜色的石头都往平常的灰里收一点：路上的石头是背景，靠冷暖和土分开就够了 */
    grey = (c: string, usual: string) => blend(ink(usual), ink(c), o.own ?? 0.65),
    [base, light, shade] = [
      grey(o.ink.base, STONE.base),
      grey(o.ink.light, STONE.light),
      grey(o.ink.shade, STONE.shade),
    ],
    top = blend(base, light, 0.34 + 0.2 * (o.lit ?? 0)),
    /* 一片往米黄偏，一片往灰紫偏 */
    leaning = (c: T.Color, w: number, k = 1) =>
      new T.Color(c.r * (1 + 0.035 * w) * k, c.g * k, c.b * (1 - 0.05 * w) * k),
    /* 每个点朝外的方向：前后两条边的外法线合起来 */
    out = l.map((_, i): P => {
      const a = l[(i + n - 1) % n],
        b = l[(i + 1) % n],
        [x, z] = [b[1] - a[1], a[0] - b[0]],
        d = Math.hypot(x, z) || 1;
      return [-x / d, -z / d];
    }),
    far = o.detail === 2,
    /* 几米外、拳头大的：沿口不单做一圈，磨白照样有 */ plain = far || o.detail === 1 || o.plain,
    /* 十来米外侧面不到一个像素：只剩一片顶，沿口低一点点。不能再低，会被路面的颜料盖住 */
    lip = l.map(() => up * (far ? 0.8 : r.of(0.84, 1))),
    /* 沿口的浅色往里漫多宽：有的地方宽，有的地方几乎没有 */
    /* 转角越急磨得越宽，直的地方只有窄窄一线 */
    band = l.map((p, i) => {
      const [a, b] = [l[(i + n - 1) % n], l[(i + 1) % n]],
        turn = Math.atan2(b[1] - p[1], b[0] - p[0]) - Math.atan2(p[1] - a[1], p[0] - a[0]);
      return (
        (o.rim ?? 1) *
        (r.of(0.018, 0.045) + 0.06 * smooth(0.2, 1.1, Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)))))
      );
    }),
    /* 从哪几个点磨起：砖只有一两个角、一两条边 */
    from = Math.floor(r() * n),
    some = 1 + Math.floor(r() * n * 0.3),
    bright = l.map((_, i) =>
      o.few
        ? (i - from + n) % n < some
          ? r.of(0.95, 1.3)
          : -0.4
        : r() < 0.28
          ? r.of(-0.3, 0.3)
          : r.of(0.9, 1.3),
    ),
    /* 几大片从这一点散开：偏在一边，不在正中 */
    heart: P = ((to: P, k: number): P => [m.x + (to[0] - m.x) * k, m.z + (to[1] - m.z) * k])(
      r.pick(l),
      r.of(0.1, 0.4),
    ),
    many = Math.min(n, 3 + Math.floor(r() * 2)),
    first = Math.floor(r() * n),
    put = (
      p: P,
      y: number,
      nor: T.Vector3,
      c: T.Color,
      skin: [number, number],
      who: number,
      glow: number,
      open = 1,
    ) => {
      into.glow.push(glow, o.lap ? lapAt(o.lap, p[0], p[1]) : -1, o.lap ? 3 : -1);
      return into.put(
        { p: [p[0], y, p[1]], n: [nor.x, nor.y, nor.z], ink: c, skin, open },
        "slab",
        who + WORN,
      );
    },
    who = (o.seed * 7) % 900;
  /* 顶上：几大片，每片包着相邻的几条边 */
  for (let k = 0; k < many; k++) {
    const from = first + Math.round((k * n) / many),
      to = first + Math.round(((k + 1) * n) / many),
      side = k % 2 ? 1 : -1,
      tip = [r.of(-0.035, 0.035), r.of(-0.035, 0.035)],
      nor = new T.Vector3(tip[0], 1, tip[1]).normalize(),
      c = leaning(top, side * r.of(0.1, 0.6) + (o.warm ?? 0) * 0.7, 1 + side * r.of(0.004, 0.018)),
      mid = put(heart, up, nor, c, heart, who, -0.2),
      ring = Array.from({ length: to - from + 1 }, (_, j) => {
        const i = (from + j) % n,
          p = l[i],
          /* 往散开的那一点退，窄长的石头才不会退过了头翻过来 */
          to = Math.min(0.62, band[i] / (Math.hypot(p[0] - heart[0], p[1] - heart[1]) || 1)),
          q: P = [p[0] + (heart[0] - p[0]) * to, p[1] + (heart[1] - p[1]) * to];
        if (plain) return { rim: put(p, lip[i], nor, c, p, who, far ? -1 : bright[i]), deep: 0 };
        const tilt = nor
          .clone()
          .add(new T.Vector3(out[i][0] * 0.16, 0, out[i][1] * 0.16))
          .normalize();
        return { rim: put(p, lip[i], tilt, c, p, who, bright[i]), deep: put(q, up, nor, c, q, who, 0) };
      });
    for (let j = 0; j + 1 < ring.length; j++) {
      const [a, b] = [ring[j], ring[j + 1]];
      if (plain) into.tri(mid, a.rim, b.rim);
      else {
        into.quad(a.rim, b.rim, b.deep, a.deep);
        into.tri(mid, a.deep, b.deep);
      }
    }
  }
  /* 磨掉皮的一大片：挨着一个角，边是碎的 */
  if (o.bald && !far) {
    const at = l[from],
      size = Math.max(...l.map((p) => Math.hypot(p[0] - m.x, p[1] - m.z))) * r.of(0.45, 0.8),
      c = blend(top, light, 0.7).multiplyScalar(1.07);
    let q = Array.from({ length: 13 }, (_, i): P => {
      const a = (i / 13) * 6.2832,
        k = size * (i % 2 ? r.of(0.5, 0.75) : r.of(0.72, 1));
      return [
        at[0] + (m.x - at[0]) * 0.25 + Math.cos(a) * k,
        at[1] + (m.z - at[1]) * 0.25 + Math.sin(a) * k * 0.7,
      ];
    });
    /* 齐着砖边切掉。先收进来一点，不压在沿口上 */
    const inner = l.map((p): P => [m.x + (p[0] - m.x) * 0.97, m.z + (p[1] - m.z) * 0.95]);
    inner.forEach((p, i) => {
      const b = inner[(i + 1) % n],
        d = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1,
        [nx, nz] = [(p[1] - b[1]) / d, (b[0] - p[0]) / d];
      q = clip(q, nx, nz, p[0] * nx + p[1] * nz);
    });
    if (q.length > 2) {
      const c0 = measure(q),
        nor = new T.Vector3(0, 1, 0),
        hub = put([c0.x, c0.z], up + 0.0007, nor, c, [c0.x, c0.z], who, -1),
        ids = down(q).map((p) => put(p, up + 0.0007, nor, c, p, who, -1));
      ids.forEach((a, i) => into.tri(hub, a, ids[(i + 1) % ids.length]));
    }
  }
  if (far) return;
  /* 侧面：一条边一个小面，长的边折成两个 */
  let run = 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n,
      [a, b] = [l[i], l[j]],
      long = Math.hypot(b[0] - a[0], b[1] - a[1]),
      parts = !o.detail && long > 0.13 ? 2 : 1,
      flat: P = [-(b[1] - a[1]) / (long || 1), (b[0] - a[0]) / (long || 1)],
      /* 脚下比沿口宽一点。转角上两边共用一个点，不留缝 */
      at = (t: number, y: number, more: number): { p: P; y: number } => {
        const o: P = t === 0 ? out[i] : t === 1 ? out[j] : flat;
        return {
          p: [a[0] + (b[0] - a[0]) * t + o[0] * more, a[1] + (b[1] - a[1]) * t + o[1] * more],
          y,
        };
      };
    for (let k = 0; k < parts; k++) {
      const [t0, t1] = [k / parts, (k + 1) / parts],
        turn = parts > 1 ? (k ? 0.22 : -0.22) : 0,
        nor = new T.Vector3(flat[0] - flat[1] * turn, 0.85, flat[1] + flat[0] * turn).normalize(),
        luck = r.of(-1, 1),
        c = leaning(blend(blend(base, light, 0.34), shade, 0.16), luck * 0.7 - 0.1, 0.9 + luck * 0.055),
        lean = 0.0055,
        y = (t: number) => lip[i] + (lip[j] - lip[i]) * t,
        glow = (t: number) => (bright[i] + (bright[j] - bright[i]) * t) * 0.72,
        four = [at(t0, -0.012, lean), at(t1, -0.012, lean), at(t1, y(t1), 0), at(t0, y(t0), 0)].map(
          ({ p, y }, q) =>
            put(
              p,
              y,
              nor,
              c,
              [run + long * (q === 0 || q === 3 ? t0 : t1), y],
              who + 11 + i * 3 + k,
              q < 2 ? -0.6 : glow(q === 2 ? t1 : t0),
              q < 2 ? 0.72 : 1,
            ),
        );
      into.quad(four[0], four[1], four[2], four[3]);
    }
    run += long;
  }
};
/**
 * 脚边的暗：贴着边窄窄一线，粗细慢慢地变，隔一段断掉；缝中间的土还是平的。
 * 朝外的方向写在 way 里，背着太阳的那边画得重（material/road-paint.ts）。at 是摆在哪，wide 是最粗的地方，米
 */
export const damp = (outline: P[], at: { x: number; z: number }, seed: number, wide = 0.009): Rung[][] => {
  const l = down(outline),
    n = l.length,
    ink = new T.Color(0.74, 0.665, 0.6),
    step = Math.max(0.024, wide * 2.8),
    ways = l.map((_, i): P => {
      const [a, b] = [l[(i + n - 1) % n], l[(i + 1) % n]],
        [x, z] = [b[1] - a[1], a[0] - b[0]],
        d = Math.hypot(x, z) || 1;
      return [-x / d, -z / d];
    }),
    lines: Rung[][] = [];
  let line: Rung[] = [],
    run = 0;
  for (let i = 0; i < n; i++) {
    const [p, q] = [l[i], l[(i + 1) % n]],
      long = Math.hypot(q[0] - p[0], q[1] - p[1]),
      many = Math.max(1, Math.round(long / step));
    for (let k = 0; k < many + (i === n - 1 ? 1 : 0); k++) {
      const t = k / many,
        s = (run + long * t) / wide,
        [u, v] = [ways[i], ways[(i + 1) % n]],
        w = [u[0] + (v[0] - u[0]) * t, u[1] + (v[1] - u[1]) * t],
        d = Math.hypot(w[0], w[1]) || 1,
        way: P = [w[0] / d, w[1] / d],
        [x, z] = [at.x + p[0] + (q[0] - p[0]) * t, at.z + p[1] + (q[1] - p[1]) * t],
        /* 粗细两层起伏：大的管哪一段粗哪一段断，小的是手抖 */
        fat =
          smooth(0.3, 0.85, valueNoise(s * 0.075, seed * 0.913, 31)) *
          (0.75 + 0.5 * valueNoise(s * 0.33, seed * 0.57, 37));
      if (fat < 0.04) {
        lines.push(line);
        line = [];
        continue;
      }
      line.push({
        a: [x - way[0] * wide * 0.6, z - way[1] * wide * 0.6],
        b: [x + way[0] * wide * 1.25 * fat, z + way[1] * wide * 1.25 * fat],
        ink,
        soft: 0,
        way,
      });
    }
    run += long;
  }
  lines.push(line);
  return lines.filter((q) => q.length > 1);
};
/** 好几块共用一个样子的石头：脚边那一线暗也做成一件，和石头摆在同一个地方。wide 按石头没缩放时算 */
export const footOf = (
  key: string,
  outline: P[],
  seed: number,
  wide: number,
  /** 石头四周露着的那圈土也染深一档：放大几倍。路上整条都染过的就不用 */ soil = 0,
): Piece => ({
  ...sheet(
    `foot|${key}|${soil}`,
    { x: 0, z: 0 },
    soil ? [earthed(outline, soil)] : [],
    damp(outline, { x: 0, z: 0 }, seed, wide),
  ),
  alone: false,
});
