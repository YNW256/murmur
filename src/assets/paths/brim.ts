import * as T from "three";
import { dice, lump, place } from "../../engine/kit/clay";
import { valueNoise } from "../../engine/random";
import type { StoneInk } from "../../engine/kit/stone";
import type { WoodInk } from "../../engine/kit/limb";
import type { Detail, Knob, Laid, Piece, Put, Site, World } from "../../engine/things/types";
import { pole } from "../scenes/common";
import { ring } from "../stones/rock";
import { brickShape, quarried, slab } from "./slab";
import { angular, bedded, sunk, type Soil } from "./sunk";
import { fits, heading, luckOf, type Track } from "../../engine/things/track";

/*
 * 路的两边：石条、圆石、躺着的圆木、一排短木桩、栽进土里的砖。几种路共用，零件也共用。
 * 都是矮的、大半埋着的，断断续续：一整排一样高的小石头像串珠子，比路本身还抢眼
 */

const NAMES: Record<string, string> = {
  none: "散开",
  stone: "石条",
  cobble: "圆石",
  log: "圆木",
  teeth: "砖边",
};
/** kinds 是这种路合用哪几样，roam 是种子会抽到哪几样 */
export const brimKnob = (kinds: string[], roam: string[], at = "none"): Knob => ({
  t: "sel",
  key: "brim",
  name: "两边",
  at,
  options: kinds.map((k) => [k, NAMES[k]]),
  roam,
});
/**
 * 一颗压边的石头：半长做成一分米，摆的时候再缩。大半个身子埋在土里，只露一个扁扁的顶，草从外侧盖过来
 */
export const curbStone = (i: number, tall: number, c: StoneInk, detail: Detail, soil: Soil = "loam") => {
  const l = lump(),
    r = dice(i * 107 + 43),
    outline = angular(ring(6 + (i % 2), 0.1 * r.of(1, 1.25), 0.075 * r.of(0.9, 1.15), 0.2, r), r, 0.4),
    high = 0.045 * tall * r.of(0.8, 1.25);
  sunk(l.solid, {
    outline,
    bed: bedded(outline, { high, years: 0.65, seed: i * 61 + 9, lean: 1.2 }),
    years: 0.65,
    ink: c,
    soil,
    seed: i * 61 + 9,
    detail,
    lit: r.of(-0.6, 0.8),
    warm: r.of(-0.8, 0.8),
  });
  return l;
};
/** 路边栽着的砖 */
const FIRED_BRICK: StoneInk = { base: "#c49a86", light: "#dcbca6", shade: "#9f7f77", edge: "#ecd6c2" };
const WOOD: WoodInk = { base: "#b08a68", light: "#d3b088", shade: "#7f6152" };
/** 躺在路边的一截圆木，半个埋在土里，长的方向是 x */
const rail = (i: number): Piece => ({
  key: `brim-log|${i}`,
  make(detail) {
    const l = lump(),
      r = dice(i * 43 + 17),
      q = r.of(0.034, 0.042);
    pole(l.solid, new T.Vector3(-0.17, 0, 0), new T.Vector3(0.17, 0, 0), {
      from: q,
      to: q * r.of(0.86, 0.98),
      colours: WOOD,
      seed: i * 11 + 2,
      detail,
      sides: 7,
      ends: "both",
      bend: r.of(-0.004, 0.004),
    });
    return l;
  },
});
/** 一块侧着栽进土里的砖，只露一条窄窄的边，和地差不多平 */
const tooth = (i: number): Piece => ({
  key: `brim-tooth|${i}`,
  flat: true,
  make(detail) {
    const l = lump(),
      r = dice(i * 71 + 5),
      [a, b] = [0.033, 0.062 * r.of(0.92, 1.04)];
    slab(l.solid, {
      outline: brickShape(a, b, r, r() < 0.3),
      up: 0.02 * r.of(0.8, 1.2),
      ink: FIRED_BRICK,
      own: 1,
      seed: i + 3,
      detail,
      lit: r.of(-1, 1),
      warm: r.of(-0.6, 0.6),
    });
    return l;
  },
});
/** 石板路两边那一溜大石头：半埋在草里，有的比路面高出不少，路就像凹在草里。半径做成一分米 */
const nestled = (i: number, c: StoneInk, old: { years: number; soil: Soil }): Piece => ({
  key: `brim-nestled|${i}|${old.years}|${old.soil}|${JSON.stringify(c)}`,
  make(detail) {
    const l = lump(),
      r = dice(i * 107 + 43),
      outline = angular(ring(6, 0.1 * r.of(1, 1.3), 0.085 * r.of(0.85, 1.1), 0.24, r), r, 0.35);
    sunk(l.solid, {
      outline,
      bed: bedded(outline, {
        high: 0.05,
        years: old.years,
        seed: i * 61 + 9,
        /* 高高低低：三块里有一块拱得老高 */ show: [0.062, 0.036, 0.046, 0.074, 0.03, 0.052, 0.04][i % 7],
      }),
      years: old.years,
      ink: c,
      soil: old.soil,
      seed: i * 61 + 9,
      detail,
      lit: r.of(-0.6, 0.8),
      warm: r.of(-0.8, 0.8),
    });
    return l;
  },
});
/** 一颗矮石头，大半埋着。和泥土路两边的是同一种 */
const cobble = (i: number, c: StoneInk): Piece => ({
  key: `brim-cobble|${i}|${JSON.stringify(c)}`,
  flat: true,
  make: (detail) => curbStone(i, 0.85, c, detail),
});
/** 石条有几种 */
export const KERBS = 6;
/** 一截石条：和地面差不多平，朝上一面磨得圆圆的，边不齐 */
export const kerbStrip = (i: number, c: StoneInk): Piece => ({
  key: `brim-strip|${i}|${JSON.stringify(c)}`,
  flat: true,
  make(detail) {
    const l = lump(),
      r = dice(i * 83 + 21),
      [a, b] = [0.088 * r.of(0.85, 1), 0.045 * r.of(0.85, 1.1)],
      j = () => r.of(-0.006, 0.006);
    slab(l.solid, {
      outline: quarried(
        [
          [-a + j(), -b + j()],
          [a + j(), -b + j()],
          [a + j(), b + j()],
          [-a + j(), b + j()],
        ],
        r,
        0.7,
      ),
      up: 0.02 * r.of(0.85, 1.3),
      ink: c,
      seed: i * 7 + 2,
      detail,
      lit: r.of(-0.6, 0.8),
      warm: r.of(-0.8, 0.8),
    });
    return l;
  },
});

/** 顺着路的两边排过去，加进 laid。shared 是 pieces() 里有几种零件；q 是离路中间多远，不写就是两边 */
export const brimmed = (
  laid: Laid,
  shared: number,
  o: {
    kind: string;
    t: Track;
    half: number;
    site: Site;
    world: World;
    stone: StoneInk;
    /** 石头埋了多久、埋在哪种土里 */ old?: { years: number; soil: Soil };
    lines?: number[];
  },
): Laid => {
  const { t, half, site, world } = o,
    /* 以前还有一种木桩，一颗颗杵着像串珠子，去掉了；存着它的换成矮石头 */
    kind = o.kind === "stakes" ? "cobble" : o.kind;
  if (kind === "none" || t.length < 0.15) return laid;
  const own = (laid.own ??= []),
    known = new Map<string, number>(),
    use = (p: Piece) => {
      let k = known.get(p.key);
      if (k === undefined) known.set(p.key, (k = shared + own.push(p) - 1));
      return k;
    },
    pace = { stone: 0.195, cobble: 0, log: 0.36, teeth: 0.078 }[kind] ?? 0.2,
    out = { stone: 0.035, cobble: 0.04, log: 0.02, teeth: 0.025 }[kind] ?? 0.03,
    lines = o.lines ?? [-(half + out), half + out];
  lines.forEach((q, line) => {
    let s = 0;
    for (let i = 0; i < 900; i++) {
      const r = luckOf(site.seed + 83, i, line),
        size =
          kind !== "cobble"
            ? 0
            : o.old
              ? r.of(0.07, 0.125)
              : i % 5 === 2
                ? r.of(0.075, 0.095)
                : r.of(0.04, 0.07),
        step = pace || size * 2.3,
        mid = s + step / 2;
      s += step;
      if (mid > t.length) break;
      /* 有的地方断开，让草来收边。木桩、砖断得少一点，不然看不出是一排 */
      const there = valueNoise(mid * 1.5 + line * 9, site.seed * 0.7, 21);
      if (there < (kind === "cobble" ? (o.old ? 0.34 : 0.4) : kind === "stone" ? 0.34 : 0.26)) continue;
      const p = t.at(mid, q),
        [a, b] = [t.at(mid - 0.04, q), t.at(mid + 0.04, q)],
        /* 弯道外侧拉开一点，里侧挤一点；太挤就少摆一块 */
        fit = Math.hypot(b.x - a.x, b.z - a.z) / 0.08;
      if (fit < 0.55 && i % 2) continue;
      if (q && t.away(p.x, p.z).d < Math.abs(q) - 0.02) continue;
      if (!fits(world, p.x, p.z, 0.1) || (site.keep && site.keep(p.x, p.z) < 0.04)) continue;
      if (t.fray.some((f) => Math.hypot(f.x - p.x, f.z - p.z) < half * 1.2)) continue;
      const yaw = heading(p.dx, p.dz),
        k = Math.min(1.25, Math.max(0.7, fit)),
        put = (
          piece: Piece,
          y: number,
          turn: number,
          scale: number | [number, number, number],
          pitch = 0,
          roll = 0,
        ) =>
          laid.puts.push({
            piece: use(piece),
            m: place([p.x, y, p.z], yaw + turn, scale, pitch, roll),
            lie: true,
            tint: r.of(0.94, 1.07),
          } satisfies Put);
      if (kind === "stone")
        put(kerbStrip(Math.floor(r() * KERBS), o.stone), 0, r.of(-0.06, 0.06), [
          k * r.of(0.8, 1.02),
          1,
          r.of(0.85, 1.05),
        ]);
      else if (kind === "cobble")
        put(
          o.old ? nestled(Math.floor(r() * 7), o.stone, o.old) : cobble(Math.floor(r() * 7), o.stone),
          0,
          r.of(-0.3, 0.3) + (r() < 0.5 ? Math.PI : 0),
          size * 10,
        );
      else if (kind === "log")
        put(
          rail(Math.floor(r() * 4)),
          r.of(-0.016, -0.009),
          r.of(-0.05, 0.05),
          [k, 1, 1],
          0,
          r.of(-0.02, 0.02),
        );
      else put(tooth(Math.floor(r() * 5)), 0, r.of(-0.06, 0.06), 1);
      if (kind === "log" || kind === "cobble" || i % 2 === 0)
        laid.feet.push({
          x: p.x,
          z: p.z,
          rx: kind === "log" ? 0.17 : kind === "cobble" ? size * 0.95 : 0.09,
          rz: kind === "cobble" ? size * 0.75 : 0.05,
          /* 石头上不许戳出草尖，草从旁边搭上来 */ firm: kind === "cobble",
          yaw,
          bare: 0.004,
          trim: 0.3,
          dark: 0.2,
        });
    }
  });
  return laid;
};
