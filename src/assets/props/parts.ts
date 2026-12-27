import * as T from "three";
import { blend, dice, ink, smooth, Solid, type V3 } from "../../engine/kit/clay";
import { TIMBER, type WoodInk } from "../../engine/kit/limb";
import { sawn } from "../../engine/kit/rings";
import { carve, chisel, stoneLook, type BlockLook, type Cut, type StoneInk } from "../../engine/kit/stone";
import { str, type Detail, type Knob, type Values } from "../../engine/things/types";
import { scallops } from "../stones/moss";

/* ---------- 几种料的颜色 ---------- */
export const METAL: StoneInk = { base: "#8b8785", light: "#a8a4a0", shade: "#6d6a6c", edge: "#c2bdb8" };
export const CLAY: StoneInk = { base: "#c9805c", light: "#dc9a74", shade: "#a8644e", edge: "#eab592" };
/** 灯芯的光 */
export const LAMP = "#ffc46b";

/** 木头的两个颜色，各样木头东西都能换 */
/** 木头还会是哪几种：浅蜜、红棕、深棕、晒灰的旧木头。都柔和，挨在一起不打架 */
const WOODS: [base: string, shade: string][] = [
  ["#cba577", "#937259"],
  ["#ab7a58", "#744f49"],
  ["#91704f", "#624a44"],
  ["#a69c8d", "#75707a"],
];
/** 上过漆的几种：鼠尾草绿、奶白、灰蓝、砖红、芥末黄。都是晒旧了的颜色 */
export const PAINTS = {
  sage: ["#9fb596", "#6d8472"],
  cream: ["#ead9bb", "#b09a86"],
  blue: ["#93b0ba", "#647a89"],
  brick: ["#c88670", "#8d5a55"],
  mustard: ["#dab56e", "#9d7b51"],
} satisfies Record<string, [base: string, shade: string]>;
/** paints 是这样东西还会刷成什么漆 */
export const woodKnobs = (c: WoodInk = TIMBER, paints: (keyof typeof PAINTS)[] = []): Knob[] => {
  /* 一半还是平常那种 */
  const all = [
    [c.base, c.shade],
    [c.base, c.shade],
    [c.base, c.shade],
    ...WOODS,
    ...paints.map((k) => PAINTS[k]),
  ].map((q) => q.map(String));
  return [
    { t: "col", key: "wood", name: "木头", at: c.base, roam: all.map((q) => q[0]), tie: "wood" },
    { t: "col", key: "woodShade", name: "木头暗处", at: c.shade, roam: all.map((q) => q[1]), tie: "wood" },
  ];
};
/** 亮处的颜色：木头往暖里亮；刷过漆的往白里亮，不然蓝的绿的会发灰 */
const litOf = (base: string) => {
  const c = ink(base),
    { h } = c.getHSL({ h: 0, s: 0, l: 0 });
  return (
    "#" +
    (h > 0.15 && h < 0.95 ? blend(c, ink("#fbf6e8"), 0.38) : blend(c, ink("#f8d3a6"), 0.5)).getHexString()
  );
};
export const woodOf = (v: Values): WoodInk => ({
  base: str(v, "wood"),
  light: litOf(str(v, "wood")),
  shade: str(v, "woodShade"),
});
/** 只给一个颜色，深浅自己配：和木头不是一种颜色的那几块板用 */
export const paintOf = (base: string): WoodInk => ({
  base,
  light: litOf(base),
  shade: "#" + blend(ink(base), ink("#5d4a55"), 0.42).getHexString(),
});
/** 木头怎么上色：朝上的面亮一点暖一点，朝下的深；两头的横截面浅。turn 是摆好以后的朝向 */
export const woodLook = (
  c: WoodInk,
  bevel: number,
  seed: number,
  turn = new T.Quaternion(),
): BlockLook & { edge: NonNullable<BlockLook["edge"]> } => {
  const r = dice(seed * 3 + 1),
    tone = 0.93 + r() * 0.14,
    light = ink(c.light).multiplyScalar(tone),
    base = blend(ink(c.base), ink(c.light), r() * 0.22).multiplyScalar(tone),
    shade = ink(c.shade).multiplyScalar(tone),
    rim = blend(light, ink("#fff1d6"), 0.3),
    up = (n: T.Vector3) => n.clone().applyQuaternion(turn).y;
  return {
    stuff: "wood",
    bevel,
    seed,
    round: 0.12,
    face: (n, _at, luck) => {
      const y = up(n),
        side = blend(blend(base, light, smooth(0.1, 1, y) * 0.5), shade, smooth(0.1, -0.9, y) * 0.7);
      return (Math.abs(n.y) > 0.86 ? blend(side, light, 0.4) : side).multiplyScalar(0.97 + luck * 0.06);
    },
    edge: (n, _at, luck) => blend(rim, base, 0.3 + luck * 0.25 + smooth(0.2, -0.8, up(n)) * 0.45),
  };
};

export type TimberShape = {
  /** 宽、长、厚，米。长的方向是 y，木纹顺着它走 */ size: V3;
  bevel?: number;
  /** 手工味：面歪多少、角磕掉多少 */ wonky?: number;
  /** 另外再切几刀，比如箭头的尖。单位米 */ cuts?: Cut[];
  colours?: WoodInk;
  seed: number;
  /** 哪一级：1 不磕角，2 连浅边也不要 */ detail?: Detail;
};
/** 一根方木、一块厚木板：先切成歪一点点的方块，再磕掉一两个角 */
export const timber = (s: TimberShape, m: T.Matrix4, into: Solid) => {
  const r = dice(s.seed * 13 + 5),
    [w, l, d] = s.size.map((v) => v / 2),
    k = (s.wonky ?? 1) * 0.035,
    thin = Math.min(w, d),
    cuts: Cut[] = [];
  for (const [x, y, z, far] of [
    [1, 0, 0, w],
    [-1, 0, 0, w],
    [0, 0, 1, d],
    [0, 0, -1, d],
    [0, 1, 0, l],
    [0, -1, 0, l],
  ]) {
    const long = y ? 1.6 : Math.min(1, (thin * 5) / l),
      lean = () => (r() - 0.5) * k * 2 * long;
    cuts.push({
      n: new T.Vector3(x || lean(), y || lean(), z || lean()).normalize(),
      d: far * (1 - r() * 0.04),
    });
  }
  /* 磕掉的角：都在两头，不是每个都磕。要比浅边宽得多，不然浅边会在那里打结 */
  /* 两厘米以下的细条，几米外看不见棱，就不削了 */
  const bevel = s.detail === 2 || (s.detail === 1 && thin < 0.0095) ? 0 : (s.bevel ?? 0.0045);
  if (!s.detail && k && bevel * 5 < w)
    for (const y of [1, -1])
      for (const x of [1, -1]) {
        const n = new T.Vector3(x, y * r.of(0.7, 1.4), (r() - 0.5) * 0.3).normalize(),
          bite = Math.min(w * 0.5, bevel * r.of(2.4, 3.6));
        if (r() < 0.6)
          cuts.push({ n, d: Math.abs(n.x) * w + Math.abs(n.y) * l + Math.abs(n.z) * d * 0.4 - bite });
      }
  const b = carve([w * 1.3, l * 1.1, d * 1.3], [...cuts, ...(s.cuts ?? [])]),
    turn = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().extractRotation(m));
  into.add(chisel(b, woodLook(s.colours ?? TIMBER, bevel, s.seed, turn)), m);
};
/** 长的方向从 a 指到 b 的矩阵。face 是木板的厚面（z）大致朝哪 */
export const along = (a: V3, b: V3, face: V3 = [0, 0, 1]) => {
  const A = new T.Vector3(...a),
    y = new T.Vector3(...b).sub(A),
    mid = A.clone().addScaledVector(y, 0.5);
  y.normalize();
  const x = new T.Vector3().crossVectors(y, new T.Vector3(...face)).normalize(),
    z = new T.Vector3().crossVectors(x, y);
  return new T.Matrix4().makeBasis(x, y, z).setPosition(mid);
};

/** 砸扁的小钉帽，两颗一排地钉在板上。at 是中心，n 是朝外，side 是两颗往哪边隔开 */
export const nails = (into: Solid, at: T.Vector3, n: T.Vector3, side: T.Vector3, r = 0.006) => {
  const c = ink("#7a6c68"),
    v = new T.Vector3().crossVectors(n, side).normalize(),
    u = side.clone().normalize(),
    put = (p: T.Vector3) =>
      into.put({ p: [p.x, p.y, p.z], n: [n.x, n.y, n.z], ink: c, skin: [0, 0], edge: 1 }, "plaster");
  for (const s of [1, -1]) {
    const mid = at.clone().addScaledVector(side, s).addScaledVector(n, 0.0012),
      rim = Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * Math.PI * 2;
        return put(
          mid
            .clone()
            .addScaledVector(u, Math.cos(a) * r)
            .addScaledVector(v, Math.sin(a) * r),
        );
      });
    for (let i = 1; i < 7; i++) into.tri(rim[0], rim[i], rim[i + 1]);
  }
};

/** 金属：和石头一个上法，笔触轻得多 */
export const metalLook = (height: number, bevel: number, seed: number, c: StoneInk = METAL): BlockLook => ({
  ...stoneLook(c, height, bevel, seed),
  stuff: "plaster",
  open: () => 1,
});

/** 锯开的面，贴在树桩顶、木头两端。rim 从外面看是逆时针的一圈点，count 是几圈年轮 */
export const rings = (
  rim: T.Vector3[],
  n: T.Vector3,
  o: { pale: string; line: string; count: number; seed: number },
  into: Solid,
) => sawn({ rim, n, pale: ink(o.pale), line: ink(o.line), years: o.count, seed: o.seed }, into);

/** 一片发光的窗纸：中间亮，边上暖。四个角从外面看逆时针 */
export const pane = (q: T.Vector3[], into: Solid, c: { mid: string; rim: string }) => {
  const n = new T.Vector3().crossVectors(q[1].clone().sub(q[0]), q[3].clone().sub(q[0])).normalize(),
    mid = q.reduce((s, p) => s.add(p), new T.Vector3()).multiplyScalar(1 / q.length),
    put = (p: T.Vector3, ink: T.Color) =>
      into.put({ p: [p.x, p.y, p.z], n: [n.x, n.y, n.z], ink, skin: [0, 0] }, "glow"),
    bright = ink(c.mid),
    rim = q.map((p) => put(p, ink(c.rim))),
    inner = q.map((p) => put(p.clone().lerp(mid, 0.45), bright));
  q.forEach((_, j) => {
    const k = (j + 1) % q.length;
    into.quad(rim[j], rim[k], inner[k], inner[j]);
  });
  for (let j = 1; j + 1 < q.length; j++) into.tri(inner[0], inner[j], inner[j + 1]);
};

/**
 * 一片苔藓：薄薄的一张皮贴着表面铺开，外缘一圈大大小小的圆齿，和苔石上的是同一种（stones/moss.ts）。
 * 那边的石头是整块包起来的，这里给一个面就能铺：圆木的背、石座的边、屋顶
 */
export const moss = (
  o: {
    /** 表面上 (u, v) 处的点和朝向，单位都是米 */ on(u: number, v: number): { p: T.Vector3; n: T.Vector3 };
    /** 两个方向的半径 */ size: [number, number];
    thick: number;
    seed: number;
    light: string;
    deep: string;
    /** 边上切多细。远处的给少一点 */ around?: number;
    /** 圆齿多大，米 */ tooth?: number;
    /** 受光往上掰多少：立面上的苔也要亮起来就给大一点 */ soft?: number;
  },
  into: Solid,
) => {
  const r = dice(o.seed),
    n = Math.max(6, Math.round(o.around ?? 36)) * 2,
    [w1, w2, w3] = [r() * 6.28, r() * 6.28, r() * 6.28],
    small = Math.min(...o.size),
    /* 先是一块歪歪的椭圆，再在边上摆圆齿 */
    edge = (a: number) =>
      (1 + 0.42 * (0.5 * Math.sin(a * 2 + w1) + 0.35 * Math.sin(a * 3 + w2) + 0.3 * Math.sin(a * 5 + w3))) /
      Math.hypot(Math.cos(a) / o.size[0], Math.sin(a) / o.size[1]) /
      1.12,
    out = scallops(r, edge, Math.min(small * 0.32, o.tooth ?? 0.024)),
    rim = Array.from({ length: n }, (_, i) => out((i / n) * 6.2832)),
    light = ink(o.light),
    deep = ink(o.deep),
    main = blend(deep, light, 0.55),
    /* 从外往里：先贴着表面，再鼓起来，里面平平地铺着。里面几圈点少一半 */
    rows: { k: number; back: number; up: number; every: number }[] = [
      { k: 1, back: 0, up: -0.2, every: 1 },
      { k: 1, back: o.thick * 0.5, up: 1, every: 1 },
      ...(small < 0.03 ? [0.5] : o.soft ? [0.84, 0.62, 0.38, 0.16] : [0.8, 0.52, 0.26]).map((k) => ({
        k,
        back: 0,
        up: 1.12,
        every: 2,
      })),
    ],
    put = (u: number, v: number, up: number, brink: boolean) => {
      const q = o.on(u, v),
        p = q.p.clone().addScaledVector(q.n, up * o.thick),
        /* 苔是软的，明暗大块大块地变，朝上的地方亮，边上深 */
        mottle =
          Math.sin(p.x * 38 + p.z * 21 + o.seed) * Math.sin(p.z * 34 - p.y * 27) * 0.16 +
          Math.sin(p.x * 11 - p.z * 9 + p.y * 7) * 0.1,
        high = smooth(-0.2, 1, q.n.y),
        colour = brink
          ? blend(deep, main, 0.15)
          : blend(blend(deep, main, 0.45 + high * 0.6 + mottle), light, high * 0.5 - 0.1 + mottle),
        N = q.n
          .clone()
          .add(new T.Vector3(0, o.soft ?? 0.6, 0))
          .normalize();
      return into.put(
        {
          p: [p.x, p.y, p.z],
          n: [N.x, N.y, N.z],
          ink: colour,
          skin: [p.x + p.y * 0.5, p.z + p.y * 0.5],
          open: brink ? 0.75 : 1,
        },
        "moss",
        3,
      );
    },
    ids = rows.map((q, j) =>
      Array.from({ length: n / q.every }, (_, i) => {
        const a = ((i * q.every) / n) * 6.2832,
          far = rim[i * q.every],
          d = Math.max(far * 0.1, far * q.k - q.back);
        return put(Math.cos(a) * d, Math.sin(a) * d, q.up, !j);
      }),
    ),
    mid = put(0, 0, 1.12, false),
    /* 从外面看要逆时针：先试一个三角形 */
    c = o.on(0, 0),
    flip = new T.Vector3().crossVectors(o.on(0.01, 0).p.sub(c.p), o.on(0, 0.01).p.sub(c.p)).dot(c.n) < 0,
    tri = (a: number, b: number, d: number) => (flip ? into.tri(a, d, b) : into.tri(a, b, d));
  for (let j = 0; j + 1 < ids.length; j++) {
    const [a, b] = [ids[j], ids[j + 1]];
    for (let i = 0; i < b.length; i++) {
      const i1 = (i + 1) % b.length;
      if (a.length === b.length) {
        tri(a[i], a[i1], b[i1]);
        tri(a[i], b[i1], b[i]);
      } else {
        tri(a[i * 2], a[i * 2 + 1], b[i]);
        tri(a[i * 2 + 1], b[i1], b[i]);
        tri(a[i * 2 + 1], a[(i * 2 + 2) % a.length], b[i1]);
      }
    }
  }
  const last = ids[ids.length - 1];
  last.forEach((a, i) => tri(a, last[(i + 1) % last.length], mid));
};
