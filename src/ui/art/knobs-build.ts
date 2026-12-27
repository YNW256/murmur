/** 房子自己的小图：墙多高、进深多深、塔顶、钟、草顶、花边…… */
import {
  land,
  B,
  C,
  G,
  L,
  O,
  P,
  R,
  S,
  bush,
  clip,
  f,
  flower,
  inside,
  kinds,
  leaf,
  many,
  mix,
  zoom,
} from "./kit";
import { canopy } from "./trees";
import * as p from "./parts";
import {
  air,
  H,
  bell,
  mute,
  night,
  dusk,
  on,
  paper,
  pg,
  posy,
  show,
  showStone,
  sky,
  stick,
  whole,
  type Parts,
  type Pick,
  type Pt,
  type Rule,
} from "./stage";

const { K } = p;
const path = (p: Pt[]) => `M${p.map(([x, y]) => `${f(x)} ${f(y)}`).join("L")}Z`;
const line = (p: Pt[]) => `M${p.map(([x, y]) => `${f(x)} ${f(y)}`).join("L")}`;
const add = (a: Pt, b: Pt): Pt => [a[0] + b[0], a[1] + b[1]];
/** 两样一前一后站着：给“混着”用。地面往后推一点，后面那样才不悬着 */
const pair = (a: string, b: string, s = 0.66) =>
  land(44) +
  G(a, `translate(${f(20 - 32 * s)} ${f(46 - 57 * s)}) scale(${s})`) +
  G(b, `translate(${f(43 - 32 * s)} ${f(60 - 57 * s)}) scale(${s})`);
/** 同样的三样并排，颜色从一样慢慢变成各是各的 */
const trio = (
  one: (c: string) => string,
  base: string,
  t: number,
  others: [string, string],
  s = 0.44,
  gap = 20,
) =>
  [others[0], base, others[1]]
    .map((c, i) =>
      G(one(mix(base, c, t)), `translate(${f(32 + (i - 1) * gap - 32 * s)} ${f(57 - 57 * s)}) scale(${s})`),
    )
    .join("");

/* ---------- 墙面、门窗 ---------- */
/** 一片石墙：底色上错着缝排几块深浅不同的 */
export const masonry = (
  d: string,
  x0: number,
  y0: number,
  w: number,
  h: number,
  bw = 9,
  bh = 6,
  base: string = K.stone,
) =>
  P(d, mix(base, K.stoneX, 0.45)) +
  clip(
    d,
    many(Math.ceil(h / bh), (j) =>
      many(Math.ceil(w / bw) + 1, (i) =>
        B(
          x0 + (i - (j % 2) * 0.5) * bw + 0.5,
          y0 + h - (j + 1) * bh + 0.5,
          bw - 1,
          bh - 1,
          1.3,
          mix(mix(base, K.stoneD, 0.4), mix(base, K.stoneL, 0.75), R(i * 5 + j * 11)),
        ),
      ),
    ),
  );
export const arch = (x: number, y: number, w: number, h: number) =>
  `M${f(x - w / 2)} ${f(y)}V${f(y - h + w / 2)}A${f(w / 2)} ${f(w / 2)} 0 0 1 ${f(x + w / 2)} ${f(y - h + w / 2)}V${f(y)}Z`;
/** 拱顶木门，底边中点在 (x, y) */
export const doorAt = (x: number, y: number, w: number, h: number, rim: string = K.stoneL) =>
  P(arch(x, y, w + 3.4, h + 1.8), rim) +
  P(arch(x, y, w, h), "#9a6238") +
  S(
    `M${f(x - w * 0.17)} ${f(y)}V${f(y - h + 1.6)}M${f(x + w * 0.17)} ${f(y)}V${f(y - h + 1.6)}`,
    "#7d4c2c",
    1,
  ) +
  O(x + w * 0.3, y - h * 0.42, 0.9, H.gold);
/** 亮着的窗。kind 0 方 1 圆 2 拱 */
export const windowAt = (x: number, y: number, s: number, kind = 0, lit: string = K.glow) =>
  G(
    (kind === 1
      ? O(0, 0, 5, K.wood) + O(0, 0, 3.6, lit)
      : kind === 2
        ? P(arch(0, 5.4, 9, 11.4), K.wood) + P(arch(0, 4, 6.2, 8.6), lit)
        : B(-4.8, -5.2, 9.6, 10.6, 1.6, K.wood) + B(-3.4, -3.8, 6.8, 7.8, 0.8, lit)) +
      S(kind === 1 ? "M0-3.600V3.600M-3.600 0H3.600" : "M0-4.500V4M-3.300 0H3.300", K.wood, 1.2),
    `translate(${f(x)} ${f(y)}) scale(${f(s)})`,
  );

/* ---------- 斜着看的小屋：正面多宽、往后多深、墙多高，都用它 ---------- */
type Skin = {
  wall: string;
  side: string;
  roof: string;
  deep: string;
  trim?: string;
  kind?: "plank" | "beam" | "glass" | "straw" | "open" | "hip" | "stall" | "red";
};
const SKIN: Record<string, Skin> = {
  hut: { wall: "#c08a5c", side: "#98663f", roof: K.tile, deep: K.tileD, kind: "plank" },
  cottage: { wall: K.wall, side: K.wallD, roof: K.tile, deep: K.tileD },
  barn: { wall: "#b9594a", side: "#97453a", roof: H.slate, deep: H.slateD, kind: "red" },
  coop: { wall: "#cf9a68", side: "#a87449", roof: K.tile, deep: K.tileD, kind: "plank" },
  greenhouse: {
    wall: "#bfe8e2",
    side: "#a3d8d4",
    roof: "#d3f0ea",
    deep: "#b4e0da",
    trim: "#fff8e6",
    kind: "glass",
  },
  chapel: { wall: K.wall, side: K.wallD, roof: K.tile, deep: K.tileD },
  "long-house": { wall: K.wall, side: K.wallD, roof: K.tile, deep: K.tileD, kind: "beam" },
  "thatched-cottage": { wall: K.wall, side: K.wallD, roof: H.straw, deep: H.strawD, kind: "straw" },
  "timbered-house": { wall: K.wall, side: K.wallD, roof: K.tile, deep: K.tileD, kind: "beam" },
  pavilion: { wall: K.wood, side: K.woodD, roof: K.tile, deep: K.tileD, kind: "open" },
  "tea-house": { wall: "#b0774a", side: "#8d5b38", roof: H.slate, deep: H.slateD, kind: "hip" },
  "market-stall": { wall: K.wood, side: K.woodD, roof: H.blue, deep: H.blueD, kind: "stall" },
  bakery: { wall: K.wall, side: K.wallD, roof: K.tile, deep: K.tileD },
  workshop: { wall: K.brick, side: K.brickD, roof: H.slate, deep: H.slateD },
  stable: { wall: "#c08a5c", side: "#98663f", roof: "#a98467", deep: "#83634c", kind: "plank" },
  "turret-house": { wall: K.wall, side: K.wallD, roof: K.tile, deep: K.tileD },
  watermill: { wall: K.wall, side: K.wallD, roof: K.tile, deep: K.tileD, kind: "beam" },
  "stilt-house": { wall: "#c08a5c", side: "#98663f", roof: H.straw, deep: H.strawD, kind: "straw" },
  station: { wall: K.wood, side: K.woodD, roof: K.tile, deep: K.tileD, kind: "open" },
  onsen: { wall: "#9a6d53", side: "#7a5442", roof: H.slate, deep: H.slateD, kind: "hip" },
  "octagon-pavilion": { wall: "#b0644f", side: "#8b4c3c", roof: H.slate, deep: H.slateD, kind: "open" },
};
export const nook = (id: string, o: { w?: number; d?: number; h?: number; rise?: number } = {}): Parts => {
  const { w = 27, d = 17, h = 17, rise = 1 } = o,
    s = SKIN[id],
    v: Pt = [d, -d * 0.46],
    x0 = 32 - (w + d) / 2,
    y = 58,
    e = y - h,
    rh = (s.kind === "straw" ? 17 : 15) * rise,
    A: Pt = [x0, y],
    A2: Pt = [x0, e],
    D: Pt = [x0 + w, y],
    D2: Pt = [x0 + w, e],
    top: Pt = [x0 + w / 2, e - rh],
    k = s.kind;
  /* 四面敞着的：四根柱子、一块台子、四坡顶 */
  if (k === "open" || k === "hip" || k === "stall") {
    const eL: Pt = [x0 - 3.5, e],
      eR: Pt = [x0 + w + 3.5, e],
      mid: Pt = [x0 + w / 2 + v[0] / 2, e + v[1] / 2 - 15 * rise],
      post = (q: Pt, c: string) => B(q[0] - 1.9, q[1] - h - 1, 3.8, h + 1, 1.2, c),
      a: Pt = [x0 + 2.4, y - 3],
      b: Pt = [x0 + w - 2.4, y - 3];
    if (k === "stall") {
      const f0: Pt = [x0 - 2, e - 2],
        f1: Pt = [x0 + w + 2, e - 2],
        u: Pt = [v[0], v[1] - 9],
        n = 5;
      return [
        ["back", post(add([a[0], y], v), K.woodD) + post(add([b[0], y], v), K.woodD)],
        [
          "side",
          pg([D, [D[0], y - 13], add([D[0], y - 13], v), add(D, v)], K.woodD, 1) +
            pg([[x0, y - 13], add([x0, y - 13], v), add([D[0], y - 13], v), [D[0], y - 13]], K.woodL, 1),
        ],
        [
          "front",
          B(x0, y - 13, w, 13, 1.2, K.wood) +
            S(`M${f(x0 + 1)} ${y - 8.6}h${f(w - 2)}M${f(x0 + 1)} ${y - 4.4}h${f(w - 2)}`, K.woodD, 1.1) +
            post([a[0], y], K.wood) +
            post([b[0], y], K.wood),
        ],
        [
          "roof",
          many(n, (i) => {
            const p0: Pt = [L(f0[0], f1[0], i / n), f0[1]],
              p1: Pt = [L(f0[0], f1[0], (i + 1) / n), f0[1]];
            return (
              pg([p0, p1, add(p1, u), add(p0, u)], i % 2 ? "#fffaf0" : H.blue, 0.3) +
              P(
                `M${f(p0[0])} ${f(p0[1])}H${f(p1[0])}V${f(p0[1] + 3)}Q${f((p0[0] + p1[0]) / 2)} ${f(p0[1] + 7)} ${f(p0[0])} ${f(p0[1] + 3)}Z`,
                i % 2 ? "#e6dcc6" : H.blueD,
              )
            );
          }) + pg([f1, add(f1, u), [f1[0] + u[0], f1[1] + v[1]]], "#dfe6ea", 0.3),
        ],
      ];
    }
    return [
      [
        "back",
        post(add(a, v), K.woodD) +
          post(add(b, v), K.woodD) +
          (k === "hip"
            ? pg([add([a[0], y], v), add([a[0], e], v), add([b[0], e], v), add([b[0], y], v)], "#7d5238", 1)
            : ""),
      ],
      [
        "floor",
        pg(
          [[x0 - 1, y - 3], [x0 + w + 1, y - 3], add([x0 + w + 1, y - 3], v), add([x0 - 1, y - 3], v)],
          K.woodL,
          1,
        ) + B(x0 - 1, y - 3, w + 2, 4, 1, K.wood),
      ],
      [
        "side",
        (k === "hip"
          ? pg([D, D2, add(D2, v), add(D, v)], s.side, 1) +
            pg(
              [
                [D[0] + d * 0.16, e + 4 - d * 0.07],
                [D[0] + d * 0.84, e + 4 - d * 0.39],
                [D[0] + d * 0.84, y - 7 - d * 0.39],
                [D[0] + d * 0.16, y - 7 - d * 0.07],
              ],
              "#f7e7bf",
              0.6,
            ) +
            S(
              line([
                [D[0] + d * 0.5, e + 3 - d * 0.23],
                [D[0] + d * 0.5, y - 7 - d * 0.23],
              ]),
              s.side,
              1.2,
            )
          : "") +
          pg(
            [
              [x0 + w + 1, y - 3],
              add([x0 + w + 1, y - 3], v),
              add([x0 + w + 1, y + 1], v),
              [x0 + w + 1, y + 1],
            ],
            K.woodD,
            1,
          ),
      ],
      [
        "front",
        post(a, K.wood) +
          post(b, K.wood) +
          (k === "hip"
            ? B(x0 + 4, e + 2, w * 0.36, h - 6, 0.8, "#f7e7bf") +
              S(
                `M${f(x0 + 4 + w * 0.18)} ${f(e + 2)}V${y - 4}M${f(x0 + 4)} ${f(e + 2 + (h - 6) / 2)}h${f(w * 0.36)}`,
                s.wall,
                1.1,
              ) +
              B(x0 + w - 4 - w * 0.36, e + 2, w * 0.36, h - 6, 0.8, "#f7e7bf") +
              S(
                `M${f(x0 + w - 4 - w * 0.18)} ${f(e + 2)}V${y - 4}M${f(x0 + w - 4 - w * 0.36)} ${f(e + 2 + (h - 6) / 2)}h${f(w * 0.36)}`,
                s.wall,
                1.1,
              )
            : ""),
      ],
      [
        "roof",
        pg([eR, add(eR, v), mid], s.deep, 2) +
          pg([eL, eR, mid], s.roof, 2) +
          [0.33, 0.66]
            .map((q) =>
              S(
                line([
                  [L(eL[0], mid[0], q), L(eL[1], mid[1], q)],
                  [L(eR[0], mid[0], q), L(eR[1], mid[1], q)],
                  [L(eR[0] + v[0], mid[0], q), L(eR[1] + v[1], mid[1], q)],
                ]),
                mix(s.deep, "#4a3a3a", 0.18),
                1.2,
              ),
            )
            .join("") +
          O(mid[0], mid[1] - 1.6, 2.6, k === "hip" ? H.slateL : K.woodL),
      ],
    ];
  }
  const eaveR: Pt = [x0 + w + 3, e + 2.6],
    eaveL: Pt = [x0 - 3, e + 2.6],
    peak: Pt = [top[0], top[1] - 2],
    thick = k === "straw" ? 7 : 3.4,
    rows = [0.3, 0.62],
    on1 = (q: number): [Pt, Pt] => {
      const a: Pt = [L(peak[0], eaveR[0], q), L(peak[1], eaveR[1], q)];
      return [a, add(a, v)];
    },
    wall = path([A, A2, top, D2, D]),
    trim = s.trim;
  return [
    [
      "side",
      /* 教堂：屋脊前头骑着一座小钟楼 */
      (id === "chapel"
        ? B(top[0] - 1, peak[1] - 3, 10, 14, 0.8, K.wall) +
          B(top[0] + 5.4, peak[1] - 3, 3.6, 14, 0.8, K.wallD) +
          cone(top[0] + 4, peak[1] - 2, 7.6, 11)
        : "") +
        pg([D, D2, add(D2, v), add(D, v)], s.side, 1) +
        (d > 9 && k !== "glass" ? windowSkew(x0 + w, e + h * 0.46, d, 0.5) : "") +
        (k === "plank" || k === "red"
          ? many(Math.max(1, Math.floor(d / 5)), (i, _k) => {
              const q = ((i + 1) * 5) / d;
              return q < 0.98
                ? S(
                    line([
                      [D[0] + d * q, y + v[1] * q],
                      [D[0] + d * q, e + v[1] * q + 1],
                    ]),
                    mix(s.side, "#4a3028", 0.3),
                    1,
                  )
                : "";
            })
          : "") +
        (k === "beam"
          ? S(line([[D[0] + 0.8, e + h * 0.5], add([D[0], e + h * 0.5], v)]), K.woodD, 1.8) +
            S(line([add(D, [v[0] - 1, v[1]]), add(D2, [v[0] - 1, v[1]])]), K.woodD, 1.8)
          : "") +
        (trim
          ? S(line([D, D2, add(D2, v), add(D, v), D]), trim, 2.2) +
            (d > 8 ? S(line([add(D, [v[0] / 2, v[1] / 2]), add(D2, [v[0] / 2, v[1] / 2])]), trim, 1.8) : "")
          : ""),
    ],
    [
      "front",
      P(wall, s.wall) +
        clip(
          wall,
          (k === "plank" || k === "red"
            ? many(Math.ceil(w / 5), (i) =>
                S(`M${f(x0 + i * 5 + 2.5)} ${f(e - rh)}V${y}`, mix(s.wall, "#5a3a28", 0.28), 1.1),
              )
            : "") +
            (k === "beam"
              ? S(
                  `M${f(x0 + 1)} ${f(e + h * 0.45)}H${f(x0 + w - 1)}M${f(x0 + 1)} ${f(e + 0.6)}H${f(x0 + w - 1)}M${f(x0 + 1.2)} ${y}V${f(e)}M${f(x0 + w - 1.2)} ${y}V${f(e)}M${f(top[0])} ${f(e)}V${f(top[1])}M${f(x0 + w * 0.26)} ${f(e)}L${f(top[0])} ${f(e - rh * 0.5)}L${f(x0 + w * 0.74)} ${f(e)}`,
                  K.woodD,
                  2,
                )
              : ""),
        ) +
        (k === "glass"
          ? S(line([A, A2, top, D2, D, A]), trim!, 2.4) +
            S(line([A2, D2]), trim!, 2) +
            S(
              `M${f(top[0])} ${f(top[1])}V${f(e)}M${f(x0 + w * 0.25)} ${y}V${f(e)}M${f(x0 + w * 0.75)} ${y}V${f(e)}`,
              trim!,
              1.7,
            ) +
            bush(x0 + w * 0.14, y, 4, {}) +
            bush(x0 + w * 0.86, y, 4, {})
          : k === "red"
            ? P(`M${f(top[0] - 5.5)} ${y}V${y - 10.5}h11V${y}Z`, "#fbf1da") +
              P(`M${f(top[0] - 4)} ${y}V${y - 9}h8V${y}Z`, s.wall) +
              S(
                `M${f(top[0] - 4)} ${y - 9}L${f(top[0] + 4)} ${y}M${f(top[0] + 4)} ${y - 9}L${f(top[0] - 4)} ${y}`,
                "#fbf1da",
                1.3,
              )
            : windowAt(top[0], e - rh * 0.3, 0.6, 1)) +
        (k === "red"
          ? ""
          : doorAt(
              top[0],
              y,
              Math.min(8, w * 0.34),
              Math.min(11.5, h * 0.76),
              k === "plank" ? K.woodL : K.stoneL,
            )),
    ],
    [
      "roof",
      pg([peak, eaveR, add(eaveR, v), add(peak, v)], k === "glass" ? s.roof : s.roof, 2) +
        rows
          .map((q) => {
            const [a, b] = on1(q);
            return S(line([a, b]), trim ?? s.deep, k === "glass" ? 1.4 : k === "straw" ? 1.1 : 1.8);
          })
          .join("") +
        (k === "straw"
          ? many(Math.max(2, Math.round(d / 4)), (i) => {
              const q = (i + 0.7) / Math.max(2, Math.round(d / 4));
              return S(
                line([add(peak, [v[0] * q, v[1] * q + 2]), add(eaveR, [v[0] * q, v[1] * q - 1])]),
                s.deep,
                1.1,
                0.8,
              );
            })
          : k === "glass"
            ? S(line([add(peak, [v[0] / 2, v[1] / 2]), add(eaveR, [v[0] / 2, v[1] / 2])]), trim!, 1.6) +
              S(line([peak, eaveR, add(eaveR, v), add(peak, v), peak]), trim!, 2.4)
            : many(3, (j) =>
                many(Math.max(1, Math.floor(d / 6)), (i) => {
                  const q0 = [0.02, 0.32, 0.64][j],
                    q1 = [0.3, 0.62, 0.98][j],
                    z = ((i + (j % 2 ? 0.5 : 1)) * 6) / d;
                  if (z > 0.96) return "";
                  const a = on1(q0)[0],
                    b = on1(q1)[0];
                  return S(line([add(a, [v[0] * z, v[1] * z]), add(b, [v[0] * z, v[1] * z])]), s.deep, 1);
                }),
              )) +
        S(line([eaveL, peak, eaveR]), k === "glass" ? trim! : s.deep, thick + 1.2) +
        S(
          line([
            [eaveL[0] - 0.4, eaveL[1] - 0.8],
            [peak[0], peak[1] - 0.8],
          ]),
          k === "glass" ? trim! : mix(s.roof, "#fff1dc", 0.3),
          thick * 0.6,
        ),
    ],
  ];
};
const windowSkew = (x: number, y: number, d: number, at: number) => {
  const cx = x + d * at,
    cy = y - d * at * 0.46,
    a = 3.1;
  return (
    pg(
      [
        [cx - a, cy - 4 + a * 0.46],
        [cx + a, cy - 4 - a * 0.46],
        [cx + a, cy + 4 - a * 0.46],
        [cx - a, cy + 4 + a * 0.46],
      ],
      K.wood,
      1.6,
    ) +
    pg(
      [
        [cx - a + 0.9, cy - 2.8 + (a - 0.9) * 0.46],
        [cx + a - 0.9, cy - 2.8 - (a - 0.9) * 0.46],
        [cx + a - 0.9, cy + 2.8 - (a - 0.9) * 0.46],
        [cx - a + 0.9, cy + 2.8 + (a - 0.9) * 0.46],
      ],
      K.glow,
      0.4,
    )
  );
};
const nooks = (draw: (id: string, t: number) => string, name: RegExp): Rule[] =>
  Object.keys(SKIN)
    .filter((id) => id !== "long-house")
    .map((id): Rule => [name, sky((t) => draw(id, t)), new RegExp(`^${id}$`)]);

/* ---------- 圆塔、磨坊、灯塔、钟塔 ---------- */
/** 瓦的尖顶，檐在 y */
export const cone = (x: number, y: number, r: number, h: number, c: string = K.tile, d: string = K.tileD) =>
  P(
    `M${f(x - r)} ${f(y)}Q${f(x)} ${f(y + r * 0.26)} ${f(x + r)} ${f(y)}Q${f(x + r * 0.34)} ${f(y - h * 0.42)} ${f(x)} ${f(y - h)}Q${f(x - r * 0.34)} ${f(y - h * 0.42)} ${f(x - r)} ${f(y)}Z`,
    c,
  ) +
  P(
    `M${f(x + r * 0.2)} ${f(y + r * 0.12)}Q${f(x + r * 0.7)} ${f(y + r * 0.08)} ${f(x + r)} ${f(y)}Q${f(x + r * 0.34)} ${f(y - h * 0.42)} ${f(x)} ${f(y - h)}Q${f(x + r * 0.16)} ${f(y - h * 0.4)} ${f(x + r * 0.2)} ${f(y + r * 0.12)}Z`,
    d,
    0.75,
  ) +
  S(
    `M${f(x - r * 0.62)} ${f(y - h * 0.26)}Q${f(x)} ${f(y - h * 0.16)} ${f(x + r * 0.62)} ${f(y - h * 0.26)}M${f(x - r * 0.34)} ${f(y - h * 0.54)}Q${f(x)} ${f(y - h * 0.46)} ${f(x + r * 0.34)} ${f(y - h * 0.54)}`,
    d,
    1.3,
  ) +
  O(x, y - h - 1, 1.7, K.woodL);
const taper = (x: number, y0: number, y1: number, r0: number, r1: number) =>
  `M${f(x - r1)} ${f(y1)}Q${f(x)} ${f(y1 + r1 * 0.3)} ${f(x + r1)} ${f(y1)}L${f(x + r0)} ${f(y0)}Q${f(x)} ${f(y0 + 3)} ${f(x - r0)} ${f(y0)}Z`;
const shadeSide = (d: string, x: number, c = "#4c4a52", a = 0.2) => clip(d, B(x, -10, 60, 90, 0, c, a));
export const tower = (
  h: number,
  r = 18,
  up = 19,
  { wide = 1, narrow = 0.17 }: { wide?: number; narrow?: number } = {},
): Parts => {
  const y = 58 - h,
    d = taper(32, 58, y, 15 * wide, 15 * wide * (1 - narrow));
  return [
    [
      "wall",
      masonry(d, 29 - 15 * wide, y - 4, 36 * wide + 4, 62 - y, 8, 5.6) +
        shadeSide(d, 32 + 5 * wide) +
        doorAt(32, 58.6, 8, Math.min(12, h * 0.5)) +
        (h > 24 ? windowAt(32, y + 10, 0.66, 2) : ""),
    ],
    ["roof", cone(32, y + 1, r, up)],
  ];
};
export const windmill = (
  h: number,
  {
    wide = 1,
    narrow = 0.27,
    up = 14,
    len = 1,
    turn = 22,
  }: { wide?: number; narrow?: number; up?: number; len?: number; turn?: number } = {},
): Parts => {
  const y = 58 - h,
    d = taper(32, 58, y, 15 * wide, 15 * wide * (1 - narrow));
  return [
    [
      "wall",
      P(d, K.wall) +
        shadeSide(d, 32 + 5 * wide, "#b59a68", 0.34) +
        clip(
          d,
          B(0, 50, 64, 12, 0, K.stone) +
            many(
              10,
              (i) =>
                B(2.2 + i * 6.4, 50.6, 5.6, 4.6, 1, i % 2 ? K.stoneL : K.stoneD) +
                B(-0.8 + i * 6.4, 55.6, 5.6, 4.6, 1, i % 2 ? K.stoneD : K.stoneL),
            ),
        ) +
        doorAt(32, 58.6, 8, Math.min(12, h * 0.6)),
    ],
    ["roof", cone(32, y + 1, 15 * wide * (1 - narrow) + 5, up)],
    [
      "sail",
      many(4, (i) =>
        G(
          B(-1.1, -21 * len, 2.2, 21 * len, 1, K.woodD) +
            B(0.8, -21 * len, 6.4, 21 * len - 6, 1, "#fff6e2") +
            S(
              `M4 ${f(-21 * len + 0.5)}V-6.500` +
                many(Math.max(1, 3 * len - 1), (j) => `M1 ${f(-11 - j * 5)}H7`),
              K.wood,
              1,
            ),
          `translate(32 ${f(y + 1)}) rotate(${f(turn + i * 90)})`,
        ),
      ) + O(32, y + 1, 2.8, K.woodL),
    ],
  ];
};
/** 灯塔。stripes 几道条，paint 刷白还是素石头 */
export const beacon = (
  o: {
    h?: number;
    stripes?: number;
    paint?: boolean;
    c?: string;
    deck?: number;
    room?: number;
    rail?: number;
    wide?: number;
    narrow?: number;
    up?: number;
  } = {},
): Parts => {
  const {
      h = 35,
      stripes = 2,
      paint = true,
      c = H.red,
      deck = 1,
      room = 1,
      rail = 1,
      wide = 1,
      narrow = 0.31,
      up = 10,
    } = o,
    y = 58 - h,
    r1 = 14.5 * wide * (1 - narrow),
    d = taper(32, 58, y, 14.5 * wide, r1),
    q = r1 + 4.4 * deck,
    rh = 9 * room,
    band = h / Math.max(1, Math.ceil(stripes) * 2 + 1);
  return [
    [
      "body",
      (paint ? P(d, "#fdf4e0") : masonry(d, 29 - 15 * wide, y - 4, 36 * wide + 4, 64 - y, 8, 5.6)) +
        shadeSide(d, 32 + 5 * wide, paint ? "#b59a68" : "#4c4a52", paint ? 0.28 : 0.2),
    ],
    [
      "stripe",
      stripes < 0.02
        ? ""
        : clip(
            d,
            many(stripes, (i, _, g) => {
              const a = y + band * (i * 2 + 1);
              return (
                P(
                  `M4 ${f(a)}Q32 ${f(a + 4)} 60 ${f(a)}V${f(a + band * g)}Q32 ${f(a + band * g + 4)} 4 ${f(a + band * g)}Z`,
                  c,
                ) +
                P(
                  `M${f(32 + 5 * wide)} ${f(a + 2.2)}Q48 ${f(a + 1.6)} 60 ${f(a)}V${f(a + band * g)}Q48 ${f(a + band * g + 1.6)} ${f(32 + 5 * wide)} ${f(a + band * g + 2.2)}Z`,
                  mix(c, "#5a2f3a", 0.3),
                )
              );
            }),
          ),
    ],
    ["foot", doorAt(32, 58.6, 7.6, Math.min(11, h * 0.5))],
    [
      "room",
      B(32 - 6.6, y - rh - 1, 13.2, rh + 2, 1.4, K.glow) +
        B(32 - 6.6, y - rh - 1, 5, rh + 2, 1.4, K.glowL) +
        S(`M29 ${f(y - rh)}V${f(y)}M35 ${f(y - rh)}V${f(y)}`, "#8b6a48", 1.3),
    ],
    ["roof", cone(32, y - rh, 9.6, up)],
    ["deck", B(32 - q, y - 1, q * 2, 3.6, 1.4, K.wood) + B(32 - q, y - 1, q * 2, 1.4, 0.7, K.woodL)],
    [
      "rail",
      on(
        rail,
        S(`M${f(32 - q + 1)} ${f(y - 6)}H${f(32 + q - 1)}`, K.wood, 1.8) +
          many(6, (_, k) => S(`M${f(L(32 - q + 1, 32 + q - 1, k))} ${f(y - 6)}V${f(y - 1)}`, K.wood, 1.5)),
      ),
    ],
  ];
};
/** 石钟塔。h 塔身，loft 钟亭多高，s 钟多大 */
export const belfry = (
  o: { h?: number; loft?: number; s?: number; w?: number; foot?: number; up?: number; eave?: number } = {},
): Parts => {
  const { h = 25, loft = 15, s = 0.56, w = 13, foot = 1.6, up = 14, eave = 6 } = o,
    y = 58 - h,
    z = y - loft,
    d = `M${f(32 - w)} ${f(y)}H${f(32 + w)}L${f(32 + w + foot)} 58H${f(32 - w - foot)}Z`;
  return [
    [
      "body",
      masonry(d, 28 - w - foot, y, (w + foot) * 2 + 8, h, 8, 5.4) +
        shadeSide(d, 32 + w * 0.46) +
        doorAt(32, 58.4, 8, Math.min(12, h * 0.6)),
    ],
    [
      "loft",
      B(32 - w, z, w * 2, loft + 1, 1.2, "#6d5548") +
        B(32 - w - 0.6, z - 1, 6, loft + 2, 1.2, K.stone) +
        B(32 + w - 5.4, z - 1, 6, loft + 2, 1.2, K.stoneD) +
        P(
          `M${f(32 - w)} ${f(z - 1)}H${f(32 + w)}V${f(z + 5)}Q32 ${f(z + 0.4)} ${f(32 - w)} ${f(z + 5)}Z`,
          K.stone,
        ) +
        B(32 - w - 1.4, y - 2, w * 2 + 2.8, 3.6, 1.3, K.stoneL),
    ],
    ["bell", bell(32, z + 2.6, s)],
    ["roof", cone(32, z + 0.6, w + eave, up)],
  ];
};
/** 小教堂，正面。side 钟楼挪到旁边多少 */
export const chapel = (o: { w?: number; spire?: number; side?: boolean; s?: number } = {}): Parts => {
  const { w = 11, spire = 13, side = false, s = 0.42 } = o,
    x = side ? 15 : 32,
    base = side ? 58 : 29,
    y = side ? 24 : 16,
    bx = side ? 39 : 32,
    d = `M${bx - 15} 58V41L${bx} 27L${bx + 15} 41V58Z`,
    tw = [
      B(x - w / 2, y - 1, w, base - y + 3, 1, K.wall) +
        B(x + w * 0.14, y - 1, w * 0.36, base - y + 3, 1, K.wallD, 0.8) +
        P(arch(x, y + 11.6, w * 0.62, 11.4), "#7d5a44"),
      bell(x, y + 1.6, s * Math.min(1, w / 11)),
      cone(x, y, w * 0.78 + 1, spire),
    ],
    hall: Parts = [
      [
        "wall",
        P(d, K.wall) +
          clip(d, B(bx + 7, 20, 20, 40, 0, K.wallD, 0.7) + B(bx - 16, 52, 34, 7, 0, K.stone)) +
          doorAt(bx, 58.4, 8.4, 12) +
          windowAt(bx, 38, 0.62, 1),
      ],
      [
        "top",
        S(`M${bx - 18.5} 43L${bx} 26L${bx + 18.5} 43`, K.tileD, 5.4) +
          S(`M${bx - 18.8} 41.800L${bx} 24.800L${bx + 18.5} 41.800`, K.tile, 3.6),
      ],
    ];
  return side
    ? [["tower", tw[0] + B(x - w / 2, 51, w, 7, 1, K.stone)], ["bell", tw[1]], ["spire", tw[2]], ...hall]
    : [["tower", tw[0]], ["bell", tw[1]], ["spire", tw[2]], ...hall];
};
/** 凑近看的一口钟，挂在石拱里 */
const bigBell = (s: number, wall: string, dark: string) =>
  mute(
    B(0, 0, 64, 64, 0, "#8a7464") +
      `<path d="M-2-2H66V66H-2ZM9 66V32A23 23 0 0 1 55 32V66Z" fill="${wall}" fill-rule="evenodd"/>` +
      `<path d="M55 66V32A23 23 0 0 0 32 9V4A28 28 0 0 1 60 32V66Z" fill="${dark}" opacity=".6"/>` +
      B(9, 14, 46, 4.6, 1.8, K.woodD),
    0.3,
  ) + bell(32, 19.5, s);

/* ---------- 城墙、城门、城堡 ---------- */
/** 垛口：一排方齿，上沿在 y */
const teeth = (x0: number, x1: number, y: number, w: number, h = 5) => {
  const n = Math.max(1, Math.round((x1 - x0 + w * 0.7) / (w * 1.7))),
    pitch = (x1 - x0 - w) / Math.max(1, n - 1);
  return many(n, (i) => {
    const x = n > 1 ? x0 + i * pitch : (x0 + x1 - w) / 2;
    return (
      B(x, y - h, w, h + 1.6, 1.2, i % 2 ? K.stone : mix(K.stone, K.stoneL, 0.4)) +
      B(x + 0.6, y - h, w - 1.2, 1.7, 0.8, K.stoneL)
    );
  });
};
/** 一座塔，中线在 x，顶在 y。round 圆的还是方的，tiled 瓦顶还是垛口 */
export const turret = (
  x: number,
  y: number,
  r: number,
  round = true,
  tiled = true,
  y0 = 60,
  win = true,
  pitch = 1.7,
) => {
  const d = round ? taper(x, y0, y, r * 1.06, r) : `M${f(x - r)} ${f(y)}H${f(x + r)}V${y0}H${f(x - r)}Z`;
  return (
    masonry(d, x - r * 1.2, y, r * 2.6, y0 - y, r > 11 ? 8.6 : 6.6, 5) +
    (round
      ? shadeSide(d, x + r * 0.34) + clip(d, B(x - r * 0.72, y, r * 0.36, 70, 0, "#fff8e8", 0.24))
      : clip(d, B(x + r * 0.46, y, r, 70, 0, "#4c4a52", 0.26))) +
    (win && y0 - y > 20 ? windowAt(x - (round ? 0 : r * 0.24), y + 10, 0.62, 2) : "") +
    (tiled
      ? round
        ? cone(x, y + 1.4, r * 1.42, r * pitch)
        : pg(
            [
              [x - r * 1.36, y + 1.6],
              [x + r * 1.36, y + 1.6],
              [x, y - r * 1.5],
            ],
            K.tile,
            1.8,
          ) +
          pg(
            [
              [x + r * 0.5, y + 1.6],
              [x + r * 1.36, y + 1.6],
              [x, y - r * 1.5],
            ],
            K.tileD,
            1.6,
          ) +
          S(`M${f(x - r * 0.84)} ${f(y - r * 0.44)}H${f(x + r * 0.84)}`, K.tileD, 1.3)
      : (round
          ? O(x, y + 0.5, r * 1.12, K.stoneD, r * 0.26) + B(x - r * 1.14, y - 2, r * 2.28, 4, 1.3, K.stoneL)
          : B(x - r * 1.14, y - 2, r * 2.28, 4, 1, K.stoneL)) +
        teeth(x - r * 1.14, x + r * 1.14, y - 2, r * 0.5, r * 0.46))
  );
};
export const rampart = (x0: number, x1: number, y: number, tooth = 6) =>
  masonry(`M${f(x0)} ${f(y)}H${f(x1)}V60H${f(x0)}Z`, x0, y, x1 - x0, 60 - y, 9, 5.6) +
  B(x0, y - 1, x1 - x0, 3, 1, K.stoneL) +
  teeth(x0 + 0.6, x1 - 0.6, y - 1, tooth);
const flagAt = (x: number, y: number, t: number, l = 14) =>
  on(
    t,
    S(`M${f(x)} ${f(y)}V${f(y - 17)}`, K.woodD, 2) +
      P(`M${f(x + 0.8)} ${f(y - 17)}L${f(x + 0.8 + l)} ${f(y - 12)}L${f(x + 0.8)} ${f(y - 7)}Z`, H.red),
  );
const lampAt = (x: number, y: number, s: number) =>
  G(
    O(0, 4, 9, K.glow, 9, 0.42) +
      S("M-5-3H0V0", K.iron, 1.8) +
      P("M-4 1L0-3L4 1Z", K.iron) +
      B(-3.2, 1, 6.4, 7, 1, K.iron) +
      B(-2, 2.2, 4, 4.6, 0.6, "#ffe08a"),
    `translate(${f(x)} ${f(y)}) scale(${f(s)})`,
  );
export const cityWall = (o: { h?: number; gap?: number; r?: number; over?: number } = {}): Parts => {
  const { h = 24, gap = 40, r = 8.5, over = 9 } = o,
    y = 58 - h,
    n = Math.ceil(76 / gap) + 1,
    m = n % 2 ? n : n + 1;
  return [
    ["wall", rampart(-4, 68, y, 5.6)],
    ["tower", many(m, (i) => turret(32 + (i - (m - 1) / 2) * gap, y - over, r, true, true))],
  ];
};
export const cityGate = (
  o: {
    h?: number;
    r?: number;
    over?: number;
    flag?: number;
    lamp?: number;
    tiled?: boolean;
    pitch?: number;
  } = {},
): Parts => {
  const { h = 28, r = 9, over = 7, flag = -1, lamp = -1, tiled = false, pitch } = o,
    y = 58 - h,
    t = y - over;
  return [
    [
      "wall",
      rampart(12, 52, y, 5) +
        P(arch(32, 60, 21, Math.min(24, h - 3)), K.stoneL) +
        P(arch(32, 60, 16.5, Math.min(21.4, h - 5.6)), "#5b4a44") +
        clip(
          arch(32, 60, 16.5, Math.min(21.4, h - 5.6)),
          P("M23 30L29 34V62H23Z", "#a56d43") +
            P("M41 30L35 34V62H41Z", "#7d5238") +
            S("M26 34V60M38 34V60", "#6b4630", 1),
        ),
    ],
    [
      "tower",
      turret(12, t, r, true, tiled, 60, true, pitch) + turret(52, t, r, true, tiled, 60, true, pitch),
    ],
    [
      "flag",
      flagAt(12, t - (tiled ? r * 1.6 : 2), flag, 11) + flagAt(52, t - (tiled ? r * 1.6 : 2), flag, 11),
    ],
    ["lamp", on(lamp, G(lampAt(18.5, 42, 1.05), "") + lampAt(45.5, 42, 1.05))],
  ];
};
export const castle = (
  o: {
    keep?: number;
    r?: number;
    over?: number;
    back?: number;
    steps?: number;
    flag?: number;
    lamp?: number;
    /** 整座多宽 */ wide?: number;
    /** 后面那座塔的顶多尖 */ pitch?: number;
  } = {},
): Parts => {
  const { keep = 27, r = 7.6, over = 5, back = 17, steps = 3, flag = -1, lamp = -1, wide = 1, pitch } = o,
    y0 = 58 - steps * 0.5,
    y = y0 - keep,
    b = y - back;
  return [
    ["high", turret(33, b, 7.4, true, true, y + 8, true, pitch)],
    [
      "keep",
      rampart(32 - 20 * wide, 32 + 20 * wide, y, 5).replaceAll("V60", `V${f(y0 + 1)}`) +
        doorAt(32, y0 + 0.6, 9.6, Math.min(15, keep * 0.62)) +
        (wide > 0.85
          ? windowAt(32 - 10.5 * wide, y + 11, 0.6, 2) + windowAt(32 + 10.5 * wide, y + 11, 0.6, 2)
          : ""),
    ],
    [
      "tower",
      turret(32 - 21 * wide, y - over, r, true, false) + turret(32 + 21 * wide, y - over, r, true, false),
    ],
    [
      "step",
      many(3, (i) => {
        const h = steps / 3,
          w = 8 + i * 2.4;
        return steps < 0.3
          ? ""
          : B(
              32 - w,
              y0 - steps * 0.5 + i * h,
              w * 2,
              60 - (y0 - steps * 0.5 + i * h),
              1,
              i % 2 ? K.stone : mix(K.stone, K.stoneD, 0.4),
            ) + B(32 - w, y0 - steps * 0.5 + i * h, w * 2, Math.max(1, h * 0.36), 0.8, K.stoneL);
      }),
    ],
    ["flag", flagAt(33, b - 13, flag)],
    ["lamp", on(lamp, lampAt(23.6, y0 - 15, 0.92) + lampAt(40.4, y0 - 15, 0.92))],
  ];
};

/* ---------- 树屋、集市 ---------- */
export const treehouse = (
  o: {
    deck?: number;
    w?: number;
    h?: number;
    swing?: number;
    rail?: number;
    /** 树干多粗 */ thick?: number;
    /** 树冠多大 */ crown?: number;
    /** 屋顶多陡 */ up?: number;
  } = {},
): Parts => {
  const { deck = 22, w = 19, h = 13, swing = -1, rail = -1, thick = 1, crown = 1, up = 1 } = o,
    q = 6 * thick,
    y = 58 - deck,
    e = y - h;
  return [
    ["crown", canopy(32, y - 13, 25 * crown, undefined, { flat: 0.84, wide: 1.1 })],
    [
      "trunk",
      P(
        `M${f(33 - q * 1.8)} 58Q${f(33 - q)} 54 ${f(33 - q)} ${f(y)}H${f(33 + q)}Q${f(33 + q)} 54 ${f(33 + q * 2)} 58Z`,
        K.wood,
      ) +
        P(
          `M${f(33 + q * 0.4)} 58Q${f(33 + q * 0.5)} 50 ${f(33 + q * 0.42)} ${f(y)}H${f(33 + q)}Q${f(33 + q)} 54 ${f(33 + q * 2)} 58Z`,
          K.woodD,
          0.6,
        ),
    ],
    [
      "swing",
      on(
        swing,
        S(
          `M50 ${f(y - 16)}V${f(Math.min(52, y + 13))}M59 ${f(y - 16)}V${f(Math.min(52, y + 13))}`,
          H.ropeD,
          1.9,
        ) + B(47.5, Math.min(52, y + 13) - 0.6, 14, 3.8, 1.5, K.woodL),
      ),
    ],
    [
      "ladder",
      stick(18, 58, 23, y, 2.2) +
        stick(25, 58, 28, y, 2.2) +
        many(Math.max(1, Math.round(deck / 6)), (_, k) =>
          S(`M${f(L(19, 23, k))} ${f(L(54, y + 4, k))}h6`, K.woodL, 1.9),
        ),
    ],
    [
      "house",
      B(32 - w / 2, e, w, h + 1, 1.2, "#c08a5c") +
        many(3, (i) => S(`M${f(32 - w / 2 + ((i + 1) * w) / 4)} ${f(e + 1)}V${f(y)}`, K.woodD, 1, 0.7)) +
        doorAt(32, y + 0.4, Math.min(7, w * 0.36), Math.min(9.5, h * 0.78), K.woodL) +
        (w > 21 ? windowAt(32 + w * 0.34, e + h * 0.46, 0.5, 1) : ""),
    ],
    [
      "roof",
      pg(
        [
          [32 - w / 2 - 4, e + 1.4],
          [32 + w / 2 + 4, e + 1.4],
          [32, e - w * 0.56 * up],
        ],
        K.tile,
        2.4,
      ) +
        pg(
          [
            [32 + w * 0.12, e + 1.4],
            [32 + w / 2 + 4, e + 1.4],
            [32, e - w * 0.56 * up],
          ],
          K.tileD,
          2,
        ) +
        S(`M${f(32 - w * 0.36)} ${f(e - w * 0.18 * up)}H${f(32 + w * 0.36)}`, K.tileD, 1.3),
    ],
    ["deck", B(11, y, 42, 4.2, 1.5, K.wood) + B(11, y, 42, 1.7, 0.8, K.woodL)],
    [
      "rail",
      on(
        rail,
        S(`M12 ${f(y - 8)}H21M43 ${f(y - 8)}H52`, K.woodL, 2) +
          [12, 16.5, 21, 43, 47.5, 52].map((x) => S(`M${x} ${f(y - 8)}V${f(y)}`, K.wood, 1.7)).join(""),
      ),
    ],
  ];
};
const goodsAt = (x: number, y: number, s: number, kind: number) => {
  if (kind === 2) return posy(x, y, 0.56 * s);
  const c = [
    ["#e2604e", "#f2836c"],
    ["#f0b13c", "#fbd06a"],
    ["#8a6bbd", "#a98cd6"],
    ["#7fae4f", "#a9cf76"],
  ][kind % 4];
  return G(
    [
      [-3.6, -5],
      [3.6, -5],
      [0, -5.6],
      [-1.9, -9],
      [2, -9],
    ]
      .map(([a, b], i) => O(a, b, 2.9, i % 2 ? c[0] : c[1]))
      .join("") +
      P("M-7-5H7L5 0Q0 1-5 0Z", "#cf9a5e") +
      S("M-6-2.600H6", "#a87443", 1.1) +
      B(-7.5, -5.8, 15, 2, 1, "#e6bb7f"),
    `translate(${f(x)} ${f(y)}) scale(${f(s)})`,
  );
};
export const market = (
  o: {
    post?: number;
    rise?: number;
    drape?: number;
    goods?: number;
    c?: string;
    stripes?: number;
    out?: number;
    desk?: number;
  } = {},
): Parts => {
  const { post = 27, rise = 12, drape = 5, goods = 3, c = H.blue, stripes = 7, out = 3, desk = 17 } = o,
    y = 58 - post - 2,
    z = 58 - desk,
    a = 8 - out,
    b = 56 + out,
    d = mix(c, "#3a3f66", 0.28),
    n = Math.max(1, Math.round(stripes));
  return [
    [
      "post",
      B(8, y - rise * 0.6, 4.4, 58 - y + rise * 0.6, 1.4, K.wood) +
        B(51.6, y - rise * 0.6, 4.4, 58 - y + rise * 0.6, 1.4, K.woodD),
    ],
    [
      "goods",
      many(goods, (i, _, g) =>
        goodsAt([32, 18.5, 45.5, 25, 39, 13][i % 6], z + 1, 0.94 * g, [0, 2, 1, 3, 2, 1][i % 6]),
      ),
    ],
    [
      "desk",
      B(6, z, 52, 58 - z, 1.4, K.wood) +
        many(7, (i) => S(`M${f(12.5 + i * 6.5)} ${f(z + 3)}V57.500`, K.woodD, 1.1)) +
        B(4, z - 1, 56, 4, 1.5, K.woodL),
    ],
    [
      "cloth",
      many(n, (i) => {
        const x0 = L(a, b, i / n),
          x1 = L(a, b, (i + 1) / n),
          u0 = L(10, 54, i / n),
          u1 = L(10, 54, (i + 1) / n),
          q = i % 2 ? "#fffaf0" : c;
        return (
          pg(
            [
              [u0, y - rise],
              [u1, y - rise],
              [x1, y],
              [x0, y],
            ],
            q,
            0.3,
          ) +
          (drape > 0.2
            ? P(
                `M${f(x0)} ${f(y)}H${f(x1)}V${f(y + drape * 0.5)}Q${f((x0 + x1) / 2)} ${f(y + drape * 1.4)} ${f(x0)} ${f(y + drape * 0.5)}Z`,
                i % 2 ? "#e6dcc6" : d,
              )
            : "")
        );
      }) + S(`M9.500 ${f(y - rise)}H54.500`, K.woodL, 2.6),
    ],
  ];
};

/* ---------- 茅草屋、木架楼、茶亭 ---------- */
/** 茅草屋。thick 草多厚，fine 分多少绺，stone 石墙，rag 草边多不齐，braid 草辫多粗 */
export const thatch = (
  o: {
    thick?: number;
    fine?: number;
    stone?: boolean;
    stack?: number;
    rag?: number;
    braid?: number;
    /** 檐伸到哪，离正中多远 */ reach?: number;
    /** 两头的檐角垂多低 */ droop?: number;
  } = {},
): Parts => {
  const { thick = 8, fine = 11, stone = false, stack = -1, rag = 0.2, braid = 3, reach = 28, droop = 0 } = o,
    y = 37,
    n = Math.max(4, Math.round(fine)),
    a = 32 - reach,
    b = 32 + reach,
    sag = (x: number) => droop * Math.abs((x - 32) / reach) ** 3,
    d =
      `M${f(a)} ${f(y + 1 + droop)}C${f(a - 1)} ${f(y - 11 - thick + droop * 0.5)} ${f(a + reach * 0.39)} ${f(16 - thick)} 32 ${f(16 - thick)}S${f(b + 1)} ${f(y - 11 - thick + droop * 0.5)} ${f(b)} ${f(y + 1 + droop)}` +
      many(n * 2, (i) => {
        const x = b - ((i + 1) * reach * 2) / (n * 2);
        return `L${f(x + reach / 2 / n)} ${f(y + 3 + sag(x) + (R(i + 3) - 0.3) * rag * 11)}L${f(x)} ${f(y + 1.6 + sag(x) + (i % 2 ? 0.8 : 0))}`;
      }) +
      "Z",
    wall = "M12 35H52V58H12Z";
  return [
    [
      "stack",
      on(stack, B(43, 8 - thick * 0.6, 8, 20, 1.2, K.stone) + B(42, 5 - thick * 0.6, 10, 4.4, 1.4, K.stoneL)),
    ],
    [
      "wall",
      (stone
        ? masonry(wall, 12, 34, 40, 24, 8.4, 6)
        : P(wall, K.wall) +
          B(42, 35, 10, 23, 0, K.wallD, 0.7) +
          many(6, (i) => B(12 + i * 6.7, 52, 6, 6, 1.2, i % 2 ? K.stone : K.stoneL))) +
        doorAt(39, 58.4, 9.6, 14.5) +
        windowAt(22.5, 47, 0.92, 1),
    ],
    ["shade", B(12, 35, 40, 6, 0, "#7a5a34", 0.28)],
    [
      "straw",
      P(d, H.straw) +
        clip(
          d,
          P(`M38 -20Q48 10 44 ${y + 12 + droop}H66V-20Z`, H.strawD, 0.42) +
            many(n, (i) => {
              const x = L(a + 2, b - 2, (i + 0.5) / n);
              return S(
                `M${f(L(32, x, 0.34))} ${f(14 - thick)}Q${f(L(32, x, 0.9))} ${f(L(16 - thick, y, 0.4))} ${f(x)} ${f(y + 6 + droop)}`,
                i % 2 ? H.strawD : H.strawL,
                Math.max(0.9, 17 / n),
                0.75,
              );
            }),
        ) +
        S(
          `M${f(a + 2)} ${f(y - 5 - thick * 0.6 + droop * 0.6)}Q32 ${f(y + 1 - thick * 0.6)} ${f(b - 2)} ${f(y - 5 - thick * 0.6 + droop * 0.6)}`,
          H.strawD,
          1.8,
          0.8,
        ),
    ],
    [
      "braid",
      S(`M18 ${f(18.5 - thick)}Q32 ${f(14.5 - thick)} 46 ${f(18.5 - thick)}`, H.strawD, braid + 1.6) +
        many(7, (i) =>
          O(
            L(18, 46, i / 6),
            18.5 - thick - 2 * (1 - ((i - 3) / 3) ** 2),
            Math.max(1.4, braid * 0.62),
            H.strawL,
            braid * 0.5,
          ),
        ),
    ],
  ];
};
/** 木架小楼。h1、h2 两层各多高，jut 二层挑出多少，beam 木架多粗 */
export const timber = (
  o: { h1?: number; h2?: number; jut?: number; beam?: number; /** 二层先不开窗 */ blank?: boolean } = {},
): Parts => {
  const { h1 = 16, h2 = 13, jut = 2, beam = 2, blank = false } = o,
    y1 = 58 - h1,
    y2 = y1 - h2,
    a = 15,
    b = a - jut,
    c = "#8a5a3c",
    w2 = 34 + jut * 2;
  return [
    [
      "one",
      B(a, y1, 34, h1, 0.8, K.wall) +
        B(a + 26, y1, 8, h1, 0.8, K.wallD, 0.7) +
        many(5, (i) => B(a + i * 6.8, 53, 6.2, 5, 1, i % 2 ? K.stone : K.stoneL)) +
        doorAt(40, 58.4, 8, Math.min(12.5, h1 * 0.82)) +
        windowAt(24, y1 + Math.min(8, h1 * 0.44), 0.74, 0),
    ],
    ["onebeam", S(`M${a + 1} ${f(y1)}V52M${a + 33} ${f(y1)}V52M32 ${f(y1)}V52`, c, beam)],
    [
      "two",
      B(b, y2, w2, h2 + 1, 0.8, K.wall) +
        B(b + w2 - 8, y2, 8, h2 + 1, 0.8, K.wallD, 0.7) +
        (blank ? "" : windowAt(32, y2 + h2 * 0.52, 0.68, 0)) +
        P(`M${f(b)} ${f(y2 + 0.5)}L32 ${f(y2 - 15)}L${f(b + w2)} ${f(y2 + 0.5)}Z`, K.wall),
    ],
    [
      "twobeam",
      S(
        `M${f(b + 1)} ${f(y2)}V${f(y1)}M${f(b + w2 - 1)} ${f(y2)}V${f(y1)}M${f(b + w2 * 0.33)} ${f(y2)}V${f(y1)}M${f(b + w2 * 0.67)} ${f(y2)}V${f(y1)}M${f(b + 1.5)} ${f(y1 - 0.5)}L${f(b + w2 * 0.31)} ${f(y2 + 1)}M${f(b + w2 - 1.5)} ${f(y1 - 0.5)}L${f(b + w2 * 0.69)} ${f(y2 + 1)}M${f(b)} ${f(y2)}H${f(b + w2)}M32 ${f(y2)}V${f(y2 - 13)}M24 ${f(y2)}L32 ${f(y2 - 8)}L40 ${f(y2)}`,
        c,
        beam,
      ),
    ],
    [
      "jut",
      B(b - 0.6, y1 - 1.2, w2 + 1.2, 3.2, 1, c) +
        many(5, (i) => B(L(b + 1, b + w2 - 4, i / 4), y1 + 1.6, 3, 2.4, 0.8, K.woodD)),
    ],
    [
      "roof",
      S(`M${f(b - 3)} ${f(y2 + 2)}L32 ${f(y2 - 16)}L${f(b + w2 + 3)} ${f(y2 + 2)}`, K.tileD, 5.8) +
        S(`M${f(b - 3.2)} ${f(y2 + 0.8)}L32 ${f(y2 - 17.2)}L${f(b + w2 + 3)} ${f(y2 + 0.8)}`, K.tile, 3.8),
    ],
  ];
};
/** 翘角的青瓦顶，檐在 y */
const slate = (y: number, r: number, h: number, curl = 3) =>
  P(
    `M${f(32 - r)} ${f(y - curl)}Q${f(32 - r * 0.8)} ${f(y + 1.6)} ${f(32 - r * 0.6)} ${f(y + 1)}Q32 ${f(y - 1)} ${f(32 + r * 0.6)} ${f(y + 1)}Q${f(32 + r * 0.8)} ${f(y + 1.6)} ${f(32 + r)} ${f(y - curl)}Q${f(32 + r * 0.5)} ${f(y - h * 0.34)} ${f(32 + r * 0.2)} ${f(y - h)}H${f(32 - r * 0.2)}Q${f(32 - r * 0.5)} ${f(y - h * 0.34)} ${f(32 - r)} ${f(y - curl)}Z`,
    H.slate,
  ) +
  P(
    `M${f(32 + r * 0.1)} ${f(y)}Q${f(32 + r * 0.4)} ${f(y - 0.2)} ${f(32 + r * 0.6)} ${f(y + 1)}Q${f(32 + r * 0.8)} ${f(y + 1.6)} ${f(32 + r)} ${f(y - curl)}Q${f(32 + r * 0.5)} ${f(y - h * 0.34)} ${f(32 + r * 0.2)} ${f(y - h)}H32Z`,
    H.slateD,
    0.75,
  ) +
  S(
    `M${f(32 - r * 0.62)} ${f(y - h * 0.3)}Q32 ${f(y - h * 0.4)} ${f(32 + r * 0.62)} ${f(y - h * 0.3)}M${f(32 - r * 0.38)} ${f(y - h * 0.62)}Q32 ${f(y - h * 0.7)} ${f(32 + r * 0.38)} ${f(y - h * 0.62)}`,
    H.slateL,
    1.3,
    0.85,
  );
const lattice = (x: number, y: number, w: number, h: number, c = "#8d5b38", nx = 2, ny = 3) =>
  B(x, y, w, h, 1, "#fbecc6") +
  many(nx - 1, (i) => S(`M${f(x + ((i + 1) * w) / nx)} ${f(y)}v${f(h)}`, c, 1.1)) +
  many(ny - 1, (i) => S(`M${f(x)} ${f(y + ((i + 1) * h) / ny)}h${f(w)}`, c, 1.1)) +
  `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="1" fill="none" stroke="${c}" stroke-width="1.6"/>`;
const tea = (
  o: {
    post?: number;
    shut?: number;
    two?: number;
    lamp?: number;
    curl?: number;
    eave?: number;
    up?: number;
    base?: number;
  } = {},
): Parts => {
  const { post = 19, shut = 0.5, two = -1, lamp = -1, curl = 3, eave = 1, up = 17, base = 5 } = o,
    y0 = 57 - base,
    y = y0 - post,
    c = "#a56d43",
    r = 23 + 4 * eave;
  return [
    [
      "two",
      on(
        two,
        B(25, y - 21, 14, 9, 0.6, "#c99a6a") +
          S(`M29 ${f(y - 20)}V${f(y - 13)}M35 ${f(y - 20)}V${f(y - 13)}`, "#8d5b38", 1.2) +
          slate(y - 20, 17, 10, 2.4) +
          O(32, y - 32, 2.8, H.slateL),
      ),
    ],
    ["room", shut > 0.01 ? B(13, y, 38, post, 0.6, "#e2c79c") : B(13, y + 1, 38, 2.4, 0.6, "#8d5b38")],
    [
      "panel",
      (shut > 0.01
        ? lattice(14.5, y + 2.4, 8.4, post - 4.4, "#8d5b38", 2, 3) +
          lattice(41.1, y + 2.4, 8.4, post - 4.4, "#8d5b38", 2, 3)
        : "") +
        (shut > 0.9
          ? lattice(24, y + 2.4, 7.8, post - 3, "#8d5b38", 2, 3) +
            lattice(32.2, y + 2.4, 7.8, post - 3, "#8d5b38", 2, 3)
          : shut > 0.01
            ? B(24, y + 2, 16, post - 2, 0.6, "#6b4a38") +
              B(27, y0 - 5, 10, 2, 0.8, "#c99a6a") +
              B(29.5, y0 - 3.4, 5, 3.4, 0.6, "#a56d43")
            : B(23, y0 - 6, 18, 2.4, 1, "#c99a6a") + B(29, y0 - 4, 6, 4, 0.6, c)),
    ],
    [
      "post",
      [13, 24, 40, 51]
        .map((x, i) =>
          shut < 0.01 && (i === 1 || i === 2)
            ? ""
            : B(x - 1.7, y - 1, 3.4, post + 2, 1, i > 1 ? "#8d5b38" : c),
        )
        .join(""),
    ],
    [
      "floor",
      B(8, y0, 48, 4, 1.2, K.woodL) +
        B(10, y0 + 3.4, 44, 55 - y0, 1, K.woodD) +
        many(Math.max(1, base / 5), (i, _k, g) =>
          B(25 - i * 1.6, y0 + 2.4 + i * 4.6, 14 + i * 3.2, 5.6, 1.2, i % 2 ? K.stone : K.stoneL, g),
        ),
    ],
    ["roof", slate(y + 1, r, two >= 0 ? 14 : up, curl) + (two >= 0 ? "" : O(32, y - up - 1, 3, H.slateL))],
    [
      "lamp",
      on(
        lamp,
        [9.5, 54.5]
          .map(
            (x) =>
              O(x, y + 8, 9, K.glow, 9, 0.4) +
              S(`M${x} ${f(y - 1)}V${f(y + 3)}`, "#6b4a38", 1.4) +
              B(x - 3.8, y + 3, 7.6, 10, 3.6, "#ffc861") +
              B(x - 2.6, y + 4.4, 3, 7, 1.5, "#fff0bd") +
              S(`M${x - 3.6} ${f(y + 6.4)}h7.200M${x - 3.6} ${f(y + 9.6)}h7.200`, "#d9963c", 0.9) +
              B(x - 2.4, y + 2.2, 4.8, 1.8, 0.6, K.woodD) +
              B(x - 2.4, y + 12.2, 4.8, 1.8, 0.6, K.woodD),
          )
          .join(""),
      ),
    ],
  ];
};

/* ---------- 蘑菇屋、毡房、水井、温室 ---------- */
const spots: Pt[] = [
  [-0.36, 0.5],
  [0.3, 0.62],
  [0.02, 0.24],
  [-0.7, 0.2],
  [0.68, 0.24],
  [0, 0.88],
  [-0.36, 0.86],
  [0.42, 0.9],
  [0.4, 0.14],
  [-0.38, 0.12],
  [0.86, 0.06],
  [-0.9, 0.05],
  [-0.62, 0.62],
  [0.62, 0.66],
];
/** 蘑菇屋。h 伞高，wall 墙高，flat 多平，r 伞半宽 */
export const shroom = (
  o: {
    h?: number;
    wall?: number;
    flat?: number;
    dots?: number;
    dot?: number;
    c?: string;
    r?: number;
    baby?: number;
    /** 菌柄多粗 */ wide?: number;
    stack?: number;
  } = {},
): Parts => {
  const {
      h = 26,
      wall = 19,
      flat = 0.25,
      dots = 6,
      dot = 1,
      c = H.red,
      r = 27,
      baby = -1,
      wide = 1,
      stack = -1,
    } = o,
    y = 58 - wall,
    g = (u: number) => f(32 + u * wide),
    d = mix(c, "#5a2f3a", 0.3),
    q = L(0.78, 1.16, flat),
    k = L(1.18, 1.32, flat),
    cap = `M${f(32 - r)} ${f(y)}C${f(32 - r * q)} ${f(y - h * k * 0.72)} ${f(32 - r * L(0.42, 0.78, flat))} ${f(y - h)} 32 ${f(y - h)}S${f(32 + r * q)} ${f(y - h * k * 0.72)} ${f(32 + r)} ${f(y)}Q${f(32 + r * 0.9)} ${f(y + 4.6)} 32 ${f(y + 4.6)}T${f(32 - r)} ${f(y)}Z`;
  return [
    [
      "baby",
      on(
        baby,
        B(50, 47, 6, 11, 2.4, "#fbf1da") +
          P("M43 49C43 40 48 37 53 37S63 40 63 49Q53 52.500 43 49Z", c) +
          O(49.5, 44, 1.9, "#fffaf0") +
          O(56, 42.5, 1.6, "#fffaf0") +
          O(59, 46.5, 1.2, "#fffaf0"),
      ),
    ],
    [
      "stack",
      on(
        stack,
        B(44, y - h * 0.94 - 3, 8, h, 1.2, K.stone) +
          B(49, y - h * 0.94 - 3, 3, h, 1, K.stoneD, 0.7) +
          B(42.8, y - h * 0.94 - 5, 10.4, 4.4, 1.4, K.stoneL),
      ),
    ],
    [
      "wall",
      P(
        `M${g(-14)} ${f(y)}Q${g(-13)} ${f(L(y, 58, 0.5))} ${g(-17)} 58H${g(17)}Q${g(13)} ${f(L(y, 58, 0.5))} ${g(14)} ${f(y)}Z`,
        "#fbf1da",
      ) +
        P(
          `M${g(6)} ${f(y)}Q${g(6)} ${f(L(y, 58, 0.5))} ${g(8)} 58H${g(17)}Q${g(13)} ${f(L(y, 58, 0.5))} ${g(14)} ${f(y)}Z`,
          "#e2d1ae",
          0.8,
        ) +
        many(6, (i) => B(32 + (-17 + i * 5.8) * wide, 54, 5.2 * wide, 4.4, 1, i % 2 ? K.stone : K.stoneL)) +
        doorAt(32 - 2 * wide, 58.4, 9.4, Math.min(14, wall * 0.7)) +
        (wall > 13 && wide > 0.8 ? windowAt(32 + 9.5 * wide, L(y, 58, 0.5) + 1, 0.66, 1) : ""),
    ],
    [
      "cap",
      O(32, y + 2.4, r * 0.86, "#e9d3b0", 3.4) +
        P(cap, c) +
        clip(
          cap,
          P(
            `M${f(32 + r * 0.3)} ${f(y - h - 4)}Q${f(32 + r * 0.7)} ${f(y - h * 0.4)} ${f(32 + r * 0.3)} ${f(y + 8)}H70V${f(y - h - 4)}Z`,
            d,
            0.5,
          ),
        ),
    ],
    [
      "dot",
      clip(
        cap,
        many(dots, (i, _, g) => {
          const [u, v] = spots[i % 14],
            z = Math.sqrt(Math.max(0.1, 1 - u * u));
          return O(
            32 + u * r,
            y - v * h * L(0.92, 0.8, u * u) * (0.3 + 0.7 * z) - 1,
            4.4 * dot * g * (0.62 + 0.38 * z),
            "#fffaf0",
            4 * dot * g,
          );
        }),
      ),
    ],
  ];
};
/** 毡房。wall 墙多高，dome 顶多高，bulge 多鼓，lace 花边多宽，tri 几个三角，ropes 几根绳 */
export const yurt = (
  o: {
    wall?: number;
    dome?: number;
    bulge?: number;
    lace?: number;
    tri?: number;
    ropes?: number;
    top?: "sky" | "pipe";
    c?: string;
    wide?: number;
  } = {},
): Parts => {
  const {
      wide = 1,
      wall = 20,
      dome = 18,
      bulge = 0.45,
      lace = 5.5,
      tri = 9,
      ropes = 5,
      top = "sky",
      c = "#4f9f97",
    } = o,
    y = 58 - wall,
    b = bulge * 9,
    t = y - dome,
    /* 离正中 u 格 */
    q = (u: number) => f(32 + u * wide),
    roof = `M${q(-28)} ${f(y + 1)}Q${q(-20 - b * 0.4)} ${f(L(y, t, 0.62) - b)} ${q(-6)} ${f(t)}H${q(6)}Q${q(20 + b * 0.4)} ${f(L(y, t, 0.62) - b)} ${q(28)} ${f(y + 1)}Q32 ${f(y + 5)} ${q(-28)} ${f(y + 1)}Z`,
    n = Math.max(3, Math.round(tri)),
    d = mix(c, "#2f3a50", 0.28);
  return [
    [
      "top",
      top === "pipe"
        ? B(28.5, t - 9, 7, 12, 1.2, K.stone) + B(27, t - 11, 10, 4, 1.4, K.stoneL)
        : O(32, t - 0.4, 7.6, K.woodL, 3.6) +
          O(32, t - 0.8, 5.6, "#ffe9a8", 2.4) +
          S(`M26.500 ${f(t - 0.8)}H37.500M32 ${f(t - 3)}V${f(t + 1.4)}`, K.wood, 1),
    ],
    [
      "wall",
      P(`M${q(-25)} ${f(y)}V55Q32 61 ${q(25)} 55V${f(y)}Z`, "#fbf3e0") +
        P(`M${q(12)} ${f(y)}V58Q${q(20)} 56.500 ${q(25)} 55V${f(y)}Z`, "#e3d5b8", 0.8) +
        S(
          `M${q(-25)} ${f(L(y, 56, 0.62))}Q32 ${f(L(y, 56, 0.62) + 5)} ${q(25)} ${f(L(y, 56, 0.62))}`,
          H.rope,
          1.7,
        ),
    ],
    [
      "lace",
      lace < 0.3
        ? ""
        : S(`M${q(-25)} ${f(y + 2.6)}Q32 ${f(y + 7.6)} ${q(25)} ${f(y + 2.6)}`, d, 2) +
          many(n, (i) => {
            const a = Math.sin(L(-1.4, 1.4, i / n)) * 25.4,
              z = Math.sin(L(-1.4, 1.4, (i + 1) / n)) * 25.4,
              h = (u: number) => y + 2.8 + 4.4 * (1 - (u / 25.4) ** 2);
            return P(
              `M${q(a)} ${f(h(a))}L${q(z)} ${f(h(z))}L${q((a + z) / 2)} ${f(h((a + z) / 2) + lace)}Z`,
              i % 2 ? d : c,
            );
          }),
    ],
    [
      "door",
      B(26, y + 6.5, 12, 52 - y, 1, K.wood) +
        S(`M32 ${f(y + 7)}V58M28.200 ${f(y + 8)}V57M35.800 ${f(y + 8)}V57`, K.woodD, 1.1) +
        `<rect x="25.4" y="${f(y + 6)}" width="13.2" height="${f(52.6 - y)}" rx="1.4" fill="none" stroke="${K.woodL}" stroke-width="1.8"/>`,
    ],
    [
      "dome",
      P(roof, "#fff8e8") +
        clip(
          roof,
          P(
            `M${q(8)} ${f(t - 2)}Q${q(20)} ${f(L(y, t, 0.5))} ${q(14)} ${f(y + 8)}H70V${f(t - 4)}Z`,
            "#e6d8bb",
            0.75,
          ),
        ) +
        S(`M${q(-28)} ${f(y + 1)}Q32 ${f(y + 5.4)} ${q(28)} ${f(y + 1)}`, "#c98f5e", 2),
    ],
    [
      "rope",
      clip(
        roof,
        many(ropes, (_, k) => {
          const u = Math.sin(L(-1.24, 1.24, Math.ceil(ropes) > 1 ? k : 0.5));
          return S(
            `M${q(u * 5)} ${f(t - 1)}Q${q(u * (20 + b * 0.5))} ${f(L(y, t, 0.62) - b * 0.86)} ${q(u * 28)} ${f(y + 5)}`,
            "#c98f5e",
            1.9,
          );
        }),
      ),
    ],
  ];
};
/** 水井。r 井口半宽，ring 井沿多高，ridge 屋脊在哪，up 屋顶一坡多高，rope 桶放下去多少 */
export const well = (
  r: number,
  {
    ring = 15,
    ridge = 7,
    up = 14,
    rope = 0.5,
    pail = 1,
  }: { ring?: number; ridge?: number; up?: number; rope?: number; pail?: number } = {},
): Parts => {
  const y = 58 - ring,
    e = ridge + up,
    d = `M${f(32 - r)} ${f(y)}V55Q32 61 ${f(32 + r)} 55V${f(y)}Z`,
    z = L(e + 5, y + 3, rope);
  return [
    [
      "roof",
      pg(
        [
          [32 - r - 6, e],
          [32 - r - 1, ridge],
          [32 + r + 1, ridge],
          [32 + r + 6, e],
        ],
        K.tile,
        2,
      ) +
        [0.36, 0.7]
          .map((q) =>
            S(
              `M${f(32 - r - L(1, 6, q))} ${f(ridge + up * q)}H${f(32 + r + L(1, 6, q))}`,
              K.tileD,
              Math.min(1.6, up * 0.13),
            ),
          )
          .join("") +
        many(Math.round(r / 2.4), (i, k) =>
          S(
            `M${f(L(32 - r - 3, 32 + r + 3, k))} ${f(ridge + up * (i % 2 ? 0.42 : 0.06))}v${f(up * 0.24)}${i % 2 ? "" : `m0 ${f(up * 0.44)}v${f(up * 0.2)}`}`,
            K.tileD,
            1.1,
          ),
        ),
    ],
    [
      "post",
      B(32 - r - 1, e - 1, 4, y - e + 4, 1.4, K.wood) +
        B(32 + r - 3, e - 1, 4, y - e + 4, 1.4, K.woodD) +
        S(`M${f(32 - r + 1)} ${f(e + 4)}H${f(32 + r - 1)}`, K.wood, 3),
    ],
    [
      "back",
      O(32, y, r + 1.4, K.stoneL, r * 0.27 + 1) +
        O(32, y + 0.4, r - 2.4, "#4f5560", r * 0.2) +
        O(32, y + 2, r - 5, K.waterD, r * 0.11),
    ],
    [
      "pail",
      S(`M32 ${f(e + 4)}V${f(z)}`, H.rope, 1.8) +
        G(
          S("M-4 1Q0-5 4 1", K.iron, 1.2) +
            P("M-4.600 0H4.600L3.600 8.400H-3.600Z", K.woodL) +
            P("M1 0H4.600L3.600 8.400H1Z", K.wood) +
            S("M-4.200 2.600H4.200", K.iron, 1.3),
          `translate(32 ${f(z)}) scale(${f(pail)})`,
        ),
    ],
    [
      "ring",
      /* 前面那半圈石头盖住桶底 */
      clip(
        `M${f(32 - r - 2)} ${f(y)}Q32 ${f(y + r * 0.54 + 2)} ${f(32 + r + 2)} ${f(y)}V66H${f(32 - r - 2)}Z`,
        masonry(d, 32 - r, y - 3, r * 2, ring + 6, 7.4, 5.4) +
          shadeSide(d, 32 + r * 0.42) +
          S(`M${f(32 - r)} ${f(y)}Q32 ${f(y + r * 0.54)} ${f(32 + r)} ${f(y)}`, K.stoneL, 3),
      ),
    ],
  ];
};
/** 玻璃温室，正面。bar 木框多粗，green 里头多少绿植，lit 亮不亮 */
const glass = (o: { bar?: number; green?: number; lit?: number; c?: string; n?: number } = {}): Parts => {
  const { bar = 2.6, green = 0.6, lit = 0, c = "#fff8e6", n = 4 } = o,
    d = "M8 58V30L32 8L56 30V58Z",
    pane = mix("#bfe8e2", "#ffdf8c", lit),
    dark = mix(c, "#8a6a4a", 0.24),
    m = Math.max(2, Math.round(n));
  return [
    [
      "pane",
      P(d, pane) +
        clip(d, P("M14 58L34 8H42L22 58ZM46 58L60 24V40L52 58Z", mix("#e6f8f3", "#fff3c4", lit), 0.75)),
    ],
    [
      "green",
      green < 0.02
        ? ""
        : clip(
            d,
            G(
              bush(16, 60, 4 + 14 * green) +
                bush(48, 60, 4 + 14 * green) +
                bush(32, 60, 3 + 22 * green) +
                (green > 0.5
                  ? flower(16, 44, 5 * green, kinds.pink) + flower(48, 43, 5 * green, kinds.yellow)
                  : ""),
              "",
            ),
          ),
    ],
    [
      "bar",
      clip(
        "M4 60V28L32 2L60 28V60Z",
        many(m - 1, (i) => {
          const x = 8 + ((i + 1) * 48) / m;
          return S(`M${f(x)} 58V${f(30 - 22 * (1 - Math.abs(x - 32) / 24))}`, dark, bar * 0.8);
        }),
      ) +
        S("M8 30H56", dark, bar) +
        S("M8 58V30L32 8L56 30V58", c, bar * 1.3) +
        B(6, 54, 52, 5, 1.4, K.stone) +
        B(6, 54, 52, 2, 1, K.stoneL),
    ],
    [
      "door",
      P(arch(32, 58.6, 13 + bar * 0.6, 20 + bar * 0.4), c) +
        P(arch(32, 58.6, 9.6, 16.6), "#a56d43") +
        S("M32 58V43", "#7d4c2c", 1.1),
    ],
  ];
};

/* ---------- 名字 → 小图 ---------- */
/** 只要其中一件 */
const part = (p: Parts, name: string) => p.find(([n]) => n === name)?.[1] ?? "";
const slim = (id: string) => (/greenhouse|chapel|cottage|timbered/.test(id) ? 1 : 0);
const HUES: [string, string] = [H.gold, H.blue];
/** 门楼：两只石墩、两根木柱，上面架着长条屋顶。gap 门洞多宽，e 檐口在哪，pier 石墩多高，w 石墩多粗 */
export const lodge = (
  gap: number,
  { e = 20, pier = 24, w = 11, up = 13 }: { e?: number; pier?: number; w?: number; up?: number } = {},
): Parts => {
  const a = 32 - gap / 2,
    b = 32 + gap / 2,
    y = 58 - pier,
    /* 木柱的中线 */ p = a - w / 2,
    q = b + w / 2;
  return [
    [
      "post",
      B(p - 2.3, e - 2, 4.6, y - e + 4, 1.2, K.wood) +
        B(q - 2.3, e - 2, 4.6, y - e + 4, 1.2, K.woodD) +
        S(
          `M${f(p)} ${f(e + 8)}L${f(p + 6)} ${f(e + 1)}M${f(q)} ${f(e + 8)}L${f(q - 6)} ${f(e + 1)}`,
          K.wood,
          2.4,
        ),
    ],
    [
      "pier",
      masonry(`M${f(a - w)} ${f(y)}H${f(a)}V58H${f(a - w)}Z`, a - w, y, w, pier, 6, 5) +
        masonry(`M${f(b)} ${f(y)}H${f(b + w)}V58H${f(b)}Z`, b, y, w, pier, 6, 5) +
        B(a - w - 1.4, y - 2, w + 2.8, 3.6, 1.2, K.stoneL) +
        B(b - 1.4, y - 2, w + 2.8, 3.6, 1.2, K.stoneL),
    ],
    [
      "top",
      pg(
        [
          [p - 9.5, e],
          [p - 3.5, e - up],
          [q + 3.5, e - up],
          [q + 9.5, e],
        ],
        K.tile,
        2.2,
      ) +
        S(`M${f(p - 6.5)} ${f(e - up / 2)}H${f(q + 6.5)}`, K.tileD, 1.6) +
        many(Math.round((q - p + 15) / 6), (i, k) =>
          S(
            `M${f(L(p - 5.5, q + 5.5, k))} ${f(i % 2 ? e - up + 0.6 : e - up * 0.43)}v${f(up * 0.41)}`,
            K.tileD,
            1.2,
          ),
        ),
    ],
  ];
};
/** 城门的拱洞，两扇门往里开。open 开几成 */
export const portal = (w: number, h: number, open = 0.5) => {
  const d = arch(32, 60, w, h),
    q = (w / 2) * L(1, 0.24, open),
    leafD = (s: number) =>
      `M${f(32 + (s * w) / 2)} ${f(60 - h)}V62H${f(32 + s * (w / 2 - q))}V${f(60 - h + (1 - q / (w / 2)) * 6)}Z`;
  return (
    P(arch(32, 60, w + 8, h + 4), K.stone) +
    many(7, (i) => {
      const a = L(0.1, 0.9, i / 6) * Math.PI,
        r = w / 2,
        y = 60 - h + r;
      return S(
        `M${f(32 - Math.cos(a) * r)} ${f(y - Math.sin(a) * r)}L${f(32 - Math.cos(a) * (r + 3))} ${f(y - Math.sin(a) * (r + 3))}`,
        K.rim,
        1.4,
      );
    }) +
    P(d, "#5b4a44") +
    clip(
      d,
      P("M20 62L30 46H34L44 62Z", C.soilL, open) +
        [-1, 1]
          .map(
            (s) =>
              P(leafD(s), s < 0 ? "#b0774a" : "#8d5b38") +
              S(`M${f(32 + s * (w / 2 - q * 0.5))} ${f(60 - h)}V62`, "#6b4630", 1.2) +
              S(
                `M${f(32 + (s * w) / 2)} ${f(60 - h * 0.62)}H${f(32 + s * (w / 2 - q * 0.8))}M${f(32 + (s * w) / 2)} ${f(60 - h * 0.24)}H${f(32 + s * (w / 2 - q * 0.8))}`,
                K.iron,
                2,
              ),
          )
          .join(""),
    )
  );
};
/** 夜里的门口：门两边各挂一盏方灯，光往下洒。wide 门多宽，stair 门前有没有台阶 */
const doorway = (t: number, wide: number, stair: boolean) => {
  const lamp = (x: number, s: number) =>
    G(
      P("M-3.500 9L-10 36H10L3.500 9Z", K.glow, 0.34 * t) +
        S(`M${-s * 8}-6H0V-3`, "#2f3446", 2.2) +
        P("M-6.500 0L-2.500-5H2.500L6.500 0Z", "#2f3446") +
        P("M-5.500 0H5.500L4 11H-4Z", "#2f3446") +
        P("M-3.700 1.600H3.700L2.700 9.400H-2.700Z", mix("#66708c", "#ffe08a", t)) +
        S("M0 1.500V9.500", "#2f3446", 1.2) +
        B(-3, 11, 6, 2, 0.8, "#2f3446"),
      `translate(${x} 22) scale(1.12)`,
    );
  return (
    dusk(
      masonry("M-2-12H66V70H-2Z", -2, -12, 70, 82, 13, 8) +
        P(arch(32, 58, wide + 8, 46), K.stoneL) +
        P(arch(32, 58, wide, 42), "#9a6238") +
        many(3, (i) => S(`M${f(32 - wide / 2 + ((i + 1) * wide) / 4)} 20V58`, "#6b4326", 1.4)) +
        S(
          `M${f(32 - wide / 2)} 28H${f(32 + wide / 2)}M${f(32 - wide / 2)} 48H${f(32 + wide / 2)}`,
          K.iron,
          2.6,
        ) +
        O(32 + wide * 0.28, 39, 1.8, H.gold) +
        (stair
          ? B(12, 50, 40, 5, 1, K.stoneL) + B(8, 55, 48, 14, 1, K.stone)
          : B(-2, 57, 68, 12, 0, C.soilX)),
      L(0.62, 0.5, t),
    ) +
    lamp(9, 1) +
    lamp(55, -1)
  );
};
const gateWall = () => mute(rampart(-4, 68, 18, 7), 0.6);

export const build: Rule[] = [
  /* 原来套了别的东西的图，换成自己的 */
  [/门洞多宽/, sky((t) => show(lodge(L(8, 32, t)), "pier", "post")), /gatehouse/],
  [/门洞多宽/, sky((t) => gateWall() + portal(L(11, 38, t), 32, 0.75)), /city-gate/],
  [/门洞多高/, sky((t) => gateWall() + portal(22, L(16, 38, t), 0.75)), /city-gate/],
  [/门开多大/, sky((t) => gateWall() + portal(28, 34, t)), /city-gate/],
  /* 进深、面宽、墙高：同一间斜着看的小屋 */
  ...nooks((id, t) => show(nook(id, { d: L(5, 31, t), w: 24 }), "side", "roof", "back"), /多深/),
  ...nooks((id, t) => show(nook(id, { w: L(13, 42, t), d: 12 }), "front", "roof"), /^多宽/),
  ...nooks((id, t) => show(nook(id, { h: L(8, 27 + slim(id), t), d: 15 }), "front", "side"), /墙多高/).filter(
    ([, , only]) => !/pavilion|tea|market|timbered/.test(only!.source),
  ),
  [/柱子多高/, sky((t) => show(nook("pavilion", { h: L(9, 30, t), w: 28 }), "front", "back")), /pavilion/],
  [/柱子多高/, sky((t) => show(tea({ post: L(9, 27, t) }), "post")), /tea-house/],
  [/柱子多高/, sky((t) => show(market({ post: L(20, 39, t), rise: 9 }), "post")), /market/],
  /* 屋顶、屋檐、台子也用各自的样子 */
  ...nooks((id, t) => show(nook(id, { rise: L(0.42, 1.62, t), d: 14, h: 15 }), "roof"), /屋顶多陡/).filter(
    ([, , only]) => !/tea|market/.test(only!.source),
  ),
  [
    /屋顶多陡/,
    sky((t) => showStone(tower(27, 18, L(9, 31, t)), "roof")),
    /tower|city|castle|mill|lighthouse/,
  ],
  [/屋檐伸多远/, sky((t) => showStone(tower(27, L(13.5, 29, t), 18), "roof")), /tower/],
  [/屋顶多陡/, sky((t) => show(tea({ up: L(9, 28, t), post: 17 }), "roof")), /tea-house/],
  [/屋檐伸多远/, sky((t) => show(tea({ eave: L(-1.4, 2, t) }), "roof")), /tea-house/],
  [/台子多高/, sky((t) => show(tea({ base: L(3, 19, t), post: 15, up: 13 }), "floor")), /tea-house/],
  /* 塔 */

  [/墙多高/, sky((t) => showStone(tower(L(13, 44, t)), "wall")), /^tower/],
  [/墙多高/, sky((t) => show(windmill(L(14, 38, t)), "wall")), /mill/],
  [/塔身多高/, sky((t) => show(beacon({ h: L(12, 42, t) }), "body", "stripe", "foot")), /lighthouse/],
  [/塔身多高/, sky((t) => showStone(belfry({ h: L(7, 34, t), loft: 13 }), "body")), /bell-tower/],
  [
    /钟亭多高/,
    sky((t) => showStone(belfry({ h: 15, loft: L(8, 30, t), s: L(0.34, 0.8, t) }), "loft", "bell")),
  ],
  [/钟多大/, air((t) => bigBell(L(0.75, 2, t), K.stone, K.stoneD)), /bell-tower/],
  [/钟多大/, air((t) => bigBell(L(0.75, 2, t), K.wall, K.wallD)), /chapel/],
  [/条纹颜色换着来/, sky((t) => trio((c) => whole(beacon({ c, deck: 0.5 })), H.red, t, HUES, 0.8, 21))],
  [/台子伸多远/, sky((t) => show(beacon({ deck: L(0.2, 2.6, t) }), "deck", "rail")), /lighthouse/],
  [/栏杆/, sky((t) => show(beacon({ rail: t, deck: 1.6 }), "rail")), /lighthouse/],
  [/灯室多高/, sky((t) => show(beacon({ room: L(0.5, 1.9, t), h: 29 }), "room")), /lighthouse/],
  /* 小教堂 */
  [/钟楼多宽/, sky((t) => show(chapel({ w: L(7, 21, t) }), "tower", "bell", "spire"))],
  [/尖顶多高/, sky((t) => show(chapel({ spire: L(5, 23, t) }), "spire"))],
  /* 城墙、城门、城堡 */
  [/墙多高/, sky((t) => showStone(cityWall({ h: L(10, 34, t), gap: 44, over: 7 }), "wall")), /city-wall/],
  [/隔多远一座塔/, sky((t) => showStone(cityWall({ gap: L(17, 54, t), r: 6, h: 22 }), "tower"))],
  [/塔多粗/, sky((t) => showStone(cityWall({ r: L(5.4, 15, t), gap: 46, h: 20 }), "tower")), /city-wall/],
  [
    /塔比墙高多少/,
    sky((t) => showStone(cityWall({ over: L(0, 21, t), h: 19, gap: 44, r: 8 }), "tower")),
    /city-wall/,
  ],
  [
    /垛口多宽/,
    sky((t) => {
      const w = L(5, 17, t),
        n = Math.ceil(80 / (w * 1.8)) + 1,
        m = n % 2 ? n : n + 1;
      return (
        mute(masonry("M-2 38H66V66H-2Z", -2, 38, 70, 28, 13, 8), 0.5) +
        B(-2, 34, 68, 6, 1.4, K.stoneL) +
        many(m, (i) => {
          const x = 32 + (i - (m - 1) / 2) * w * 1.8 - w / 2;
          return (
            B(x, 17, w, 20, 1.8, K.stone) +
            B(x + w * 0.68, 17, w * 0.32, 20, 1.6, K.stoneD, 0.8) +
            B(x, 17, w, 4, 1.6, K.stoneL)
          );
        })
      );
    }, 66),
  ],
  [/墙多高/, sky((t) => showStone(cityGate({ h: L(17, 42, t), over: 5 }), "wall")), /city-gate/],
  [/塔多粗/, sky((t) => showStone(cityGate({ r: L(5.4, 14, t) }), "tower")), /city-gate/],
  [/塔比墙高多少/, sky((t) => showStone(cityGate({ over: L(-1, 23, t), h: 26 }), "tower")), /city-gate/],
  [/旗子/, sky((t) => showStone(cityGate({ flag: t, over: 5, h: 30 }), "flag")), /city-gate/],
  [/门口两盏灯/, air((t) => doorway(t, 24, false)), /city-gate/],
  [/主楼多高/, sky((t) => showStone(castle({ keep: L(15, 36, t), back: 13 }), "keep"))],
  [/塔多粗/, sky((t) => showStone(castle({ r: L(4.6, 12.5, t) }), "tower")), /castle/],
  [/塔比墙高多少/, sky((t) => showStone(castle({ over: L(-2, 18, t), keep: 25 }), "tower")), /castle/],
  [/后面的塔再高多少/, sky((t) => showStone(castle({ back: L(5, 28, t), keep: 21 }), "high"))],
  [/台阶多高/, sky((t) => showStone(castle({ steps: L(0, 17, t), keep: 25, back: 12 }), "step"))],
  [/旗子/, sky((t) => showStone(castle({ flag: t, keep: 21, back: 7, over: 3 }), "flag")), /castle/],
  [/门口两盏灯/, air((t) => doorway(t, 20, true)), /castle/],
  /* 树屋 */
  [/木台多高/, sky((t) => show(treehouse({ deck: L(9, 32, t) }), "deck", "ladder"))],
  [/屋子多宽/, sky((t) => show(treehouse({ w: L(11, 31, t), deck: 19 }), "house", "roof"))],
  [/墙多高/, sky((t) => show(treehouse({ h: L(6, 21, t), deck: 17 }), "house")), /treehouse/],
  [
    /秋千/,
    sky((t) => inside(zoom(show(treehouse({ swing: t, deck: 25 }), "swing"), 1.3, 58, 57))),
    /treehouse/,
  ],
  [/栏杆/, sky((t) => inside(zoom(show(treehouse({ rail: t, w: 15 }), "rail"), 1.3, 32, 48))), /treehouse/],
  /* 集市 */
  [/棚顶多高/, sky((t) => show(market({ rise: L(2, 20, t) }), "cloth"))],
  [/棚子伸多远/, sky((t) => show(market({ out: L(-5, 8, t), rise: 12 }), "cloth"))],
  [/垂边多长/, sky((t) => show(market({ drape: L(0, 13, t), rise: 10, goods: 2, desk: 13 }), "cloth"))],
  [/几道条纹/, sky((_, v) => show(market({ stripes: v, rise: 17, post: 26 }), "cloth")), /market/],
  [/摆几堆货/, sky((_, v) => show(market({ goods: v, desk: 15, post: 33, rise: 8, drape: 3 }), "goods"))],
  [
    /台子多高/,
    sky((t) => show(market({ desk: L(9, 27, t), post: 34, rise: 8, goods: 3 }), "desk", "goods")),
    /market/,
  ],
  [
    /布的颜色换着来/,
    paper((t) =>
      /* 三幅棚布一上一下叠着 */
      [H.gold, H.red, "#5fae9c"]
        .map((q, j) => {
          const c = mix(H.red, q, t),
            y = 5 + j * 19;
          return (
            many(6, (i) => {
              const x = 5 + i * 9;
              return (
                B(x, y, 9.2, 11, 0, i % 2 ? "#fffaf0" : c) +
                P(`M${x} ${y + 10}h9.200v2q-4.600 6-9.200 0Z`, i % 2 ? "#e2d8c2" : mix(c, "#3a3f66", 0.24))
              );
            }) + B(3, y - 2, 60, 3.6, 1.6, K.wood)
          );
        })
        .join(""),
    ),
  ],
  /* 茅草屋 */
  [/草顶多厚/, sky((t) => show(thatch({ thick: L(-2, 16, t) }), "straw", "braid"))],
  [/草辫多粗/, sky((t) => show(thatch({ braid: L(1.6, 9, t), thick: 5 }), "braid"))],
  /* 木架楼 */
  [/一层多高/, sky((t) => show(timber({ h1: L(9, 27, t), h2: 11 }), "one", "onebeam"))],
  [/二层多高/, sky((t) => show(timber({ h2: L(7, 23, t), h1: 15 }), "two", "twobeam"))],
  [/二层挑出多少/, sky((t) => show(timber({ jut: L(0, 9, t) }), "two", "twobeam", "jut"))],
  [
    /窗台花箱/,
    paper(
      (t) =>
        B(9, 4, 46, 40, 4, K.wood) +
        B(14, 9, 36, 31, 2, K.glow) +
        B(14, 9, 36, 10, 2, K.glowL) +
        S("M32 9V40M14 24H50", K.wood, 3) +
        on(
          t,
          many(7, (i) =>
            leaf(12 + i * 6.7, 47, 12, 4.4, -90 + (i - 3) * 14, i % 2 ? C.grass : C.grassD, C.grassX, false),
          ) +
            [14, 25, 39, 50]
              .map((x, i) => flower(x, 37 - (i % 2) * 4, 6.4, i % 2 ? kinds.white : kinds.pink))
              .join("") +
            flower(32, 38, 6.4, kinds.yellow) +
            B(6, 45, 52, 12, 2.4, K.wood) +
            B(6, 45, 52, 4, 2, K.woodL),
        ),
    ),
  ],
  /* 茶亭 */
  [/都是两层顶/, sky((t) => show(tea({ two: t, post: 16 }), "two"))],
  [/檐下两盏灯/, night((t) => dusk(whole(tea({ post: 21 })), 0.42) + tea({ lamp: t, post: 21 })[6][1])],
  [/檐角翘多高/, sky((t) => show(tea({ curl: L(-1, 13, t) }), "roof"))],
  [
    /窗格多大/,
    paper((t) => {
      const n = Math.round(L(6, 2, t));
      return (
        B(6, 4, 52, 56, 3, "#8d5b38") +
        lattice(11, 9, 42, 46, "#8d5b38", n, n).replaceAll('stroke-width="1.1"', 'stroke-width="2.6"')
      );
    }),
  ],
  /* 蘑菇屋 */
  [/墙多高/, sky((t) => show(shroom({ wall: L(9, 31, t), h: 21 }), "wall")), /mushroom/],
  [/伞多高/, sky((t) => show(shroom({ h: L(12, 40, t), wall: 18 }), "cap", "dot")), /mushroom/],
  [/伞伸多远/, sky((t) => show(shroom({ r: L(18, 31, t) }), "cap", "dot"))],
  [/伞多平/, sky((t) => show(shroom({ flat: L(-0.9, 1.25, t) }), "cap", "dot"))],
  [
    /几个白点/,
    sky(
      (_, v) =>
        mute(whole(shroom({ dots: 0, h: 29, wall: 17 })), 0.24) +
        part(shroom({ dots: v, h: 29, wall: 17, dot: 0.94 }), "dot"),
    ),
  ],
  [
    /白点多大/,
    sky(
      (t) =>
        mute(whole(shroom({ dots: 0, h: 29, wall: 17 })), 0.24) +
        part(shroom({ dots: 5, h: 29, wall: 17, dot: L(0.45, 1.6, t) }), "dot"),
    ),
  ],
  [
    /旁边长一朵小的/,
    sky((t) => mute(G(whole(shroom()), "translate(-8 5) scale(.92)")) + part(shroom({ baby: t }), "baby")),
  ],
  [
    /伞的颜色换着来/,
    sky((t) => {
      const one = (x: number, y: number, k: number, c: string) =>
        G(
          whole(shroom({ c: mix(H.red, c, t), dots: 5 })),
          `translate(${f(x - 32 * k)} ${f(y - 58 * k)}) scale(${k})`,
        );
      return one(32, 47, 0.7, H.red) + one(16.5, 60, 0.6, "#e0a33f") + one(48, 60, 0.6, "#5fa392");
    }, 47),
  ],
  /* 毡房 */
  [/墙多高/, sky((t) => show(yurt({ wall: L(10, 31, t), dome: 15 }), "wall")), /yurt/],
  [/圆顶多高/, sky((t) => show(yurt({ dome: L(6, 32, t) }), "dome", "rope", "top"))],
  [/圆顶多鼓/, sky((t) => show(yurt({ bulge: L(-0.9, 1.5, t), dome: 22 }), "dome", "rope"))],
  [/花边多宽/, sky((t) => show(yurt({ lace: L(0, 13, t), tri: 7, wall: 26, dome: 15 }), "lace"))],
  [/几个三角/, sky((t) => show(yurt({ tri: L(3, 18, t), lace: 9, wall: 26, dome: 15 }), "lace"))],
  [/几根绳子/, sky((_, v) => show(yurt({ ropes: v * 0.62, dome: 24, bulge: 0.7, wall: 17 }), "rope"))],
  [
    /花边颜色换着来/,
    paper((t) =>
      [H.gold, H.red, "#4f9f97"]
        .map((q, j) => {
          const c = mix(H.red, q, t),
            y = 4 + j * 19.5;
          return (
            B(-2, y, 68, 17, 0, "#fffaf0") +
            B(-2, y, 68, 4, 0, mix(c, "#2f3a50", 0.28)) +
            many(5, (i) => P(`M${-3 + i * 14} ${y + 4}h14l-7 9.500Z`, i % 2 ? mix(c, "#2f3a50", 0.28) : c))
          );
        })
        .join(""),
    ),
  ],
  /* 水井、温室 */
  [/井口多宽/, sky((t) => showStone(well(L(9, 24, t), { pail: 0.9 }), "ring", "back"))],
  [/木框多粗/, sky((t) => show(glass({ bar: L(1.2, 5.6, t), green: 0 }), "bar", "door", "pane"))],
  [/里面的绿植/, sky((t) => show(glass({ green: t }), "green", "pane"))],
  [
    /夜里亮灯/,
    night(
      (t) =>
        (t > 0.02 ? O(32, 38, 30, K.glow, 24, 0.22 * t) : "") +
        dusk(whole(glass({ green: 0.7 })), L(0.6, 0.34, t)) +
        G(
          glass({ lit: 1 })[0][1] +
            dusk(glass({ green: 0.7 })[1][1], 0.3) +
            dusk(
              glass()
                .slice(2)
                .map(([, q]) => q)
                .join(""),
              0.3,
            ),
          "",
          t,
        ),
    ),
  ],
  [/格子多宽/, sky((t) => show(glass({ n: L(9, 2, t), green: 0, bar: 3.2 }), "bar", "pane")), /greenhouse/],
];

/* ---------- 几选一 ---------- */
const PAINT = "#fff8e6",
  RAW = "#b9804f";
/** 方塔露出两个面，圆塔上沿是一圈，凑近了好认 */
const square = (x: number, y: number, r: number) => {
  const d = r * 0.72,
    e = -d * 0.42,
    a = x - r * 0.92,
    b = x + r * 0.5,
    top = (x0: number, y0: number, n: number, dx: number, dy: number, c: string) =>
      many(n, (i) => {
        const u = x0 + i * dx,
          z = y0 + i * dy;
        return B(u, z - r * 0.42, r * 0.34, r * 0.5, 1, c);
      });
  return (
    clip(
      path([
        [b, y],
        [b + d, y + e],
        [b + d, 60],
        [b, 60],
      ]),
      masonry(`M${b} -5H70V70H${b}Z`, b, -6, 30, 70, 6, 5, K.stoneD) + B(b, -6, 40, 80, 0, "#4c4a52", 0.2),
    ) +
    masonry(
      path([
        [a, y],
        [b, y],
        [b, 60],
        [a, 60],
      ]),
      a,
      y,
      b - a,
      60 - y,
      7.4,
      5,
    ) +
    windowAt((a + b) / 2, y + 12, 0.7, 2) +
    [0.42, 0.98]
      .map((k) => B(b + d * k - r * 0.14, y - 2 + e * k - r * 0.4, r * 0.28, r * 0.46, 1, K.stoneD))
      .join("") +
    pg(
      [
        [a - 1.4, y - 2],
        [b + 1, y - 2],
        [b + 1, y + 1.4],
        [a - 1.4, y + 1.4],
      ],
      K.stoneL,
      1,
    ) +
    pg(
      [
        [b + 1, y - 2],
        [b + d + 1.4, y + e - 2],
        [b + d + 1.4, y + e + 1.4],
        [b + 1, y + 1.4],
      ],
      K.stone,
      1,
    ) +
    top(a - 1.4, y - 2, 3, (b - a + 2.4 - r * 0.34) / 2, 0, K.stone)
  );
};
const shapes = (k: string) =>
  k === "mix"
    ? square(17, 27, 11) + turret(48, 25, 10.5, true, false, 60, true)
    : k === "square"
      ? square(31, 23, 18)
      : turret(32, 21, 16, true, false, 60, true);
const tops = (k: string) =>
  k === "mix"
    ? turret(17, 32, 10, true, true) + turret(47, 25, 10.5, true, false)
    : k === "tiled"
      ? turret(32, 31, 15.5, true, true)
      : turret(32, 22, 17, true, false);
const each = <T extends string>(keys: readonly T[], draw: (k: T) => string) =>
  Object.fromEntries(keys.map((k) => [k, sky(() => draw(k))]));
export const buildPicks: Pick[] = [
  [/塔的样子/, each(["mix", "square", "round"], shapes)],
  [/塔顶/, each(["mix", "tiled", "open"], tops)],
  [
    /钟楼在哪/,
    each(["mix", "ridge", "side"], (k) =>
      k === "mix"
        ? pair(whole(chapel()), whole(chapel({ side: true })))
        : whole(chapel({ side: k === "side" })),
    ),
  ],
  [
    /墙的料/,
    each(["mix", "plaster", "stone"], (k) =>
      k === "mix"
        ? clip("M-2-20H32V70H-2Z", whole(thatch())) +
          clip("M32-20H66V70H32Z", G(whole(thatch({ stone: true })), "translate(64 0) scale(-1 1)"))
        : show(thatch({ stone: k === "stone" }), "wall", "shade"),
    ),
  ],
  [
    /烟囱/,
    each(["mix", "yes", "no"], (k) =>
      k === "mix"
        ? pair(whole(thatch({ stack: 1 })), whole(thatch()))
        : k === "yes"
          ? show(thatch({ stack: 1, thick: 6 }), "stack")
          : whole(thatch({ thick: 6 })),
    ),
    /thatched/,
  ],
  [
    /四面怎么围/,
    each(["mix", "half", "open", "shut"], (k) =>
      k === "mix"
        ? pair(whole(tea({ shut: 0 })), whole(tea({ shut: 1 })))
        : whole(tea({ shut: k === "half" ? 0.5 : k === "open" ? 0 : 1, post: 22 })),
    ),
  ],
  [
    /^顶上$/,
    each(["mix", "sky", "pipe"], (k) =>
      k === "mix"
        ? pair(whole(yurt({ top: "sky" })), whole(yurt({ top: "pipe" })))
        : show(yurt({ top: k as "sky", wall: 17 }), "top"),
    ),
  ],
  [
    /木框的料/,
    each(["mix", "white", "wood"], (k) =>
      k === "mix"
        ? clip("M-2-20H32V70H-2Z", whole(glass({ c: PAINT }))) +
          clip("M32-20H66V70H32Z", whole(glass({ c: RAW })))
        : whole(glass({ c: k === "white" ? PAINT : RAW, bar: 3 })),
    ),
  ],
];
