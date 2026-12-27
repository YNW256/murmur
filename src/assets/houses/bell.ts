import { blend, dice, ink, place, smooth, type Solid } from "../../engine/kit/clay";
import type { WoodInk } from "../../engine/kit/limb";
import type { StoneInk } from "../../engine/kit/stone";
import type { Detail } from "../../engine/things/types";
import { band, loft, timber, turned, vec, type Paint, type XY } from "./slab";
import { block } from "./wall";

/** 一口铜钟，挂在横木下。y 是横木的高度，正中在原点上方 */
export const bell = (
  into: Solid,
  o: { y: number; size: number; colour: string; span: number; wood: WoodInk; seed: number; detail: Detail },
) => {
  const far = o.detail === 2,
    k = o.size,
    gold = ink(o.colour),
    light = blend(gold, ink("#fff0c0"), 0.5),
    dark = blend(gold.clone().multiplyScalar(0.55), ink("#8a4a3a"), 0.3),
    m = place([0, o.y - k * 1.22, 0], 0, k),
    around = 16;
  timber(into, [vec(-o.span / 2, o.y, 0), vec(o.span / 2, o.y, 0)], {
    wide: 0.04,
    tall: 0.045,
    bevel: far ? 0 : undefined,
    colours: o.wood,
    seed: o.seed,
  });
  if (far) {
    turned(
      into,
      [
        [0.53, 0.03],
        [0.38, 0.26],
        [0.28, 0.78],
        [0, 1.0],
      ],
      6,
      { stuff: "tile", m, ink: (_, n) => blend(gold, light, smooth(-0.1, 0.9, n.y) * 0.6) },
    );
    return;
  }
  turned(
    into,
    [
      [0.5, 0.02],
      [0.53, 0.06],
      [0.5, 0.13],
      [0.39, 0.25],
      [0.32, 0.46],
      [0.29, 0.7],
      [0.22, 0.88],
      [0.1, 0.97],
      [0.07, 1.0],
      [0.09, 1.06],
      [0.07, 1.14],
      [0.02, 1.18],
    ],
    around,
    {
      stuff: "tile",
      m,
      ink: (t, n) =>
        blend(blend(gold, light, smooth(-0.1, 0.9, n.y + n.x * 0.5) * 0.7), dark, smooth(0.1, 0, t) * 0.25),
    },
  );
  /* 钟里头是暗的，底下露出一颗钟锤 */
  turned(
    into,
    [
      [0, 0.5],
      [0.3, 0.45],
      [0.44, 0.1],
      [0.5, 0.02],
    ].reverse() as XY[],
    around,
    { stuff: "tile", m, ink: () => dark },
  );
  turned(
    into,
    [
      [0, -0.1],
      [0.09, -0.06],
      [0.11, 0.02],
      [0.06, 0.1],
      [0.025, 0.14],
      [0.025, 0.4],
    ],
    8,
    { stuff: "tile", m, ink: () => blend(gold, dark, 0.35) },
  );
};

export type Loft = {
  /** 钟亭的半宽、墙多厚 */ half: number;
  thick: number;
  /** 从多高到多高 */ from: number;
  to: number;
  /** 拱洞多宽、洞脚离 from 多高、洞顶多高 */ hole: number;
  sill: number;
  top: number;
  paint: Paint;
  /** 拱洞外面一圈石头 */ stone?: StoneInk;
  seed: number;
  detail: Detail;
};
/** 四面都开着拱洞的钟亭：四堵带洞的薄墙围成一圈，从洞里看得见对面的天 */
export const belfry = (into: Solid, o: Loft) => {
  const far = o.detail === 2,
    n = far ? 4 : 10,
    R = o.hole / 2,
    h0 = o.top - R,
    low = o.from + o.sill,
    { half: L, thick: t } = o,
    c = o.paint.face,
    dim = o.paint.side ?? c,
    under = (x: number) => (Math.abs(x) < R ? h0 + Math.sqrt(R * R - x * x) : low),
    xs = Array.from({ length: n + 1 }, (_, i) => -Math.cos((i / n) * Math.PI) * R * 0.9999),
    r = dice(o.seed * 3 + 1);
  for (let k = 0; k < 4; k++) {
    const yaw = (k * Math.PI) / 2,
      s = Math.sin(yaw),
      q = Math.cos(yaw),
      P = (x: number, y: number, z: number) => vec(q * x + s * z, y, -s * x + q * z),
      /* 一张带洞的脸：洞上面一条，左右各一条，洞底下一条 */
      face = (half: number, z: number, way: number, colour: typeof c, open: number) => {
        const one = (list: [number, number, number][]) => {
          const a = way > 0 ? list : [...list].reverse();
          loft(into, [a.map(([x, y]) => P(x, y, z)), a.map(([x, , y1]) => P(x, y1, z))], {
            stuff: o.paint.stuff,
            ink: () => colour,
            gap: true,
            open: () => open,
            seed: o.seed + k,
          });
        };
        one(xs.map((x) => [x, under(x), o.to]));
        one([
          [-half, low, o.to],
          [-R, low, o.to],
        ]);
        one([
          [R, low, o.to],
          [half, low, o.to],
        ]);
        if (way > 0)
          one([
            [-half, o.from, low],
            [half, o.from, low],
          ]);
      };
    face(L, L, 1, c, 1);
    face(L - t, L - t, -1, dim, 0.8);
    /* 洞壁 */
    const arc: XY[] = [
      [R, low],
      [R, h0],
      ...Array.from({ length: n - 1 }, (_, i): XY => {
        const a = ((i + 1) / n) * Math.PI;
        return [Math.cos(a) * R, h0 + Math.sin(a) * R];
      }),
      [-R, h0],
      [-R, low],
    ];
    loft(
      into,
      [L, L - t].map((z) => arc.map(([x, y]) => P(x, y, z))),
      { stuff: o.paint.stuff, ink: () => dim, gap: true, open: () => 0.85 },
    );
    if (far) continue;
    if (o.stone) {
      const ring = arc.map(([x, y]): XY => {
          const up = y - h0;
          if (up <= 0) return [x + Math.sign(x) * 0.012, y];
          const l = Math.hypot(x, up);
          return [(x / l) * (R + 0.012), h0 + (up / l) * (R + 0.012)];
        }),
        S = o.stone;
      band(into, (x, y) => ({ o: P(x, y, L), X: vec(q, 0, -s), Y: vec(0, 1, 0), N: vec(s, 0, q) }), ring, {
        stuff: "stone",
        face: blend(ink(S.base), ink(S.light), 0.3 + r() * 0.3),
        edge: ink(S.edge),
        side: ink(S.shade),
        wide: 0.05,
        thick: 0.03,
        from: -0.012,
        bevel: 0.008,
        seed: o.seed + k,
      });
      const p = P(0, low - 0.012, L - t * 0.4);
      block(into, place([p.x, p.y, p.z], yaw), [o.hole + 0.11, 0.045, t + 0.05], S, o.seed + k + 4, {
        detail: o.detail,
        chop: 0.01,
      });
    }
  }
  /* 钟亭的地面 */
  loft(
    into,
    [low - 0.001, low].map((y) => [vec(-L, y, L), vec(L, y, L), vec(L, y, -L), vec(-L, y, -L)]),
    { stuff: o.paint.stuff, ink: () => dim, lid: true, open: () => 0.75 },
  );
  if (far || !o.stone) return;
  /* 铺三排石板，和外墙一样错着缝。光从拱洞照进来落在上面，才不像空地上一块来历不明的亮斑 */
  const wide = (L - t) * 2,
    deep = wide / 3;
  for (let j = 0; j < 3; j++) {
    const cut = wide * (j % 2 ? r.of(0.32, 0.42) : r.of(0.56, 0.68));
    [
      [0, cut],
      [cut, wide],
    ].forEach(([a, b], i) =>
      block(
        into,
        place([(a + b) / 2 - wide / 2, low + 0.003, (j - 1) * deep], 0),
        [b - a - 0.009, 0.022, deep - 0.009],
        o.stone!,
        o.seed * 7 + j * 2 + i,
        { detail: 1, bevel: 0.006, chop: 0.012 },
      ),
    );
  }
};
