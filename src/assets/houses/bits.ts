import * as T from "three";
import { blend, dice, ink, lump, place, smooth, type Lump, type Solid, type V3 } from "../../engine/kit/clay";
import { sew } from "../../engine/kit/pane";
import type { StoneInk } from "../../engine/kit/stone";
import { limb, type WoodInk } from "../../engine/kit/limb";
import type { Detail } from "../../engine/things/types";
import { bouquet } from "../props/greens";
import { corral, flat, loft, slab, timber, turned, vec, wooden, type XY } from "./slab";
import { glassTube } from "./glass";
import { capLift, capUnder, coursesOf, terra, tileLong, tileThick, type Skin, type TileForm } from "./roof";
import { block, courses } from "./wall";

/** 烟囱：方石砌的筒，顶上一圈压顶石，中间一个黑洞 */
export const chimney = (
  into: Solid,
  o: {
    x: number;
    z: number;
    from: number;
    to: number;
    wide: number;
    colours: StoneInk;
    seed: number;
    detail: Detail;
  },
) => into.as("roof", () => stack(into, o));
const stack = (into: Solid, o: Parameters<typeof chimney>[1]) => {
  const { x, z, wide: w, detail } = o,
    cap = 0.075,
    neck = o.to - cap,
    dark = ink(o.colours.shade).multiplyScalar(0.8),
    base = ink(o.colours.base);
  loft(
    into,
    [corral(w * 0.94, w * 0.94, 0.012, o.from, 1), corral(w * 0.94, w * 0.94, 0.012, neck, 1)].map((l) =>
      l.map((p) => p.add(vec(x, 0, z))),
    ),
    { stuff: detail === 2 ? "stone" : "mortar", ink: () => (detail === 2 ? base : dark), seed: o.seed },
  );
  if (detail < 2)
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2,
        at: V3 = [x + Math.sin(a) * w * 0.47, 0, z + Math.cos(a) * w * 0.47];
      courses(into, {
        wrap: flat(at, a),
        x0: -w / 2,
        x1: w / 2,
        y0: o.from,
        y1: neck,
        size: Math.min(0.1, w * 0.48),
        colours: o.colours,
        seed: o.seed * 4 + k,
        detail,
        lift: 0.013,
      });
    }
  const W = w * 1.3;
  block(into, place([x, neck + cap / 2, z], 0), [W, cap, W], o.colours, o.seed + 9, { detail, chop: 0.018 });
  /* 洞：一小块深色贴在压顶上 */
  loft(
    into,
    [corral(w * 0.62, w * 0.62, 0.01, o.to + 0.001, 1), corral(w * 0.6, w * 0.6, 0.01, o.to + 0.0015, 1)].map(
      (l) => l.map((p) => p.add(vec(x, 0, z))),
    ),
    { stuff: "stone", ink: () => ink("#4a4348"), lid: true, open: () => 0.4 },
  );
};
/** 铁皮烟筒：毡房、小棚子用。细细一根，接口处一道箍，顶上架一顶挡雨的小帽 */
export const stovepipe = (
  into: Solid,
  o: { at: V3; r: number; tall: number; colour?: string; detail: Detail },
) => {
  const { r, tall } = o,
    m = place(o.at),
    n = o.detail === 2 ? 7 : o.detail ? 10 : 16,
    base = ink(o.colour ?? "#8f8c8b"),
    light = blend(base, ink("#e6ded4"), 0.42),
    dark = ink("#4a4348"),
    tin = (line: XY[], tone: (t: number, n: T.Vector3) => T.Color) =>
      turned(into, line, n, { stuff: "stone", m, crisp: true, ink: tone });
  tin(
    [
      [r * 1.9, -0.012],
      [r * 1.7, 0.016],
      [r * 1.02, 0.03],
      [r, tall * 0.52],
      [r * 1.2, tall * 0.525],
      [r * 1.2, tall * 0.6],
      [r, tall * 0.605],
      [r, tall],
      [r * 0.8, tall],
    ],
    (t, q) => (q.y > 0.5 || (t > 0.45 && t < 0.7) ? light : base),
  );
  tin(
    [
      [r * 0.82, tall - 0.002],
      [0, tall - 0.004],
    ],
    () => dark,
  );
  /* 帽子：三根细脚撑着 */
  const hat = tall + r * 1.1;
  if (o.detail < 2)
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 + 0.4,
        [x, z] = [o.at[0] + Math.sin(a) * r * 0.92, o.at[2] + Math.cos(a) * r * 0.92];
      timber(into, [vec(x, o.at[1] + tall - 0.02, z), vec(x, o.at[1] + hat + 0.01, z)], {
        wide: r * 0.28,
        tall: r * 0.28,
        bevel: 0,
        colours: { base: "#8f8c8b", light: "#b7b0aa", shade: "#6f6c6e" },
        seed: k,
      });
    }
  tin(
    [
      [0, hat - 0.004],
      [r * 1.85, hat - 0.004],
      [r * 1.9, hat + 0.008],
      [r * 0.3, hat + r * 1.15],
      [0, hat + r * 1.2],
    ],
    (_, q) => (q.y < 0 ? dark : q.y > 0.3 ? light : base),
  );
};
/** 檐下的木托：伸出墙一小截，撑着屋檐 */
export const bracket = (into: Solid, at: V3, yaw: number, size: V3, wood: WoodInk, seed: number) => {
  const [w, h, d] = size,
    s = Math.sin(yaw),
    c = Math.cos(yaw),
    P = (out: number, y: number) => vec(at[0] + s * out, at[1] + y, at[2] + c * out);
  timber(into, [P(-0.02, -h * 0.42), P(d * 0.45, -h * 0.36), P(d, -h * 0.12)], {
    wide: w,
    tall: h,
    colours: wood,
    seed,
    bevel: 0.008,
    slim: 0.06,
    open: () => 0.75,
  });
};
/**
 * 圆屋顶的收口：最上面几片瓦怎么摆都对不齐，扣一只厚厚的陶盖压住它们。
 * 盖子顺着屋面的弧度走，顶上一颗木头圆钮
 */
export const lid = (
  into: Solid,
  skin: Skin,
  o: {
    size: number;
    colour: string;
    wood: WoodInk;
    detail: Detail;
    form?: TileForm;
  },
) => {
  const far = o.detail === 2,
    { rows, step, tOf } = coursesOf(skin, o.size, o.form),
    /* 最上面一排瓦不铺，盖子压住下面那排的上半截 */
    from = tOf((rows - 1) * step - tileLong(o.size, o.form) * 0.14),
    n = far ? 14 : o.detail ? 22 : 34,
    c = terra(o.colour, o.form === "slate", o.form),
    thick = tileThick(o.size, o.form),
    /* 离屋面多高：下沿陷在瓦里，上沿比瓦厚出一截 */
    low = far ? 0.002 : thick * 0.9,
    high = (far ? thick * 0.9 : thick * 2.05) + 0.012,
    ring = (t: number, up: number) =>
      Array.from({ length: n }, (_, i) => {
        const u = i / n,
          p = skin.at(u, Math.min(0.985, t)),
          q = skin.at(u, Math.min(0.995, t + 0.01)),
          flatOut = vec(p.x - q.x, 0, p.z - q.z),
          run = flatOut.length() || 1e-6,
          a = Math.atan2(q.y - p.y, run);
        return p
          .addScaledVector(flatOut.divideScalar(run), Math.sin(a) * up)
          .add(vec(0, Math.cos(a) * up, 0));
      }),
    steps = far ? [0.5, 1] : [0.25, 0.5, 0.75, 1];
  loft(
    into,
    [
      ring(from, low),
      ring(from, high - thick * 0.42),
      ring(from + 0.006, high - thick * 0.12),
      ring(from + 0.022, high),
      ...steps.map((k) => ring(from + 0.022 + (0.985 - from - 0.022) * k, high + thick * 0.35 * k)),
    ],
    {
      stuff: o.form === "shake" ? "wood" : "tile",
      lid: true,
      seed: 7,
      ink: (_, m) => {
        const up = Math.max(0, m.y);
        return up < 0.35 ? c.side : up < 0.8 ? blend(c.side, c.edge, 0.85) : blend(c.face, c.edge, 0.12);
      },
    },
  );
  finial(into, [0, skin.at(0, 0.985).y + high + thick * 0.2, 0], o.size * 0.24, "ball", o.wood, o.detail);
};
/** 塔尖：木头车出来的，底下一圈托，上面一个水滴 */
export const finial = (
  into: Solid,
  at: V3,
  r: number,
  kind: "drop" | "ball",
  wood: WoodInk,
  detail: Detail,
) => {
  const base = ink(wood.base),
    light = ink(wood.light),
    shade = ink(wood.shade),
    line: XY[] =
      kind === "ball"
        ? [
            [r * 0.72, -r * 0.35],
            [r * 0.72, r * 0.12],
            [r * 0.42, r * 0.3],
            [r * 0.8, r * 0.75],
            [r, r * 1.3],
            [r * 0.82, r * 1.85],
            [r * 0.4, r * 2.2],
            [0, r * 2.28],
          ]
        : [
            [r * 0.95, -r * 0.35],
            [r * 0.95, r * 0.15],
            [r * 0.5, r * 0.45],
            [r * 1.05, r * 1.35],
            [r * 0.5, r * 2.5],
            [0, r * 3.3],
          ];
  turned(into, line, detail === 2 ? 6 : 8, {
    stuff: "wood",
    crisp: kind === "drop",
    m: place(at),
    ink: (t, n) =>
      blend(blend(base, light, Math.max(0, n.y) * 0.6 + t * 0.35), shade, Math.max(0, -n.y) * 0.5),
  });
};
/** 台阶：一级一级往前伸的石板 */
export const steps = (
  into: Solid,
  o: {
    x: number;
    z: number;
    wide: number;
    tall: number;
    count: number;
    tread: number;
    colours: StoneInk;
    seed: number;
    detail: Detail;
  },
) => {
  const r = dice(o.seed + 77);
  for (let i = 0; i < o.count; i++) {
    const h = (o.tall * (o.count - i)) / o.count,
      deep = o.tread * 1.25,
      z = o.z + o.tread * (i + 0.5);
    block(
      into,
      place([o.x + (r() - 0.5) * 0.02, h - (h + 0.12) / 2, z], (r() - 0.5) * 0.05),
      [o.wide * (1 + i * 0.06), h + 0.12, deep],
      o.colours,
      o.seed + i,
      { detail: o.detail, chop: 0.022 },
    );
  }
};
/** 栏杆：上下两根横木，中间几根短柱 */
export const railing = (
  into: Solid,
  a: T.Vector3,
  b: T.Vector3,
  o: { low: number; high: number; posts: number; wood: WoodInk; seed: number; detail: Detail },
) => {
  const up = (p: T.Vector3, y: number) => vec(p.x, y, p.z),
    r = dice(o.seed);
  timber(into, [up(a, o.high), up(b, o.high)], { wide: 0.062, tall: 0.055, colours: o.wood, seed: o.seed });
  timber(into, [up(a, o.low), up(b, o.low)], { wide: 0.045, tall: 0.04, colours: o.wood, seed: o.seed + 1 });
  for (let i = 0; i < o.posts; i++) {
    const p = a.clone().lerp(b, (i + 0.5 + (r() - 0.5) * 0.12) / o.posts);
    timber(into, [up(p, o.low), up(p, o.high)], {
      wide: 0.042,
      tall: 0.036,
      up: b.clone().sub(a).normalize(),
      colours: o.wood,
      seed: o.seed + 5 + i,
    });
  }
};

/** 屋脊两头：一根露头的脊木，再用一小块瓦色的料把脊瓦下面的三角洞堵上 */
export const ridgeEnds = (
  into: Solid,
  o: {
    y: number;
    front: number;
    back: number;
    pitch: number;
    tile: string;
    size: number;
    wood: WoodInk;
    seed: number;
    detail: Detail;
    form?: TileForm;
  },
) => {
  if (o.detail === 2) {
    /* 远处没有脊瓦，一根瓦色的料代替 */
    timber(into, [vec(0, o.y + o.size * 0.1, o.back), vec(0, o.y + o.size * 0.1, o.front)], {
      wide: o.size * 0.62,
      tall: o.size * 0.3,
      bevel: o.size * 0.12,
      colours: { base: o.tile, light: o.tile, shade: o.tile },
      seed: o.seed,
    });
    return;
  }
  /*
   * 脊瓦是空心的，从山墙那头能一眼望穿：照着它底面的样子堵一块，齐到瓦口。
   * 上沿嵌进脊瓦里，下沿压进屋面板，四周都不留缝
   */
  const c = terra(o.tile, o.form === "slate", o.form),
    up = capLift(o.size, o.pitch, o.form) + tileThick(o.size, o.form) * 0.4,
    bits = 8,
    top = Array.from({ length: bits + 1 }, (_, i): XY => {
      const p = capUnder(o.size, o.pitch, (1 - (2 * i) / bits) * 0.97, o.form);
      return [p.x, p.y + up];
    }),
    w = top[0][0],
    fall = w * Math.tan(o.pitch) + 0.03;
  for (const s of [1, -1])
    slab(into, flat([0, o.y, s > 0 ? o.front : o.back], s > 0 ? 0 : Math.PI), {
      stuff: "tile",
      face: blend(c.face, c.side, 0.45),
      edge: c.edge,
      side: c.side,
      rim: [[-w, -fall], [w, -fall], ...top],
      from: -0.12,
      thick: 0.121,
      bevel: 0,
      seed: o.seed,
      open: () => 0.9,
    });
  timber(into, [vec(0, o.y - 0.075, o.back - 0.012), vec(0, o.y - 0.075, o.front + 0.012)], {
    wide: 0.07,
    tall: 0.075,
    colours: o.wood,
    seed: o.seed + 1,
  });
};

/** 门口的一块踏脚石 */
export const stoop = (
  into: Solid,
  x: number,
  z: number,
  wide: number,
  c: StoneInk,
  seed: number,
  detail: Detail,
) => {
  if (detail === 2) return;
  const r = dice(seed * 7 + 1);
  block(
    into,
    place([x + r.of(-0.02, 0.02), -0.03, z + 0.105], r.of(-0.07, 0.07)),
    [wide * 1.25, 0.15, 0.2],
    c,
    seed + 200,
    {
      detail,
      chop: 0.03,
    },
  );
};

/** 山墙两边的檐板：顺着坡走，坡是弯的它也弯 */
export const barge = (
  into: Solid,
  o: {
    sides: [right: Skin, left: Skin];
    /** 山墙面离中心多远，檐板再往外多少 */ face: number;
    out: number;
    drop: number;
    wide: number;
    tall: number;
    wood: WoodInk;
    seed: number;
    bends: number;
  },
) => {
  for (const front of [1, -1])
    o.sides.forEach((s, k) => {
      const u = (k === 0) === front > 0 ? 0.03 : 0.97,
        path = Array.from({ length: o.bends + 1 }, (_, i) => {
          const p = s.at(u, 0.015 + (i / o.bends) * 0.965);
          return vec(p.x, p.y - o.drop, front * (o.face + o.out));
        });
      timber(into, path, {
        wide: o.wide,
        tall: o.tall,
        colours: o.wood,
        seed: o.seed + front,
        open: () => 0.9,
      });
    });
};

/** 旗杆上一面三角旗，被风吹出两道弯 */
export const flag = (
  into: Solid,
  at: V3,
  o: { tall: number; wide: number; cloth: string; wood: WoodInk; seed: number; detail: Detail },
) => {
  const [x, y, z] = at,
    top = y + o.tall,
    far = o.detail === 2,
    n = far ? 2 : 7,
    c = ink(o.cloth),
    r = dice(o.seed + 3),
    turn = r.of(-0.5, 0.5),
    s = Math.sin(turn),
    q = Math.cos(turn),
    h = o.wide * 0.62,
    wave = (t: number) => Math.sin(t * 5.2 + r.at(9) * 2) * 0.028 * t,
    slope = (t: number) => (wave(t + 0.02) - wave(t - 0.02)) / (0.04 * o.wide);
  timber(into, [vec(x, y - 0.1, z), vec(x, top + 0.02, z)], {
    wide: 0.022,
    tall: 0.022,
    colours: o.wood,
    seed: o.seed,
  });
  const from = into.pos.length / 3;
  /* 前后两面，各自的朝向 */
  for (const way of [1, -1]) {
    const row = Array.from({ length: n + 1 }, (_, i) => {
      const t = i / n,
        out = 0.012 + t * o.wide,
        side = wave(t) + way * 0.003,
        k = slope(t),
        N = vec(-k * q - s, 0, -k * -s + q)
          .normalize()
          .multiplyScalar(way);
      return [0, 1].map((e) => {
        const drop = e ? h * (1 - 0.5 * t) + 0.02 * t : h * 0.5 * t;
        return into.put(
          {
            p: [x + out * q + side * s, top - drop, z - out * s + side * q],
            n: [N.x, N.y, N.z],
            ink: blend(c, ink("#fff2dc"), 0.12 + 0.35 * Math.max(0, -k) * 3).multiplyScalar(
              way > 0 ? 1 : 0.94,
            ),
            skin: [out, drop],
          },
          "plaster",
          o.seed + 1,
        );
      });
    });
    for (let i = 0; i < n; i++) {
      const [a, b] = [row[i], row[i + 1]];
      if (way > 0) into.quad(a[1], b[1], b[0], a[0]);
      else into.quad(a[0], b[0], b[1], a[1]);
    }
  }
  /* 旗杆那边拴着，越往外越飘：风里抖，手一拨就荡 */
  const face = vec(s, 0, q);
  sew(into, from, {
    at: (u, t) => {
      const out = 0.012 + u * o.wide,
        side = wave(u);
      return vec(
        x + out * q + side * s,
        top - (h * 0.5 * u + t * (h * (1 - u) + 0.02 * u)),
        z - out * s + side * q,
      );
    },
    free: (u) => u ** 1.3,
    where: (_, p) => {
      const u = Math.min(1, Math.max(0, ((p.x - x) * q - (p.z - z) * s - 0.012) / o.wide));
      return [u, (top - p.y - h * 0.5 * u) / (h * (1 - u) + 0.02 * u + 1e-4)];
    },
    out: face,
    light: true,
    give: 0.7,
    hz: 1.9,
    hush: 0.12,
    belly: o.wide * 0.22,
  });
};

/** 挂在墙上的小灯笼：一根弯托伸出来，下面木顶木底，中间一截会亮。at 是灯芯，back 是离墙多远 */
export const lantern = (
  into: Solid,
  at: V3,
  o: {
    wood: WoodInk;
    seed: number;
    detail: Detail;
    back?: number;
    /** 朝哪边伸出来 */ yaw?: number;
    s?: number;
  },
) => {
  const far = o.detail === 2,
    k = o.s ?? 1,
    around = far ? 6 : 10,
    glow = ink("#ffdf9f"),
    base = ink(o.wood.base),
    light = ink(o.wood.light),
    m = place([at[0], at[1] - 0.055 * k, at[2]], 0, k),
    roof = (_: number, n: T.Vector3) => blend(base, light, Math.max(0, n.y));
  glassTube(
    into,
    [
      [0.036, 0.01],
      [0.052, 0.05],
      [0.045, 0.1],
    ],
    around,
    { m, heart: vec(0, 0.052, 0), kind: "flame", ink: glow, seed: o.seed },
  );
  turned(
    into,
    [
      [0, -0.008],
      [0.036, -0.008],
      [0.043, 0.005],
      [0.037, 0.018],
    ],
    around,
    { stuff: "wood", m, ink: roof },
  );
  turned(
    into,
    [
      [0.04, 0.092],
      [0.068, 0.096],
      [0.052, 0.118],
      [0.018, 0.142],
      [0, 0.145],
    ],
    around,
    { stuff: "wood", m, ink: roof },
  );
  if (far || !o.back) return;
  const yaw = o.yaw ?? 0,
    s = Math.sin(yaw),
    c = Math.cos(yaw),
    P = (back: number, y: number) => vec(at[0] - s * back, at[1] + y * k, at[2] - c * back);
  timber(into, [P(o.back + 0.02, 0.03), P(o.back * 0.8, 0.12), P(o.back * 0.3, 0.14), P(-0.008, 0.115)], {
    wide: 0.022 * k,
    tall: 0.022 * k,
    colours: o.wood,
    seed: o.seed,
  });
};

/** 窗台下的花箱：一只木箱，满满一排叶子和花。at 是箱子上沿正中，yaw 是朝哪 */
export const planter = (
  l: Lump,
  o: {
    at: V3;
    yaw: number;
    wide: number;
    wood: WoodInk;
    bloom: string;
    seed: number;
    /** 箱子底下两只小木托，默认有 */ legs?: boolean;
    /** 一面墙上摆了好几箱：每箱种得稀一点，省面 */ sparse?: number;
    detail: Detail;
  },
) => l.solid.as("open", () => l.leafy.as("open", () => flowerBox(l, o)));
const flowerBox = (l: Lump, o: Parameters<typeof planter>[1]) => {
  const { at, yaw, wide: w, detail } = o,
    s = Math.sin(yaw),
    c = Math.cos(yaw),
    deep = 0.1,
    P = (x: number, y: number, z: number) => vec(at[0] + c * x + s * z, at[1] + y, at[2] - s * x + c * z);
  timber(l.solid, [P(-w / 2, -0.04, deep / 2), P(w / 2, -0.04, deep / 2)], {
    wide: deep,
    tall: 0.08,
    bevel: 0.009,
    colours: o.wood,
    seed: o.seed,
  });
  if (detail < 2 && o.legs !== false)
    for (const x of [-w * 0.3, w * 0.3])
      timber(l.solid, [P(x, -0.13, 0.005), P(x, -0.085, deep * 0.75)], {
        wide: 0.028,
        tall: 0.032,
        colours: o.wood,
        seed: o.seed + 1,
      });
  /* 先按朝前长好，再转过去 */
  const one = lump();
  bouquet(
    {
      at: new T.Vector3(0, 0, 0),
      size: [w * 0.46, 0.055, 0.045],
      leaf: 0.062,
      count: detail === 2 ? 4 : Math.round(w * 40 * (o.sparse ?? 1)),
      blooms: detail === 2 ? 3 : Math.round(w * 30 * (o.sparse ?? 1)),
      bloom: o.bloom,
      seed: o.seed,
      detail: detail === 0 ? 1 : detail,
    },
    one,
  );
  const p = P(0, 0.0, deep / 2),
    m = place([p.x, p.y, p.z], yaw);
  l.solid.add(one.solid, m);
  l.leafy.add(one.leafy, m);
};
export const BLOOMS = ["#e6695a", "#f0b844", "#ee8aa0", "#b27cc8", "#f3e3cf"];

/** 挑出去的楼板底下的牛腿：从墙上斜着弯出来，顶住上面。at 是墙面上沿 */
export const corbel = (
  into: Solid,
  at: V3,
  yaw: number,
  o: { out: number; drop: number; wide: number; wood: WoodInk; seed: number; detail: Detail },
) => {
  const s = Math.sin(yaw),
    c = Math.cos(yaw),
    { out, drop } = o,
    bits = o.detail ? 3 : 6,
    /* 侧面的轮廓：上边平，前边一小截直的，底下一道凹弧收回墙上 */
    rim: XY[] = [
      [-0.01, 0],
      [-0.01, -drop],
      [out * 0.16, -drop],
      ...Array.from({ length: bits + 1 }, (_, i): XY => {
        const a = (i / bits) * (Math.PI / 2);
        return [out * (0.16 + 0.84 * (1 - Math.cos(a))), -drop + (drop - 0.03) * Math.sin(a)];
      }).slice(1),
      [out, 0],
    ],
    /* 凹的，从上沿往下一条条铺 */
    c1 = wooden(o.wood, dice(o.seed)(), 0.15),
    P = (x: number, y: number, z: number) => vec(at[0] + s * x + c * z, at[1] + y, at[2] + c * x - s * z),
    put = (p: T.Vector3, n: T.Vector3, ink: T.Color, u: number, v: number, edge = 0) =>
      into.put({ p: [p.x, p.y, p.z], n: [n.x, n.y, n.z], ink, skin: [u, v], edge }, "wood", o.seed),
    h = o.wide / 2,
    line = rim.slice(1);
  for (const q of [-1, 1]) {
    const n = vec(c * q, 0, -s * q);
    for (let i = 0; i + 1 < line.length; i++) {
      const [a, b] = [line[i], line[i + 1]],
        ids = [
          put(P(a[0], a[1], h * q), n, c1.face, a[1], a[0]),
          put(P(b[0], b[1], h * q), n, c1.face, b[1], b[0]),
          put(P(b[0], 0, h * q), n, c1.face, 0, b[0]),
          put(P(a[0], 0, h * q), n, c1.face, 0, a[0]),
        ];
      if (q > 0) into.quad(ids[3], ids[2], ids[1], ids[0]);
      else into.quad(ids[0], ids[1], ids[2], ids[3]);
    }
  }
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, b] = [line[i], line[i + 1]],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
      nx = (b[1] - a[1]) / l,
      ny = -(b[0] - a[0]) / l,
      n = vec(s * nx, ny, c * nx),
      col = ny < -0.5 ? c1.side : c1.edge;
    into.quad(
      put(P(a[0], a[1], h), n, col, h, a[0]),
      put(P(b[0], b[1], h), n, col, h, b[0]),
      put(P(b[0], b[1], -h), n, col, -h, b[0]),
      put(P(a[0], a[1], -h), n, col, -h, a[0]),
    );
  }
};

/** 方尖顶、四坡顶的垂脊：从顶上顺着坡角盖下来，瓦在那里拼不严，靠它压住。curl 是到檐角往上勾多高 */
export const ribs = (
  into: Solid,
  skin: Skin,
  o: { from: number; thick: number; colour: string; cool?: boolean; curl?: number; detail: Detail },
) => {
  const { thick: k, detail } = o,
    /* 远处勾得低一点，不然像一对角 */
    curl = (o.curl ?? 0) * (detail === 2 ? 0.55 : 1),
    c = ink(o.colour),
    hex = (q: T.Color) => "#" + q.getHexString(),
    tone = {
      base: o.colour,
      light: hex(blend(c, ink(o.cool ? "#fff2e0" : "#ffd9b4"), 0.32)),
      shade: hex(c.clone().multiplyScalar(0.62)),
    };
  for (const u of [0.125, 0.375, 0.625, 0.875]) {
    const line = [o.from, o.from * 0.72, o.from * 0.45, o.from * 0.22, 0.03].map((t) => skin.at(u, t)),
      a = line[line.length - 2],
      b = line[line.length - 1],
      out = b.clone().sub(a).setY(0).normalize(),
      drop = b.y - a.y,
      up = (p: T.Vector3, y: number, far = 0) =>
        p
          .clone()
          .addScaledVector(out, far)
          .add(vec(0, y, 0));
    limb(
      {
        path: [
          ...line.map((p) => up(p, k * 0.95)),
          ...(curl
            ? [
                up(b, k * 1.1 + curl * 0.12, 0.05),
                up(b, k * 1.1 + curl * 0.5, 0.088),
                up(b, k * 1.1 + curl, 0.084),
              ]
            : [up(b, k * 0.85 + drop * 0.12, 0.022)]),
        ],
        /* 越到檐角越粗，尖上收圆 */
        radius: (t) => k * (0.82 + 0.3 * t) * Math.sqrt(Math.max(0.02, 1 - smooth(0.93, 1.02, t))),
        around: [8, 6, 4][detail],
        rows: (curl ? [14, 9, 6] : [8, 6, 4])[detail],
        cap: true,
        colours: tone,
        stuff: "tile",
        seed: 5,
      },
      into,
    );
  }
};
