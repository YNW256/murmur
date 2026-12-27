import * as T from "three";
import { blend, dice, ink, lump, smooth, Solid, type Stuff } from "../../engine/kit/clay";
import { Curve } from "../../engine/kit/curve";
import type { WoodInk } from "../../engine/kit/limb";
import type { Detail, Piece, Put } from "../../engine/things/types";
import { vec, wooden } from "./slab";

/**
 * 屋顶：先有一张“坡面”，再往上铺瓦。
 * 坡面是一个函数：u 沿着檐口走（从外面看从左到右），t 从檐口（0）到屋脊（1）。
 * 双坡、弧顶、圆锥、方锥都只是不同的坡面，铺瓦的规矩是同一套：
 * 按坡长算几排，按这一排有多长算几片，上下错缝，下一片压着上一片。
 */
export type Skin = { at(u: number, t: number): T.Vector3; closed: boolean };
/**
 * 一片片往上铺的料：陶瓦圆头带一点拱；木瓦窄而薄，下沿切得直；石片瓦厚薄不匀，角是崩掉的；
 * 筒瓦高高拱起，一行行顺着坡下来。铺的规矩是同一套，只有这几个数不一样
 */
export type TileForm = "clay" | "shake" | "slate" | "pan";
type Form = {
  /** 长是宽的几倍；厚是 thin 加上宽的几成 */ long: number;
  thin: number;
  fat: number;
  /** 露出来几成，下面一片被压住多少 */ step: number;
  /** 宽窄差多少，下沿伸长缩短多少 */ loose: number;
  hang: number;
  /** 上下错不错缝 */ stagger: boolean;
};
const FORMS: Record<TileForm, Form> = {
  clay: { long: 1.12, thin: 0.01, fat: 0.145, step: 0.7, loose: 1, hang: 1, stagger: true },
  shake: { long: 1.5, thin: 0.009, fat: 0.05, step: 0.56, loose: 2.6, hang: 2.6, stagger: true },
  slate: { long: 1.08, thin: 0.012, fat: 0.075, step: 0.66, loose: 2.3, hang: 2, stagger: true },
  pan: { long: 1.5, thin: 0.01, fat: 0.07, step: 0.8, loose: 0.15, hang: 0.5, stagger: false },
};
/** cool 是青瓦、灰瓦：棱和侧面不带陶土的红 */
export const terra = (base: string, cool = false, form: TileForm = "clay") => {
  const b = ink(base);
  if (form === "shake")
    return {
      face: b,
      edge: blend(b, ink("#f6dfba"), 0.42),
      side: blend(b.clone().multiplyScalar(0.7), ink("#7a5a50"), 0.25),
      deep: b.clone().multiplyScalar(0.4),
    };
  return {
    face: b,
    edge: blend(b, ink(cool ? "#f3eee6" : "#ffd9b4"), cool ? 0.26 : 0.36),
    side: blend(b.clone().multiplyScalar(0.74), ink(cool ? "#7d6c6a" : "#8a4a4a"), 0.2),
    deep: b.clone().multiplyScalar(0.42),
  };
};

/* ---------- 一片瓦 ---------- */
type Cross = (s: number) => { x: number; y: number; nx: number; ny: number };
/** 截面沿着坡往下拉：普通瓦是微微拱起的一片，脊瓦是对折的一片 */
const shingle = (
  o: {
    cross: Cross;
    /** 坡上那头和坡下那头在哪；下沿的形状随 s 变 */ high: number;
    low(s: number): number;
    thick: number;
    bevel: number;
    /** 下沿翘起多少 */ curl: number;
    /** 坡上那头收窄到几成 */ taper: number;
    cols: number;
    rows: number;
    colour: ReturnType<typeof terra>;
    /** 上半截被压住的地方暗多少 */ covered: number;
    seed: number;
    under: boolean;
    /** 坡上那头也封住：屋脊最后一片，那头是露着的 */ shut?: boolean;
    stuff?: Stuff;
    /** 下沿不晒浅：石片、木片没有釉 */ plain?: boolean;
    /** 两边落进沟里的地方暗多少 */ gully?: number;
  },
  into = new Solid(),
) => {
  const { cols, rows, bevel: b, colour: c } = o,
    half = Math.abs(o.cross(1).x),
    len = o.low(0) - o.high,
    /* 上面那一圈往里收 b */
    S = Array.from({ length: cols + 1 }, (_, i) => (-1 + (2 * i) / cols) * (1 - b / half)),
    spot = (s: number, t: number, down: number, grow: number) => {
      const q = o.cross(s * (1 + (grow * b) / half)),
        z0 = o.low(s) - b,
        z = o.high + (z0 - o.high) * t + (t >= 1 ? grow * b : 0),
        k = o.taper + (1 - o.taper) * t,
        lift = o.thick + o.curl * t * t - down;
      return {
        p: vec((q.x + q.nx * lift) * k, q.y + q.ny * lift, z),
        n: vec(q.nx, q.ny, 0).normalize(),
        t,
        s,
      };
    },
    put = (
      q: { p: T.Vector3; n: T.Vector3; t: number; s?: number },
      n: T.Vector3,
      col: T.Color,
      rimmed: number,
      open = 1,
    ) =>
      into.put(
        {
          p: [q.p.x, q.p.y, q.p.z],
          n: [n.x, n.y, n.z],
          ink: col,
          skin: [q.p.x, q.p.z],
          edge: rimmed,
          open:
            open *
            (1 - o.covered * (1 - smooth(0.16, 0.46, q.t))) *
            (1 - (o.gully ?? 0) * smooth(0.45, 1, Math.abs(q.s ?? 0))),
        },
        o.stuff ?? "tile",
        o.seed,
      ),
    grid: number[][] = [];
  for (let j = 0; j <= rows; j++) {
    const t = j / rows,
      row = S.map((s) => {
        const q = spot(s, t, 0, 0),
          n = q.n.clone();
        n.z -= (2 * o.curl * t) / len;
        n.x += s * 0.06;
        /* 靠近下沿浅一点，像颜料在边上积了一层 */
        return put(q, n.normalize(), blend(c.face, c.edge, (o.plain ? 0.06 : 0.22) * smooth(0.55, 1, t)), 0);
      });
    grid.push(row);
  }
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) into.quad(grid[j + 1][i], grid[j + 1][i + 1], grid[j][i + 1], grid[j][i]);
  /* 沿着左边、下沿、右边走一圈：浅边、侧面 */
  const chain: { s: number; t: number; out: T.Vector3 }[] = [];
  for (let j = 0; j < rows; j++) chain.push({ s: S[0], t: j / rows, out: vec(-1, 0, 0) });
  S.forEach((s, i) => {
    const d = (o.low(Math.min(1, s + 0.02)) - o.low(Math.max(-1, s - 0.02))) / (0.04 * half),
      out = vec(-d, 0, 1).normalize();
    if (i === 0) out.x -= 0.7;
    if (i === cols) out.x += 0.7;
    chain.push({ s, t: 1, out: out.normalize() });
  });
  for (let j = rows - 1; j >= 0; j--) chain.push({ s: S[cols], t: j / rows, out: vec(1, 0, 0) });
  const ring = chain.map(({ s, t, out }) => {
    const in0 = spot(s, t, 0, 0),
      edgeS = Math.abs(s) >= Math.abs(S[0]) - 1e-6 ? 1 : 0,
      o0 = spot(s, t, b, edgeS);
    if (t >= 1 && !edgeS) o0.p.z += b;
    const foot = { p: o0.p.clone(), n: o0.n, t };
    foot.p.addScaledVector(o0.n, -(o.thick - b) - o.curl * t * t * 0.6);
    const n1 = out.clone().multiplyScalar(0.75).add(in0.n).normalize(),
      n2 = out.clone().addScaledVector(in0.n, 0.12).normalize();
    return [
      put(in0, n1.clone().lerp(in0.n, 0.35).normalize(), c.edge, 1),
      put(o0, n1, c.edge, 1),
      put(o0, n2, c.side, 0),
      put(foot, n2, c.side, 0, 0.7),
    ];
  });
  for (let i = 0; i + 1 < ring.length; i++) {
    const a = ring[i],
      d = ring[i + 1];
    into.quad(a[1], d[1], d[0], a[0]);
    into.quad(a[3], d[3], d[2], a[2]);
  }
  if (o.shut) {
    const n = vec(0, 0, -1),
      ends = S.map((s) => {
        const a = spot(s, 0, 0, 0),
          b = spot(s, 0, o.thick, 0);
        return [put({ ...a, t: 1 }, n, c.side, 0), put({ ...b, t: 1 }, n, c.side, 0, 0.7)];
      });
    for (let i = 0; i < cols; i++) into.quad(ends[i][1], ends[i][0], ends[i + 1][0], ends[i + 1][1]);
  }
  if (o.under) {
    /* 从檐下往上看得到的背面 */
    const back = [0.35, 1].map((t) =>
      S.map((s) => {
        const q = spot(s, t, o.thick, 0);
        return put(q, q.n.clone().negate(), c.deep, 0, 0.6);
      }),
    );
    for (let i = 0; i < cols; i++) into.quad(back[0][i], back[0][i + 1], back[1][i + 1], back[1][i]);
  }
  return into;
};

export type TileLook = {
  /** 一片多宽，米 */ size: number;
  colour: string;
  cool?: boolean;
  form?: TileForm;
};
const TAPERS = [1, 0.88, 0.76, 0.64, 0.5, 0.34, 0.18];
export const SHAPES = 3;
/** 露出来几成、上下错不错缝 */
export const tileStep = (form: TileForm = "clay") => FORMS[form].step;
export const staggers = (form: TileForm = "clay") => FORMS[form].stagger;
export const tileThick = (size: number, form: TileForm = "clay") => FORMS[form].thin + size * FORMS[form].fat;
export const tileLong = (size: number, form: TileForm = "clay") => size * FORMS[form].long;
/** 脊瓦两条腿张开的角度，和中间圆弧占几成 */
const capLean = (pitch: number) => Math.round(Math.min(1.1, Math.max(0.12, pitch)) * 40) / 40,
  BEND = 0.42;
/** 脊瓦的腿多长、中间折得多圆。木瓦的脊是两块长板对着钉，折得利落 */
const capOf = (form: TileForm) =>
  form === "shake"
    ? { leg: 0.8, bend: 0.12 }
    : form === "pan"
      ? { leg: 0.95, bend: 0.5 }
      : { leg: 0.52, bend: BEND };
/** 所有可能用到的瓦：几种收窄程度，各三种长相；最后一种是脊瓦。没用到的不会真的去造 */
export const tilePieces = (
  look: TileLook,
  pitch: number,
  /** 弯屋顶里圈的瓦要反过来，上头比下头宽：另给一组收窄程度 */ tapers = TAPERS,
): Piece[] => {
  const { size, form = "clay" } = look,
    c = terra(look.colour, look.cool, form),
    thick = tileThick(size, form),
    key = `tile|${size}|${look.colour}${look.cool ? "|cool" : ""}${form === "clay" ? "" : "|" + form}`,
    flat: Piece[] = tapers.flatMap((taper) =>
      Array.from({ length: SHAPES }, (_, i) => ({
        key: `${key}|${taper}|${i}`,
        zone: "roof" as const,
        make(detail: Detail) {
          const l = lump();
          if (detail === 2) return l;
          if (form !== "clay") {
            leaves[form](l.solid, { size, taper, i, thick, c, detail });
            return l;
          }
          const r = dice(i * 19 + 4),
            W = size / 2,
            L = tileLong(size) / 2,
            lean = r.of(-0.05, 0.05),
            round = r.of(0.2, 0.3),
            bow = size * r.of(0.05, 0.075);
          shingle(
            {
              cross: (s) => ({ x: s * W, y: bow * (1 - s * s), nx: (2 * bow * s) / W, ny: 1 }),
              high: -L,
              low: (s) => L - W * round * Math.abs(s) ** 2.6 + lean * W * s,
              thick,
              bevel: Math.min(0.011, size * 0.05),
              curl: size * 0.05,
              taper,
              cols: detail ? 3 : 6,
              rows: detail ? 1 : 2,
              colour: c,
              covered: 0.8,
              seed: i * 5 + 2,
              under: !detail,
            },
            l.solid,
          );
          return l;
        },
      })),
    );
  /* 脊瓦：两条腿贴着两边的坡，中间圆圆地折过去 */
  const lean = capLean(pitch);
  flat.push({
    key: `${key}|cap|${lean}`,
    zone: "roof",
    make(detail) {
      const l = lump();
      if (detail === 2) return l;
      const { leg: half, bend } = capOf(form),
        leg = size * half,
        cs = Math.cos(lean),
        sn = Math.sin(lean);
      shingle(
        {
          cross: (s) => {
            const a = Math.abs(s),
              /* 靠近中间用一小段圆弧接上，两边是直的 */
              soft = a < bend ? (a * a) / (2 * bend) + bend / 2 : a,
              tilt = Math.min(1, a / bend) * Math.sign(s) * sn;
            return {
              x: s * leg * cs,
              y: -soft * leg * sn,
              nx: tilt,
              ny: Math.sqrt(1 - tilt * tilt),
            };
          },
          high: -tileLong(size, form) / 2,
          low: (s) => tileLong(size, form) / 2 - 0.04 * size * Math.abs(s) ** 2,
          thick: thick * 0.95,
          bevel: Math.min(0.012, size * 0.055),
          curl: size * 0.03,
          taper: 0.94,
          cols: detail ? 4 : 8,
          rows: 1,
          colour: c,
          covered: 0.5,
          stuff: STUFFS[form],
          plain: form !== "clay",
          seed: 31,
          under: !detail,
          shut: true,
        },
        l.solid,
      );
      return l;
    },
  });
  return flat;
};
/**
 * 哪种瓦是什么料。石片瓦不写石头：薄薄一片、自己带浅边，不用再磨（kit/wear.ts），
 * 绕着塔角弯的那几片磨了会被拉平，陷到底板下面去
 */
const STUFFS: Record<TileForm, Stuff> = { clay: "tile", pan: "tile", shake: "wood", slate: "tile" };
type Leaf = {
  size: number;
  taper: number;
  i: number;
  thick: number;
  c: ReturnType<typeof terra>;
  detail: Detail;
};
/** 陶瓦以外的几种，一片长什么样 */
const leaves: Record<Exclude<TileForm, "clay">, (into: Solid, o: Leaf) => void> = {
  shake(into, { size, taper, i, thick, c, detail }) {
    const r = dice(i * 23 + 9),
      W = size / 2,
      L = tileLong(size, "shake") / 2,
      lean = r.of(-0.12, 0.12),
      cup = size * r.of(-0.008, 0.022);
    shingle(
      {
        cross: (s) => ({ x: s * W, y: cup * (1 - s * s), nx: (2 * cup * s) / W, ny: 1 }),
        high: -L,
        /* 锯出来的直边，有一点斜，两个角磨圆一点点 */
        low: (s) => L - W * 0.16 * Math.abs(s) ** 9 + lean * W * s,
        thick: thick * r.of(0.9, 1.15),
        bevel: Math.min(0.006, size * 0.04),
        curl: size * r.of(0.01, 0.05),
        taper,
        cols: detail ? 1 : 3,
        rows: 1,
        colour: c,
        covered: 0.72,
        seed: i * 5 + 2,
        under: false,
        stuff: "wood",
        plain: true,
      },
      into,
    );
  },
  slate(into, { size, taper, i, thick, c, detail }) {
    const r = dice(i * 31 + 5),
      W = size / 2,
      L = tileLong(size, "slate") / 2,
      /* 两个角各崩掉一块，大小不一样；下沿不直 */
      cut = [r.of(0.3, 0.62), r.of(0.3, 0.62)],
      deep = [r.of(0.26, 0.5), r.of(0.26, 0.5)],
      lean = r.of(-0.07, 0.07);
    shingle(
      {
        cross: (s) => ({ x: s * W, y: 0, nx: 0, ny: 1 }),
        high: -L,
        low: (s) => {
          const k = s < 0 ? 0 : 1,
            a = Math.abs(s) - (1 - cut[k]);
          return L + lean * W * s - (a > 0 ? (a / cut[k]) * W * deep[k] : 0);
        },
        thick: thick * r.of(0.85, 1.25),
        bevel: Math.min(0.008, size * 0.04),
        curl: 0,
        taper,
        cols: detail ? 3 : 6,
        rows: 1,
        colour: c,
        covered: 0.74,
        seed: i * 5 + 2,
        under: false,
        stuff: "tile",
        plain: true,
      },
      into,
    );
  },
  pan(into, { size, taper, i, thick, c, detail }) {
    const r = dice(i * 13 + 3),
      W = size / 2,
      L = tileLong(size, "pan") / 2,
      high = size * 0.42,
      lean = r.of(-0.03, 0.03);
    shingle(
      {
        /* 半根圆筒扣在坡上，两边落到底 */
        cross: (s) => {
          const a = s * Math.PI * 0.47,
            q = Math.sin(a) / Math.sin(Math.PI * 0.47);
          return { x: q * W, y: Math.cos(a) * high, nx: Math.sin(a) * 1.1, ny: Math.cos(a) };
        },
        high: -L,
        low: (s) => L + lean * W * s - W * 0.05 * s * s,
        thick,
        bevel: Math.min(0.009, size * 0.045),
        curl: size * 0.02,
        taper,
        cols: detail ? 4 : 6,
        rows: 1,
        colour: c,
        covered: 0.6,
        gully: 0.72,
        seed: i * 5 + 2,
        under: false,
      },
      into,
    );
  },
};
export const CAP = TAPERS.length * SHAPES;
export const TILE_KINDS = CAP + 1;

/* ---------- 铺瓦 ---------- */
/** 一片瓦的深浅：多数差一点点，偶尔有一片明显旧一些或新一些 */
export const fired = (luck: number, more: number, form: TileForm = "clay"): [number, number, number] => {
  /* 木瓦有的晒白、有的还是新的；石片有的偏青、有的偏黄 */
  if (form === "shake") {
    const k = 0.84 + luck * 0.26;
    return [k * (0.98 + more * 0.05), k, k * (1.03 - more * 0.06)];
  }
  if (form === "slate") {
    const k = 0.86 + luck * 0.24,
      w = (more - 0.5) * 0.13;
    return [k * (1 + w), k * (1 + w * 0.2), k * (1 - w)];
  }
  const k = 0.955 + luck * 0.09,
    odd = more > 0.88 ? 0.93 : more < 0.1 ? 1.06 : 1;
  return [k * odd, k * odd * (0.975 + more * 0.05), k * odd * (0.96 + (1 - more) * 0.07)];
};
export const seat = (from: T.Vector3, to: T.Vector3, across: T.Vector3, s: [number, number, number]) => {
  const z = to.clone().sub(from).normalize(),
    x = across.clone().addScaledVector(z, -across.dot(z)).normalize(),
    y = new T.Vector3().crossVectors(z, x),
    mid = from.clone().add(to).multiplyScalar(0.5);
  return new T.Matrix4()
    .makeBasis(x, y, z)
    .setPosition(mid)
    .scale(vec(...s));
};
/** 坡面上铺几排瓦、每排多高：tOf 把“沿坡走了多远”换成坡面的 t */
export const coursesOf = (skin: Skin, size: number, form: TileForm = "clay") => {
  const N = 48,
    /* 坡有多长：取几条线的平均 */
    lines = skin.closed ? [0, 0.06, 0.125, 0.19, 0.25] : [0.1, 0.5, 0.9],
    run = [0];
  for (let i = 1; i <= N; i++) {
    let d = 0;
    for (const u of lines) d += skin.at(u, i / N).distanceTo(skin.at(u, (i - 1) / N));
    run.push(run[i - 1] + d / lines.length);
  }
  const whole = run[N],
    rows = Math.max(2, Math.round(whole / (tileLong(size, form) * FORMS[form].step)));
  return {
    whole,
    rows,
    step: whole / rows,
    tOf(d: number) {
      let i = 1;
      while (i < N && run[i] < d) i++;
      return Math.min(1, (i - 1 + (d - run[i - 1]) / Math.max(1e-9, run[i] - run[i - 1])) / N);
    },
  };
};
/** 把瓦铺满一张坡面。base 是瓦在零件表里从第几号开始 */
export const tileOver = (
  skin: Skin,
  o: {
    size: number;
    seed: number;
    base: number;
    /** 瓦底离坡面多高 */ rest?: number;
    /** 顶上另有盖子，最上面那排不铺 */ lid?: boolean;
    form?: TileForm;
    /** 铺得多乱，1 是平常 */ messy?: number;
  },
): Put[] => {
  const { size, form = "clay" } = o,
    F = FORMS[form],
    messy = o.messy ?? 1,
    loose = F.loose * messy,
    r = dice(o.seed * 23 + 11),
    puts: Put[] = [],
    long = tileLong(size, form),
    thick = tileThick(size, form),
    { whole, rows, step, tOf } = coursesOf(skin, size, form),
    /* 沿着檐口方向按真实长度量，瓦才一样宽 */
    ruler = (t: number) => {
      const M = 96,
        s = [0];
      let last = skin.at(0, t);
      for (let i = 1; i <= M; i++) {
        const p = skin.at(i / M, t);
        s.push(s[i - 1] + p.distanceTo(last));
        last = p;
      }
      return {
        long: s[M],
        u: (f: number) => {
          const turns = skin.closed ? Math.floor(f) : 0,
            d = (f - turns) * s[M];
          let i = 1;
          while (i < M && s[i] < d) i++;
          return turns + (i - 1 + (d - s[i - 1]) / Math.max(1e-9, s[i] - s[i - 1])) / M;
        },
      };
    },
    phase = r();
  for (let k = 0; k < rows - (o.lid ? 1 : 0); k++) {
    const t0 = tOf(k * step),
      t1 = tOf(Math.min(whole * 0.999, k * step + step + long * (0.96 - F.step))),
      row = ruler(t0),
      upper = ruler(t1),
      n = Math.max(skin.closed ? 5 : 2, Math.round(row.long / size)),
      cut: number[] = [];
    if (skin.closed)
      for (let i = 0; i <= n; i++)
        cut.push(
          (i +
            phase +
            (F.stagger ? (k % 2) * 0.5 : 0) +
            (i === 0 || i === n ? 0 : (r() - 0.5) * 0.16 * loose)) /
            n,
        );
    else if (k % 2 === 0 || !F.stagger)
      for (let i = 0; i <= n; i++) cut.push((i + (i % n ? (r() - 0.5) * 0.2 * loose : 0)) / n);
    else {
      cut.push(0);
      for (let i = 0; i < n; i++) cut.push((i + 0.52 + (r() - 0.5) * 0.16 * loose) / n);
      cut.push(1);
    }
    /* 上头那圈短多少，瓦就收窄多少 */
    const narrow = skin.closed ? upper.long / row.long : 1,
      /* 宁可宽一点叠上，也不能窄了露出底板 */
      kind = TAPERS.reduce((b, x, i) => (x >= narrow - 0.02 ? i : b), 0);
    for (let i = 0; i + 1 < cut.length; i++) {
      const u = row.u((cut[i] + cut[i + 1]) / 2),
        wide = (cut[i + 1] - cut[i]) * row.long,
        e = 0.012,
        u0 = skin.closed ? u - e : Math.max(0, u - e),
        u1 = skin.closed ? u + e : Math.min(1, u + e),
        across = skin.at(u1, t0).sub(skin.at(u0, t0)).normalize(),
        top = skin.at(u, t1),
        low = skin.at(u, t0),
        n0 = new T.Vector3().crossVectors(low.clone().sub(top), across).normalize(),
        rest = o.rest ?? 0.004,
        hang = (r() - 0.35) * long * (k ? 0.05 : 0.11) * (k ? F.hang : Math.min(1.2, F.hang)) * messy;
      low.addScaledVector(low.clone().sub(top).normalize(), hang);
      top.addScaledVector(n0, rest);
      low.addScaledVector(n0, rest + thick * (k ? 1.02 : 0.75) + (r() - 0.5) * thick * 0.18);
      across.addScaledVector(low.clone().sub(top).normalize(), (r() - 0.5) * 0.05 * messy);
      puts.push({
        piece: o.base + kind * SHAPES + Math.floor(r() * SHAPES),
        m: seat(top, low, across, [(wide / size) * 0.985, 1, low.distanceTo(top) / long]),
        tint: fired(r(), r(), form),
        part: true,
      });
    }
  }
  return puts;
};
/** 脊瓦骑在两边的瓦上面，比屋脊高多少。坡越陡要抬得越高 */
export const capLift = (size: number, pitch: number, form: TileForm = "clay") =>
  (tileThick(size, form) + size * (form === "clay" ? 0.055 : form === "pan" ? 0.3 : 0.03)) /
  Math.max(0.4, Math.cos(pitch));
/** 脊瓦的底面，离它的原点多远：s 从 -1 到 1，中间是一小段圆弧，两边是直的 */
export const capUnder = (size: number, pitch: number, s: number, form: TileForm = "clay") => {
  const lean = capLean(pitch),
    { leg: k, bend } = capOf(form),
    leg = size * k,
    a = Math.abs(s),
    soft = a < bend ? (a * a) / (2 * bend) + bend / 2 : a;
  return { x: s * leg * Math.cos(lean), y: -soft * leg * Math.sin(lean) };
};
/** 沿着屋脊盖脊瓦。line 从一头到另一头，可以是弯的 */
export const capOver = (
  line: T.Vector3[],
  o: {
    size: number;
    seed: number;
    base: number;
    /** 两边的坡多陡 */ pitch: number;
    /** 再抬高一点 */ up?: number;
    form?: TileForm;
  },
): Put[] => {
  const r = dice(o.seed * 41 + 2),
    curve = new Curve(line),
    whole = curve.getLength(),
    { form = "clay" } = o,
    long = tileLong(o.size, form),
    n = Math.max(2, Math.round(whole / (long * 0.8))),
    puts: Put[] = [],
    lift = capLift(o.size, o.pitch, form) + (o.up ?? 0);
  for (let i = 0; i < n; i++) {
    const a = curve.getPointAt(i / n),
      b = curve.getPointAt(Math.min(1, (i + 1.18) / n)),
      dir = b.clone().sub(a),
      over = Math.min(1, (i + 1.18) / n) - i / n,
      stretch = (over * whole) / long;
    /* 第一片底下没有别的脊瓦，平着贴下去；后面的才骑在前一片上 */
    a.y += lift + tileThick(o.size, form) * (i ? 0.55 : 0) + (r() - 0.5) * 0.004;
    b.y += lift - tileThick(o.size, form) * 0.05;
    /* 下沿朝着起头的那一边，一片压一片 */
    puts.push({
      piece: o.base + CAP,
      m: seat(b, a, vec(-dir.z, 0, dir.x).normalize(), [r.of(0.96, 1.05), 1, stretch]),
      tint: fired(r(), r(), form),
      part: true,
    });
  }
  return puts;
};

/* ---------- 瓦下面的木板底子 ---------- */
export const deck = (
  into: Solid,
  skin: Skin,
  o: {
    detail: Detail;
    thick: number;
    wood: WoodInk;
    colour: string;
    /** 近处分几格 */ nu: number;
    nt: number;
    /** 瓦有多大，远处那一级要画出一排排 */ size: number;
    /** 哪一侧接着别的坡面，不用封边：0 左边，1 右边，both 两边 */ joined?: 0 | 1 | "both";
    cool?: boolean;
    form?: TileForm;
    /** 上面盖的是整片的草，底板就只是木板 */ bare?: boolean;
  },
) => {
  const c = terra(o.colour, o.cool, o.form),
    /* 瓦有多厚：近处垫的边、远处一级级的台阶都照着它 */
    thick = o.bare ? 0.004 : tileThick(o.size, o.form),
    cover = STUFFS[o.form ?? "clay"],
    w = wooden(o.wood, 0.3),
    dark = blend(w.side!, ink("#4b3a3c"), 0.35),
    far = o.detail === 2,
    /* 瓦底下那道缝有多暗。青瓦本来就深，再暗就成黑边了 */ shut = o.cool ? 0.86 : 0.62,
    { nu, nt } = o,
    seen = (u: number, t: number) => {
      const e = 0.004,
        p = skin.at(u, t),
        a = skin.closed ? [u - e, u + e] : [Math.max(0, u - e), Math.min(1, u + e)],
        b = [Math.max(0, t - e), Math.min(0.999, t + e)],
        U = skin.at(a[1], Math.min(t, 0.99)).sub(skin.at(a[0], Math.min(t, 0.99))),
        V = skin.at(u, b[1]).sub(skin.at(u, b[0]));
      return { p, n: U.cross(V).normalize() };
    },
    sheet = (
      off: number,
      way: 1 | -1,
      ink: (t: number) => T.Color,
      stuff: Stuff,
      ts: { t: number; up: number }[],
      open: number,
    ) => {
      into.cut();
      const ids = ts.map(({ t, up }) =>
        Array.from({ length: nu + 1 }, (_, i) => {
          const { p, n } = seen(i / nu, t),
            q = p.addScaledVector(n, off + up);
          return into.put(
            {
              p: [q.x, q.y, q.z],
              n: [n.x * way, n.y * way, n.z * way],
              ink: ink(t),
              skin: [(i / nu) * 3, t * 2],
              open,
            },
            stuff,
            9,
          );
        }),
      );
      for (let j = 0; j + 1 < ids.length; j++)
        for (let i = 0; i < nu; i++) {
          const q = [ids[j][i], ids[j][i + 1], ids[j + 1][i + 1], ids[j + 1][i]] as const;
          if (way > 0) into.quad(...q);
          else into.quad(q[1], q[0], q[3], q[2]);
        }
    },
    even = Array.from({ length: nt + 1 }, (_, j) => ({ t: j / nt, up: 0 }));
  if (far) {
    /* 远处没有一片片的瓦，坡面自己做成一级一级，还是一排排的样子 */
    const rise = thick,
      rows = Math.min(6, Math.max(2, Math.round((skin.at(0, 0).distanceTo(skin.at(0, 1)) / o.size) * 1.1))),
      steps = Array.from({ length: rows }, (_, k) => [
        { t: k / rows, up: rise * 0.75 },
        { t: k / rows + 0.001, up: rise * 1.35 },
        ...(k === rows - 1 ? [{ t: 1, up: rise }] : []),
      ]).flat();
    sheet(0, 1, () => c.face.clone().multiplyScalar(0.97), cover, steps, 1);
  } else sheet(-0.004, 1, () => c.deep, "tile", even, 0.4);
  sheet(-o.thick, -1, () => dark, "wood", even, 0.55);
  /* 檐口和两侧的厚边 */
  const lip = (list: [number, number][], face: T.Color, up = far ? thick : -0.002, from = -o.thick) => {
    into.cut();
    const row = list.map(([u, t]) => {
      const { p, n } = seen(u, t);
      return { a: p.clone().addScaledVector(n, from), b: p.clone().addScaledVector(n, up) };
    });
    for (let i = 0; i + 1 < row.length; i++) {
      const N = new T.Vector3()
          .crossVectors(row[i + 1].a.clone().sub(row[i].a), row[i].b.clone().sub(row[i].a))
          .normalize(),
        put = (p: T.Vector3) =>
          into.put(
            { p: [p.x, p.y, p.z], n: [N.x, N.y, N.z], ink: face, skin: [p.y, p.x + p.z], open: 0.85 },
            "wood",
            4,
          );
      into.quad(put(row[i].a), put(row[i + 1].a), put(row[i + 1].b), put(row[i].b));
    }
  };
  lip(
    Array.from({ length: nu + 1 }, (_, i): [number, number] => [i / nu, 0]),
    far ? c.side : w.face,
  );
  if (!far && !o.bare)
    lip(
      Array.from({ length: nu + 1 }, (_, i): [number, number] => [i / nu, 0.025]),
      c.side.clone().multiplyScalar(shut),
      thick * 1.05,
      -0.004,
    );
  /* 瓦的下沿是翘着的，从山墙这头看过去底下有缝：贴着边立一条，把天光挡住 */
  const up = thick * 1.1,
    dim = c.side.clone().multiplyScalar(shut),
    edge = (u: number) =>
      Array.from({ length: nt + 1 }, (_, i): [number, number] => [u, u < 0.5 ? 1 - i / nt : i / nt]);
  if (!skin.closed)
    for (const e of [0, 1]) {
      if (o.joined === "both" || o.joined === e) continue;
      lip(edge(e), w.face);
      if (!far && !o.bare) lip(edge(e ? 0.988 : 0.012), dim, up, -0.004);
    }
};

/* ---------- 几种坡面 ---------- */
export type Gable = {
  /** 两边墙离屋脊多远，墙顶多高 */ half: number;
  eave: number;
  /** 屋脊沿着 z，前后各到哪 */ front: number;
  back: number;
  /** 檐口伸出墙外多远 */ over: number;
  /** 坡度，弧度 */ pitch: number;
  /** 檐口往上翘多少；负数是圆鼓鼓的弧顶 */ flare: number;
  /** 屋脊中间塌一点 */ sag: number;
};
/** 把一张坡面抬到刚好盖住墙顶上的一点 */
export const seatDome = (d: Omit<Dome, "eave">, x: number, z: number, y: number) =>
  dome({ ...d, eave: y - dome({ ...d, eave: 0 }).under(x, z) });
/** 双坡：side 1 是朝 +x 的那一面 */
export const gable = (g: Gable, side: 1 | -1): Skin & { y(x: number, z?: number): number } => {
  const far = g.half + g.over,
    rise = g.half * Math.tan(g.pitch),
    /* 直坡减去一段弯，弯在墙顶那里正好是 0，所以怎么弯都不会压到墙 */
    y = (x: number, z?: number) => {
      const k = Math.abs(x) / g.half,
        v = z === undefined ? 0 : (2 * (z - g.back)) / (g.front - g.back) - 1;
      return (
        g.eave +
        rise * (1 - k) +
        (g.flare < 0
          ? -g.flare * rise * 1.15 * (1 - k * k) * (0.35 + 0.65 * k)
          : g.flare * rise * k * k * (k - 1) * 1.6) +
        (z === undefined ? 0 : g.sag * v * v)
      );
    };
  return {
    closed: false,
    y,
    at(u, t) {
      const x = (1 - t) * far,
        z = side > 0 ? g.front + (g.back - g.front) * u : g.back + (g.front - g.back) * u;
      return vec(x * side, y(x, z), z);
    },
  };
};
export type Dome = {
  /** 檐口的半宽、半深 */ wide: number;
  deep: number;
  /** 平面有多方：2 是圆，5 是圆角方 */ square: number;
  eave: number;
  rise: number;
  /** 0 直直的尖锥，1 像蘑菇一样圆，负的是往上翘的尖顶 */ round: number;
  /** 顶上那条短屋脊的半长（沿 x） */ ridge?: number;
  /** 四角比四边低多少 */ droop?: number;
};
/** 一圈都有檐的顶：圆锥、方锥、蘑菇顶 */
export const dome = (d: Dome): Skin & { under(x: number, z: number): number } => {
  const e = d.ridge ?? 0,
    /* 圆弧不从竖直开始，檐口才不会垂成一面墙 */
    lap = 0.42,
    /* k 是离顶多远（1 在檐口），返回高 */
    height = (k: number) => {
      const straight = 1 - k;
      if (d.round >= 0) {
        const c0 = Math.cos(lap),
          s0 = Math.sin(lap),
          round = (Math.sqrt(Math.max(0, 1 - (k * c0) ** 2)) - s0) / (1 - s0);
        return straight + (round - straight) * d.round;
      }
      return straight + d.round * 1.1 * k * (1 - k);
    },
    plan = (a: number, k: number) => {
      const s = Math.sin(a),
        c = Math.cos(a),
        q = 1 / (Math.abs(s) ** d.square + Math.abs(c) ** d.square) ** (1 / d.square);
      return { x: s * q * (e + (d.wide - e) * k), z: c * q * d.deep * k, corner: (2 * s * c) ** 2 };
    },
    y = (k: number, corner: number) => d.eave + d.rise * height(k) - (d.droop ?? 0) * corner * k ** 3;
  return {
    closed: true,
    at(u, t) {
      const k = 1 - t,
        q = plan(u * Math.PI * 2, k);
      return vec(q.x, y(k, q.corner), q.z);
    },
    under(x, z) {
      /* 平面上的一点落在第几圈：对半找 */
      let lo = 0,
        hi = 1;
      for (let i = 0; i < 24; i++) {
        const k = (lo + hi) / 2,
          X = e + (d.wide - e) * k,
          Z = d.deep * k;
        if ((Math.abs(x) / X) ** d.square + (Math.abs(z) / Z) ** d.square > 1) lo = k;
        else hi = k;
      }
      const X = e + (d.wide - e) * hi,
        Z = d.deep * hi,
        a = Math.atan2(Math.abs(x) / X, Math.abs(z) / Z);
      return y(hi, (2 * Math.sin(a) * Math.cos(a)) ** 2);
    },
  };
};
