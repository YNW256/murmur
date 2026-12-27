import * as T from "three";
import { blend, dice, ink, lump, place, smooth, type V3 } from "../../engine/kit/clay";
import {
  num,
  str,
  type Asset,
  type Block,
  type Detail,
  type Foot,
  type Values,
} from "../../engine/things/types";
import { stoneInk } from "../houses/wall";
import { BARE } from "./edging";
import { block, pillow } from "./hew";
import { onSite, FEW } from "./spot";
import { creep, vine, type Face } from "./vine";
import { vineKnobs, vineLook } from "./wall-kit";

/* 月洞门：一小段粉墙，当中一个圆门洞，墙头压着小青瓦。洞也有八角的、海棠的；墙头也有起伏的云墙 */

const WALL = "#f2e9da",
  TILE = "#7f8088";
type Size = { R: number; half: number; D: number; cy: number; H: number };
const sizeOf = (v: Values): Size => {
  const R = num(v, "wide") / 2,
    cy = R * 0.93;
  return { R, half: R + num(v, "side"), D: num(v, "deep") / 2, cy, H: cy + R + num(v, "over") };
};
/** 门洞的边离圆心多远 */
const reach = (kind: string, R: number, a: number) => {
  if (kind === "eight") {
    const q = Math.PI / 4,
      m = (((a % q) + q) % q) - q / 2;
    return (R * 1.02 * Math.cos(q / 2)) / Math.cos(m);
  }
  if (kind === "lobes") {
    /* 海棠：上下左右四个圆瓣 */
    const q = Math.PI / 2,
      m = ((((a + q / 2) % q) + q) % q) - q / 2,
      d = R * 0.46,
      r = R * 0.6;
    return d * Math.cos(m) + Math.sqrt(Math.max(0, r * r - (d * Math.sin(m)) ** 2));
  }
  return R;
};
/** 墙头在 x 这里多高 */
const crest = (v: Values, g: Size, x: number) =>
  str(v, "top") === "cloud" ? g.H + 0.075 * Math.cos((x / g.half) * Math.PI) - 0.03 : g.H;

const build = (v: Values, i: number, detail: Detail) => {
  const l = lump(),
    into = l.solid,
    r = dice(i * 53 + 11),
    g = sizeOf(v),
    { R, half, D, cy } = g,
    kind = str(v, "hole"),
    far = detail === 2,
    wall = ink(str(v, "wall")),
    pale = blend(wall, ink("#fffaf0"), 0.4),
    damp = blend(wall, ink("#8d8a7c"), 0.34),
    stone = stoneInk(str(v, "stone")),
    N = far ? 24 : detail ? 32 : 48,
    low = -0.12;
  /* 一圈方向：均匀分，再加上四个墙角和墙头的弯 */
  const corners = [
      [half, low],
      [half, crest(v, g, half)],
      [-half, crest(v, g, -half)],
      [-half, low],
    ].map(([x, y]) => Math.atan2(y - cy, x)),
    angles = [...Array.from({ length: N }, (_, k) => (k / N) * Math.PI * 2 - Math.PI), ...corners].sort(
      (a, b) => a - b,
    ),
    /** 从圆心往这个方向走，碰到墙的外沿 */
    outer = (a: number): [number, number] => {
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const side = Math.min(Math.abs(c) > 1e-6 ? half / Math.abs(c) : 1e9, s < 0 ? (low - cy) / s : 1e9);
      let t = Math.min(side, 1.5);
      /* 墙头是弯的：先猜一个高度，再照那里的墙头改几回 */
      if (s > 0)
        for (let k = 0; k < 8; k++)
          t = Math.min(side, (crest(v, g, Math.max(-half, Math.min(half, c * t))) - cy) / s);
      return [c * t, cy + s * t];
    },
    rimW = 0.052,
    inner = (a: number, more = 0): [number, number] => {
      const q = reach(kind, R, a) + more;
      return [Math.cos(a) * q, cy + Math.sin(a) * q];
    },
    tone = (y: number, x: number) => {
      /* 粉墙：脚下一道潮气，越往上越干净，再有几块深浅不一 */
      const patch = Math.sin(x * 5.1 + i) * Math.sin(y * 6.3 + i * 2) * 0.5;
      return blend(blend(wall, pale, 0.5 + patch * 0.5), damp, smooth(0.34, 0.02, y + patch * 0.05) * 0.75);
    },
    put = (p: V3, n: V3, c: T.Color, open = 1, edge = 0) =>
      into.put({ p, n, ink: c, skin: [p[0] + p[2], p[1]], open, edge }, "plaster", 7);
  /* 两面墙：从洞边到外沿分两圈，颜色才有过渡 */
  for (const z of [1, -1]) {
    const rows = angles.map((a) => {
      const [x0, y0] = inner(a, rimW * 0.6),
        [x1, y1] = outer(a);
      return [0, 0.35, 1].map((t) => {
        const [x, y] = [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t];
        return put([x, y, z * D], [0, 0, z], tone(y, x), 0.75 + 0.25 * smooth(0, 0.16, y));
      });
    });
    rows.forEach((a, k) => {
      const b = rows[(k + 1) % rows.length];
      for (const e of [0, 1])
        if (z > 0) into.quad(a[e], a[e + 1], b[e + 1], b[e]);
        else into.quad(a[e], b[e], b[e + 1], a[e + 1]);
    });
  }
  /* 两头的侧面 */
  for (const s of [1, -1]) {
    const top = crest(v, g, half),
      q = [
        [low, D],
        [low, -D],
        [top, -D],
        [top, D],
      ].map(([y, z]) => put([s * half, y, z], [s, 0, 0], tone(y, z), 0.75 + 0.25 * smooth(0, 0.16, y)));
    if (s > 0) into.quad(q[0], q[1], q[2], q[3]);
    else into.quad(q[3], q[2], q[1], q[0]);
  }
  /* 洞口一圈青砖：一块挨一块，比墙面高出来一点 */
  const bricks = far ? 16 : Math.round((R * 2 * Math.PI) / 0.105),
    c0 = ink(stone.base),
    c1 = ink(stone.light),
    edge = ink(stone.edge),
    F = D + 0.013;
  for (let k = 0; k < bricks; k++) {
    const a0 = (k / bricks) * Math.PI * 2,
      a1 = ((k + 1) / bricks) * Math.PI * 2,
      /* 一块深一块浅，不留缝：留了缝，洞口就漏出一道道亮线 */
      c = blend(c0, c1, r() * 0.7).multiplyScalar(r.of(0.86, 1.08)),
      m = kind === "round" ? 1 : 2;
    for (let e = 0; e < m; e++) {
      const [b0, b1] = [a0 + ((a1 - a0) * e) / m, a0 + ((a1 - a0) * (e + 1)) / m],
        [p0, p1, q0, q1] = [inner(b0), inner(b1), inner(b0, rimW), inner(b1, rimW)],
        am = (b0 + b1) / 2,
        n: V3 = [-Math.cos(am), -Math.sin(am), 0],
        st = (p: V3, nn: V3, col: T.Color, ed = 0) =>
          into.put({ p, n: nn, ink: col, skin: [p[2], am * R], edge: ed }, "tile", k + 3);
      /* 洞里面那一圈 */
      const t = [st([...p0, F], n, c), st([...p1, F], n, c), st([...p1, -F], n, c), st([...p0, -F], n, c)];
      into.quad(t[0], t[3], t[2], t[1]);
      for (const z of [1, -1]) {
        /* 正面，里口留一道浅边 */
        const lip = far ? 0 : 0.0065,
          [i0, i1] = [inner(b0, lip), inner(b1, lip)],
          f = [
            st([...i0, z * F], [0, 0, z], c),
            st([...q0, z * F], [0, 0, z], c),
            st([...q1, z * F], [0, 0, z], c),
            st([...i1, z * F], [0, 0, z], c),
          ];
        if (z > 0) into.quad(f[0], f[1], f[2], f[3]);
        else into.quad(f[3], f[2], f[1], f[0]);
        if (lip) {
          const nn: V3 = [n[0] * 0.7, n[1] * 0.7, z * 0.7],
            h = [
              st([...p0, z * F], nn, edge, 1),
              st([...i0, z * F], nn, edge, 1),
              st([...i1, z * F], nn, edge, 1),
              st([...p1, z * F], nn, edge, 1),
            ];
          if (z > 0) into.quad(h[0], h[1], h[2], h[3]);
          else into.quad(h[3], h[2], h[1], h[0]);
        }
        /* 外圈的厚 */
        const on: V3 = [-n[0], -n[1], 0],
          w = [
            st([...q0, z * F], on, c),
            st([...q0, z * D * 0.98], on, c),
            st([...q1, z * D * 0.98], on, c),
            st([...q1, z * F], on, c),
          ];
        if (z > 0) into.quad(w[0], w[1], w[2], w[3]);
        else into.quad(w[3], w[2], w[1], w[0]);
      }
    }
  }
  /* 墙脚：一溜条石 */
  const door = Math.sqrt(Math.max(0, reach(kind, R, -Math.PI / 2 + 0.6) ** 2 - cy * cy * 0.7));
  for (const s of [-1, 1]) {
    const x0 = Math.max(door * 0.6, R * 0.62) + 0.05,
      n = Math.max(1, Math.round((half - x0) / 0.26));
    for (let k = 0; k < n; k++) {
      const w = (half + 0.012 - x0) / n;
      into.add(
        block(
          {
            half: [w / 2 - 0.002, 0.075, D + 0.02],
            knocks: [8, 4, 0][detail],
            depth: 0.009,
            weigh: pillow,
            seed: i * 9 + k + s,
          },
          stone,
          { bevel: 0, foot: 0.3 },
        ),
        place([s * (x0 + w * (k + 0.5)), 0.03 + r.of(-0.006, 0.006), 0]),
      );
    }
  }
  /* 墙头：两坡小青瓦。底下一条滴水的线，瓦垄一道道横过去，脊上压一根 */
  const tile = ink(str(v, "tile")),
    tLight = blend(tile, ink("#f4eee2"), 0.34),
    tDeep = blend(tile, ink("#3f3b4a"), 0.36),
    m = far ? 10 : detail ? 20 : 28,
    out = D + 0.075,
    rise = 0.072,
    at = (x: number) => crest(v, g, Math.max(-half, Math.min(half, x))),
    wide = half + 0.035;
  for (const z of [1, -1]) {
    const row = Array.from({ length: m + 1 }, (_, k) => {
      const x = -wide + (2 * wide * k) / m,
        y = at(x),
        nn = new T.Vector3(0, out, z * rise).normalize().toArray() as V3;
      return [
        into.put({ p: [x, y + rise + 0.012, 0], n: nn, ink: tile, skin: [x, 0] }, "tile", 5),
        into.put({ p: [x, y + 0.012, z * out], n: nn, ink: tile, skin: [x, 0.1] }, "tile", 5),
        into.put({ p: [x, y + 0.012, z * out], n: [0, 0, z], ink: tDeep, skin: [x, 0] }, "tile", 6),
        into.put({ p: [x, y - 0.014, z * out * 0.97], n: [0, 0, z], ink: tDeep, skin: [x, 0.03] }, "tile", 6),
        into.put(
          { p: [x, y - 0.014, z * out * 0.97], n: [0, -1, 0], ink: tDeep, skin: [x, 0], open: 0.6 },
          "tile",
          7,
        ),
        into.put(
          { p: [x, y - 0.014, z * D * 0.9], n: [0, -1, 0], ink: tDeep, skin: [x, 0.1], open: 0.5 },
          "tile",
          7,
        ),
      ];
    });
    for (let k = 0; k < m; k++)
      for (const e of [0, 2, 4]) {
        const f = [row[k][e], row[k][e + 1], row[k + 1][e + 1], row[k + 1][e]];
        if (z < 0) f.reverse();
        into.quad(f[0], f[1], f[2], f[3]);
      }
  }
  /* 瓦垄 */
  const ribs = far ? 0 : Math.round((wide * 2) / 0.088);
  for (let k = 0; k <= ribs && ribs; k++) {
    const x = -wide + 0.012 + ((wide * 2 - 0.024) * k) / ribs,
      y = at(x),
      rr = 0.0165,
      c = blend(tile, tLight, r() * 0.5).multiplyScalar(r.of(0.94, 1.06)),
      a = detail ? 3 : 5;
    for (const z of [1, -1]) {
      const [p, q] = [
          [y + rise + 0.012, 0],
          [y + 0.012, z * (out + 0.008)],
        ],
        ids = Array.from({ length: a + 1 }, (_, e) => {
          const t = (e / a) * Math.PI,
            n: V3 = [-Math.cos(t), Math.sin(t) * 0.86, z * Math.sin(t) * 0.5];
          return [p, q].map(([h, zz]) =>
            into.put(
              {
                p: [x - Math.cos(t) * rr, h + Math.sin(t) * rr, zz],
                n,
                ink: blend(c, tLight, Math.max(0, n[1]) * 0.5),
                skin: [t * rr, zz],
              },
              "tile",
              k,
            ),
          );
        });
      for (let e = 0; e < a; e++) {
        const f = [ids[e][0], ids[e][1], ids[e + 1][1], ids[e + 1][0]];
        if (z < 0) f.reverse();
        into.quad(f[0], f[1], f[2], f[3]);
      }
      /* 垄头的圆瓦当 */
      const hub = into.put(
          { p: [x, y + 0.012 + rr * 0.2, z * (out + 0.0085)], n: [0, 0, z], ink: tLight, skin: [0, 0] },
          "tile",
          k,
        ),
        disc = Array.from({ length: 7 }, (_, e) => {
          const t = (e / 7) * Math.PI * 2;
          return into.put(
            {
              p: [
                x + Math.cos(t) * rr * 1.12,
                y + 0.012 + rr * 0.2 + Math.sin(t) * rr * 1.12,
                z * (out + 0.0085),
              ],
              n: [0, 0, z],
              ink: c,
              skin: [0, 0],
            },
            "tile",
            k,
          );
        });
      disc.forEach((d, e) =>
        z > 0 ? into.tri(hub, d, disc[(e + 1) % 7]) : into.tri(hub, disc[(e + 1) % 7], d),
      );
    }
  }
  /* 脊：一道压顶，两头微微翘 */
  const spine = Array.from({ length: m + 1 }, (_, k) => {
      const x = -wide - 0.01 + ((2 * wide + 0.02) * k) / m;
      return new T.Vector3(x, at(x) + rise + 0.026 + 0.03 * Math.abs(x / wide) ** 6, 0);
    }),
    ring = far ? 4 : 6,
    hoopAt = spine.map((p) =>
      Array.from({ length: ring + 1 }, (_, e) => {
        const t = (e / ring) * Math.PI * 2 + Math.PI / 4;
        return into.put(
          {
            p: [p.x, p.y + Math.sin(t) * 0.024, Math.cos(t) * 0.027],
            n: [0, Math.sin(t), Math.cos(t)],
            ink: blend(tile, Math.sin(t) > 0 ? tLight : tDeep, Math.abs(Math.sin(t)) * 0.6),
            skin: [t * 0.02, p.x],
          },
          "tile",
          9,
        );
      }),
    );
  for (let k = 0; k < m; k++)
    for (let e = 0; e < ring; e++)
      into.quad(hoopAt[k][e], hoopAt[k][e + 1], hoopAt[k + 1][e + 1], hoopAt[k + 1][e]);
  for (const end of [0, m]) {
    const p = spine[end],
      s = end ? 1 : -1,
      hub = into.put({ p: [p.x, p.y, 0], n: [s, 0, 0], ink: tLight, skin: [0, 0] }, "tile"),
      cap = Array.from({ length: ring }, (_, e) => {
        const t = (e / ring) * Math.PI * 2 + Math.PI / 4;
        return into.put(
          { p: [p.x, p.y + Math.sin(t) * 0.024, Math.cos(t) * 0.027], n: [s, 0, 0], ink: tile, skin: [0, 0] },
          "tile",
        );
      });
    cap.forEach((c, e) =>
      s > 0 ? into.tri(hub, cap[(e + 1) % ring], c) : into.tri(hub, c, cap[(e + 1) % ring]),
    );
  }
  /* 藤：从墙头垂下来，或者从脚下爬上去 */
  const amount = num(v, "climb"),
    look = vineLook(v, 0.09),
    grown = lump(),
    face =
      (z: number): Face =>
      (x, y) => {
        if (Math.abs(x) > half - 0.03 || y < -0.02 || y > at(x) - 0.03) return undefined;
        const a = Math.atan2(y - cy, x);
        if (Math.hypot(x, y - cy) < reach(kind, R, a) + rimW * 0.9) return undefined;
        return { p: new T.Vector3(x, y, z * D), n: new T.Vector3(0, 0, z) };
      };
  for (let k = 0; k < Math.round(amount * 9); k++) {
    const z = k % 3 === 2 ? -1 : 1,
      s = (k + i) % 2 ? 1 : -1,
      hang = k % 2 === 1,
      x = s * (R + (half - R) * r.of(0.25, 0.85));
    vine(
      grown,
      {
        grips: creep(face(z), {
          u: x,
          v: hang ? at(x) - 0.04 : 0,
          heading: hang ? -Math.PI / 2 : Math.PI / 2 + r.of(-0.3, 0.3),
          length: g.H * (hang ? r.of(0.3, 0.6) : r.of(0.5, 0.95)),
          wander: hang ? 0.28 : 0.5,
          seed: i * 30 + k,
        }),
        ...{ seed: i * 30 + k + 1, detail, hang, dense: 1.05, shoots: hang ? 1 : 2.4 },
      },
      look,
    );
  }
  into.add(grown.solid);
  l.leafy.add(grown.leafy);
  return l;
};

export const moonGate: Asset = {
  id: "moon-gate",
  name: "月洞门",
  group: "fence",
  place: "point",
  span: 0.6,
  rock: {},
  knobs: [
    {
      t: "num",
      key: "wide",
      name: "门洞多宽",
      min: 0.5,
      max: 1.4,
      step: 0.02,
      at: 0.84,
      u: "米",
      d: 2,
      roam: [0.72, 0.98],
    },
    {
      t: "num",
      key: "side",
      name: "两侧的矮墙",
      min: 0.16,
      max: 0.8,
      step: 0.02,
      at: 0.32,
      u: "米",
      d: 2,
      roam: [0.22, 0.48],
    },
    {
      t: "num",
      key: "over",
      name: "顶上多高",
      min: 0.08,
      max: 0.5,
      step: 0.01,
      at: 0.17,
      u: "米",
      d: 2,
      roam: [0.13, 0.24],
    },
    {
      t: "num",
      key: "deep",
      name: "多深",
      min: 0.1,
      max: 0.36,
      step: 0.01,
      at: 0.17,
      u: "米",
      d: 2,
      roam: [0.14, 0.2],
    },
    {
      t: "sel",
      key: "hole",
      name: "门洞",
      at: "round",
      options: [
        ["round", "满月"],
        ["eight", "八角"],
        ["lobes", "海棠"],
      ],
      roam: ["round", "round", "round", "eight", "lobes"],
    },
    {
      t: "sel",
      key: "top",
      name: "墙头",
      at: "flat",
      options: [
        ["flat", "平的"],
        ["cloud", "起伏的云墙"],
      ],
      roam: ["flat", "cloud"],
    },
    ...vineKnobs(0.25, 0.3, { climbs: [-0.1, 0.7], blooms: [-0.2, 0.9], kinds: ["five", "star", "drape"] }),
    {
      t: "col",
      key: "wall",
      name: "墙面",
      at: WALL,
      roam: [WALL, WALL, WALL, "#e9d3ab", "#d9cfc0", "#e3b9a0"],
    },
    { t: "col", key: "tile", name: "瓦", at: TILE, roam: [TILE, TILE, "#8d7f76", "#6f8583"] },
    { t: "col", key: "stone", name: "石头", at: "#a7a29c", roam: ["#a7a29c", "#b9ab98", "#9aa0a3"] },
  ],
  sown: { tall: 0.85, wide: 0.13 },
  staging: { as: ["hero", "far"], mood: ["east", "garden"], wide: 0.85, k: 1.25 },
  pieces: (v) =>
    Array.from({ length: FEW }, (_, i) => ({
      key: `moon-gate|${i}|${JSON.stringify(v)}`,
      make: (d: Detail) => build(v, i, d),
    })),
  lay(site, v) {
    const s = site.r / 0.6,
      r = dice(site.seed * 43 + 3),
      [x, z] = site.points[0],
      at = onSite(site, s),
      g = sizeOf(v),
      from = g.R * 0.86,
      long = g.half - from,
      blocks: Block[] = [],
      n = Math.max(2, Math.ceil(long / g.D));
    for (const q of [-1, 1])
      for (let k = 0; k <= n; k++)
        blocks.push({ t: "post", ...at(q * (from + (long * k) / n), 0), r: g.D * s, top: g.H * s });
    const legs: Foot[] = [-1, 1].flatMap((q) =>
        [0.2, 0.5, 0.8].map((f) => ({
          ...at(q * (from + long * f), 0),
          rx: Math.max(0.06, long * 0.24) * s,
          rz: (g.D + 0.015) * s,
          yaw: site.yaw,
          ...BARE,
          dark: 0.5,
        })),
      ),
      way: Foot = { ...at(0, 0), rx: g.R * 0.62 * s, rz: g.D * 1.9 * s, yaw: site.yaw, ...BARE, dark: 0.2 };
    return {
      puts: [{ piece: site.seed % FEW, m: place([x, 0, z], site.yaw, s), tint: r.of(0.98, 1.03) }],
      feet: [...legs, way],
      skirt: {
        around: legs,
        posts: [-1, 1].map((q) => at(q * g.half, 0)),
        gaps: [{ ...way, rx: way.rx * 0.8 }],
      },
      blocks,
    };
  },
};

export default moonGate;
