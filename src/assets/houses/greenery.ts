import * as T from "three";
import { blend, dice, ink, place, type Lump } from "../../engine/kit/clay";
import { domeSprays, leaf, lightSprays, OUTLINES, rosette, type LeafInk } from "../../engine/kit/leaves";
import type { Detail } from "../../engine/things/types";
import { WOOD } from "./common";
import { timber, turned, vec } from "./slab";
import { woodInk } from "./wall";

/** 温室里头：两排花架，一盆盆不一样的，屋脊上吊着两盆往下垂的，尽头一棵大叶子的。都照着玻璃里看得清的大小做 */
type Room = {
  wide: number;
  deep: number;
  /** 花架多高 */ bench: number;
  eaves: number;
  crest: number;
  pitch: number;
  /** 吊着的灯多高，不点就没有 */ bulb?: number;
  /** 中间过道多宽 */ aisle: number;
  /** 多密，0 到 1 */ amount: number;
  green: string;
  seed: number;
  detail: Detail;
};
const BLOOMS = ["#e9857a", "#f3c65c", "#f2a6b4", "#c89ad6", "#f6ead2"],
  POTS = ["#d1825c", "#dd9c74", "#ecdcc0", "#c56f55"];
/** 几种绿：同一个主色往黄、往青各偏一点，一排里才分得出是不同的草木 */
const greens = (main: string, way: number): LeafInk => {
  const c = blend(
    blend(ink(main), ink("#a5d06a"), 0.3),
    ink(way < 0 ? "#4fa07c" : "#c3d458"),
    Math.abs(way) * 0.45,
  );
  return {
    main: "#" + c.getHexString(),
    deep: "#" + blend(c, ink("#2c6049"), 0.45).getHexString(),
    light: "#" + blend(c, ink("#e2f09c"), 0.62).getHexString(),
  };
};
const UP = new T.Vector3(0, 1, 0);
export const indoors = (l: Lump, o: Room) => {
  const r = dice(o.seed * 71 + 13),
    /* 叶子另有一副骰子：远近几级叶子片数不同，摆哪几盆、摆在哪却得一样 */ w = dice(o.seed * 53 + 29),
    { detail, amount } = o,
    first = l.solid.pos.length / 3,
    far = detail === 2,
    rows = far ? 2 : detail ? 3 : 4,
    wood = woodInk(WOOD),
    X = o.wide / 2 - 0.06,
    Z = o.deep / 2 - 0.07;
  /* 地板：几条宽板，边上压着土 */
  const boards = far ? 1 : 4;
  for (let i = 0; i < boards; i++) {
    const w = (X * 2) / boards,
      x = -X + w * (i + 0.5);
    timber(l.solid, [vec(x, 0.012, -Z), vec(x, 0.012, Z)], {
      wide: w - (far ? 0 : 0.006),
      tall: 0.04,
      bevel: far ? 0 : 0.004,
      colours: woodInk("#d8c0a0"),
      seed: o.seed * 3 + i,
    });
  }
  const shelf = Math.min(0.27, Math.max(0.14, X - o.aisle * 0.42)),
    top = o.bench;
  /** 一片叶子从 at 往 yaw 那边、抬 lift 长出去 */
  const blade = (
    at: T.Vector3,
    yaw: number,
    lift: number,
    long: number,
    half: number,
    c: LeafInk,
    k: number,
    s: { rise: number; curl: number; outline?: (t: number) => number; rows?: number },
  ) => {
    const body = blend(ink(c.main), ink(k > 0.5 ? c.light : c.deep), Math.abs(k - 0.5) * 1.3),
      way = new T.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    leaf(
      l.leafy,
      {
        outline: s.outline ?? OUTLINES.oval,
        length: long,
        half,
        rise: s.rise,
        curl: s.curl,
        sweep: w.of(-0.08, 0.08),
        rows: s.rows ?? rows,
        cup: 0.12,
      },
      { root: blend(body, ink(c.deep), 0.4), tip: blend(body, ink(c.light), 0.45) },
      place([at.x, at.y, at.z], yaw, 1, 0, lift),
      { hub: at, puff: way.multiplyScalar(0.55).add(UP).normalize(), sway: 0, own: 0.18, luck: w() },
    );
  };
  const pot = (x: number, y: number, z: number, R: number, tall: number, k: number) => {
    const c = ink(POTS[k % POTS.length]),
      edge = blend(c, ink("#fff0dc"), 0.35);
    turned(
      l.solid,
      [
        [R * 0.66, 0],
        [R * 0.92, tall * 0.74],
        [R * 1.08, tall * 0.74],
        [R * 1.08, tall],
        [R * 0.86, tall],
        [0, tall * 0.9],
      ],
      far ? 6 : 10,
      {
        stuff: "plaster",
        crisp: true,
        m: place([x, y, z]),
        ink: (t, n) =>
          n.y > 0.5 ? blend(ink("#7a5a48"), c, t < 0.9 ? 0.5 : 0.1) : t > 0.4 && t < 0.7 ? edge : c,
      },
    );
    return new T.Vector3(x, y + tall * 0.86, z);
  };
  /* ---------- 几种草木。s 是大小 ---------- */
  const fountain = (at: T.Vector3, s: number, c: LeafInk) => {
      /* 一蓬往外弯的长叶 */
      const n = far ? 6 : 11;
      for (let i = 0; i < n; i++)
        blade(
          at,
          (i / n) * 6.283 * 1.62 + w.of(-0.2, 0.2),
          w.of(0.75, 1.3),
          s * w.of(0.85, 1.15),
          s * 0.11,
          c,
          i / n,
          {
            rise: -0.42,
            curl: 0.22,
            outline: OUTLINES.lance,
          },
        );
    },
    broad = (at: T.Vector3, s: number, c: LeafInk) => {
      /* 一根茎，几片大圆叶一层层往上 */
      const n = far ? 4 : 7;
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        blade(
          at.clone().add(vec(0, s * (0.08 + 0.72 * t), 0)),
          i * 2.4 + w.of(-0.2, 0.2),
          0.25 + t * 0.85,
          s * (0.62 - 0.16 * t),
          s * (0.2 - 0.04 * t),
          c,
          0.2 + 0.7 * t,
          { rise: -0.12, curl: 0.12 },
        );
      }
    },
    ball = (at: T.Vector3, s: number, c: LeafInk, bloom?: string) => {
      /* 剪圆的一小丛，有的开着花 */
      const mid = at.clone().add(vec(0, s * 0.42, 0)),
        sprays = domeSprays({
          at: mid,
          radius: s * 0.38,
          count: far ? 5 : detail ? 11 : 17,
          size: s * (far ? 0.32 : 0.23),
          seed: Math.floor(w() * 900),
        });
      lightSprays(sprays);
      for (const q of sprays)
        rosette(l.leafy, q, {
          shape: {
            outline: OUTLINES.spoon,
            length: 1,
            half: 0.33,
            rise: 0.1,
            curl: 0.12,
            sweep: 0,
            rows: Math.min(rows, 3),
          },
          leaves: far ? 3 : 4,
          open: 0.62,
          ink: c,
          puff: q.at
            .clone()
            .sub(mid)
            .normalize()
            .add(vec(0, 0.4, 0))
            .normalize(),
          sway: 0,
        });
      if (!bloom) return;
      const n = far ? 3 : 6;
      for (let i = 0; i < n; i++) {
        const a = i * 2.4 + w(),
          e = w.of(0.25, 1.25),
          dir = vec(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)),
          p = mid.clone().addScaledVector(dir, s * 0.47),
          col = ink(bloom);
        rosette(
          l.leafy,
          { at: p, dir, lit: 0.7, size: s * 0.115, seed: i * 7 + o.seed },
          {
            shape: {
              outline: OUTLINES.spoon,
              length: 1,
              half: 0.42,
              rise: 0.05,
              curl: 0.05,
              sweep: 0,
              rows: 2,
            },
            leaves: 5,
            open: 0.95,
            ink: {
              main: bloom,
              deep: "#" + blend(col, ink("#a8504c"), 0.25).getHexString(),
              light: "#" + blend(col, ink("#fff4e0"), 0.4).getHexString(),
            },
            puff: dir,
            sway: 0,
          },
        );
      }
    },
    trail = (at: T.Vector3, s: number, c: LeafInk) => {
      /* 吊盆：四面垂下来的一条条 */
      const n = far ? 6 : 12;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.283 + w.of(-0.2, 0.2),
          long = far ? 1 : 1 + Math.floor(w() * 3.2);
        for (let k = 0; k <= long; k++)
          blade(
            at
              .clone()
              .add(
                vec(Math.cos(a) * s * (0.22 + 0.13 * k), -s * 0.27 * k, -Math.sin(a) * s * (0.22 + 0.13 * k)),
              ),
            a + w.of(-0.4, 0.4),
            0.35 - 0.5 * k,
            s * (far ? 0.5 : 0.36),
            s * (far ? 0.16 : 0.105),
            c,
            0.9 - 0.17 * k,
            { rise: -0.4, curl: 0.16, outline: OUTLINES.spoon },
          );
      }
    };
  let k = o.seed;
  for (const side of [-1, 1]) {
    const x = side * (X - shelf / 2),
      n = Math.max(1, Math.round((Z * 2 - 0.1) / 0.225));
    /* 花架：一块面板，两条腿 */
    timber(l.solid, [vec(x, top - 0.016, -Z + 0.02), vec(x, top - 0.016, Z - 0.02)], {
      wide: shelf,
      tall: 0.032,
      bevel: far ? 0 : 0.005,
      colours: wood,
      seed: o.seed + side,
    });
    if (!far)
      for (const z of [-Z + 0.12, Z - 0.12])
        timber(l.solid, [vec(x - side * shelf * 0.36, 0, z), vec(x - side * shelf * 0.36, top - 0.03, z)], {
          wide: 0.036,
          tall: 0.036,
          bevel: 0.005,
          colours: wood,
          seed: o.seed + side + z * 9,
        });
    for (let i = 0; i < n; i++) {
      k++;
      if (r() > 0.25 + amount * 0.9) continue;
      const z = -Z + 0.06 + ((i + 0.5) / n) * (Z * 2 - 0.12) + r.of(-0.02, 0.02),
        R = Math.min(shelf * 0.36, r.of(0.058, 0.08)),
        at = pot(x + r.of(-0.02, 0.02), top, z, R, R * r.of(1.35, 1.7), Math.floor(r() * 4)),
        room = Math.min(0.42, o.eaves + (shelf / 2) * Math.tan(o.pitch) - at.y + 0.06),
        s = Math.max(0.12, room) * (0.6 + 0.5 * amount) * r.of(0.82, 1.08),
        c = greens(o.green, r.of(-1, 1)),
        what = k % 5;
      if (what === 0 || what === 3) ball(at, s * 0.92, c, BLOOMS[Math.floor(r() * BLOOMS.length)]);
      else if (what === 1) fountain(at, s * 0.8, c);
      else if (what === 2) broad(at, s * 1.05, c);
      else ball(at, s * 0.9, c);
    }
  }
  /* 尽头那棵大的 */
  if (amount > 0.3 && o.crest > 0.8) {
    const R = 0.11,
      at = pot(0, 0.03, -Z + Math.min(0.32, Z * 0.45), R, 0.17, o.seed),
      c = greens(o.green, 0.35),
      tall = Math.min(0.95, o.crest - 0.3) * (0.7 + 0.3 * amount),
      n = far ? 5 : 10;
    timber(l.solid, [at, at.clone().add(vec(0.01, tall * 0.55, 0.01))], {
      wide: 0.034,
      tall: 0.034,
      bevel: 0,
      colours: woodInk("#8a7a4e"),
      seed: 4,
    });
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      blade(
        at.clone().add(vec(0, tall * (0.3 + 0.32 * t), 0)),
        i * 2.4 + 0.6,
        0.5 + 0.75 * t,
        tall * 0.36,
        tall * 0.095,
        c,
        0.3 + 0.6 * t,
        {
          rise: -0.34,
          curl: 0.16,
          rows: far ? 2 : 6,
        },
      );
    }
  }
  /* 屋脊上吊的 */
  if (amount > 0.45 && o.crest > o.bench + 0.55)
    for (const z of o.deep > 1.1 ? [Z * 0.52, -Z * 0.4] : [Z * 0.45]) {
      const y = o.crest - 0.36;
      timber(l.solid, [vec(0, y + 0.06, z), vec(0, o.crest - 0.02, z)], {
        wide: 0.01,
        tall: 0.01,
        bevel: 0,
        colours: wood,
        seed: 6,
      });
      trail(pot(0, y, z, 0.085, 0.09, o.seed + 1), 0.24, greens(o.green, -0.4));
    }
  /* 屋里不落雪：雪只往敞亮的地方积（material/things.ts 的 SNOW_UP），所以记成背着天的，颜色先提回来 */
  for (let i = first * 3; i < l.solid.look.length; i += 3) {
    l.solid.look[i + 1] = Math.min(0.44, l.solid.look[i + 1]);
    for (let c = 0; c < 3; c++) l.solid.ink[i + c] *= 1.3;
  }
  /* 长得再旺也不许穿出玻璃：碰到墙、碰到屋顶的叶子就贴着它弯回来 */
  const P = l.leafy.pos,
    [mx, mz] = [o.wide / 2 - 0.05, o.deep / 2 - 0.05],
    slope = Math.tan(o.pitch);
  for (let i = 0; i < P.length; i += 3) {
    P[i] = Math.min(mx, Math.max(-mx, P[i]));
    P[i + 2] = Math.min(mz, Math.max(-mz, P[i + 2]));
    P[i + 1] = Math.min(P[i + 1], o.crest - Math.abs(P[i]) * slope - 0.06);
  }
  /* 灯：一根线吊着一只小圆泡 */
  if (o.bulb !== undefined) {
    timber(l.solid, [vec(0, o.bulb, 0), vec(0, o.crest - 0.02, 0)], {
      wide: 0.01,
      tall: 0.01,
      bevel: 0,
      colours: wood,
      seed: 7,
    });
    const R = 0.042;
    turned(
      l.solid,
      Array.from({ length: far ? 4 : 7 }, (_, i, all = far ? 3 : 6) => {
        const a = (i / all - 0.5) * Math.PI;
        return [Math.cos(a) * R, Math.sin(a) * R] as [number, number];
      }),
      far ? 6 : 12,
      { stuff: "glow", m: place([0, o.bulb, 0]), ink: () => ink("#ffe6b0") },
    );
  }
};
