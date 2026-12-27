import * as T from "three";
import { dice, ink, lump, place, blend, smooth, type Dice, type Solid } from "../../engine/kit/clay";
import { woodInk } from "../houses/wall";
import { rockInkOf, rockInks } from "../stones/rock";
import { chisel, type Block as Chunk, type BlockLook, type StoneInk } from "../../engine/kit/stone";
import {
  num,
  str,
  type Asset,
  type Block,
  type Detail,
  type Put,
  type Values,
} from "../../engine/things/types";
import { bag, bloomOf, choice, clump, dressEnds, railing, upright } from "./bridgework";
import { cobble, cobbles } from "./shore";
import { mix } from "../../engine/water/reach";
import { deckOf, landing, seat, underDeck } from "./span";
import { DISC, discs } from "./stepping-stones";

type XY = [x: number, y: number];
/** 侧面是一个凸多边形（从 +z 看逆时针）、横着从 z0 到 z1 的一块石头 */
export const prism = (side: XY[], z0: number, z1: number): Chunk => {
  const n = side.length,
    points = [z0, z1].flatMap((z) => side.map(([x, y]) => new T.Vector3(x, y, z))),
    faces = side.map(([x, y], i) => {
      const j = (i + 1) % n,
        [bx, by] = side[j];
      return { n: new T.Vector3(by - y, x - bx, 0).normalize(), ring: [i, j, j + n, i + n] };
    });
  faces.push({ n: new T.Vector3(0, 0, 1), ring: side.map((_, i) => i + n) });
  faces.push({ n: new T.Vector3(0, 0, -1), ring: side.map((_, i) => n - 1 - i) });
  return { points, faces };
};
/** 砌起来的石头怎么上色：每块深浅差一点，越靠下越冷，朝上的暖一点 */
export const masonry = (c: StoneInk, seed: number, tone: number, low: number, high: number): BlockLook => {
  const base = ink(c.base).multiplyScalar(tone * 0.97),
    light = ink(c.light).multiplyScalar(tone * 0.95),
    shade = ink(c.shade).multiplyScalar(tone);
  return {
    stuff: "stone",
    bevel: 0,
    seed,
    round: 0.12,
    face: (n, at, luck) =>
      blend(
        blend(base, light, smooth(0.1, 0.95, n.y) * 0.9),
        shade,
        (1 - smooth(low, high, at.y)) * 0.22 + (n.y < -0.3 ? 0.4 : 0),
      ).multiplyScalar(0.96 + luck * 0.08),
    open: (p) => 0.6 + 0.4 * smooth(low - 0.02, low + 0.14, p.y),
  };
};
const inkOf = rockInkOf;

/** 石拱桥：一圈楔形的拱石，上面铺石板，两边是跟着拱走的矮护栏 */
export const stoneBridge: Asset = {
  id: "stone-bridge",
  name: "石拱桥",
  group: "water",
  place: "line",
  rigid: true,
  span: 0.34,
  plain: 2,
  styles: [
    {
      name: "望柱桥",
      wild: 2,
      values: { railing: "posts", wall: 0.17, rise: 0.23, hole: 0.62, hang: "none" },
    },
    { name: "木栏桥", wild: 2, values: { railing: "cross", wall: 0.19, rise: 0.17, ends: "none" } },
    { name: "提灯桥", wild: 2, values: { ends: "stone", hang: "lamp", wall: 0.13, rise: 0.16 } },
    { name: "老石桥", wild: 2, values: { hang: "vine", rough: 1.7, wall: 0.1, stones: 7 } },
  ],
  knobs: [
    {
      t: "num",
      key: "rise",
      name: "拱多高",
      min: 0.08,
      max: 0.32,
      step: 0.01,
      at: 0.2,
      u: "%",
      k: 100,
      d: 0,
      roam: [0.13, 0.27],
    },
    {
      t: "num",
      key: "hole",
      name: "桥洞多宽",
      min: 0.3,
      max: 0.78,
      step: 0.01,
      at: 0.6,
      u: "%",
      k: 100,
      d: 0,
      roam: [0.52, 0.7],
    },
    { t: "num", key: "stones", name: "拱石几块", min: 5, max: 15, step: 1, at: 9, d: 0, roam: [6, 13] },
    choice(
      "railing",
      "护栏",
      [
        ["wall", "矮墙"],
        ["posts", "石栏杆"],
        ["bars", "木直栏"],
        ["cross", "木斜撑"],
      ],
      "wall",
      ["wall"],
    ),
    {
      t: "num",
      key: "wall",
      name: "护栏多高",
      min: 0,
      max: 0.3,
      step: 0.01,
      at: 0.09,
      u: "厘米",
      k: 100,
      d: 0,
      roam: [0.05, 0.14],
    },
    choice(
      "ends",
      "桥头",
      [
        ["rock", "圆石"],
        ["stone", "石墩"],
        ["none", "没有"],
      ],
      "rock",
      ["rock", "rock", "stone"],
    ),
    choice(
      "hang",
      "挂什么",
      [
        ["none", "没有"],
        ["lamp", "灯笼"],
        ["vine", "藤"],
      ],
      "none",
      ["none", "none", "vine"],
    ),
    { t: "num", key: "rough", name: "石头多不齐", min: 0, max: 2, step: 0.1, at: 1, d: 1, roam: [0.6, 1.5] },
    ...rockInks(),
  ],
  staging: { as: ["bridge"], mood: ["village", "town", "garden", "valley", "ruin", "east"], wide: 0.8 },
  pieces: (v) => [...discs("stone-bridge", 10, inkOf(v)), ...cobbles("stone-bridge", inkOf(v))],
  lay(site, v, world) {
    const o = { wide: site.r * 1.75, least: 0.7, usual: 1.5 },
      flat = deckOf(site, world, { ...o, rise: 0 }),
      d = deckOf(site, world, { ...o, rise: flat.long * num(v, "rise") }),
      blocks: Block[] = [],
      n = 9;
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) / n - 0.5) * d.long,
        [px, pz] = d.spot(x, 0);
      blocks.push({
        t: "slab",
        x: px,
        z: pz,
        rx: d.long / n / 2,
        rz: d.wide / 2,
        yaw: d.yaw,
        top: d.arch(x) + 0.05,
        lean: ((d.arch(x + d.long / n / 2) - d.arch(x - d.long / n / 2)) / d.long) * n,
      });
    }
    /* 桥头：一两块踏脚的扁石接到草里，桥墩两边各压着一两块圆石，周围露一片土 */
    const puts: Put[] = [{ piece: 19, m: seat(d, 0, 0, 0), wet: "span" }],
      feet = [...underDeck({ ...d, wide: d.wide * 1.1, long: d.long * 1.03 }, 0.03), ...landing(d, 0.05)],
      r = dice(site.seed * 71 + 29),
      k = d.wide / 0.6,
      ends = str(v, "ends"),
      hang = str(v, "hang"),
      { own, use } = bag(19),
      tilt = Math.tan(flat.pitch(0));
    /* 桥头立石墩：灯就搁在墩子顶上 */
    const dress =
      ends === "stone" || hang === "lamp"
        ? dressEnds({
            d,
            seed: site.seed,
            ends: "stone",
            hang,
            rail: "wall",
            wood: woodInk("#a9795a"),
            post: 0.052 * k,
            top: Math.round((num(v, "wall") + 0.2) * 100) / 100,
            x: d.long / 2 + 0.02,
            z: d.wide / 2 - 0.02,
            floor: (x) => d.arch(x) + 0.03,
            tall: 0,
            bloom: bloomOf(site.seed),
            stone: inkOf(v),
            use,
          })
        : undefined;
    for (const e of [-1, 1]) {
      [
        [0.085, -0.16, 0.135],
        [0.115, 0.13, 0.11],
        [0.27, r.of(-0.08, 0.08), 0.12],
      ].forEach(([out, side, size]) => {
        const [x, z] = d.spot(e * (d.long / 2 + out * k), side * k),
          s = size * k * r.of(0.92, 1.1);
        puts.push({
          piece: Math.floor(r() * 7),
          m: place([x, 0.012 + r() * 0.01, z], r() * 6.28, [s / DISC, 1, s / DISC]),
          tint: r.of(0.98, 1.1),
          wet: "span",
        });
        feet.push({ x, z, rx: s, rz: s * 0.9, bare: 0.03, dark: 0.4 });
      });
      for (const q of [-1, 1])
        for (let i = 0; i < 2; i++) {
          if (i && r() < 0.45) continue;
          if (ends !== "rock" && (!i || ends === "none")) continue;
          const [x, z] = d.spot(
              e * (d.long / 2 - (0.02 + i * 0.17) * k),
              q * (d.wide / 2 + (0.05 + i * 0.02) * k),
            ),
            o = cobble(x, z, (i ? 0.07 : r.of(0.095, 0.13)) * k, site.seed * 31 + i * 4 + q + e * 2 + 9);
          puts.push({ ...o.put, piece: o.put.piece + 7, shy: false });
          feet.push({ ...o.foot, shy: false, clear: 1, bare: 0.03 });
        }
    }
    const dims = [d.long, d.wide, d.arch(0), tilt].map((q) => Math.round(q * 1000) / 1000);
    puts[0].piece = use({
      key: `stone-bridge|${site.seed}|${JSON.stringify([dims, v])}`,
      make(detail) {
        const l = lump(),
          plan = { long: d.long, wide: d.wide, arch: d.arch, tilt: dims[3], seed: site.seed };
        raise(l.solid, v, plan, detail === 2);
        lift(l.solid);
        const wall = num(v, "wall"),
          half = d.long / 2,
          floor = (x: number) => 0.03 + d.arch(x) + x * tilt,
          kind = str(v, "railing");
        if ((kind === "bars" || kind === "cross") && wall > 0.08) {
          const wood = woodInk("#a9795a"),
            z = d.wide / 2 - 0.045,
            end = half * 0.93;
          railing(
            l.solid,
            { kind, half: end, z, floor, tall: wall, bar: 0.04, posts: 0, post: 0.05, wood },
            detail,
          );
          /* 扶手两头落进粗一点的方柱里 */
          for (const x of [-end, end])
            for (const q of [-z, z])
              upright(l.solid, x, floor(x) - 0.06, floor(x) + wall + 0.045, q, 0.066, wood, 7);
        }
        if (hang === "vine")
          ivy(l, {
            half,
            wide: d.wide,
            seed: site.seed,
            detail,
            brow: (x) => floor(x) + (kind === "wall" ? wall * (1 - 0.45 * Math.abs(x / half) ** 3) : 0),
          });
        return l;
      },
    });
    puts.push(...(dress?.puts ?? []));
    feet.push(...(dress?.feet ?? []));
    return { puts, feet, blocks: [...blocks, ...(dress?.blocks ?? [])], lamps: dress?.lamps, own };
  },
};
/** 从护栏顶上披下来的两三道藤：顶上一团大的，往下越来越小 */
const ivy = (
  l: ReturnType<typeof lump>,
  o: { half: number; wide: number; seed: number; detail: Detail; brow(x: number): number },
) => {
  const r = dice(o.seed * 19 + 3);
  for (let n = 0; n < 3; n++) {
    const s = n === 1 ? -1 : 1,
      x0 = (n === 2 ? -1 : 1) * (o.seed % 2 ? -1 : 1) * o.half * r.of(0.3, 0.72),
      long = n === 2 ? 2 : 4;
    for (let i = 0; i < long; i++) {
      const k = (1.1 - i * 0.2) * r.of(0.9, 1.1),
        x = x0 + (i ? r.of(-0.05, 0.05) : 0),
        y = o.brow(x) + 0.012 - i * 0.075;
      if (y < 0.02) break;
      clump(
        l,
        new T.Vector3(x, y, s * (o.wide / 2 + (i ? 0.012 : -0.035))),
        i ? [0.06 * k, 0.05 * k, 0.028 * k] : [0.13 * k, 0.045 * k, 0.07 * k],
        0.07 * k,
        i === 1 ? 1 : 0,
        "#f3e3cf",
        o.seed * 7 + n * 9 + i,
        o.detail,
      );
    }
  }
};
type Plan = {
  long: number;
  wide: number;
  arch(x: number): number;
  tilt: number;
  seed: number;
};
/**
 * 立着的面往上掰一点：桥身有一大片朝着一个方向，背光时整片一起暗下去，
 * 不像圆石那样有亮有暗。颜色不动，和别的石头才是一家。
 */
const lift = (s: Solid) => {
  for (let i = 0; i < s.nor.length; i += 3) {
    const y = s.nor[i + 1],
      k = 0.5 * (1 - smooth(0.2, 0.8, Math.abs(y))),
      l = Math.hypot(s.nor[i], y + k, s.nor[i + 2]);
    s.nor[i] /= l;
    s.nor[i + 1] = (y + k) / l;
    s.nor[i + 2] /= l;
  }
};
const raise = (into: Solid, v: Values, { long, wide, arch, tilt, seed }: Plan, far: boolean) => {
  const r = dice(seed * 13 + 1),
    c = inkOf(v),
    rough = num(v, "rough"),
    half = long / 2,
    n = num(v, "stones"),
    /* 桥面石板底下那条线；两头落到地上 */
    top = (x: number) => 0.012 + arch(x) + x * tilt,
    a = half * num(v, "hole"),
    crown = arch(0) - Math.max(0.05, arch(0) * 0.3),
    kind = str(v, "railing"),
    /* 立栏杆的，两边只剩一道矮矮的石沿 */
    tall = kind === "wall" ? num(v, "wall") : 0.012,
    /* 护栏多厚；桥面夹在两道护栏中间 */
    rim = Math.min(0.115, wide * 0.2),
    /* 桥洞的里圈：扁一点的半圆。脚往地下多伸一截，够得着河床 */
    inner = (t: number): XY => {
      const q = Math.PI * (1 - t);
      return [
        Math.cos(q) * a,
        Math.max(0.02, crown + 0.02) * Math.sin(q) ** 0.85 + Math.cos(q) * a * tilt - 0.02,
      ];
    },
    /* 外圈落在桥面线上，比里圈张得更开 */
    along = (t: number) => Math.sin((t - 0.5) * Math.PI) * mix(a, half, 0.5) * 1.02,
    /* 护栏的顶：跟着拱走，到两头慢慢低下去 */
    brow = (x: number): XY => {
      const lean = (2 * arch(0) * x * tall) / half ** 2;
      return [x + lean, top(x) + 0.02 + tall * (1 - 0.45 * Math.min(1, Math.abs(x / half)) ** 3)];
    },
    look = (tone: number) => masonry(c, Math.floor(r() * 1e6), tone, -0.02, arch(0) * 0.7),
    jut = (k: number) => (r() - 0.5) * k * rough,
    block = (side: XY[], z0: number, z1: number, tone: number, d: Dice = r) =>
      chisel(
        prism(
          side.map(([x, y]) => [x + (d() - 0.5) * 0.0035 * rough, y + (d() - 0.5) * 0.0035 * rough]),
          z0,
          z1,
        ),
        look(tone),
        into,
      ),
    /* 一段桥身：中间那一条只到桥面底下，两边的一直砌到护栏顶 */
    course = (low: XY[], x: [number, number], tone: number) => {
      block(
        [...low, [x[1], top(x[1])], [x[0], top(x[0])]],
        -wide / 2 + rim * 0.8,
        wide / 2 - rim * 0.8,
        tone * 0.97,
      );
      for (const s of [-1, 1]) {
        const z = [wide / 2 - rim - jut(0.008), wide / 2 + jut(0.014)],
          slit = 0.0015;
        block(
          [
            ...low.map(([q, y], i): XY => [q + (i ? (i === low.length - 1 ? -slit : 0) : slit), y]),
            brow(x[1] - slit),
            brow(x[0] + slit),
          ],
          s > 0 ? z[0] : -z[1],
          s > 0 ? z[1] : -z[0],
          tone * r.of(0.95, 1.05),
        );
      }
    },
    grout = ink(c.shade).multiplyScalar(0.55),
    /* 护栏上两块石头碰头的地方，缝里垫一片暗的：角磨圆了，缝变宽，不垫会看见对面的草 */
    seal = ([lx, ly]: XY, x: number) => {
      const side = [-0.012, 0.012].map((d): XY => [lx + d, ly + 0.01]),
        head = [0.012, -0.012].map((d): XY => [brow(x + d)[0], brow(x + d)[1] - 0.016]);
      for (const s of [-1, 1]) {
        const z = [wide / 2 - rim + 0.02, wide / 2 - 0.02].map((q) => q * s).sort((p, q) => p - q);
        chisel(
          prism([...side, ...head], z[0], z[1]),
          { stuff: "plaster", bevel: 0, seed: 1, face: () => grout, open: () => 0.7 },
          into,
        );
      }
    };
  /* 拱石：一圈楔形，窄头朝里 */
  for (let i = 0; i < n; i++) {
    const t = [i / n, (i + 1) / n];
    course([inner(t[0]), inner(t[1])], [along(t[0]), along(t[1])], r.of(0.96, 1.07));
  }
  if (!far) for (let i = 0; i <= n; i++) seal(inner(i / n), along(i / n));
  /* 桥头：越往外越矮的两块大石头，坐在地里 */
  for (const s of [-1, 1]) {
    const ox = along(s < 0 ? 0 : 1),
      [ix] = inner(s < 0 ? 0 : 1),
      cut = mix(ox, s * half, 0.46),
      foot = (x: number): XY => [x, -0.24];
    const near: [number, number] = s < 0 ? [cut, ox] : [ox, cut],
      far: [number, number] = s < 0 ? [-half, cut] : [cut, half];
    course(s < 0 ? [foot(cut), foot(ix), inner(0)] : [inner(1), foot(ix), foot(cut)], near, r.of(0.97, 1.04));
    course([foot(far[0]), foot(far[1])], far, r.of(0.97, 1.04));
    seal(foot(cut), cut);
  }
  /* 石栏杆：一根根方望柱，中间横着一条石枋、一块矮栏板 */
  if (kind === "posts") {
    const high = num(v, "wall"),
      m = Math.max(3, Math.round(long / 0.34)),
      stops = Array.from({ length: m + 1 }, (_, i) => mix(-half * 0.95, half * 0.95, i / m)),
      w = 0.029;
    for (const s of [-1, 1]) {
      const z = s * (wide / 2 - rim * 0.45),
        slab = (x0: number, x1: number, low: number, up: number, deep: number, tone: number) =>
          block(
            [
              [x0, top(x0) + low],
              [x1, top(x1) + low],
              [x1, top(x1) + up],
              [x0, top(x0) + up],
            ],
            z - deep,
            z + deep,
            tone,
          );
      stops.forEach((x, i) => {
        slab(x - w, x + w, -0.01, high + 0.02, w, r.of(1, 1.08));
        /* 柱头：窄一圈的颈子上顶着一颗方圆的头 */
        block(
          [
            [x - w * 0.72, top(x) + high + 0.018],
            [x + w * 0.72, top(x) + high + 0.018],
            [x + w * 1.05, top(x) + high + 0.045],
            [x + w * 0.7, top(x) + high + 0.075],
            [x - w * 0.7, top(x) + high + 0.075],
            [x - w * 1.05, top(x) + high + 0.045],
          ],
          z - w * 0.95,
          z + w * 0.95,
          r.of(1.03, 1.1),
        );
        if (!i) return;
        const [a, b] = [stops[i - 1] + w, x - w];
        slab(a, b, high - 0.035, high, 0.019, r.of(1, 1.07));
        slab(a, b, 0.012, high * 0.56, 0.014, r.of(0.95, 1.02));
      });
    }
  }
  /* 桥面石板：一排两三块，错开缝 */
  const rows = Math.max(5, Math.round(long / (far ? 0.3 : 0.165))),
    lane = wide / 2 - rim;
  for (let i = 0; i < rows; i++) {
    const x0 = mix(-half * 1.01, half * 1.01, i / rows),
      x1 = mix(-half * 1.01, half * 1.01, (i + 1) / rows),
      parts = far ? [-1, 1] : i % 2 ? [-1, r.of(-0.3, 0), 1] : [-1, r.of(0.05, 0.4), 1];
    if (wide > 0.75 && !far) parts.splice(1, 1, r.of(-0.5, -0.25), r.of(0.2, 0.5));
    for (let k = 0; k + 1 < parts.length; k++) {
      const up = 0.024 + jut(0.007);
      block(
        [
          [x0 + 0.002, top(x0) - 0.02],
          [x1 - 0.002, top(x1) - 0.02],
          [x1 - 0.002, top(x1) + up],
          [x0 + 0.002, top(x0) + up],
        ],
        parts[k] * lane + 0.002,
        parts[k + 1] * lane - 0.002,
        r.of(1, 1.1),
      );
    }
  }
};

export default stoneBridge;
