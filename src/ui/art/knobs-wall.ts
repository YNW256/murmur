/** 墙料的小图：满幅一块墙面，石块、砖、木板、圆木、木架，变的就是说的那一样 */
import { B, C, L, O, P, R, S, blade, clip, ease, f, inside, many, mix, type Art } from "./kit";
import { K, brick } from "./parts";
import { H, air, mute, sky, type Draw, type Pick, type Pt, type Rule } from "./stage";

/** 从 a 变到 b，每走一格放大的倍数一样：线性的话，小的那头会一下子蹿得很快 */
const grow = (a: number, b: number, t: number) => a * (b / a) ** t;
/** 满幅的一块墙 */
const full = (d: Draw): Art => ["paper", (t, v) => inside(d(t, v))];

/* ---------- 多边形 ---------- */
/** 角磨圆，r 是圆角 */
export const rounded = (p: Pt[], r = 2) =>
  p
    .map((b, i) => {
      const cut = ([x, y]: Pt) => {
          const d = Math.hypot(x - b[0], y - b[1]) || 1,
            k = Math.min(r, d * 0.46) / d;
          return `${f(b[0] + (x - b[0]) * k)} ${f(b[1] + (y - b[1]) * k)}`;
        },
        n = p.length;
      return `${i ? "L" : "M"}${cut(p[(i + n - 1) % n])}Q${f(b[0])} ${f(b[1])} ${cut(p[(i + 1) % n])}`;
    })
    .join("") + "Z";
/** 切一刀，留下朝 (nx, ny) 不超过 m 的那一边 */
const cut = (p: Pt[], nx: number, ny: number, m: number) => {
  const side = ([x, y]: Pt) => x * nx + y * ny - m,
    out: Pt[] = [];
  p.forEach((a, i) => {
    const b = p[(i + 1) % p.length],
      u = side(a),
      w = side(b);
    if (u <= 0) out.push(a);
    if (u * w < 0) out.push([L(a[0], b[0], u / (u - w)), L(a[1], b[1], u / (u - w))]);
  });
  return out;
};
/** 一块石头的正面：底下一层暗的是厚度，左上磨出一片亮的 */
export const stoneFace = (p: Pt[], c: string, i: number, r = 2.4) => {
  if (p.length < 3) return "";
  const x = p.reduce((s, q) => s + q[0], 0) / p.length,
    y = p.reduce((s, q) => s + q[1], 0) / p.length,
    big = Math.max(...p.map((q) => Math.hypot(q[0] - x, q[1] - y))),
    k = 1 - Math.min(0.1, 1.1 / big),
    top = p.map((q): Pt => [x + (q[0] - x) * k - 0.35, y + (q[1] - y) * k - 0.6]),
    a = 0.9 + (R(i + 17) - 0.5) * 0.9,
    lit = cut(
      top,
      Math.cos(a),
      Math.sin(a),
      x * Math.cos(a) + y * Math.sin(a) - big * (0.06 + R(i + 5) * 0.2),
    );
  return (
    P(rounded(p, r), mix(c, "#4f4b52", 0.4)) +
    P(rounded(top, r), c) +
    (lit.length > 2 ? P(rounded(lit, r * 0.8), mix(c, "#f4eee0", 0.42)) : "")
  );
};
export const grey = (i: number) =>
  mix(mix(K.stoneD, K.stoneL, 0.22 + R(i * 7 + 3) * 0.5), "#c9ab8b", R(i * 3 + 1) * 0.16);

/* ---------- 乱石 ---------- */
/** 歪扭的蜂窝，每个点一块石头，正中一格在原点 */
const nest: Pt[] = Array.from({ length: 81 }, (_, i) => {
  const j = Math.floor(i / 9);
  return [
    (i % 9) - 4 + (j % 2 ? 0.5 : 0) + (R(i + 2) - 0.5) * 0.62,
    (j - 4 + (R(i + 70) - 0.5) * 0.58) * 0.86,
  ];
});
/** 一面乱石墙。k 一块多大，gap 缝多宽 */
const rubble = (k: number, gap: number) =>
  B(0, 0, 64, 64, 0, "#6d6867") +
  nest
    .map(([x, y], i) => {
      const cx = 32 + x * k,
        cy = 32 + y * k;
      if (Math.max(Math.abs(cx - 32), Math.abs(cy - 32)) > 33 + k * 0.8) return "";
      let p: Pt[] = [
        [cx - k, cy - k],
        [cx + k, cy - k],
        [cx + k, cy + k],
        [cx - k, cy + k],
      ];
      nest.forEach(([u, w], j) => {
        const dx = u - x,
          dy = w - y,
          d = Math.hypot(dx, dy);
        if (j === i || d > 2.2) return;
        p = cut(p, dx / d, dy / d, (cx * dx + cy * dy) / d + (d * k) / 2 - gap / 2);
      });
      return stoneFace(p, grey(i), i, k * 0.15);
    })
    .join("");

/* ---------- 砖 ---------- */
const MORTAR = "#f0dabd";
/** 一面砖墙，正中一块砖的中心在 (cx, cy)。w 是砖长连缝，gap 缝多宽 */
export const brickwork = (w: number, gap: number, cx = 32, cy = 32, mortar = MORTAR, h = w * 0.5) => {
  const rows = Math.ceil(40 / h),
    cols = Math.ceil(40 / w) + 1;
  return (
    B(-4, -4, 72, 72, 0, mortar) +
    many(rows * 2 + 1, (a) => {
      const j = a - rows;
      return many(cols * 2 + 1, (b) => {
        const i = b - cols,
          x = cx + (i + (j % 2 ? 0.5 : 0) - 0.5) * w + gap / 2,
          y = cy + (j - 0.5) * h + gap / 2;
        return x > 66 || x + w < -2 || y > 66 || y + h < -2
          ? ""
          : brick(
              x,
              y,
              w - gap,
              h - gap - 0.7,
              mix(K.brickD, K.brickL, 0.24 + R(i * 7 + j * 13 + 90) * 0.62),
            );
      });
    })
  );
};

/** 灰缝：几块大砖，砖退得淡一点，缝里的灰带着砂子 */
const pointed = (gap: number) =>
  brickwork(34, gap, 32, 32, "#dfc9a4", 19).replace(
    /(<rect[^>]*fill="#dfc9a4"[^>]*\/>)/,
    (q) =>
      q +
      many(52, (i) =>
        O(
          R(i + 3) * 64,
          (i * 64) / 52 + R(i + 50) * 2,
          0.65 + R(i + 9) * 0.35,
          i % 3 ? "#efe0c4" : "#c4ab84",
        ),
      ),
  );

/* ---------- 木板、圆木 ---------- */
/** 竖木板，正中一块居中，一块宽 w */
export const planks = (w: number) => {
  const n = Math.ceil(34 / w),
    g = Math.min(1, w / 15);
  return (
    B(0, 0, 64, 64, 0, "#5f3f2e") +
    many(n * 2 + 1, (a) => {
      const i = a - n,
        x = 32 + (i - 0.5) * w,
        c = mix("#c8966a", "#a36f49", i ? R(i + 21) : 0.3),
        d = mix(c, "#5a3526", 0.34),
        side = Math.min(2.8, w * 0.17);
      return (
        B(x + 0.6, -2, w - 1.2, 68, 0.6, c) +
        B(x + 0.6, -2, side, 68, 0.6, mix(c, "#ffe9c8", 0.36)) +
        B(x + w - 0.6 - side, -2, side, 68, 0.6, d, 0.7) +
        /* 木纹绕着节疤走 */
        (w > 5
          ? S(
              `M${f(x + w * 0.4)} ${f(5 + R(i + 5) * 14)}q${f(w * 0.06)} 9 0 ${f(13 + R(i + 8) * 8)}M${f(x + w * 0.62)} ${f(36 + R(i + 3) * 8)}q${f(-w * 0.06)} 8 0 ${f(13 + R(i + 9) * 6)}`,
              d,
              0.3 + 1.2 * g,
              0.85,
            ) +
            O(x + w * 0.6, 16 + R(i + 30) * 12, 2.1 * g, d, 3.2 * g) +
            O(x + w * 0.36, 47 + R(i + 33) * 10, 1.7 * g, d, 2.6 * g)
          : "")
      );
    })
  );
};
/** 横木板：上面那块压着下面这块，板底一道亮边、压出一道影子。一块高 h。
 *  接头要少，每行都有就成了砖墙 */
const lapped = (h: number) => {
  const n = Math.ceil(34 / h),
    q = Math.min(3, h * 0.2),
    lip = Math.max(0.8, h * 0.1),
    g = Math.min(1, h / 15);
  return many(n * 2 + 1, (a) => {
    const i = a - n,
      y = 32 + (i - 0.5) * h,
      c = mix("#e0b183", "#cd9a6b", R(i + 12)),
      d = mix(c, "#6b4128", 0.42),
      x = i % 3 ? 0 : 24 + R(i + 40) * 24,
      u = 6 + R(i + 33) * 34,
      grain = (at: number, k: number, w: number) =>
        `M${f(at)} ${f(y + h * k)}q${f(w / 2)} ${f(h * 0.05)} ${f(w)} 0`;
    return (
      B(-2, y, 68, h + 0.4, 0, c) +
      B(-2, y + h * 0.58, 68, h * 0.42 + 0.3, 0, mix(c, "#ffe9c8", 0.22)) +
      B(-2, y + h - lip, 68, lip + 0.3, 0, mix(c, "#fff0d4", 0.62)) +
      B(-2, y, 68, q, 0, "#8a5c3e") +
      B(-2, y + q, 68, q * 0.7, 0, mix(c, "#8a5c3e", 0.4)) +
      (x ? "" : B(20 + R(i + 40) * 26, y + q * 0.6, 1.3, h - q * 0.6, 0, "#8a5c3e")) +
      /* 木纹绕着节疤走 */
      S(
        grain(u - 17, 0.5, 13) + grain(u + 6, 0.56, 16) + grain(u + 20, 0.76, 13) + grain(u - 8, 0.8, 11),
        d,
        0.3 + 1 * g,
        0.8,
      ) +
      (i % 2 ? "" : O(u, y + h * 0.56, 2.7 * g, d, 1.8 * g))
    );
  });
};
/** 圆木墙角：横着的一根根，左边露出另一面墙的圆木头 */
const logs = (r: number) => {
  const n = Math.ceil(34 / (r * 2)),
    x = r + 2.5;
  return (
    B(0, 0, 64, 64, 0, "#5f3f2e") +
    many(n * 2 + 1, (a) => {
      const i = a - n,
        y = 32 + i * r * 2,
        c = mix("#c0905f", "#a87748", R(i + 14));
      return (
        B(-4, y - r + 0.4, 74, r * 2 - 0.8, r * 0.8, c) +
        B(-4, y - r * 0.62, 74, r * 0.42, r * 0.2, mix(c, "#ffe3b0", 0.42)) +
        B(-4, y + r * 0.34, 74, r * 0.62 - 0.4, r * 0.3, mix(c, "#5f3a26", 0.38))
      );
    }) +
    B(0, 0, x, 64, 0, "#5f3f2e", 0.4) +
    many(n * 2 + 2, (a) => {
      const y = 32 + (a - n - 0.5) * r * 2;
      return (
        O(x + 0.9, y + 1, r, "#4f3426", r, 0.5) +
        O(x, y, r * 0.98, "#9a6a43") +
        O(x - r * 0.06, y - r * 0.06, r * 0.78, H.cut) +
        O(x - r * 0.06, y - r * 0.06, r * 0.48, "#dcb27c") +
        O(x - r * 0.06, y - r * 0.06, r * 0.2, "#b98a58")
      );
    })
  );
};

/* ---------- 木架 ---------- */
/** 一根方木：左上一道亮，右下一道暗 */
const beam = (x0: number, y0: number, x1: number, y1: number, w: number, c = "#b07c58") => {
  const d = Math.hypot(x1 - x0, y1 - y0),
    nx = -(y1 - y0) / d,
    ny = (x1 - x0) / d,
    s = nx + ny > 0 ? -1 : 1,
    band = (a: number, b: number, q: string) => {
      const at = (x: number, y: number, k: number) => `${f(x + nx * k * w * s)} ${f(y + ny * k * w * s)}`;
      return P(`M${at(x0, y0, a)}L${at(x1, y1, a)}L${at(x1, y1, b)}L${at(x0, y0, b)}Z`, q);
    };
  return (
    band(-0.5, 0.5, c) + band(0.24, 0.5, mix(c, "#ffe6c0", 0.4)) + band(-0.5, -0.3, mix(c, "#5a3526", 0.38))
  );
};
/** 墙脚的一排石头，顶在 y */
const footing = (y: number) =>
  B(0, y - 0.6, 64, 12, 0, "#6d6867") +
  many(4, (i) => {
    const x = -6 + i * 20;
    return stoneFace(
      [
        [x, y],
        [x + 19, y],
        [x + 19, y + 15],
        [x, y + 15],
      ],
      grey(i + 4),
      i,
      2,
    );
  });
const plaster = () =>
  B(0, 0, 64, 64, 0, "#fbefd6") + O(18, 26, 13, "#fff8e8", 5, 1, -10) + O(46, 42, 12, "#f3e2c0", 4.6, 1, -10);
/** 墙架在石墙脚上，两头是柱子，中间一根柱撑着两道斜撑。w 木头多粗 */
const framed = (w: number) =>
  plaster() +
  footing(54) +
  beam(32, 50, 9, 9, w * 0.84) +
  beam(32, 50, 55, 9, w * 0.84) +
  beam(32, 8, 32, 51, w) +
  beam(8, -4, 8, 52, w) +
  beam(56, -4, 56, 52, w) +
  beam(-4, 8.5, 68, 8.5, w) +
  beam(-4, 52 - w * 0.2, 68, 52 - w * 0.2, w);
/** 上下两排格子，gap 是两根柱子隔多远 */
const posts = (gap: number) => {
  const n = Math.ceil(34 / gap) + 1,
    w = 4.8,
    q = ease(gap, 12, 22);
  return (
    plaster() +
    footing(54.5) +
    (q > 0.02
      ? many(n * 2, (a) => {
          const i = a - n,
            x = 32 + i * gap;
          return i >= 0 ? beam(x, 52, x + gap, 30, 3.8 * q) : beam(x + gap, 52, x, 30, 3.8 * q);
        })
      : "") +
    many(n * 2 + 1, (a) => beam(32 + (a - n) * gap, 5, 32 + (a - n) * gap, 52, w)) +
    beam(-4, 6, 68, 6, w + 0.6) +
    beam(-4, 29.5, 68, 29.5, w) +
    beam(-4, 52, 68, 52, w + 0.6)
  );
};

/* ---------- 陈旧 ---------- */
/** 掉了灰的一块，中心在原点，边是一折一折的 */
const scab = (x: number, y: number, k: number, p: Pt[]) => p.map(([a, b]): Pt => [x + a * k, y + b * k]);
const SCABS: Pt[][] = [
  [
    [-15, 3],
    [-11, -5],
    [-5, -6],
    [-1, -13],
    [8, -11],
    [12, -4],
    [17, -2],
    [15, 7],
    [6, 8],
    [2, 12],
    [-9, 11],
  ],
  [
    [-10, 2],
    [-6, -6],
    [2, -5],
    [5, -9],
    [11, -4],
    [9, 4],
    [3, 5],
    [-1, 9],
    [-8, 7],
  ],
];
const worn = (t: number) => {
  /* 默认就是 0，所以一开始也掉了一小块：不然只剩一面空墙，看不出在调什么 */
  const bare = [
      scab(L(30, 25, t), L(35, 37, t), L(0.56, 1.36, t), SCABS[0]),
      scab(50, 20, ease(t, 0.4, 1) * 0.86, SCABS[1]),
    ],
    wood = mix("#b07c58", "#a39a8d", t * 0.9);
  return (
    B(0, 0, 64, 64, 0, mix("#fdf2da", "#eedcb8", t)) +
    O(16, 22, 14, mix("#fffbef", "#e2cda2", t), 5, 1, -10) +
    O(50, 39, 12, mix("#f6e7c8", "#dcc698", t), 4.6, 1, -10) +
    bare
      .map((p, i) => {
        const w = Math.max(...p.map((q) => q[0])) - Math.min(...p.map((q) => q[0])),
          sunk = p.map(([x, y]): Pt => [x + 0.9, y + 1.7]);
        return w < 1.4
          ? ""
          : /* 灰有厚度：左上一道暗的断面，右下一道亮边 */
            P(
              rounded(
                p.map(([x, y]): Pt => [x + 0.6, y + 0.9]),
                1,
              ),
              "#fffbee",
            ) +
              P(rounded(p, 1), "#bb9d6e") +
              clip(rounded(p, 1), clip(rounded(sunk, 1), brickwork(15.5, 1.5, 27 + i * 3, 34)));
      })
      .join("") +
    beam(-4, 4.4, 68, 4.4, 9.6, wood) +
    footing(55)
  );
};

/* ---------- 草顶 ---------- */
/** 屋檐的断面：木椽上铺着一层草，檐口齐齐切开，看得见草头。h 是草多厚 */
const thatched = (h: number) => {
  /* 坡往右下走，檐口在 (44, 48) */
  const ex = 44,
    ey = 48,
    ux = 0.853,
    uy = 0.522,
    /* 顺着坡走 s，往上抬 k */
    at = (s: number, k: number): Pt => [ex + ux * s + uy * k, ey + uy * s - ux * k],
    line = (p: Pt[]) => p.map(([x, y]) => `${f(x)} ${f(y)}`).join("L"),
    n = Math.ceil(h / 1.7) + 1,
    body = `M${line([at(-80, 0), at(0, 0), at(0, h), at(-80, h)])}Z`,
    /* 切口：一绺一绺，长短不齐 */
    end = `M${line([
      at(-1, 0),
      ...Array.from({ length: 17 }, (_, i) => at(3.6 + R(i + 6) * 2.6, (h * i) / 16)),
      at(-1, h),
    ])}Z`;
  return (
    /* 墙、窗、椽子 */
    P(`M-2 ${ey - 28}L27 ${ey - 9}V68H-2Z`, "#fbefd6") +
    P(`M-2 ${ey - 28}L27 ${ey - 9}V${ey + 2}L-2 ${ey - 17}Z`, "#e0c99e") +
    beam(25, 34, 25, 66, 5) +
    B(3, 41, 15, 17, 1.8, K.wood) +
    B(5.2, 43.2, 10.6, 12.6, 1, K.glow) +
    S("M10.500 43V56M5 49.500H16", K.wood, 1.7) +
    beam(...at(-80, -2.4), ...at(-1.4, -2.4), 4.8, "#9a6844") +
    /* 草：细细的一根根顺着坡，深浅差得不多，不然像竹竿 */
    P(body, H.straw) +
    clip(
      body,
      many(n, (i) => {
        const k = 0.8 + i * 1.7,
          c = ["#dcaa4b", "#f3d07c", "#e2b454", "#f6d98d", "#d3a042"][(i * 3 + 1) % 5],
          a = -62 + R(i + 2) * 26,
          b = -34 + R(i + 5) * 22;
        return S(
          `M${line([at(a - 20, k), at(a, k + 0.7)])}M${line([at(a + 6, k - 0.3), at(b, k + 0.3)])}M${line([at(b + 6, k + 0.4), at(4, k - 0.2)])}`,
          c,
          0.9 + R(i + 7) * 0.7,
        );
      }) + P(`M${line([at(-80, 0), at(0, 0), at(0, h * 0.24), at(-80, h * 0.24)])}Z`, "#a8752a", 0.22),
    ) +
    P(end, "#c08b36") +
    clip(
      end,
      many(Math.ceil(h / 1.9) + 1, (i) =>
        S(
          `M${line([at(0.4, 0.9 + i * 1.9), at(8, 0.9 + i * 1.9 + (R(i + 3) - 0.5))])}`,
          i % 2 ? H.strawL : "#e6bd5e",
          1.05,
        ),
      ),
    ) +
    /* 坡面上翘出来的几根 */
    S(
      [-50, -34, -17, -6]
        .map((s, i) => `M${line([at(s, h - 1), at(s + 6, h + 0.5 + (i % 2) * 0.5)])}`)
        .join(""),
      "#e2b454",
      1.3,
    )
  );
};

/* ---------- 矮石墙的压顶 ---------- */
/** 一层石头：xs 是一块块的左右边，底在 y */
const course = (y: number, h: number, xs: number[], seed: number, rough = 1) =>
  many(xs.length - 1, (i) => {
    const a = xs[i] + 0.7,
      b = xs[i + 1] - 0.7,
      q = (k: number) => (R(seed + i * 5 + k) - 0.5) * rough;
    return stoneFace(
      [
        [a + q(1), y - 0.6],
        [a + q(2), y - h + 0.6 + q(3)],
        [b + q(4), y - h + 0.6 + q(5)],
        [b + q(6), y - 0.6],
      ],
      grey(seed + i),
      seed + i,
      2.4,
    );
  });
/** 凑近看的一段墙：墙身压淡，墙头是本色，脚下一排草 */
const cope = (cap: string, top = 36) =>
  mute(
    B(-2, top, 68, 62 - top, 0, "#6d6867") +
      course(61, 12.5, [-9, 12, 27, 50, 72], 11) +
      course(48.5, 12.5, [-3, 19, 40, 57, 78], 23),
    0.5,
  ) +
  cap +
  many(13, (i) =>
    blade(
      1.5 + i * 5.1,
      69,
      11 + R(i + 4) * 5,
      5,
      (R(i + 9) - 0.5) * 4,
      i % 2 ? C.grass : i % 4 ? C.grassL : C.grassD,
    ),
  );
/** 竖着排的一块，底边 a 到 b，高 h，往右歪 s */
const upright = (a: number, b: number, h: number, s: number, i: number) =>
  stoneFace(
    [
      [a + 0.4, 36.4],
      [a + s * 0.86 + 0.2, 36.4 - h * 0.86],
      [a + s + 2.2, 36.4 - h],
      [b + s - 2.4, 36.4 - h * (0.97 - R(i + 8) * 0.06)],
      [b + s * 0.8 - 0.4, 36.4 - h * 0.8],
      [b - 0.4, 36.4],
    ],
    mix(grey(i * 3 + 2), "#c3b094", 0.4),
    i + 40,
    2.2,
  );
/** 一块大石板盖在墙头，两头探出来：上面看得见顶面，正面磨出两块亮的，底下压出一道影子 */
const lid = (a: number, b: number, y: number, i: number) => {
  const w = b - a,
    c = mix("#c3b7a4", K.stone, R(i + 3) * 0.5);
  return (
    B(a + 2, y + 13, w - 4, 3.6, 1, "#4f4b52", 0.5) +
    P(
      rounded(
        [
          [a, y + 4],
          [b, y + 4],
          [b + 0.6, y + 11],
          [b - 1.4, y + 14.4],
          [a + 1, y + 14.4],
          [a - 0.4, y + 9],
        ],
        2,
      ),
      mix(c, "#4f4b52", 0.4),
    ) +
    P(
      rounded(
        [
          [a + 0.2, y + 4],
          [b - 0.6, y + 4],
          [b, y + 10.6],
          [b - 2, y + 13],
          [a + 1.2, y + 13],
          [a, y + 9],
        ],
        1.8,
      ),
      c,
    ) +
    P(
      rounded(
        [
          [a + 1, y + 5],
          [a + w * 0.4, y + 5],
          [a + w * 0.3, y + 12.6],
          [a + 2, y + 12.6],
        ],
        1.4,
      ),
      mix(c, "#f4eee0", 0.3),
    ) +
    P(
      rounded(
        [
          [a + w * 0.7, y + 5],
          [b - 1, y + 5],
          [b - 0.4, y + 10.6],
          [b - 2.4, y + 12.8],
          [a + w * 0.62, y + 12.8],
        ],
        1.4,
      ),
      mix(c, "#5a5560", 0.16),
    ) +
    P(
      rounded(
        [
          [a, y + 6],
          [a + 5, y - 0.4],
          [a + w * 0.5, y - 1.4],
          [b - 4.4, y - 0.8],
          [b - 0.2, y + 5.6],
          [a + w * 0.55, y + 6.4],
        ],
        2,
      ),
      mix(c, "#fbf5e8", 0.62),
    )
  );
};
export const capPicks: Pick[] = [
  [
    /^压顶$/,
    {
      flat: sky(() => cope(lid(-22, 13.4, 22.6, 1) + lid(50.6, 88, 22.4, 9) + lid(11.6, 52.4, 21.4, 5)), 58),
      upright: sky(
        () =>
          cope(
            [
              [-5, 5, 17, 2],
              [5, 13, 20, 1.6],
              [13, 24, 16.5, 2.4],
              [24, 32, 21, 2],
              [32, 42, 18, 2.6],
              [42, 50, 20.5, 1.8],
              [50, 60, 17, 2.4],
              [60, 69, 20, 2],
            ]
              .map(([a, b, h, s], i) => upright(a, b, h, s, i))
              .join(""),
          ),
        58,
      ),
      /* 墙身直接到顶，最上面一层就是普通石头，高一块低一块 */
      none: sky(
        () =>
          cope(
            [
              [-8, 9, 10],
              [9, 24, 13.6],
              [24, 45, 9.4],
              [45, 59, 12.4],
              [59, 76, 9.6],
            ]
              .map(([a, b, h], i) => course(36.4, h, [a, b], 71 + i * 3))
              .join(""),
          ),
        58,
      ),
    },
    /stone-wall/,
  ],
];

export const walls: Rule[] = [
  [/^石块大小$/, full((t) => rubble(grow(11, 32, t), L(1.3, 2, t)))],
  [/^(砖块大小|砖多大)$/, full((t) => brickwork(grow(12.5, 40, t), L(1.2, 2.2, t)))],
  [/^竖板宽度$/, full((t) => planks(grow(7.6, 25, t)))],
  [/^横板宽度$/, full((t) => lapped(grow(7, 24, t)))],
  [/^圆木粗细$/, full((t) => logs(grow(4, 12, t)))],
  [/^木架粗细$/, full((t) => framed(L(2.6, 9, t)))],
  [/^木架疏密$/, full((t) => posts(grow(36, 11.5, t)))],
  [/^缝隙宽窄$/, full((t) => pointed(L(1.2, 7, t)))],
  [/^陈旧$/, full((t) => worn(t))],
  [/^草顶厚度$/, air((t) => P("M-2 60Q32 57 66 60V68H-2Z", C.soil) + thatched(L(6, 28, t)))],
];
