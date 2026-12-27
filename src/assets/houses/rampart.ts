import type * as T from "three";
import { dice, ink, lump, place, smooth, Solid, type Lump } from "../../engine/kit/clay";
import type { StoneInk } from "../../engine/kit/stone";
import { drain } from "../../engine/motion/slices";
import type { Detail, Knob, Piece, Put, Values } from "../../engine/things/types";
import { centresOf, circleOf, floorOver, type Vault } from "../fences/vault";
import { bracket, finial } from "./bits";
import { backing, face, ringed, type Wall } from "./clad";
import { GLASS } from "./common";
import { domed, spireAt, type Cover } from "./cover";
import { windowAt } from "./openings";
import { dome, tilePieces, type TileLook } from "./roof";
import { corral, drum, flat, hoop, loft, slab, vec, type XY } from "./slab";
import { block, courses, mortar, rockPaint } from "./wall";

/** 城墙、城门、钟塔共用的石工：一座塔，一段墙，一排垛口 */
/** 垛子：方的、尖顶的、燕尾的 */
export type Teeth = "flat" | "point" | "swallow";
export const teethKnob = (roam: Teeth[] = ["flat", "point", "swallow"]): Knob => ({
  t: "sel",
  key: "teeth",
  name: "垛子的样子",
  zone: "wall",
  at: "flat",
  options: [
    ["flat", "方的"],
    ["point", "尖顶"],
    ["swallow", "燕尾"],
  ],
  roam,
});
export const teethOf = (v: Values) => (v.teeth as Teeth | undefined) ?? "flat";
/** 一只垛子，m 是它正中摆在哪 */
const merlon = (
  into: Solid,
  m: T.Matrix4,
  [w, h, d]: [number, number, number],
  stone: StoneInk,
  seed: number,
  o: { detail: Detail; chop: number; bevel: number },
  shape: Teeth = "flat",
) => {
  if (shape === "flat") return void block(into, m, [w, h, d], stone, seed, o);
  const one = new Solid(),
    r = dice(seed * 3 + 1),
    low = -h / 2,
    rims: XY[][] =
      shape === "point"
        ? [
            [
              [-w / 2, low],
              [w / 2, low],
              [w / 2, h * 0.34],
              [0, h * 1.02],
              [-w / 2, h * 0.34],
            ],
          ]
        : /* 燕尾：两半各一块，往两边翘 */
          [-1, 1].map((k): XY[] => {
            const rim: XY[] = [
              [0.002, low],
              [w * 0.54, low],
              [w * 0.6, h * 1.0],
              [w * 0.36, h * 0.84],
              [0.002, h * 0.2],
            ];
            return k > 0 ? rim : rim.map(([x, y]): XY => [-x, y]).reverse();
          });
  for (const rim of rims)
    slab(one, flat([0, 0, 0], 0), {
      ...rockPaint(stone, r(), 0.25),
      rim,
      from: -d / 2,
      thick: d,
      bevel: o.detail === 2 ? 0 : 0.009,
      back: true,
      seed,
    });
  into.add(one, m);
};

/** 把瓦直接烧进网格里：塔要摆很多座，一座一个零件就够了 */
export const bakeTiles = (into: Solid, puts: Put[], look: TileLook, pitch: number, detail: Detail) => {
  if (detail === 2) return;
  const kinds: Piece[] = tilePieces(look, pitch),
    made = new Map<number, Solid>();
  for (const p of puts) {
    let s = made.get(p.piece);
    if (!s) made.set(p.piece, (s = kinds[p.piece].make(detail).solid));
    const one = new Solid().add(s, p.m),
      t = p.tint ?? 1,
      [r, g, b] = typeof t === "number" ? [t, t, t] : t;
    for (let i = 0; i < one.ink.length; i += 3) {
      one.ink[i] *= r;
      one.ink[i + 1] *= g;
      one.ink[i + 2] *= b;
    }
    into.add(one);
  }
};

export type Keep = {
  square: boolean;
  /** 墙身顶上的半宽，和垛口（或屋檐）从多高开始 */ r: number;
  tall: number;
  /** 墙脚撑开几成 */ batter: number;
  /** 用什么砌：方石、毛石、砖。墙角、压檐、垛子都是石头的 */ skin: Wall;
  /** 瓦顶。不给就是一圈垛口 */ roof?: { cover: Cover; pitch: number; over: number };
  /** 上面另有别的东西（钟亭），顶上什么也不砌 */ open?: boolean;
  teeth?: Teeth;
  windows: { yaw: number; y: number }[];
  seed: number;
  detail: Detail;
};
/** 塔越往下越粗，返回粗几倍 */
export const girth = (o: { tall: number; batter: number }, y: number) =>
  1 + o.batter * (1 - Math.min(1, Math.max(0, y / o.tall))) ** 1.7;
/** 压檐石带多高、垛子多高 */
export const BAND = 0.11;
const TOOTH = 0.17;
/** 一座塔：方的圆的，瓦顶的或者垛口的。先按直筒砌好，再整个往下撑开 */
export const keep = (into: Lump, o: Keep) => drain(keeping(into, o));
/** 同上，做一段歇一下 */
export function* keeping(into: Lump, o: Keep): Generator<void, void> {
  const { square, r, tall, detail, roof, skin: wall } = o,
    { stone, wood, size: rock } = wall,
    blocky = wall.kind === "block",
    far = detail === 2,
    l = lump(),
    s = l.solid,
    base = ink(stone.base).multiplyScalar(0.94),
    joint = mortar(stone),
    skirt =
      roof &&
      dome({
        eave: tall + 0.02,
        wide: r + roof.over,
        deep: r + roof.over,
        square: square ? 5 : 2,
        rise: (r + roof.over) * Math.tan(roof.pitch),
        round: -0.12,
      }),
    top = skirt ? skirt.under(r, square ? r * 0.8 : 0) - 0.035 : o.open ? tall : tall + BAND - 0.02,
    shade = (y: number) => (0.6 + 0.4 * smooth(0, 0.2, y)) * (1 - 0.3 * smooth(tall - 0.16, tall, y)),
    /* 圆塔细、石块大的时候，石块中间是平的，会切进墙心：墙心收小一点 */
    sunk = far || !blocky ? 0.006 : square ? 0.015 : 0.006 + (rock * 1.05) ** 2 / (8 * r),
    ring = (k: number, y: number) => (square ? corral(k * 2, k * 2, 0.025, y, 1) : hoop(k, y, far ? 12 : 22));
  s.zone = "wall";
  loft(
    s,
    [-0.25, 0, tall * 0.35, top].map((y) => ring(r - sunk, y)),
    {
      ...(blocky
        ? { stuff: far ? ("stone" as const) : ("mortar" as const), ink: () => (far ? base : joint) }
        : backing(wall, tall, detail)),
      open: (p) => shade(p.y),
      lid: true,
    },
  );
  /* 细圆塔上的毛石要小一点，太大的一块平着贴，会切进墙里 */
  const lay = square ? wall : { ...wall, size: Math.min(wall.size, r * 0.8) };
  if (!far && !blocky && !square)
    yield* ringed(s, lay, {
      radius: () => r,
      even: r,
      y0: -0.05,
      top: tall,
      seed: o.seed * 9,
      detail,
      open: shade,
    });
  if (!far && (blocky || square)) {
    const row = {
      y0: -0.05,
      y1: tall,
      size: rock,
      joint: wall.joint,
      colours: stone,
      detail,
      open: (_: number, y: number) => shade(y),
    };
    if (square) {
      /* 墙角石：砖墙、毛石墙也用方石压角 */
      const corner = blocky ? rock : Math.min(0.2, Math.max(0.15, r * 0.4)),
        rows = Math.max(1, Math.round((tall + 0.05) / corner)),
        h = (tall + 0.05) / rows;
      for (let k = 0; k < 4; k++) {
        const yaw = (k * Math.PI) / 2,
          n = vec(Math.sin(yaw), 0, Math.cos(yaw)),
          x = vec(Math.cos(yaw), 0, -Math.sin(yaw)),
          wrap = flat([n.x * r, 0, n.z * r], yaw),
          edge = r - corner * 0.42;
        if (!blocky)
          yield* face(s, wall, {
            wrap,
            x0: -edge,
            x1: edge,
            y0: -0.05,
            top: () => tall,
            eave: tall,
            seed: o.seed * 9 + k,
            detail,
            open: (_, y) => shade(y),
          });
        else courses(s, { ...row, wrap, x0: -edge, x1: edge, seed: o.seed * 9 + k, root: sunk + 0.008 });
        /* 四角压着一长一短的墙角石 */
        yield;
        for (let i = 0; i < rows; i++) {
          const long = corner * ((i + k) % 2 ? 1.08 : 0.72),
            other = corner * ((i + k) % 2 ? 0.72 : 1.08),
            p = x
              .clone()
              .multiplyScalar(r + 0.024 - long / 2)
              .addScaledVector(n, r + 0.024 - other / 2);
          block(
            s,
            place([p.x, -0.05 + h * (i + 0.5), p.z], yaw),
            [long, h - 0.007, other],
            stone,
            o.seed * 31 + i + k * 11,
            { detail: 1, bevel: 0.008, open: (q) => shade(-0.05 + h * (i + 0.5) + q.y) },
          );
        }
      }
    } else
      courses(s, {
        ...row,
        wrap: drum(() => r, Math.PI, r),
        x0: -Math.PI * r,
        x1: Math.PI * r,
        seed: o.seed * 9,
        curl: 0.11,
        root: sunk + 0.008,
      });
  }
  yield;
  o.windows.forEach((w, i) =>
    windowAt(s, {
      wrap: square
        ? flat([Math.sin(w.yaw) * (r + 0.026), 0, Math.cos(w.yaw) * (r + 0.026)], w.yaw)
        : drum(() => r + 0.026, w.yaw),
      x: 0,
      y: w.y,
      kind: "arch",
      size: Math.min(0.13, r * 0.46),
      wood,
      stone,
      glass: GLASS,
      seed: o.seed * 4 + i,
      detail,
    }),
  );
  if (skirt && roof) {
    yield;
    const { cover } = roof,
      top = domed(cover, {
        skin: skirt,
        seed: o.seed + 2,
        base: 0,
        wood,
        nu: [32, 20, square ? 8 : 12],
        nt: [4, 4, 3],
        ribs: square ? { from: 0.96 } : undefined,
      });
    /* 塔小、又有好几座，草顶也省一级 */
    yield* top.body(l, cover.form || far ? detail : 1);
    /* 塔有好几座，瓦又小，凑近了也用省一级的瓦 */
    s.as("roof", () => bakeTiles(s, top.puts, cover, roof.pitch, far ? 2 : 1));
    s.zone = "trim";
    if (!far) {
      /* 檐下的木托 */
      const n = square ? 8 : Math.max(6, Math.round((r * 6.283) / 0.3)),
        out = roof.over * 0.8;
      for (let i = 0; i < n; i++) {
        const yaw = square ? (Math.floor(i / 2) * Math.PI) / 2 : ((i + 0.5) / n) * Math.PI * 2,
          side = square ? (i % 2 ? 1 : -1) * r * 0.62 : 0,
          x = Math.sin(yaw) * r + Math.cos(yaw) * side,
          z = Math.cos(yaw) * r - Math.sin(yaw) * side,
          y = skirt.under(
            Math.sin(yaw) * (r + out) + Math.cos(yaw) * side,
            Math.cos(yaw) * (r + out) - Math.sin(yaw) * side,
          );
        bracket(s, [x, y - 0.055, z], yaw, [0.07, 0.095, out], wood, o.seed + i);
      }
    }
    finial(
      s,
      [0, spireAt(cover, skirt.at(0, 0.999).y - 0.02), 0],
      0.062,
      o.seed % 2 ? "ball" : "drop",
      wood,
      detail,
    );
  } else if (!o.open) parapet(s, { square, r, y: tall, stone, seed: o.seed, detail, teeth: o.teeth });
  /* 往下撑开。屋顶上的草在塔顶以上，不受影响 */
  for (let i = 0; i < s.pos.length; i += 3) {
    const k = girth(o, s.pos[i + 1]);
    s.pos[i] *= k;
    s.pos[i + 2] *= k;
  }
  into.solid.add(s);
  into.leafy.add(l.leafy);
}
/** 塔顶一圈往外挑的石带，上面立着垛子 */
export const parapet = (
  into: Solid,
  o: {
    square: boolean;
    r: number;
    y: number;
    stone: StoneInk;
    seed: number;
    detail: Detail;
    teeth?: Teeth;
  },
) => {
  const { square, stone, detail } = o,
    R = o.r + 0.045,
    r = dice(o.seed + 5),
    y = o.y + BAND / 2,
    tooth = (x: number, z: number, yaw: number, w: number, d: number, k: number, teeth = o.teeth) =>
      merlon(
        into,
        place([x, o.y + BAND + TOOTH / 2 - 0.004, z], yaw + (r() - 0.5) * 0.05),
        [w, TOOTH * r.of(0.95, 1.06), d],
        stone,
        o.seed * 7 + k,
        { detail, chop: 0.015, bevel: 0.01 },
        teeth,
      );
  if (square) {
    const w = 0.13;
    for (let k = 0; k < 4; k++) {
      const yaw = (k * Math.PI) / 2,
        s = Math.sin(yaw),
        c = Math.cos(yaw),
        at = (a: number, b: number) => [c * a + s * b, -s * a + c * b] as const,
        long = (R * 2 - w) / 2;
      /* 四边各两块，一头让给下一边，像风车那样咬着 */
      for (let i = 0; i < 2; i++) {
        const [x, z] = at(-R + long * (i + 0.5), R - w / 2);
        block(into, place([x, y, z], yaw), [long - 0.007, BAND, w], stone, o.seed + k * 5 + i, {
          detail,
          chop: 0.018,
          bevel: 0.009,
        });
      }
      const t = R * 0.5,
        [x, z] = at(-R + t / 2, R - t / 2 + 0.004);
      /* 四角的又厚又方，刻成燕尾从旁边看就是一块光板 */
      tooth(x, z, yaw, t, t, k, o.teeth === "swallow" ? "flat" : o.teeth);
      const [x1, z1] = at(0, R - w / 2);
      tooth(x1, z1, yaw, t * 0.92, w * 0.96, k + 9);
    }
  } else {
    const n = Math.max(5, Math.round((Math.PI * 2 * R) / 0.34));
    if (detail === 2)
      loft(
        into,
        [o.y, o.y + BAND].map((h) => hoop(R, h, 12)),
        { stuff: "stone", ink: () => ink(stone.base).multiplyScalar(0.94), lid: true },
      );
    else
      courses(into, {
        wrap: drum(() => R - 0.03, Math.PI, R),
        x0: -Math.PI * R,
        x1: Math.PI * R,
        y0: o.y,
        y1: o.y + BAND,
        size: 0.17,
        colours: stone,
        seed: o.seed + 3,
        detail,
        lift: 0.034,
        curl: 0.11,
      });
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5) / n) * Math.PI * 2;
      tooth(
        Math.sin(a) * (R - 0.055),
        Math.cos(a) * (R - 0.055),
        a,
        ((Math.PI * 2 * R) / n) * 0.58,
        0.115,
        i,
      );
    }
  }
};

export type Curtain = {
  /** 多长、半厚、垛口底下多高 */ long: number;
  half: number;
  tall: number;
  rock: number;
  stone: StoneInk;
  /** 用什么砌。不写就是方石 */ skin?: Wall;
  /** 一个垛子加一个缺口多长 */ pitch: number;
  seed: number;
  detail: Detail;
  /** 整个放大几倍，压檐石和垛子跟着变 */ s?: number;
  /** 底下的水洞，正中在 x 那里 */ vaults?: { x: number; v: Vault }[];
  /** 墙头的垛子。"none" 是上面另盖了东西，只留压檐石 */ teeth?: Teeth | "none";
};
/** 墙头：一条往外挑的压檐石，上面一排垛子。沿 x 从 0 到 long */
export const crest = (into: Solid, o: Curtain) => {
  const { long, half, tall, stone, detail } = o,
    s = o.s ?? 1,
    n = Math.max(1, Math.round(long / (0.36 * s))),
    m = Math.max(1, Math.round(long / o.pitch)),
    r = dice(o.seed + 91);
  for (let i = 0; i < n; i++)
    block(
      into,
      place([(long * (i + 0.5)) / n, tall + (BAND * s) / 2, 0]),
      [long / n - 0.007, BAND * s, half * 2 + 0.075 * s],
      stone,
      o.seed * 3 + i,
      { detail, chop: 0.018 * s, bevel: 0.009 * s },
    );
  if (o.teeth === "none") return;
  for (let i = 0; i < m; i++) {
    const h = TOOTH * 1.06 * s * r.of(0.95, 1.05);
    merlon(
      into,
      place(
        [(long * (i + 0.5)) / m + (r() - 0.5) * 0.012, tall + BAND * s + h / 2 - 0.004, 0],
        (r() - 0.5) * 0.03,
      ),
      [(long / m) * 0.58, h, half * 2 + 0.03 * s],
      stone,
      o.seed * 5 + i + 40,
      { detail, chop: 0.017 * s, bevel: 0.011 * s },
      o.teeth,
    );
  }
};
/** 一段直的城墙，沿 x 从 0 到 long。跟着笔迹弯的事交给 bend */
export const curtain = (into: Solid, o: Curtain) => {
  const { long, half, tall, stone, detail } = o,
    far = detail === 2,
    base = ink(stone.base).multiplyScalar(0.94),
    joint = mortar(stone),
    shade = (y: number) => (0.6 + 0.4 * smooth(0, 0.2, y)) * (1 - 0.3 * smooth(tall - 0.14, tall, y)),
    n = Math.max(1, Math.round(long / (far ? 0.4 : 0.16))),
    h = half - 0.006,
    vaults = o.vaults ?? [],
    /** 走到 x 这里，墙从多高开始砌。不在水洞上就是很低 */
    over = (x: number, k: 0 | 1) => Math.max(-1, ...vaults.map((q) => floorOver(q.v, x - q.x)[k])),
    /* 有水洞的，洞口左右多切几截，弧才圆 */
    cuts = [
      ...Array.from({ length: n + 1 }, (_, i) => (long * i) / n),
      ...vaults.flatMap(({ x, v }) =>
        Array.from({ length: 41 }, (_, i) => x + (v.half + v.ring) * (i / 20 - 1)).filter(
          (x) => x > 0.01 && x < long - 0.01,
        ),
      ),
    ].sort((a, b) => a - b);
  /* 石块后面的灰缝：一截一截的，弯起来才顺 */
  loft(
    into,
    cuts.map((x) => {
      const low = over(x, 0),
        [y0, y1] = low > -0.3 ? [low, low + 0.02] : [-0.3, 0];
      return [
        vec(x, y0, -h),
        vec(x, y1, -h),
        vec(x, tall + 0.03, -h),
        vec(x, tall + 0.03, h),
        vec(x, y1, h),
        vec(x, y0, h),
      ];
    }),
    {
      ...(o.skin && o.skin.kind !== "block"
        ? backing(o.skin, tall, detail)
        : { stuff: far ? ("stone" as const) : ("mortar" as const), ink: () => (far ? base : joint) }),
      open: (p) => shade(p.y),
      gap: true,
    },
  );
  if (!far)
    for (const s of [0, 1]) {
      const wrap = flat([long / 2, 0, s ? -half : half], s * Math.PI),
        arched = vaults.length
          ? {
              skip: (x: number, y: number) => y < over(long / 2 + (s ? -x : x), 0),
              clip: (p: XY[]) => clipOver(p, vaults, (x) => long / 2 + (s ? -x : x)),
            }
          : {};
      if (o.skin && o.skin.kind !== "block") {
        drain(
          face(into, o.skin, {
            wrap,
            x0: -long / 2,
            x1: long / 2,
            y0: -0.05,
            top: () => tall,
            eave: tall,
            seed: o.seed * 7 + s,
            detail,
            open: (_, y) => shade(y),
            ...arched,
          }),
        );
        continue;
      }
      courses(into, {
        wrap,
        x0: -long / 2,
        x1: long / 2,
        y0: -0.05,
        y1: tall,
        size: o.rock,
        joint: o.skin?.joint,
        colours: stone,
        seed: o.seed * 7 + s,
        detail,
        open: (_, y) => shade(y),
        /* 压着水洞的石头，顺着拱圈的背切掉一角。墙面从正中量起，背面那一面左右是反的 */
        ...arched,
      });
    }
  crest(into, o);
};
/** 一块石头的轮廓：钻进水洞里的那一角，沿着离它最近的那一段拱背切掉 */
const clipOver = (p: XY[], vaults: NonNullable<Curtain["vaults"]>, at: (x: number) => number): XY[] => {
  let out = p;
  for (const { x, v } of vaults)
    for (const c of centresOf(v)) {
      const { R, y } = circleOf(v),
        r = R + v.ring * 0.6,
        mx = p.reduce((s, q) => s + at(q[0]), 0) / p.length - x - c,
        my = p.reduce((s, q) => s + q[1], 0) / p.length - y,
        l = Math.hypot(mx, my) || 1,
        [nx, ny] = [mx / l, my / l];
      if (Math.abs(mx) > v.bay + v.ring + 0.4) continue;
      const far = (q: XY) => (at(q[0]) - x - c) * nx + (q[1] - y) * ny - r;
      if (out.every((q) => far(q) >= 0)) continue;
      out = out.flatMap((q, i) => {
        const o = out[(i + 1) % out.length],
          [a, b] = [far(q), far(o)],
          t = a / (a - b || 1),
          m: XY = [q[0] + (o[0] - q[0]) * t, q[1] + (o[1] - q[1]) * t];
        return a >= 0 ? (b < 0 ? [q, m] : [q]) : b >= 0 ? [m] : [];
      });
    }
  return out;
};
/** 把直的一段弯到该去的地方：at 给出走到 x 时在哪、朝哪、地有多高 */
export const bend = (
  s: Solid,
  at: (x: number) => { x: number; y: number; z: number; tx: number; tz: number },
): Solid => {
  const out = new Solid().add(s);
  for (let i = 0; i < out.pos.length; i += 3) {
    const p = at(out.pos[i]),
      z = out.pos[i + 2],
      nx = out.nor[i],
      nz = out.nor[i + 2];
    out.pos[i] = p.x - p.tz * z;
    out.pos[i + 1] += p.y;
    out.pos[i + 2] = p.z + p.tx * z;
    out.nor[i] = nx * p.tx - nz * p.tz;
    out.nor[i + 2] = nx * p.tz + nz * p.tx;
  }
  return out;
};
