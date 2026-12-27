import * as T from "three";
import { blend, calm, dice, ink, smooth, Solid, type Stuff, type V3 } from "./clay";
import { Curve } from "./curve";
import { sawn } from "./rings";

export type WoodInk = { base: string; light: string; shade: string };
export const BARK: WoodInk = { base: "#a98a6e", light: "#c9ab88", shade: "#7f6858" };
export const TIMBER: WoodInk = { base: "#b8946f", light: "#d6b78f", shade: "#8b6d57" };

/** 树皮朝这边的颜色：朝天、朝右的浅一点，朝下的深一点 */
export const barkInk = (face: T.Vector3, base: T.Color, light: T.Color, shade: T.Color) => {
  const n = calm(face);
  return blend(
    blend(base, light, smooth(-0.3, 1, n.y * 0.6 + n.x * 0.35 + 0.15) * 0.75),
    shade,
    (1 - smooth(-0.6, 0.3, n.y)) * 0.45,
  );
};

export type LimbShape = {
  /** 从根到梢经过的点 */ path: T.Vector3[];
  /** 多粗。t 是走到几成，0 根 1 梢 */ radius(t: number): number;
  /** 一圈几个点，一共几节 */ around?: number;
  rows?: number;
  /** 截面不是正圆：a 是绕着的角度，返回半径乘几倍。树根撑开、树干起棱都靠它 */ lobe?(
    a: number,
    t: number,
  ): number;
  /** 梢头封口 */ cap?: boolean;
  colours?: WoodInk;
  /** 有多敞亮 */ open?(p: T.Vector3, t: number): number;
  stuff?: Stuff;
  seed?: number;
};
/** 沿着一条弯线长出来的木条：树干、树枝、藤、弯柄 */
export const limb = (s: LimbShape, into = new Solid()): Solid => {
  into.cut();
  const curve = new Curve(s.path),
    around = s.around ?? 8,
    rows = s.rows ?? Math.max(3, s.path.length * 3),
    frames = curve.computeFrenetFrames(rows, false),
    length = curve.getLength(),
    c = s.colours ?? BARK,
    base = ink(c.base),
    light = ink(c.light),
    shade = ink(c.shade),
    seed = s.seed ?? 1,
    pos: T.Vector3[][] = [],
    ts: number[] = [];
  for (let i = 0; i <= rows; i++) {
    const t = i / rows,
      p = curve.getPointAt(t),
      ring: T.Vector3[] = [];
    ts.push(t);
    for (let j = 0; j < around; j++) {
      const a = (j / around) * Math.PI * 2,
        r = s.radius(t) * (s.lobe?.(a, t) ?? 1);
      ring.push(
        p
          .clone()
          .addScaledVector(frames.normals[i], Math.cos(a) * r)
          .addScaledVector(frames.binormals[i], Math.sin(a) * r),
      );
    }
    pos.push(ring);
  }
  /* 朝向照网格算，起棱的地方才有明暗 */
  const normalAt = (i: number, j: number) => {
    const up = pos[Math.min(rows, i + 1)][j].clone().sub(pos[Math.max(0, i - 1)][j]),
      side = pos[i][(j + 1) % around].clone().sub(pos[i][(j + around - 1) % around]);
    return new T.Vector3().crossVectors(side, up).normalize();
  };
  const ids: number[][] = [];
  for (let i = 0; i <= rows; i++) {
    const row: number[] = [];
    for (let j = 0; j <= around; j++) {
      const k = j % around,
        p = pos[i][k],
        n = normalAt(i, k),
        r = s.radius(ts[i]);
      row.push(
        into.put(
          {
            p: [p.x, p.y, p.z],
            n: [n.x, n.y, n.z],
            ink: barkInk(n, base, light, shade),
            skin: [(j / around) * Math.PI * 2 * Math.max(r, 0.004), ts[i] * length],
            open: s.open?.(p, ts[i]) ?? 1,
            round: 1,
          },
          s.stuff ?? "wood",
          seed,
        ),
      );
    }
    ids.push(row);
  }
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < around; j++) into.quad(ids[i][j], ids[i][j + 1], ids[i + 1][j + 1], ids[i + 1][j]);
  if (s.cap && s.stuff && s.stuff !== "wood" && s.stuff !== "bark") {
    const n = frames.tangents[rows],
      ids = [curve.getPointAt(1), ...pos[rows]].map((p) =>
        into.put({ p: [p.x, p.y, p.z], n: [n.x, n.y, n.z], ink: light, skin: [0, 0] }, s.stuff!, seed + 1),
      );
    for (let j = 0; j < around; j++) into.tri(ids[0], ids[1 + j], ids[1 + ((j + 1) % around)]);
  } else if (s.cap)
    sawn(
      {
        rim: pos[rows],
        n: frames.tangents[rows],
        pale: light,
        line: blend(base, light, 0.3),
        years: s.radius(1) > 0.045 ? 2 : s.radius(1) > 0.012 ? 1 : 0,
        seed: seed + 1,
      },
      into,
    );
  return into;
};

export type PlankShape = {
  /** 长（沿 x）、厚（沿 y）、宽（沿 z），米 */ size: V3;
  /** 棱削掉多少 */ bevel?: number;
  /** 手工味：四角各歪一点，占宽度的几成 */ wonky?: number;
  colours?: WoodInk;
  seed: number;
  /** 远处用：不切棱，只剩六个面 */ plain?: boolean;
};
/** 一块木板、一根方木：中心在原点。木纹顺着长的方向，棱是浅的，两头深一点 */
export const plank = (s: PlankShape, into = new Solid()): Solid => {
  const r = dice(s.seed),
    [L, H, W] = s.size.map((v) => v / 2),
    c = s.colours ?? TIMBER,
    tone = 0.92 + r() * 0.16,
    base = blend(ink(c.base), ink(c.light), r() * 0.35).multiplyScalar(tone),
    light = ink(c.light).multiplyScalar(tone),
    shade = ink(c.shade).multiplyScalar(tone),
    wonky = (s.wonky ?? 0.06) * W * 2,
    b = s.plain ? 0 : Math.min(s.bevel ?? Math.min(H, W) * 0.3, Math.min(L, H, W) * 0.8),
    /* 八个角 */
    corner = (x: number, y: number, z: number, n: number) =>
      new T.Vector3(
        x * L + (r.at(40 + n * 3) - 0.5) * wonky,
        y * H + (r.at(41 + n * 3) - 0.5) * wonky * 0.35,
        z * W + (r.at(42 + n * 3) - 0.5) * wonky,
      ),
    C = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => corner(i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1, i)),
    faces: { ring: number[]; n: V3 }[] = [
      { ring: [1, 3, 7, 5], n: [1, 0, 0] },
      { ring: [0, 4, 6, 2], n: [-1, 0, 0] },
      { ring: [2, 6, 7, 3], n: [0, 1, 0] },
      { ring: [0, 1, 5, 4], n: [0, -1, 0] },
      { ring: [4, 5, 7, 6], n: [0, 0, 1] },
      { ring: [0, 2, 3, 1], n: [0, 0, -1] },
    ],
    /* 每个面的四角各自往里收 */
    pull = (k: number, n: V3) => {
      const p = C[k].clone();
      if (!n[0]) p.x -= Math.sign(C[k].x) * b;
      if (!n[1]) p.y -= Math.sign(C[k].y) * b;
      if (!n[2]) p.z -= Math.sign(C[k].z) * b;
      return p;
    },
    put = (p: T.Vector3, n: V3, col: T.Color, edge: number, end: boolean) =>
      into.put(
        {
          p: [p.x, p.y, p.z],
          n,
          ink: col,
          /* 木纹顺着 x；两头的横截面自己一套 */
          skin: end ? [p.z, p.y] : n[1] ? [p.z, p.x] : [p.y, p.x],
          edge,
          round: 0,
        },
        "wood",
        s.seed % 991,
      );
  for (const f of faces) {
    const end = f.n[0] !== 0,
      col = end
        ? blend(base, shade, 0.45)
        : f.n[1] > 0
          ? blend(base, light, 0.45)
          : f.n[1] < 0
            ? shade
            : base,
      ids = f.ring.map((k) => put(pull(k, f.n), f.n, col, 0, end));
    into.quad(ids[0], ids[1], ids[2], ids[3]);
  }
  if (s.plain) return into;
  const edge = blend(light, ink("#fff4dc"), 0.22);
  for (let i = 0; i < 6; i++)
    for (let j = i + 1; j < 6; j++) {
      const both = faces[i].ring.filter((k) => faces[j].ring.includes(k));
      if (both.length !== 2) continue;
      const n = new T.Vector3(...faces[i].n).add(new T.Vector3(...faces[j].n)).normalize(),
        at = faces[i].ring.indexOf(both[0]),
        [p, q] = faces[i].ring[(at + 1) % 4] === both[1] ? both : [both[1], both[0]],
        N: V3 = [n.x, n.y, n.z],
        col = blend(edge, base, n.y < 0 ? 0.7 : 0.2);
      into.quad(
        put(pull(p, faces[i].n), N, col, 1, false),
        put(pull(p, faces[j].n), N, col, 1, false),
        put(pull(q, faces[j].n), N, col, 1, false),
        put(pull(q, faces[i].n), N, col, 1, false),
      );
    }
  C.forEach((p, k) => {
    const mine = faces.filter((f) => f.ring.includes(k)),
      n = p.clone().normalize(),
      N: V3 = [Math.sign(p.x) * 0.577, Math.sign(p.y) * 0.577, Math.sign(p.z) * 0.577],
      ids = mine.map((f) => put(pull(k, f.n), N, edge, 1, false)),
      a = pull(k, mine[0].n),
      bb = pull(k, mine[1].n),
      cc = pull(k, mine[2].n),
      out = new T.Vector3().crossVectors(bb.sub(a), cc.sub(a)).dot(n) > 0;
    if (out) into.tri(ids[0], ids[1], ids[2]);
    else into.tri(ids[0], ids[2], ids[1]);
  });
  return into;
};
