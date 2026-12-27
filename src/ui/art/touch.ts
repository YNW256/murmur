import {
  C,
  L,
  R,
  B,
  G,
  O,
  P,
  S,
  arrow,
  ball,
  arc,
  tuft,
  verge,
  blade,
  clamp,
  clip,
  dash,
  ease,
  f,
  flower,
  inside,
  land,
  leaf,
  many,
  mix,
  shadow,
  spin,
  stem,
  zoom,
  type Art,
} from "./kit";
import { handAt, type Pose } from "./hand";

/** 一只往下伸的手，碰到草的那一点在 (x,y)。默认手掌放平往下按；pet 是松着手轻轻抚 */
export const hand = (x: number, y: number, s = 1, tilt = 0, pose: Pose = "press") =>
  handAt(pose, x, y, s * 0.82, tilt);
/** 一排草，被中间的东西往两边压。w 是压开的半宽，k 是压多低 */
const parted = (cx: number, w: number, k: number, y = 67, h = 34, n = 8) =>
  [0, 1]
    .map((back) =>
      many(n, (i, u) => {
        const x = L(0, 64, u) + (back ? 0 : 4) * (1 - u * 0.5),
          d = (x - cx) / Math.max(w, 0.01),
          near = Math.exp(-((d * 0.9) ** 4)) * k,
          side = d < 0 ? -1 : 1,
          q = h * (back ? 0.8 : 1) * [0.94, 1.12, 0.86, 1.05, 0.9, 1.14, 0.88, 1.02][(i + back * 3) % 8];
        /* 被压着的往外倒，倒得越低叶尖越往旁边去 */
        return arc(
          x,
          y + (back ? 2 : 0),
          q * (1 - near * 0.22),
          10.4,
          side * near * 42 + [-3, 2, 4, -2][i % 4],
          side * near * 82 + (1 - near) * [-14, 8, 18, -8, 12, -10, 16, 6][(i + back * 3) % 8],
          back ? (i % 3 ? C.grass : C.grassL) : i % 2 ? C.grassD : mix(C.grassD, C.grass, 0.5),
        );
      }),
    )
    .join("");
/** 俯看的一片草：每片都朝 dir 倒，lay 越大倒得越平 */
const nap = (x0: number, x1: number, dir: number, lay: number, c: string, d: string, seed = 0) =>
  many(34, (i) => {
    const x = L(x0, x1, (i * 0.618) % 1),
      y = L(-2, 66, i / 33) + R(i + seed) * 3,
      l = L(4, 11, lay);
    return G(
      blade(0, 0, l + 7, 6, 2, i % 2 ? c : d, 0.12),
      `translate(${f(x)} ${f(y)}) rotate(${f(dir + 90)})`,
    );
  });
const clock = (x: number, y: number, r: number, t: number) => {
  const a = Math.max(0.02, Math.min(0.9999, t)) * Math.PI * 2;
  return (
    O(x, y, r, C.creamD) +
    O(x, y, r - 2.2, C.cream) +
    P(
      `M${x} ${y}V${f(y - r + 4)}A${f(r - 4)} ${f(r - 4)} 0 ${a > Math.PI ? 1 : 0} 1 ${f(x + Math.sin(a) * (r - 4))} ${f(y - Math.cos(a) * (r - 4))}Z`,
      C.sun,
    ) +
    S(
      `M${x} ${y}V${f(y - r + 5)}M${x} ${y}L${f(x + Math.sin(a) * (r - 5.5))} ${f(y - Math.cos(a) * (r - 5.5))}`,
      C.trunkD,
      2.3,
    )
  );
};
const wave = (x0: number, x1: number, y: number, amp: (k: number) => number, n: number) => {
  let d = "";
  for (let i = 0; i <= 60; i++) {
    const k = i / 60;
    d += `${i ? "L" : "M"}${f(L(x0, x1, k))} ${f(y - Math.sin(k * Math.PI * 2 * n) * amp(k))}`;
  }
  return S(d, C.cream, 4);
};

export const art: Record<string, Art> = {
  "touch.hand": [
    "sky",
    (t) => parted(27, 15, ease(t), 66, 32) + hand(22, L(33, 47, ease(t)), 0.96, L(-10, -22, ease(t)), "pet"),
  ],
  "touch.size": [
    "sky",
    (t) => parted(32, L(8, 27, t), 0.95) + hand(L(32, 29, t), L(54, 52, t), L(0.48, 1.36, t)),
  ],
  "touch.force": ["sky", (t) => parted(31, 18, L(0.12, 1.12, t)) + hand(30, L(35, 57, t), 0.92)],
  "touch.recover": [
    "sky",
    (t) =>
      land(56) +
      many(5, (i, k) =>
        arc(
          15 + k * 16,
          60,
          [31, 38, 34, 27, 22][i],
          8.6,
          L([-6, -2, 3, 6, 9][i], 26, t),
          L([-24, 6, 16, 34, 48][i], 96, t),
          [C.grassX, C.grassD, C.grass, C.grassD, C.grassL][i],
        ),
      ) +
      clock(L(46, 47, t), 18, 13, t),
  ],
  "touch.memory": [
    "sky",
    (t) => {
      const r = 19,
        depth = L(1.5, 25, t),
        dent = (x: number) => {
          const d = Math.abs(x - 32) / (r * 0.98);
          return d >= 1 ? 0 : Math.sqrt(1 - d * d) * depth;
        };
      return (
        `<circle cx="32" cy="${f(33 - r + depth * 0.98 - 0.5)}" r="${r}" fill="${C.cream}" fill-opacity=".5" stroke="${C.cream}" stroke-width="2.600" stroke-dasharray="5 4.600" stroke-linecap="round"/>` +
        [0, 1]
          .map((back) =>
            many(9, (i, u) => {
              const x = L(0, 64, u) + (back ? 0 : 3),
                q = Math.max(6, 34 - dent(x)) * (0.94 + R(i + back * 30) * 0.12),
                low = clamp(dent(x) / 25);
              return blade(
                x,
                67,
                q,
                9.8,
                (x < 32 ? -1 : 1) * low * 7 + [-3, 2, 3, -2][i % 4] * (1 - low),
                back
                  ? mix(i % 3 ? C.grass : C.grassL, C.grassX, low * 0.35)
                  : i % 2
                    ? C.grassD
                    : mix(C.grassD, C.grass, 0.5),
              );
            }),
          )
          .join("")
      );
    },
  ],
  "touch.spring": [
    "sky",
    (t) =>
      land(57, C.grass, C.grassD) +
      G(blade(20, 60, 32, 7.5, -12, C.grassD), "", 0.35) +
      G(blade(20, 60, 32, 7.5, 13, C.grassD), "", 0.35) +
      blade(20, 61, 35, 8, 1.5, C.grass) +
      wave(8, 58, 15, () => 7.5, L(1, 5.5, t)) +
      S(`M37 45q5-3 9 0M39 37q6-4 12 0`, C.cream, 3.2, 0.9),
  ],
  "touch.wobble": [
    "grass",
    (t) =>
      many(6, (i, k) =>
        blade(
          L(4, 60, k),
          68,
          L(21, 16, k),
          9.6,
          10 * Math.cos(k * 14) * Math.exp(-k * L(7, 0.3, t)),
          i % 2 ? C.grassD : C.grass,
        ),
      ) + wave(6, 58, 25, (k) => 14 * Math.exp(-k * L(9, 0.25, t)), 3.5),
  ],
  "touch.spread": [
    "grass",
    (t) => {
      const n = L(1, 3.2, t);
      return inside(
        [
          [10, 17],
          [54, 21],
          [9, 58],
          [53, 60],
        ]
          .map(([x, y]) => tuft(x, y, 0.56, 1.1, [C.grass, C.grass, C.grass, C.grassL, C.grassL]))
          .join("") +
          many(
            n,
            (i, _, g) =>
              `<ellipse cx="32" cy="35" rx="${f(14 + i * 8.5)}" ry="${f(9.5 + i * 6.6)}" fill="none" stroke="${C.cream}" stroke-width="${f(4 - i * 0.7)}" stroke-dasharray="${f(9 - i)} 5" stroke-linecap="round" opacity="${f(g * (0.95 - i * 0.18))}"/>`,
          ) +
          shadow(35, 38, 9.5, 0.45, 5) +
          ball(32, 31, 9),
      );
    },
  ],
  "touch.sheen": [
    "grass",
    (t) =>
      inside(
        B(0, 0, 32, 64, 0, mix(C.grass, "#e6f08e", 0.9 * t)) +
          B(32, 0, 32, 64, 0, mix(C.grass, C.grassX, 0.85 * t)) +
          nap(2, 27, -62, 1, mix(C.grass, "#f4f7ab", t), mix(mix(C.grass, C.grassD, 0.25), C.grassL, t)) +
          nap(37, 62, 62, 1, mix(C.grass, "#2f6b55", t), mix(mix(C.grass, C.grassD, 0.25), C.grassD, t), 9),
      ),
  ],
  "touch.contact": [
    "sky",
    (t) =>
      land(46, C.grass, C.grassD, 2) +
      O(33, 54, 25, mix(C.grassX, "#1d3b30", 0.5), 7.5, t * 0.95) +
      ball(32, 33, 19) +
      clip("M13 33A19 19 0 0 0 51 33A19 19 0 0 0 13 33Z", O(33, 58, 27, C.shade, 17, t * 0.5)) +
      many(6, (i, k) => {
        const u = (k - 0.5) * 2;
        return blade(
          32 + u * 23,
          64 - u * u * 4,
          14 + R(i + 4) * 6,
          9.4,
          u * 8 + [-2, 2, 3, -2, 2, 3][i],
          mix(i % 2 ? C.grass : C.grassL, C.grassX, t * 0.5 * (1 - u * u)),
        );
      }),
  ],
  "touch.trail": [
    "soil",
    (t) =>
      inside(
        many(9, (i) =>
          O(
            6 + ((i * 0.618) % 1) * 54,
            7 + i * 6.4,
            5,
            i % 2 ? C.soilL : mix(C.soil, C.soilD, 0.5),
            2.3,
            1,
            -18,
          ),
        ) +
          S("M-6 52C12 60 18 40 28 36S40 30 45 26", mix("#f3d7ae", C.soilX, 0.62 * t), 20) +
          S("M-6 55C13 63 21 43 30 39S42 33 47 29", mix("#f3d7ae", C.soilX, 0.35 * t), 15) +
          shadow(47, 27, 13, 0.4, 7, C.soilX) +
          ball(44, 21, 12.5),
      ),
  ],
  /* 收起来的时候只留脚下一点影子，放出来就落进草里 */
  "scene.ball": [
    "sky",
    (t) =>
      parted(32, L(10, 17, t), 0.9 * t, 67, 25) +
      G(ball(32, 41, 17), `translate(0 ${f(L(-52, 0, t))})`) +
      many(5, (i, k) =>
        blade(
          L(13, 51, k),
          68,
          16 + R(i) * 6,
          9.4,
          (k - 0.5) * 10 + [-2, 2, 3, -2, 2][i],
          i % 2 ? C.grassL : C.grass,
        ),
      ),
  ],
  "touch.ballSize": [
    "sky",
    (t) => {
      const r = L(6.5, 24, t);
      return (
        parted(32, r * 1.05, 0.9, 67, 25) +
        ball(32, 58 - r, r) +
        many(5, (i, k) =>
          blade(
            L(32 - r, 32 + r, k),
            68,
            12 + R(i) * 6,
            9.4,
            (k - 0.5) * 10 + [-2, 2, 3, -2, 2][i],
            i % 2 ? C.grassL : C.grass,
          ),
        )
      );
    },
  ],
  "touch.glide": [
    "sky",
    (t) => {
      const x = L(15, 46, t);
      return (
        land(49, C.grass, C.grassD, 1) +
        many(L(0.4, 3, t), (i, _, g) =>
          dash(
            Math.max(2, x - 15 - L(6, 26, t) * (1 - i * 0.25)),
            27 + i * 8.5,
            L(5, 21, t) * (1 - i * 0.2) * g,
            3.6,
            C.cream,
            g,
          ),
        ) +
        shadow(x + 4, 51, 13, 0.4, 3.4) +
        spin(ball(x, 37, 13), t * 150, x, 37).replace(/#ffffff/g, C.creamD) +
        verge(6, 68, 15, 9.6, [C.grass, C.grassL], L(0, 6, t))
      );
    },
  ],
  "touch.flower": [
    "sky",
    (t) =>
      land(58, C.grass, C.grassD) +
      leaf(33, 60, 13, 4.6, -24) +
      leaf(33, 60, 13, 4.6, -156, C.grassD, C.grassX) +
      spin(
        stem(33, 60, 32, L(0, 2, t), 3.4) + flower(L(33, 35, t), 27, 12.5, { elev: 58 }),
        L(0, 40, t),
        33,
        60,
      ) +
      shadow(14, 60, 12, 0.35, 3) +
      ball(12, 47, 12.5),
  ],
};
void arrow;
void zoom;
/** 手移开以后：马上弹回（手抬起，草已经站直，还带着晃动线）／留下印子（手抬起，草还趴着） */
export const options: Record<string, Art> = {
  "touch.mode=live": [
    "sky",
    () =>
      parted(32, 15, 0, 66, 31) +
      hand(26, 30, 0.8, -8, "pet") +
      S("M7 34q-3.500-5 0-10M57 38q3.500-5 0-10", C.cream, 3.2),
  ],
  "touch.mode=trace": ["sky", () => parted(28, 17, 1.05, 66, 34) + hand(26, 30, 0.8, -8, "pet")],
};
/** 抚平草地：手掌抚过，后面的草都站直了 */
export const smoothArt = `<svg viewBox="0 0 64 64" aria-hidden="true">${many(7, (i, k) => blade(L(7, 53, k), 61, [28, 33, 27, 19, 16, 19, 15][i], 9.6, [-3, 2, 4, 11, 12, 13, 12][i], i % 2 ? C.grass : C.grassD))}${hand(34, 40, 0.92, -12, "pet")}</svg>`;
