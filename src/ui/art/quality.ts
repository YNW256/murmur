/** “画质”那一页的小图，还有它在书脊上的分页图标。每张讲的都是“拉低了少什么” */
import {
  B,
  C,
  G,
  L,
  O,
  P,
  S,
  arc,
  ball,
  blade,
  arcPath,
  bush,
  clamp,
  clip,
  ease,
  f,
  flower,
  headPath,
  inside,
  land,
  leaf,
  many,
  melt,
  mix,
  shadow,
  spin,
  stem,
  sun,
  tuft,
  turnPath,
  verge,
  zoom,
  type Art,
} from "./kit";
import { SKIN } from "./hand";
import { lawn } from "./light-wind";

const fade = (s: string, a: number) => (a < 0.01 ? "" : a > 0.99 ? s : G(s, "translate(0 0)", a));
/** 影子的颜色，和光线那页一样 */
const SH = mix(C.shade, C.grassX, 0.55);

/* ---------- 一格一格的画法：同一样东西，格子大就糊，格子小就清楚 ---------- */
type Look = (x: number, y: number) => string | undefined;
/** 按格子采样：每格取占得最多的那个颜色，同色连成一片。(cx,cy) 正好落在一格的正中 */
const tiles = (size: number, look: Look, cx = 32, cy = 32) => {
  const rows = new Map<string, string>(),
    n = Math.ceil(40 / size),
    at = (i: number, j: number) => {
      const count = new Map<string, number>();
      for (let a = 0; a < 5; a++)
        for (let b = 0; b < 5; b++) {
          const c = look(cx + (i + (a - 2) / 5) * size, cy + (j + (b - 2) / 5) * size) ?? "";
          count.set(c, (count.get(c) ?? 0) + 1);
        }
      return [...count].sort((x, y) => y[1] - x[1])[0][0];
    };
  for (let j = -n; j <= n; j++) {
    let from = -n,
      c = at(-n, j);
    for (let i = -n + 1; i <= n + 1; i++) {
      const next = i > n ? "end" : at(i, j);
      if (next === c) continue;
      /* 往外多盖一丝，格子之间不露缝 */
      if (c)
        rows.set(
          c,
          (rows.get(c) ?? "") +
            `M${f(cx + (from - 0.5) * size - 0.08)} ${f(cy + (j - 0.5) * size - 0.08)}h${f((i - from) * size + 0.16)}v${f(size + 0.16)}h${f(-(i - from) * size - 0.16)}Z`,
        );
      from = i;
      c = next;
    }
  }
  return [...rows].map(([c, d]) => P(d, c)).join("");
};
/** 一朵正面的花，问某一点是什么颜色。形状和 kit 的 flower 一样 */
const petalsAt =
  (cx: number, cy: number, r: number): Look =>
  (x, y) => {
    const dx = (x - cx) / r,
      dy = (y - cy) / r,
      d = Math.hypot(dx, dy);
    if (d < 0.27) return C.sun;
    for (let i = 0; i < 5; i++) {
      const a = ((-90 + i * 72) * Math.PI) / 180,
        u = dx * Math.cos(a) + dy * Math.sin(a),
        v = Math.abs(-dx * Math.sin(a) + dy * Math.cos(a)),
        w = (k: number) =>
          u < 0.78
            ? k * Math.sin((clamp((u - 0.05) / 0.73) * Math.PI) / 2)
            : k * Math.sqrt(Math.max(0, 1 - ((u - 0.78) / 0.23) ** 2));
      if (u > 0.1 && v < w(0.41)) return u < 0.86 && v < w(0.16) ? C.pinkL : C.pink;
    }
    return undefined;
  };
/** 花底下的茎和两片叶 */
const greensAt: Look = (x, y) => {
  if (Math.abs(x - 32) < 2.2 && y > 34) return C.grassD;
  for (const s of [-1, 1]) {
    const u = ((x - 32) * s * 0.88 - (y - 62) * 0.48) / 23,
      v = Math.abs((x - 32) * s * 0.48 + (y - 62) * 0.88) / 23;
    if (u > 0 && u < 1 && v < 0.62 * u ** 0.6 * (1 - u) ** 0.62) return s > 0 ? C.grass : C.grassD;
  }
  return undefined;
};
const FX = 32,
  FY = 27,
  FR = 24;
const bloomAt: Look = (x, y) => petalsAt(FX, FY, FR)(x, y) ?? greensAt(x, y);
/** 清清楚楚的那朵 */
const clear = () =>
  stem(FX, 66, 40, 0, 4.4) +
  leaf(FX, 63, 22, 7.6, -28, C.grass, C.grassD) +
  leaf(FX, 63, 22, 7.6, -152, C.grassD, C.grassX) +
  flower(FX, FY, FR);
/** 算一次就记着，拖滑块时不重算 */
const once = (make: () => string) => {
  let s: string | undefined;
  return () => (s ??= make());
};
const rough = once(() => tiles(6.4, bloomAt, FX, FY)),
  middling = once(() => tiles(3.5, bloomAt, FX, FY));

/* ---------- 由近到远：近的在左下、大，远的在右上、小 ---------- */
/** 简单的草叶：一个三角，一个颜色 */
const plain = (x: number, y: number, h: number, w: number, c: string) =>
  P(`M${f(x - w * 0.46)} ${f(y)}L${f(x)} ${f(y - h)}L${f(x + w * 0.46)} ${f(y)}Z`, c);
/** 一排草叶，[x, 根的高低, 叶长] */
const ROW = [
  [11, 64, 50],
  [27, 57, 37],
  [40, 51.5, 27.5],
  [50.5, 47, 20.5],
  [59, 43, 15.5],
];
/** 往远处慢慢升上去的地 */
const slopeLand = () =>
  P("M-2 60Q30 44 66 38V68H-2Z", C.grassL) + P("M-2 68Q34 56 66 47V68H-2Z", mix(C.grassL, C.grass, 0.6));
/** 走到第几个就换第几个，换得利落，不长时间半透明 */
const crisp = (n: number) => ease(n, 0.25, 0.75);
/** 简单的树：几个角的一块，一根方杆 */
const blocky = (x: number, y: number, s: number) => {
  const q = (list: [number, number][]) =>
    "M" + list.map(([a, b]) => `${f(x + a * s)} ${f(y + b * s)}`).join("L") + "Z";
  return (
    P(
      q([
        [-3, 0],
        [-3, -16],
        [3, -16],
        [3, 0],
      ]),
      C.trunk,
    ) +
    P(
      q([
        [-18, -18],
        [-14, -32],
        [-1, -39],
        [13, -33],
        [18, -19],
        [8, -11],
        [-9, -11],
      ]),
      C.grassD,
    ) +
    P(
      q([
        [-18, -18],
        [-14, -32],
        [-1, -39],
        [3, -25],
        [-9, -11],
      ]),
      C.grass,
    )
  );
};
/** 讲究的树：树冠是一团灌木，边上看得见一片片叶子 */
const detailed = (x: number, y: number, s: number) =>
  P(
    `M${f(x - 4.4 * s)} ${f(y)}Q${f(x - 2 * s)} ${f(y - 10 * s)} ${f(x - 2.6 * s)} ${f(y - 24 * s)}H${f(x + 2.6 * s)}Q${f(x + 2 * s)} ${f(y - 10 * s)} ${f(x + 4.8 * s)} ${f(y)}Z`,
    C.trunk,
  ) + bush(x, y - 19 * s, 20 * s);
/* ---------- 影子 ---------- */
/** 一片大叶子的影子，柄在左下角。只有一片，动起来看得清 */
const leafShade = () =>
  S("M7 60Q15 47 24 38", SH, 4) +
  G(
    P("M0 0C4.500-15 24-17.500 38 0C24 17.500 4.500 15 0 0Z", SH) + S("M4 0H27", "#5f9176", 2),
    "translate(22 40) rotate(-46)",
  );
/** 一棵树投在草地上的影子，lv 0–3 越来越清楚 */
const cast = (lv: number) => {
  const whole =
    S("M9 60Q22 46 31 32M24 42Q36 40 47 32M29 35Q28 24 22 17M31 32Q38 22 40 11", SH, 3.6) +
    [
      [22, 17, -150, 14],
      [22, 18, -80, 13],
      [27, 27, -168, 14],
      [31, 28, -40, 13],
      [40, 12, -110, 13],
      [39, 14, -30, 14],
      [36, 22, 0, 15],
      [47, 32, -40, 14],
      [47, 32, 22, 14],
      [38, 38, 70, 13],
      [22, 44, -165, 13],
      [29, 40, 88, 12],
    ]
      .map(([x, y, a, l]) =>
        G(
          P(
            `M0 0C${f(l * 0.12)} ${f(-l * 0.38)} ${f(l * 0.62)} ${f(-l * 0.44)} ${l} 0C${f(l * 0.62)} ${f(l * 0.44)} ${f(l * 0.12)} ${f(l * 0.38)} 0 0Z`,
            SH,
          ),
          `translate(${x} ${y}) rotate(${a})`,
        ),
      )
      .join("");
  if (lv > 2) return fade(whole, 0.88);
  /* 化开一点：还分得出叶子 */
  if (lv > 1) return melt(whole, SH, 1, 2.2, 34, 28, 40, 0.88);
  const trunk = S("M10 59L25 41", SH, 6);
  /* 再糊：只剩几团 */
  if (lv > 0)
    return melt(
      trunk +
        [
          [29, 34, 11.5],
          [45, 32, 11],
          [36, 19, 11.5],
          [49, 19, 7.5],
          [21, 22, 8],
        ]
          .map(([x, y, r]) => O(x, y, r, SH))
          .join(""),
      SH,
      1,
      4.4,
      35,
      28,
      20,
      0.88,
    );
  return melt(O(35, 27, 19, SH, 17) + S("M13 56L25 41", SH, 9), SH, 1, 9, 34, 29, 18, 0.88);
};

/* ---------- 水边一棵树 ---------- */
const WATER = "#6fb3ba";
const bank = (above: string, below: string) =>
  inside(
    B(0, 0, 64, 35, 0, "#d3e9e5") +
      B(0, 33, 64, 32, 0, WATER) +
      below +
      S("M6 45H17M46 53H58M9 58H18", "#cfe9e8", 2.4, 0.75) +
      above +
      P("M-2 30.500Q30 28 66 30.500V35.500Q32 37 -2 35.500Z", C.grass),
  );
/** 倒过来的树，b 是化开多少 */
const under = (b: number, x = 32) => {
  const crown = O(x, 51, 11.5, "#4f8f72", 10.5),
    glow = O(x - 3, 53, 6, "#86b97e"),
    trunk = B(x - 2, 33, 4, 12, 1, "#8f7a62");
  return (
    fade(G(detailed(0, 0, 0.72), `translate(${x} 34) scale(1 -1)`, 0.82), 1 - ease(b, 0.05, 0.85)) +
    (b > 0.02
      ? fade(
          melt(trunk, "#8f7a62", b, 3.4, x, 38, 7, 0.8) +
            melt(crown, "#4f8f72", b, 6.5, x, 51, 11, 0.85) +
            melt(glow, "#86b97e", b, 3.6, x - 3, 53, 7, 0.7),
          ease(b, 0, 0.7),
        )
      : "")
  );
};

/* ---------- 夜里的墙灯 ---------- */
const sconce = (x: number, y: number, k: number) =>
  O(x, y + 1, 12.5, "#ffcf6a", 12, 0.2 * k) +
  O(x, y + 0.5, 8.4, "#ffd980", 8, 0.34 * k) +
  P(`M${x - 3.6} ${y - 4}H${x + 3.6}L${x + 2.7} ${y + 4.4}H${x - 2.7}Z`, mix("#5d6a92", "#ffe9a8", k)) +
  P(`M${x - 5} ${y - 3.6}L${x - 2} ${y - 7}H${x + 2}L${x + 5} ${y - 3.6}Z`, "#2f3a5e") +
  B(x - 3.6, y + 4, 7.2, 2.4, 1.1, "#2f3a5e");

/* ---------- 滚轮和触控 ---------- */
const HOT = C.sunD;
const mouse = (x: number, y: number, k = 1) =>
  G(
    B(-13, -19, 26, 41, 13, C.creamD) +
      B(-13, -21, 26, 41, 13, "#fffdf4") +
      S("M-11.500-3.500H11.500", C.creamD, 1.8) +
      S("M0-15V-8.500", HOT, 5.6),
    `translate(${x} ${y}) scale(${k})`,
  );
const pad = (x: number, y: number, k = 1) =>
  G(B(-23, -15, 46, 33, 7, C.creamD) + B(-23, -17, 46, 33, 7, "#fffdf4"), `translate(${x} ${y}) scale(${k})`);
/** 两根并着的手指，从下面伸上来 */
const pair = (x: number, y: number, k = 1) =>
  G(
    S("M5 4V44", mix(SKIN.c, SKIN.d, 0.45), 9.4) + S("M-5 0V44", SKIN.c, 9.8),
    `translate(${x} ${y}) rotate(-14) scale(${k})`,
  );
const upDown = (x: number, y: number, half: number, w = 3.6) =>
  P(headPath(x, y - half, -90, w) + headPath(x, y + half, 90, w), HOT) +
  S(`M${x} ${f(y - half + w * 2)}V${f(y + half - w * 2)}`, HOT, w);

/** 电池：外壳、极头、里面剩一格绿 */
const spark = (x: number, y: number, r: number) =>
  P(
    `M${x} ${y - r}Q${f(x + r * 0.2)} ${f(y - r * 0.2)} ${x + r} ${y}Q${f(x + r * 0.2)} ${f(y + r * 0.2)} ${x} ${y + r}Q${f(x - r * 0.2)} ${f(y + r * 0.2)} ${x - r} ${y}Q${f(x - r * 0.2)} ${f(y - r * 0.2)} ${x} ${y - r}Z`,
    C.cream,
  );
/** 放大镜里看一条斜边 */
const lens = (inner: string) =>
  S("M46 46L56 56", C.trunkD, 8) +
  O(28.5, 28.5, 25.5, C.trunk) +
  clip("M7 28.500a21.500 21.500 0 1 0 43 0a21.500 21.500 0 1 0-43 0Z", B(6, 6, 46, 46, 0, "#dff0ee") + inner);
/** 叶子的那条斜边：x 处绿色从多高开始 */
const slope = (x: number) => 45 - (x - 6) * 0.72;
const stairs = (size: number, half: boolean) => {
  let d = "M6 52",
    mid = "";
  for (let x = 6; x < 52; x += size) {
    const y = Math.round((slope(x + size / 2) - 6) / size) * size + 6;
    d += `V${f(y)}H${f(x + size)}`;
    /* 平滑过一点：每级台阶边上补一格半深的 */
    if (half) mid += `M${f(x)} ${f(y - size)}h${size}v${size}h${-size}Z`;
  }
  return (half ? P(mid, mix("#dff0ee", C.grass, 0.45)) : "") + P(d + "V52Z", C.grass);
};

export const art: Record<string, Art> = {
  /* 自动调节：两道箭头绕着花转，没开时箭头是淡的、停着 */
  "quality.auto": [
    "paper",
    (t) => {
      const c = mix("#d8cfae", C.sunD, ease(t)),
        ring = [0, 180]
          .map((a) => {
            const [line, head] = turnPath(32, 32, 24, a - 68, a + 34, 5);
            return S(line, c, 5) + P(head, c);
          })
          .join("");
      return spin(ring, L(-70, 0, ease(t))) + zoom(flower(32, 32, 15), L(0.92, 1.06, ease(t)));
    },
  ],
  "quality.sharp": [
    "sky",
    (t) => {
      const a = ease(t, 0.12, 0.42),
        b = ease(t, 0.62, 0.94);
      return inside(
        fade(rough(), 1 - ease(t, 0.3, 0.46)) +
          fade(middling(), a * (1 - ease(t, 0.84, 0.98))) +
          fade(clear(), b),
      );
    },
  ],
  /* 坡上远处的草：片数少的时候每片宽，多了就细密。眼前这几蓬不变 */
  "quality.grass": [
    "sky",
    (t) => {
      const line = (n0: number, y: number, h: number, cs: string[], seed: number) => {
        /* 位置是定死的，后来的插进空里，拖的时候不挪窝 */
        const slots = [6, 1, 11, 8, 3, 0, 12, 5, 9, 2, 7, 10, 4],
          n = L(n0, 13, t);
        return slots
          .map((s, i) => ({ s, i, g: clamp(n - i) }))
          .filter((q) => q.g > 0.02)
          .sort((a, b) => a.s - b.s)
          .map(({ s, g }) => {
            const x = 3.4 + s * 4.8 + (seed % 2) * 1.6;
            return blade(
              x,
              y - Math.sin((x / 64) * Math.PI) * 4,
              h * [1, 0.86, 1.1, 0.92, 1.05][(s + seed) % 5] * L(0.5, 1, g),
              L(9.6, 4.6, t) * g,
              [-2, 2, 3, -1, 2][(s * 3 + seed) % 5],
              cs[(s + seed) % cs.length],
            );
          })
          .join("");
      };
      return (
        P("M-2 35Q32 25 66 35V68H-2Z", mix("#8f9f5c", C.grassD, t * 0.7)) +
        line(4, 34, 14, [C.grassD, mix(C.grassD, C.grass, 0.4)], 0) +
        line(4, 45, 15, [C.grass, mix(C.grass, C.grassD, 0.5)], 1) +
        P("M-2 53Q30 47 66 53V68H-2Z", C.grass) +
        tuft(12, 66, 1.05) +
        tuft(33, 67, 0.9, 1.1) +
        tuft(53, 66, 1.05)
      );
    },
  ],
  "quality.blades": [
    "sky",
    (t) => {
      const at = 1 + t * 4;
      return (
        slopeLand() +
        ROW.map(([x, y, h], i) => {
          const fine = crisp(at - i);
          return (
            fade(plain(x, y, h, h * 0.32, C.grassX), 1 - fine) +
            fade(arc(x, y + 0.5, h, h * 0.27, -4, [16, 24, 10, 22, 14][i], i % 2 ? C.grass : C.grassD), fine)
          );
        })
          .reverse()
          .join("")
      );
    },
  ],
  /* 细打光的草有明有暗，斜斜一道影子落在叶子上；没有的只是一片平色 */
  "quality.close": [
    "sky",
    (t) => {
      const at = 5 * Math.pow(t, 0.74);
      return (
        sun(51, 13, 6.4, 3) +
        slopeLand() +
        ROW.map(([x, y, h], i) => {
          const fine = crisp(at - i),
            a1 = [16, 24, 10, 22, 14][i],
            [whole] = arcPath(x, y + 0.5, h, h * 0.31, -4, a1),
            w = h * 0.34;
          return (
            P(whole, "#7db364") +
            fade(
              arc(x, y + 0.5, h, h * 0.31, -4, a1, i % 2 ? mix(C.grassL, C.grass, 0.2) : C.grassL, C.grass) +
                clip(
                  whole,
                  P(
                    `M${f(x - w)} ${f(y - h * 0.24)}L${f(x + w)} ${f(y - h * 0.46)}V${f(y - h * 0.78)}L${f(x - w)} ${f(y - h * 0.56)}Z`,
                    "#1f5a4c",
                    0.62,
                  ),
                ),
              fine,
            )
          );
        })
          .reverse()
          .join("")
      );
    },
  ],
  "quality.things": [
    "sky",
    (t) => {
      const at = 1 + t * 2;
      return (
        slopeLand() +
        [
          [55, 42, 0.42],
          [40.5, 50, 0.6],
          [18, 62.5, 0.94],
        ]
          .map(([x, y, s], j) => {
            const fine = crisp(at - (2 - j));
            return (
              shadow(x + 1, y, 12 * s, 0.3, 3 * s) +
              fade(blocky(x, y, s), 1 - ease(fine, 0.4, 1)) +
              fade(detailed(x, y, s), ease(fine, 0, 0.7))
            );
          })
          .join("")
      );
    },
  ],
  /* 上半是墙、下半是木板：从两块平色，到看得见笔触和木纹 */
  "quality.grain": [
    "paper",
    (t) =>
      inside(
        B(0, 0, 64, 31, 0, "#f7e6c6") +
          many(7, (i) =>
            O(
              [10, 30, 52, 20, 42, 60, 4][i],
              [7, 11, 6, 21, 22, 19, 17][i],
              [8, 9, 8, 9, 8.6, 6, 6][i],
              i % 2 ? "#fffaea" : "#e6c793",
              2.7,
              ease(t, i * 0.09, 0.4 + i * 0.09),
              -12,
            ),
          ) +
          [31, 48.5]
            .map((y, j) => {
              const c = j ? "#b98357" : "#c9925f",
                d = mix(c, C.trunkD, 0.75);
              return (
                B(-2, y, 68, 18, 0, c) +
                B(-2, y, 68, 2.4, 0, "#e0b283") +
                B(-2, y + 15.4, 68, 2.6, 0, mix(c, C.trunkD, 0.8)) +
                fade(
                  (j
                    ? S(
                        `M-2 ${y + 6.5}H20Q30 ${y + 1.5} 40 ${y + 6.5}H66M-2 ${y + 12}H20Q30 ${y + 16} 40 ${y + 12}H66`,
                        d,
                        2.2,
                      )
                    : S(
                        `M-2 ${y + 6.5}H34Q44 ${y + 2} 54 ${y + 6.5}H66M-2 ${y + 12}H34Q44 ${y + 15.5} 54 ${y + 12}H66`,
                        d,
                        2.2,
                      )) + O(j ? 30 : 44, y + 9.2, 4.6, d, 2.5),
                  ease(t, 0.1 + j * 0.15, 0.75 + j * 0.2),
                )
              );
            })
            .join(""),
      ),
  ],
  /* 叶影：隔得少，几个影子挨着，像连着动；隔得多，就是分开的几个 */
  "quality.sway": [
    "grass",
    (t) =>
      inside(
        lawn() +
          many(4, (i) => {
            const back = 3 - i,
              step = L(2.6, 20, t);
            return fade(
              spin(leafShade(), back * step - L(2, 21, t), 7, 62),
              back ? L([0, 0.34, 0.24, 0.16][back], [0, 0.46, 0.34, 0.24][back], t) : 0.88,
            );
          }),
      ),
  ],
  "quality.mirror": ["sky", (t) => bank(detailed(32, 33, 0.72), under(1 - t))],
  /* 风把树吹歪了，倒影慢半拍，还停在刚才 */
  "quality.ripple": [
    "sky",
    (t) => {
      const lean = 14,
        q = ease(t);
      /* 倒影是倒着的，和树反着转才对得上 */
      return bank(
        S("M13 25Q8 17 12 8", C.cream, 3.4) +
          S("M20 20Q17 14 19 8", C.cream, 3.4) +
          spin(detailed(32, 33, 0.72), lean, 32, 33),
        spin(under(0), L(-lean, lean, q), 32, 34),
      );
    },
  ],
  /* 斜斜一道银河，两层，一头冷一头暖；往上拉它浮出来，小星星也多起来 */
  "quality.stars": [
    "paper",
    (t) => {
      const river = ease(t, 0.15, 0.95);
      return inside(
        B(0, 0, 64, 64, 0, "#2b437c") +
          O(32, 74, 50, "#4a65a4", 34) +
          fade(
            P(
              "M-4 -4H20C28 6 27 14 37 20C49 27 47 38 57 44C62 48 66 50 68 52V68H50C46 60 36 60 32 50C28 40 18 42 13 31C9 22 0 20 -4 14Z",
              "#6f7fc8",
            ) +
              P(
                "M-2 -2H9C18 7 17 16 28 24C38 31 39 41 49 48C55 53 60 60 62 66C50 62 47 56 40 50C32 43 30 36 21 31C12 25 8 12 -2 6Z",
                "#a9a0e0",
              ) +
              P(
                "M12 9C20 14 20 20 28 26C33 30 34 36 38 41C29 38 27 31 20 26C14 21 12 15 12 9Z",
                "#f0cfdc",
                0.85,
              ),
            river,
          ) +
          many(L(4, 17, t), (i, _k, g) =>
            O(
              [50, 13, 47, 9, 24, 36, 17, 45, 30, 55, 7, 41, 24, 52, 34, 14, 58][i],
              [13, 45, 30, 26, 17, 36, 8, 53, 7, 57, 58, 9, 34, 38, 24, 20, 25][i],
              [2.7, 2.3, 2, 1.9, 1.6, 1.6, 1.4, 1.5, 1.7, 1.4, 1.6, 1.3, 1.2, 1.3, 1.1, 1.1, 1.3][i] * g,
              i % 5 === 1 ? "#ffe9cf" : "#f4f6ff",
            ),
          ),
      );
    },
  ],
  "quality.lamps": [
    "paper",
    (t) =>
      inside(
        B(0, 0, 64, 64, 0, "#47558a") +
          many(4, (r) =>
            many(4, (i) => B(-8 + i * 21 + (r % 2) * 10, 2.5 + r * 16, 18.5, 13, 2.5, "#4f5e95")),
          ) +
          [4, 0, 2, 3, 5, 1]
            .map((s, i) => ({ s, k: clamp(t * 6 - i) }))
            .map(({ s, k }) => sconce(12.5 + (s % 3) * 19.5, s < 3 ? 18.5 : 46, k))
            .join(""),
      ),
  ],
};

const canopy = (beams: boolean) =>
  inside(
    B(0, 0, 64, 64, 0, "#7fb089") +
      land(54, "#6a9f63", "#578c5b") +
      (beams
        ? many(3, (i) =>
            P(`M${17 + i * 15} -2H${26 + i * 15}L${f(13 + i * 17)} 62H${f(-3 + i * 17)}Z`, "#fffbe0", 0.62),
          )
        : "") +
      bush(12, 15, 19) +
      bush(45, 10, 20) +
      bush(66, 17, 15) +
      verge(6, 68, 20, 9.6, [C.grassD, mix(C.grassD, C.grass, 0.5)]),
  );
/** 滚过去的球，身后留着几个影子 */
const roll = (ghosts: [x: number, a: number][]) =>
  inside(B(0, 0, 64, 64, 0, C.skyD)) +
  land(47, C.grass, C.grassD, 1) +
  shadow(49, 51, 12, 0.4, 3) +
  ghosts.map(([x, a]) => O(x, 37.5, 12, C.cream, 12, a)).join("") +
  ball(49, 37.5, 12) +
  verge(6, 68, 14, 9, [C.grass, C.grassL], 3);

export const options: Record<string, Art> = {
  /* 同一朵花，四档：大格子、小格子、清楚、清楚到看得见花纹和露珠 */
  "quality.preset=smooth": ["sky", () => inside(middling())],
  "quality.preset=balanced": ["sky", () => inside(clear())],
  "quality.preset=fine": [
    "sky",
    () =>
      inside(
        tuft(10, 67, 1.1) +
          tuft(54, 67, 1.1) +
          stem(FX, 66, 40, 0, 4.4) +
          leaf(FX, 63, 22, 7.6, -28, C.grass, C.grassD) +
          leaf(FX, 63, 22, 7.6, -152, C.grassD, C.grassX) +
          flower(FX, FY, FR, { turn: 36, c: C.pinkD, l: "#ea95a9" }) +
          flower(FX, FY, FR) +
          O(20, 17.5, 3.2, "#e8f7f8") +
          O(19.2, 16.6, 1.7, "#ffffff") +
          O(46, 38, 2.6, "#e8f7f8") +
          O(45.4, 37.3, 1.4, "#ffffff"),
      ) +
      spark(55, 10, 7) +
      spark(8, 40, 4.5),
  ],
  "quality.smooth=0": ["paper", () => lens(stairs(7.6, false))],
  "quality.smooth=2": ["paper", () => lens(stairs(4.6, true))],
  "quality.smooth=4": ["paper", () => lens(P(`M6 ${slope(6)}L52 ${f(slope(52))}V52H6Z`, C.grass))],
  "quality.fps=30": [
    "sky",
    () =>
      roll([
        [0, 0.45],
        [24.5, 0.7],
      ]),
  ],
  "quality.fps=60": [
    "sky",
    () =>
      roll([
        [1, 0.3],
        [10.5, 0.36],
        [20, 0.42],
        [29.5, 0.48],
        [39, 0.54],
      ]),
  ],
  "quality.fps=0": [
    "sky",
    () =>
      inside(B(0, 0, 64, 64, 0, C.skyD)) +
      land(47, C.grass, C.grassD, 1) +
      shadow(49, 51, 12, 0.4, 3) +
      P("M-2 25.500H49V49.500H-2Z", C.cream, 0.5) +
      P("M22 25.500H49V49.500H22A12 12 0 0 1 22 25.500Z", C.cream, 0.6) +
      ball(49, 37.5, 12) +
      verge(6, 68, 14, 9, [C.grass, C.grassL], 3),
  ],
  "quality.shadow=1024": ["grass", () => inside(lawn() + cast(0))],
  "quality.shadow=1536": ["grass", () => inside(lawn() + cast(1))],
  "quality.shadow=2048": ["grass", () => inside(lawn() + cast(2))],
  "quality.shadow=3072": ["grass", () => inside(lawn() + cast(3))],
  "quality.glow=false": ["sky", () => canopy(false)],
  "quality.glow=true": ["sky", () => canopy(true)],
  "quality.wheel=auto": [
    "sky",
    () =>
      pad(19.5, 23, 0.66) +
      mouse(49, 33, 0.9) +
      (([line, head]) => S(line, HOT, 4) + P(head, HOT))(turnPath(19.5, 50, 8, 0, 270, 4)),
  ],
  "quality.wheel=pad": ["sky", () => inside(pad(25, 27, 0.94) + pair(23, 25, 1) + upDown(55.5, 27, 16))],
  "quality.wheel=mouse": ["sky", () => mouse(25, 33, 1.22) + upDown(53, 32, 18, 4)],
};

/* 四档和目标帧率：图和原来的档位、帧率上限是同一套，自动那张是绕着花转的两道箭头 */
for (const id of ["smooth", "balanced", "fine"])
  options[`quality.mode=${id}`] = options[`quality.preset=${id}`];
options["quality.mode=auto"] = [art["quality.auto"][0], () => art["quality.auto"][1](1, 1)];
/** 浮窗里那条起伏的曲线 */
const pulse = (x: number, y: number, w: number, h: number, c: string, s = 3.2) =>
  S(
    `M${f(x)} ${f(y)}q${f(w * 0.12)} ${f(-h)} ${f(w * 0.25)} 0t${f(w * 0.25)} ${f(-h * 0.2)}t${f(w * 0.25)} ${f(h * 0.3)}t${f(w * 0.25)} ${f(-h * 0.2)}`,
    c,
    s,
  );
/* 性能面板的开关。关着：只剩一颗淡淡的胶囊 */
Object.assign(art, {
  "quality.gauge": [
    "sky",
    (t) =>
      land(56, C.grass, C.grassD, 3) +
      B(7, 19, 50, 24, 12, "#ffffff", 0.4 + 0.6 * t) +
      fade(O(19, 31, 5, C.sun) + pulse(28, 31.5, 22, 9, C.grassD, 3.4), t),
  ],
} satisfies Record<string, Art>);
Object.assign(options, {
  /* 帧率：高处一条，中间陷下去一下；延迟：低处一条，中间冒起来一下 */
  "quality.curve=fps": [
    "sky",
    () =>
      B(8, 13, 48, 38, 10, "#ffffff") +
      S("M15 24H26C30 24 30 41 33.500 41S37 24 41 24H49", C.grass, 4.2) +
      O(49, 24, 4, C.grassD),
  ],
  "quality.curve=ms": [
    "sky",
    () =>
      B(8, 13, 48, 38, 10, "#ffffff") +
      S("M15 41H26C30 41 30 22 33.500 22S37 41 41 41H49", C.pink, 4.2) +
      O(49, 41, 4, C.pinkD),
  ],
} satisfies Record<string, Art>);

/* ---------- 书脊上的分页图标：48 格 ---------- */
