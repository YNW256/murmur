import * as T from "three";
import { dice, lump, place, Solid, type V3 } from "../../engine/kit/clay";
import type { Cut } from "../../engine/kit/stone";
import { plank } from "../../engine/kit/limb";
import {
  num,
  str,
  type Asset,
  type Block,
  type Foot,
  type Put,
  type Values,
} from "../../engine/things/types";
import { board, nick } from "./hew";
import { BARE } from "./edging";
import { pillarsAt, postsAlong } from "./posts";
import { climbOf, flakes, garlands, paintKnob, paintOf, RARE, tones, windBar, woodPair } from "./dress";
import { luckOf, within } from "./run";
import { vineKnobs } from "./wall-kit";
import { beam, turned } from "./wood";

const W = 0.088,
  D = 0.028,
  TALL = 0.54,
  LONG = 0.6,
  SLATS = 8,
  BARS = 5;
const raw = (v: Values) => tones(str(v, "wood"), str(v, "light")),
  /** 刷了漆就是漆的颜色 */ wood = (v: Values) => paintOf(v) ?? raw(v);
type Tip = "point" | "round" | "ear" | "flat" | "slant";
/** 木条的头：几刀切出来 */
const tipOf = (kind: Tip, half: V3, sharp: number, seed: number): Cut[] => {
  const [w, h] = half,
    r = dice(seed + 40),
    /* 一刀：朝 (x, y)，从正中往上数 d 米 */
    cut = (x: number, y: number, at: [number, number]) => {
      const n = new T.Vector3(x, y, 0).normalize();
      return { n, d: n.x * at[0] + n.y * at[1] };
    };
  if (kind === "round")
    return [-0.98, -0.5, 0, 0.5, 0.98].map((a) =>
      cut(Math.sin(a * 1.25), Math.cos(a * 1.25), [Math.sin(a * 1.25) * w, h - w + Math.cos(a * 1.25) * w]),
    );
  if (kind === "ear") return [1, -1].map((q) => cut(q, 1, [q * w * 0.52, h]));
  if (kind === "flat") return [cut(r.of(-0.03, 0.03), 1, [0, h - 0.002])];
  if (kind === "slant") return [cut((seed % 2 ? 1 : -1) * 0.62, 1, [0, h - w * 0.62])];
  /* 两刀切出尖头，左右差一点 */
  return [1, -1].map((q) => {
    const n = new T.Vector3(q * sharp, w * r.of(0.88, 1.12), 0).normalize();
    return { n, d: n.y * h };
  });
};
/** 木条：从土里开始算高 */
const slat = (v: Values, half: V3, sharp: number, seed: number, detail: 0 | 1 | 2, kind: Tip = "point") => {
  const l = lump();
  board(
    {
      half,
      planes: [
        ...tipOf(kind, half, sharp, seed),
        /* 方柱四面都削，成一个小尖顶 */
        ...(half[0] > half[2] * 1.6 || kind !== "point"
          ? []
          : [1, -1].map((q) => {
              const n = new T.Vector3(0, half[2], q * sharp).normalize();
              return { n, d: n.y * half[1] };
            })),
      ],
      knocks: [2, 1, 0][detail],
      depth: 0.006,
      weigh: nick,
      seed,
    },
    wood(v),
    { bevel: detail === 2 ? 0 : 0.0042, foot: 0.4 },
    l.solid,
  );
  /* 旧了的漆：掉几片 */
  if (paintOf(v) && detail < 2)
    flakes(l.solid, half, {
      colours: raw(v),
      over: wood(v),
      many: Math.round(num(v, "old") * (seed % 3) * 1.6),
      seed,
    });
  return l;
};
/** 尖头栅栏：一片片尖头木条，背后两道横档；拐角立一根方柱 */
export const pickets: Asset = {
  id: "picket-fence",
  name: "尖头栅栏",
  group: "fence",
  place: "line",
  span: 0.2,
  styles: [
    {
      name: "白漆花园",
      values: { paint: "white", post: "ball", uneven: 0.05, loose: 0.1, wave: 0.7, gap: 0.045 },
    },
    {
      name: "圆头蓝漆",
      values: { paint: "blue", tip: "round", wide: 1.25, gap: 0.03, wave: 0, uneven: 0.1 },
    },
    {
      name: "旧栅栏",
      values: { old: 0.9, loose: 0.7, uneven: 0.7, wood: "#a79d8f", light: "#cbc2b3", climb: 0.5 },
    },
  ],
  knobs: [
    {
      t: "num",
      key: "tall",
      name: "多高",
      min: 0.28,
      max: 0.95,
      step: 0.01,
      at: TALL,
      u: "米",
      d: 2,
      roam: [0.4, 0.68],
    },
    {
      t: "sel",
      key: "tip",
      name: "木条头",
      at: "point",
      options: [
        ["point", "尖"],
        ["round", "圆"],
        ["ear", "切两角"],
        ["slant", "斜"],
        ["flat", "平"],
      ],
      roam: ["point", "point", "flat", "round", "point", "slant", "ear", "round"],
    },
    {
      t: "num",
      key: "wide",
      name: "木条多宽",
      min: 0.6,
      max: 1.7,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.68, 1.45],
    },
    {
      t: "num",
      key: "gap",
      name: "隔多远",
      min: 0.01,
      max: 0.16,
      step: 0.005,
      at: 0.05,
      u: "厘米",
      k: 100,
      d: 1,
      roam: [0.015, 0.09],
    },
    {
      t: "num",
      key: "sharp",
      name: "多尖",
      min: 0.01,
      max: 0.12,
      step: 0.005,
      at: 0.05,
      u: "厘米",
      k: 100,
      d: 1,
      roam: [0.025, 0.085],
      needs: { key: "tip", is: ["point"] },
    },
    {
      t: "sel",
      key: "post",
      name: "立柱",
      at: "none",
      options: [
        ["none", "拐角才有"],
        ["cap", "带小帽"],
        ["ball", "顶个圆球"],
      ],
      roam: ["cap", "none", "ball", "none"],
    },
    { t: "num", key: "wave", name: "一起一伏", min: 0, max: 1, step: 0.05, at: 0.5, d: 2, roam: [-0.3, 1] },
    { t: "num", key: "uneven", name: "高低不齐", min: 0, max: 1, step: 0.05, at: 0.35, d: 2, roam: [0, 0.8] },
    { t: "num", key: "loose", name: "歪多少", min: 0, max: 1, step: 0.05, at: 0.35, d: 2, roam: [0.05, 0.8] },
    { t: "num", key: "old", name: "陈旧", min: 0, max: 1, step: 0.05, at: 0, d: 2, roam: [-0.4, 1] },
    paintKnob(["none", "none", "none", "white", "white", "blue", "green", "pink"]),
    ...vineKnobs(0, 0.5, RARE),
    ...woodPair("light", "朝上的面"),
  ],
  sown: { tall: 0.85, wide: 0.13 },
  staging: { as: ["fence"], mood: ["village", "garden", "farm", "town", "coast"], wide: 0.12 },
  pieces: (v) => {
    const tag = ["wood", "light", "sharp", "paint"].map((k) => v[k]).join("|"),
      worn = str(v, "paint") === "none" ? 0 : num(v, "old"),
      tip = str(v, "tip") as Tip;
    return [
      ...Array.from({ length: SLATS }, (_, i) => ({
        key: `pickets|slat|${i}|${tip}|${worn}|${tag}`,
        make: (detail: 0 | 1 | 2) =>
          slat(v, [W / 2, TALL / 2 + 0.04, D / 2], num(v, "sharp"), i * 23 + 1, detail, tip),
      })),
      ...Array.from({ length: BARS }, (_, i) => ({
        key: `pickets|bar|${i}|${tag}`,
        make(detail: 0 | 1 | 2) {
          const l = lump();
          if (detail === 2) {
            l.solid.add(beam([LONG, 0.052, 0.026], i * 7 + 4, wood(v)));
            return l;
          }
          plank(
            { size: [LONG, 0.052, 0.026], bevel: 0.0045, wonky: 0.12, seed: i * 7 + 4, colours: wood(v) },
            l.solid,
          );
          return l;
        },
      })),
      {
        key: `pickets|post|${str(v, "post")}|${tag}`,
        make(detail) {
          const kind = str(v, "post"),
            /* 有帽子的，柱子到帽子底下为止 */
            half = TALL / 2 + 0.07,
            l = slat(
              v,
              [0.036, half - (kind === "none" ? 0 : 0.03), 0.036],
              0.03,
              77,
              detail,
              kind === "none" ? "point" : "flat",
            );
          if (kind === "none") return l;
          const own = lump(),
            c = wood(v),
            top = half - 0.06;
          own.solid.add(l.solid, place([0, -0.03, 0]));
          const cap = new Solid();
          board(
            { half: [0.05, 0.013, 0.05], knocks: detail === 0 ? 3 : 0, depth: 0.004, weigh: nick, seed: 5 },
            c,
            { bevel: detail === 2 ? 0 : 0.004, foot: 0 },
            cap,
          );
          own.solid.add(cap, place([0, top + 0.012, 0]));
          turned(
            {
              profile:
                kind === "ball"
                  ? [
                      [0.018, 0],
                      [0.018, 0.01],
                      [0.032, 0.02],
                      [0.041, 0.042],
                      [0.034, 0.066],
                      [0.016, 0.079],
                      [0, 0.082],
                    ]
                  : [
                      [0.043, 0],
                      [0.012, 0.03],
                      [0, 0.032],
                    ],
              around: kind === "ball" ? [11, 8, 6][detail] : 4,
              stuff: "wood",
              base: c.base,
              light: c.light,
              m: place([0, top + 0.024, 0], kind === "ball" ? 0 : Math.PI / 4),
            },
            own.solid,
          );
          return own;
        },
      },
      ...garlands(v),
    ];
  },
  lay(site, v, world) {
    const s = within(site.r / 0.2, 0.45, 1.7),
      w = W * num(v, "wide") * s,
      step = w + num(v, "gap") * s,
      tall = num(v, "tall") * s,
      loose = num(v, "loose"),
      { run, stands, bays } = postsAlong(site, world, {
        gap: step * 5.2,
        off: 0.009,
        least: site.over ? 0 : step * 5,
        apart: step * 1.4,
        tight: step * 0.98,
      }),
      puts: Put[] = [],
      feet: Foot[] = [],
      blocks: Block[] = [],
      /* 拐角、交叉的地方立方柱；直着走的两头就是木条自己 */
      used = stands.map((_, i) => bays.filter((b) => b.a === i || b.b === i)),
      dressed = str(v, "post") !== "none" && !site.over,
      post = stands.map((p, i) => p.key && (dressed || (used[i].length !== 1 && !smoothJoin(i)))),
      wave = (s: number) => Math.abs(Math.sin((s / (step * 5)) * Math.PI)) - 0.55,
      /** 架在水上的那一小段：木条吊在横档上，底下离开水面这么高 */
      hung = site.over ? Math.min(0.17 * s, tall * 0.36) : 0;
    function smoothJoin(i: number) {
      if (used[i].length !== 2) return false;
      const [a, b] = used[i].map(({ a, b }) => {
        const o = stands[a === i ? b : a],
          d = Math.hypot(o.x - stands[i].x, o.z - stands[i].z) || 1;
        return [(o.x - stands[i].x) / d, (o.z - stands[i].z) / d];
      });
      return a[0] * b[0] + a[1] * b[1] < -0.86;
    }
    /* 有立柱的：隔够了远才再立一根。弯的地方分得密，不能根根都立 */
    if (dressed)
      pillarsAt({ stands, bays }, step * 5.2, { start: v.joinStart, end: v.joinEnd }).forEach((up, i) => {
        post[i] = up;
      });
    const deep = D * s;
    stands.forEach((p, i) => {
      if (!post[i]) return;
      const h = tall * (dressed ? 1.2 : 1.12) + p.lift;
      puts.push({
        piece: SLATS + BARS,
        m: place([p.x, h / 2 - 0.05, p.z], p.yaw, [s, (h + 0.1) / (TALL + 0.14), s]),
        tint: luckOf(site.seed + 13, i).of(0.93, 1.02),
      });
      feet.push({
        x: p.x,
        z: p.z,
        rx: 0.04 * s,
        rz: 0.04 * s,
        yaw: p.yaw,
        ...BARE,
        dark: 0.5,
      });
      blocks.push({ t: "post", x: p.x, z: p.z, r: 0.045 * s, top: h });
    });
    const climb = site.over ? 0 : climbOf(v),
      old = site.over ? 0 : num(v, "old"),
      VINES = SLATS + BARS + 1;
    for (const [nth, { a, b, s0, s1 }] of bays.entries()) {
      const r = luckOf(site.seed + 47, nth),
        [A, B] = [stands[a], stands[b]],
        dx = B.x - A.x,
        dz = B.z - A.z,
        flat = Math.hypot(dx, dz),
        tx = dx / flat,
        tz = dz / flat,
        yaw = -Math.atan2(tz, tx),
        /* 横档贴在木条背后 */
        back = (deep + 0.024 * s) / 2,
        ya = world.height(A.x, A.z) + A.lift,
        yb = world.height(B.x, B.z) + B.lift,
        /* 有方柱的一头让出方柱；没人接着的一头，木条正好盖住横档的头 */
        open = num(v, "gap") * s,
        trim = [a, b].map((i) =>
          post[i] ? 0.036 * s + open * 0.7 : used[i].length === 1 ? -open / 2 - 0.008 * s : 0,
        ),
        room = flat - trim[0] - trim[1],
        n = Math.max(1, Math.round((room + (post[a] || post[b] ? num(v, "gap") * s : 0)) / step)),
        x = (A.x + B.x) / 2,
        z = (A.z + B.z) / 2;
      for (const f of [0.46, 0.76]) {
        const y0 = ya + f * tall,
          y1 = yb + f * tall;
        puts.push({
          piece: SLATS + Math.floor(r() * BARS),
          m: place(
            [x + tz * back, (y0 + y1) / 2 - world.height(x, z) + (r() - 0.5) * 0.006, z - tx * back],
            yaw,
            [(Math.hypot(flat, y1 - y0) + 0.012 * s) / LONG, s, s],
            0,
            Math.atan2(y1 - y0, flat),
          ),
          tint: r.of(0.88, 0.97),
        });
      }
      /* 藤贴着木条的正面，沿着上面那道横档走 */
      puts.push(
        ...windBar(VINES, {
          ...{ seed: site.seed, i: nth, amount: climb, ground: world.height, k: 1.3 * s },
          a: [A.x - tz * back * 0.7, ya + 0.72 * tall, A.z + tx * back * 0.7],
          b: [B.x - tz * back * 0.7, yb + 0.72 * tall, B.z + tx * back * 0.7],
        }),
      );
      /* 补过的地方：斜着钉上去的一块旧板 */
      const fix = luckOf(site.seed + 53, nth);
      if (fix() < old * 0.6 && flat > step * 3) {
        const long = flat * fix.of(0.55, 0.8),
          up = fix.of(0.5, 0.66) * tall,
          t = fix.of(0.42, 0.58),
          px = A.x + dx * t,
          pz = A.z + dz * t;
        puts.push({
          piece: SLATS + Math.floor(fix() * BARS),
          m: place(
            [
              px - tz * (deep * 0.5 + 0.017 * s),
              ya + (yb - ya) * t + up - world.height(px, pz),
              pz + tx * (deep * 0.5 + 0.017 * s),
            ],
            yaw,
            [long / LONG, 1.35 * s, 0.9 * s],
            0,
            (fix() < 0.5 ? 1 : -1) * fix.of(0.24, 0.5),
          ),
          tint: fix() < 0.5 ? [1.08, 1.03, 0.94] : [0.8, 0.78, 0.78],
        });
      }
      for (let i = 0; i < n; i++) {
        const d = trim[0] + (room * (i + 0.5)) / n,
          px = A.x + tx * d,
          pz = A.z + tz * d,
          far = s0 + ((s1 - s0) * d) / flat,
          level = ya + ((yb - ya) * d) / flat,
          ground = world.height(px, pz),
          h =
            tall * (1 + 0.34 * num(v, "wave") * wave(far) + (r() - 0.5) * 0.2 * num(v, "uneven")) +
            level -
            ground,
          tint = r.of(0.92, 1.08),
          turn = r() < 0.5 ? Math.PI : 0,
          /* 旧栅栏：缺一根、断一截、歪一根 */
          bad = luckOf(site.seed + 59, nth, i),
          fate = bad();
        if (fate < old * 0.1 && i && i < n - 1) {
          for (let k = 0; k < 4; k++) r();
          continue;
        }
        const cutOff = fate < old * 0.2 ? bad.of(0.52, 0.74) : 1,
          slump = fate > 1 - old * 0.16 ? bad.of(0.16, 0.3) * (bad() < 0.5 ? 1 : -1) : 0;
        puts.push({
          piece: Math.floor(r() * SLATS),
          m: place(
            [
              px + tx * slump * h * 0.42,
              hung ? (h + hung) / 2 : (h * cutOff) / 2 - 0.04 - Math.abs(slump) * 0.06,
              pz + tz * slump * h * 0.42,
            ],
            yaw + turn + (r() - 0.5) * 0.1 * loose,
            [
              Math.min(w / W, (room / n / W) * 0.98) * r.of(0.94, 1.05),
              (hung ? h - hung : h * cutOff + 0.08) / (TALL + 0.08),
              s,
            ],
            (r() - 0.5) * 0.05 * loose,
            (r() - 0.5) * 0.09 * loose - slump * (turn ? -1 : 1),
          ),
          tint: [tint * r.of(0.99, 1.03), tint, tint * r.of(0.96, 1.01)],
        });
        if (hung) continue;
        feet.push({ x: px, z: pz, rx: w * 0.55, rz: 0.04 * s, yaw, ...BARE, dark: 0.45 });
        blocks.push({ t: "post", x: px, z: pz, r: w * 0.55, top: h });
      }
    }
    return { puts, feet, blocks, skirt: { posts: run.nodes } };
  },
};

export default pickets;
