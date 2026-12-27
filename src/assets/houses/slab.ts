import * as T from "three";
import { blend, dice, ink, type Solid, type Stuff, type V3 } from "../../engine/kit/clay";
import type { WoodInk } from "../../engine/kit/limb";

/**
 * 贴在墙上的一切都用同一种零件：一块“厚片”。先在墙面上量横竖（米）画好轮廓，
 * 再由 Wrap 贴到平墙、圆塔、井沿上，所以同一扇门既能装在小屋上，也能弯着装在塔上。
 */
export type XY = [x: number, y: number];
export type Frame = { o: T.Vector3; X: T.Vector3; Y: T.Vector3; N: T.Vector3 };
/** 横着走 x、往上 y，落在哪，横、竖、朝外各是哪边 */
export type Wrap = (x: number, y: number) => Frame;
const UP = new T.Vector3(0, 1, 0);

/** 平墙：at 是墙脚中点，yaw 是朝哪 */
export const flat = (at: V3, yaw: number): Wrap => {
  const X = new T.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)),
    N = new T.Vector3(Math.sin(yaw), 0, Math.cos(yaw)),
    o = new T.Vector3(...at);
  return (x, y) => ({ o: o.clone().addScaledVector(X, x).addScaledVector(UP, y), X, Y: UP, N });
};
/** 圆墙：半径随高度变。给了 even，x 就按那个半径折成角度，上下的石块才对得齐；不给就按当地的真实宽度 */
export const drum =
  (radius: (y: number) => number, turn = 0, even?: number): Wrap =>
  (x, y) => {
    const r = radius(y),
      a = turn + x / (even ?? r),
      k = (radius(y + 0.01) - radius(y - 0.01)) / 0.02,
      s = Math.sin(a),
      c = Math.cos(a);
    return {
      o: new T.Vector3(s * r, y, c * r),
      X: new T.Vector3(c, 0, -s),
      Y: new T.Vector3(k * s, 1, k * c).normalize(),
      N: new T.Vector3(s, -k, c).normalize(),
    };
  };
/** 平放的一圈：x 绕着走（按半径 even 量），y 从外沿往里。井沿、塔顶用 */
export const rim =
  (outer: number, height: number, even: number): Wrap =>
  (x, y) => {
    const a = x / even,
      s = Math.sin(a),
      c = Math.cos(a),
      r = outer - y;
    return {
      o: new T.Vector3(s * r, height, c * r),
      X: new T.Vector3(c, 0, -s),
      Y: new T.Vector3(-s, 0, -c),
      N: UP,
    };
  };

/* ---------- 平面上的多边形，都是凸的、逆时针 ---------- */
export const middle = (p: XY[]): XY => {
  let x = 0,
    y = 0;
  for (const q of p) {
    x += q[0];
    y += q[1];
  }
  return [x / p.length, y / p.length];
};
/** 只留 n·p <= d 的一半 */
export const trim = (p: XY[], nx: number, ny: number, d: number): XY[] => {
  const out: XY[] = [];
  p.forEach((a, i) => {
    const b = p[(i + 1) % p.length],
      sa = a[0] * nx + a[1] * ny - d,
      sb = b[0] * nx + b[1] * ny - d;
    if (sa <= 0) out.push(a);
    if (sa <= 0 !== sb <= 0) {
      const t = sa / (sa - sb);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  });
  return out;
};
/** 每个角削掉一点：尖角一削，石块就圆润了 */
export const nick = (p: XY[], most: number): XY[] =>
  p.flatMap((b, i) => {
    const a = p[(i + p.length - 1) % p.length],
      c = p[(i + 1) % p.length],
      la = Math.hypot(a[0] - b[0], a[1] - b[1]),
      lc = Math.hypot(c[0] - b[0], c[1] - b[1]),
      ka = Math.min(0.32, most / Math.max(la, 1e-6)),
      kc = Math.min(0.32, most / Math.max(lc, 1e-6));
    return [
      [b[0] + (a[0] - b[0]) * ka, b[1] + (a[1] - b[1]) * ka],
      [b[0] + (c[0] - b[0]) * kc, b[1] + (c[1] - b[1]) * kc],
    ] as XY[];
  });
/** 整圈往里收 d */
const inset = (p: XY[], d: number) => {
  const n = p.length,
    out: { p: XY; n: XY }[] = [];
  for (let i = 0; i < n; i++) {
    const a = p[(i + n - 1) % n],
      b = p[i],
      c = p[(i + 1) % n],
      l1 = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
      l2 = Math.hypot(c[0] - b[0], c[1] - b[1]) || 1,
      n1: XY = [(b[1] - a[1]) / l1, -(b[0] - a[0]) / l1],
      n2: XY = [(c[1] - b[1]) / l2, -(c[0] - b[0]) / l2],
      k = 1 / Math.max(0.35, 1 + n1[0] * n2[0] + n1[1] * n2[1]),
      m: XY = [(n1[0] + n2[0]) * k, (n1[1] + n2[1]) * k],
      l = Math.hypot(m[0], m[1]) || 1;
    out.push({ p: [b[0] - m[0] * d, b[1] - m[1] * d], n: [m[0] / l, m[1] / l] });
  }
  return out;
};
export const box = (x0: number, x1: number, y0: number, y1: number): XY[] => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
];
/** 拱门的轮廓：直边到 h0，再往上是半圆。从左下角逆时针 */
export const arch = (w: number, h: number, bits: number): XY[] => {
  const r = w / 2,
    h0 = h - r,
    out: XY[] = [
      [-r, 0],
      [r, 0],
    ];
  for (let i = 0; i <= bits; i++) {
    const a = (i / bits) * Math.PI;
    out.push([Math.cos(a) * r, h0 + Math.sin(a) * r]);
  }
  return out;
};
export const disc = (r: number, bits: number, at: XY = [0, 0]): XY[] =>
  Array.from({ length: bits }, (_, i) => {
    const a = ((i + 0.5) / bits) * Math.PI * 2;
    return [at[0] + Math.cos(a) * r, at[1] + Math.sin(a) * r];
  });

/* ---------- 厚片 ---------- */
export type Paint = { stuff: Stuff; face: T.Color; edge?: T.Color; side?: T.Color };
export type Slab = Paint & {
  rim: XY[];
  /** 底离墙面多远，厚多少，米 */ from?: number;
  thick: number;
  /** 棱上那道浅边，米。0 就没有 */ bevel: number;
  /** 中间比边上鼓出多少 */ puff?: number;
  /** 边上的点往外撇多少，面才有柔和的圆 */ soft?: number;
  /** 木纹横着走 */ level?: boolean;
  seed?: number;
  open?: (x: number, y: number) => number;
  /** 背面也要，比如风车的帆 */ back?: boolean;
  /** 不要侧面 */ thin?: boolean;
  /** 棱上不磨亮、不掉漆，只是往缝里去的一道软的暗：一整面墙板用 */ mute?: boolean;
  /** 面是平的，正中不另放一个点，省两个面 */ flat?: boolean;
  /** 横着弯的长方块（圆墙上的砖）：下边、上边各有几段，面竖着一格格切，才贴得住弧 */ strip?: number;
  /** 贴在弯面上的大片：中间再加几圈点，才不会被底下的面顶穿 */ rings?: number;
};
export const slab = (into: Solid, wrap: Wrap, s: Slab) => {
  into.cut();
  const from = s.from ?? 0,
    top = from + s.thick,
    /* 石头不做浅边（棱归 kit/wear.ts 管），侧面往里收一点：石缝宽一些、深一些，一块块才分得开 */
    bare = s.stuff === "stone",
    b = bare ? 0 : Math.min(s.bevel, s.thick * 0.85),
    ring = inset(s.rim, bare && !s.thin ? s.bevel * 0.9 : b),
    n = ring.length,
    seed = (s.seed ?? 1) % 991,
    soft = s.soft ?? 0.16,
    edge = s.edge ?? s.face,
    side = s.side ?? s.face,
    put = (p: XY, out: number, a: XY, nn: number, ink: T.Color, rimmed: number, along = 0) => {
      const f = wrap(p[0], p[1]),
        q = f.o.addScaledVector(f.N, out),
        N = new T.Vector3()
          .addScaledVector(f.X, a[0])
          .addScaledVector(f.Y, a[1])
          .addScaledVector(f.N, nn)
          .normalize();
      return into.put(
        {
          p: [q.x, q.y, q.z],
          n: [N.x, N.y, N.z],
          ink,
          skin: s.level ? [p[1] + along, p[0]] : [p[0] + along, p[1]],
          open: s.open?.(p[0], p[1]) ?? 1,
          edge: rimmed,
        },
        s.stuff,
        seed,
      );
    },
    mid = middle(ring.map((r) => r.p)),
    hub = s.flat ? 0 : put(mid, top + (s.puff ?? 0), [0, 0], 1, s.face, 0),
    face = ring.map((r) => put(r.p, top, [r.n[0] * soft, r.n[1] * soft], 1, s.face, 0));
  let inner: number[] | undefined;
  for (let k = 1; k <= (s.rings ?? 0); k++) {
    const t = k / (s.rings! + 1),
      now = ring.map((r) =>
        put(
          [mid[0] + (r.p[0] - mid[0]) * t, mid[1] + (r.p[1] - mid[1]) * t],
          top + (s.puff ?? 0) * (1 - t * t),
          [r.n[0] * soft * t, r.n[1] * soft * t],
          1,
          s.face,
          0,
        ),
      );
    for (let i = 0; i < n; i++)
      if (inner) into.quad(inner[i], now[i], now[(i + 1) % n], inner[(i + 1) % n]);
      else into.tri(hub, now[i], now[(i + 1) % n]);
    inner = now;
  }
  for (let i = 0; i < n; i++)
    if (inner) into.quad(inner[i], face[i], face[(i + 1) % n], inner[(i + 1) % n]);
    else if (!s.flat) into.tri(hub, face[i], face[(i + 1) % n]);
    else if (s.strip) {
      if (i < s.strip) into.quad(face[i], face[i + 1], face[n - 2 - i], face[n - 1 - i]);
    } else if (i > 1) into.tri(face[0], face[i - 1], face[i]);
  if (b > 0) {
    const line = s.mute ? 0.7 : 1,
      hi = ring.map((r) => put(r.p, top, [r.n[0] * 0.5, r.n[1] * 0.5], 0.85, edge, line)),
      lo = ring.map((r, i) => put(s.rim[i], top - b, r.n, 0.45, edge, line));
    for (let i = 0; i < n; i++) into.quad(lo[i], lo[(i + 1) % n], hi[(i + 1) % n], hi[i]);
  }
  if (!s.thin) {
    const hi = ring.map((r, i) => put(bare ? r.p : s.rim[i], top - b, r.n, 0.1, side, 0)),
      lo = ring.map((r, i) => put(s.rim[i], from, r.n, 0, side, 0, s.thick));
    for (let i = 0; i < n; i++) into.quad(lo[i], lo[(i + 1) % n], hi[(i + 1) % n], hi[i]);
  }
  if (s.back) {
    const l = s.rim.map((p) => put(p, from, [0, 0], -1, s.face, 0));
    for (let i = 1; i + 1 < n; i++) into.tri(l[0], l[i + 1], l[i]);
  }
};
/** 沿着一条线走的边框：窗框、门框、铁箍。线的左边是逆时针那圈的里面 */
export const band = (
  into: Solid,
  wrap: Wrap,
  line: XY[],
  o: Paint & { wide: number; thick: number; from?: number; bevel: number; closed?: boolean; seed?: number },
) => {
  into.cut();
  const n = line.length,
    from = o.from ?? 0,
    top = from + o.thick,
    h = o.wide / 2,
    b = o.stuff === "stone" ? 0 : Math.min(o.bevel, h * 0.8, o.thick * 0.85),
    edge = o.edge ?? o.face,
    side = o.side ?? o.face,
    /* 截面一圈五段：右侧、浅边、正面、浅边、左侧 */
    strips: [number, number, number, number, number, number, T.Color, number][] = [
      [-h, from, -h, top - b, -1, 0.05, side, 0],
      [-h, top - b, -h + b, top, -0.7, 0.7, edge, 1],
      [-h + b, top, h - b, top, 0, 1, o.face, 0],
      [h - b, top, h, top - b, 0.7, 0.7, edge, 1],
      [h, top - b, h, from, 1, 0.05, side, 0],
    ];
  let went = 0;
  const walk = line.map((p, i) => {
    const a = line[o.closed ? (i + n - 1) % n : Math.max(0, i - 1)],
      c = line[o.closed ? (i + 1) % n : Math.min(n - 1, i + 1)],
      l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
    if (i) went += Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]);
    return { p, left: [-(c[1] - a[1]) / l, (c[0] - a[0]) / l] as XY, went };
  });
  for (const [v0, h0, v1, h1, nv, nn, ink, rimmed] of strips) {
    if (rimmed && b <= 0) continue;
    const put = (k: number, v: number, out: number) => {
        const { p, left, went: along } = walk[k],
          q: XY = [p[0] + left[0] * v, p[1] + left[1] * v],
          f = wrap(q[0], q[1]),
          at = f.o.addScaledVector(f.N, out),
          N = new T.Vector3()
            .addScaledVector(f.X, left[0] * nv + (nv ? 0 : (left[0] * v * 0.25) / h))
            .addScaledVector(f.Y, left[1] * nv + (nv ? 0 : (left[1] * v * 0.25) / h))
            .addScaledVector(f.N, nn)
            .normalize();
        return into.put(
          { p: [at.x, at.y, at.z], n: [N.x, N.y, N.z], ink, skin: [v + out, along], edge: rimmed },
          o.stuff,
          (o.seed ?? 1) % 991,
        );
      },
      row = walk.map((_, k) => [put(k, v0, h0), put(k, v1, h1)]);
    for (let k = 0; k < (o.closed ? n : n - 1); k++) {
      const a = row[k],
        c = row[(k + 1) % n];
      into.quad(a[0], c[0], c[1], a[1]);
    }
  }
};

/* ---------- 木头的颜色 ---------- */
export const wooden = (c: WoodInk, luck: number, up = 0.2): Required<Paint> => {
  const tone = 0.93 + luck * 0.14,
    light = ink(c.light).multiplyScalar(tone);
  return {
    stuff: "wood",
    face: blend(ink(c.base), ink(c.light), up + luck * 0.18).multiplyScalar(tone),
    edge: blend(light, ink("#fff0d6"), 0.12),
    side: blend(ink(c.base), ink(c.shade), 0.55).multiplyScalar(tone),
  };
};
/**
 * 一根方料，沿着 path 走：梁、柱、檐板、栏杆。截面四面平、四条棱削掉；
 * up 决定哪面朝上，path 可以是弯的。
 */
export const timber = (
  into: Solid,
  path: T.Vector3[],
  o: {
    /** 横着多宽、竖着多高 */ wide: number;
    tall: number;
    up?: T.Vector3;
    /** 棱削掉多少。0 就是四面的方料，远处用 */ bevel?: number;
    colours: WoodInk;
    seed: number;
    /** 两头比中间细多少 */ slim?: number;
    open?(p: T.Vector3): number;
  },
) => {
  into.cut();
  const c = wooden(o.colours, dice(o.seed)()),
    top = blend(c.face, ink(o.colours.light), 0.35),
    b = o.bevel ?? Math.min(o.wide, o.tall) * 0.16,
    w = o.wide / 2,
    h = o.tall / 2,
    hint = o.up ?? UP,
    /* 从右下开始逆时针一圈八个点 */
    P: XY[] = [
      [w, -h + b],
      [w, h - b],
      [w - b, h],
      [-w + b, h],
      [-w, h - b],
      [-w, -h + b],
      [-w + b, -h],
      [w - b, -h],
    ];
  let went = 0;
  const rows = path.map((p, i) => {
    const dir = path[Math.min(path.length - 1, i + 1)]
        .clone()
        .sub(path[Math.max(0, i - 1)])
        .normalize(),
      /* 竖着的柱子没有“上面”，拿 z 轴当朝向 */
      side = new T.Vector3()
        .crossVectors(Math.abs(hint.dot(dir)) > 0.98 ? new T.Vector3(0, 0, 1) : hint, dir)
        .normalize(),
      up = new T.Vector3().crossVectors(dir, side);
    if (i) went += p.distanceTo(path[i - 1]);
    return { p, dir, side, up, went, k: 1 - (o.slim ?? 0) * (i === 0 || i === path.length - 1 ? 1 : 0) };
  });
  const at = (r: (typeof rows)[number], q: XY) =>
      r.p
        .clone()
        .addScaledVector(r.side, q[0] * r.k)
        .addScaledVector(r.up, q[1] * r.k),
    put = (q: T.Vector3, n: T.Vector3, ink: T.Color, skin: XY, rimmed: number) =>
      into.put(
        { p: [q.x, q.y, q.z], n: [n.x, n.y, n.z], ink, skin, edge: rimmed, open: o.open?.(q) },
        "wood",
        o.seed % 991,
      );
  P.forEach((a, i) => {
    const d = P[(i + 1) % 8],
      flatSide = i % 2 === 0;
    if (b <= 0 && !flatSide) return;
    const nx = d[1] - a[1],
      ny = -(d[0] - a[0]),
      l = Math.hypot(nx, ny),
      row = rows.map((r) => {
        const n = r.side
            .clone()
            .multiplyScalar(nx / l)
            .addScaledVector(r.up, ny / l),
          col = !flatSide ? c.edge : n.y > 0.5 ? top : n.y < -0.5 ? c.side : c.face;
        return [a, d].map((q) => put(at(r, q), n, col, [q[0] + q[1], r.went], +!flatSide));
      });
    for (let k = 0; k + 1 < row.length; k++) into.quad(row[k][0], row[k][1], row[k + 1][1], row[k + 1][0]);
  });
  for (const [r, way] of [
    [rows[0], -1],
    [rows[rows.length - 1], 1],
  ] as const) {
    const n = r.dir.clone().multiplyScalar(way),
      col = blend(c.face, ink(o.colours.shade), 0.3),
      ids = P.map((q) => put(at(r, q), n, col, q, 0));
    for (let i = 1; i < 7; i++)
      /* 不削棱的时候八个点两两重合，只要其中四个 */
      if (b <= 0) {
        if (i === 2 || i === 4) into.tri(ids[0], ids[way > 0 ? i : i + 2], ids[way > 0 ? i + 2 : i]);
      } else if (way > 0) into.tri(ids[0], ids[i], ids[i + 1]);
      else into.tri(ids[0], ids[i + 1], ids[i]);
  }
};
export const vec = (x: number, y: number, z: number) => new T.Vector3(x, y, z);

/** 绕着竖轴转出来的：门把手、塔尖、木桶。profile 是 [半径, 高]，从下到上 */
export const turned = (
  into: Solid,
  profile: XY[],
  around: number,
  p: { stuff: Stuff; ink(t: number, n: T.Vector3): T.Color; m?: T.Matrix4; seed?: number; crisp?: boolean },
) => {
  into.cut();
  const at = (i: number, a: number) =>
      vec(Math.sin(a) * profile[i][0], profile[i][1], Math.cos(a) * profile[i][0]),
    N3 = p.m && new T.Matrix3().getNormalMatrix(p.m);
  for (let i = 0; i + 1 < profile.length; i++) {
    const [r0, y0] = profile[i],
      [r1, y1] = profile[i + 1],
      l = Math.hypot(r1 - r0, y1 - y0) || 1,
      slope = (k: number): XY => {
        /* 圆滑的接头取两段的平均，硬的就按这一段自己的 */
        if (p.crisp) return [(y1 - y0) / l, -(r1 - r0) / l];
        const a = profile[Math.max(0, k - 1)],
          b = profile[Math.min(profile.length - 1, k + 1)],
          d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        return [(b[1] - a[1]) / d, -(b[0] - a[0]) / d];
      },
      row = [i, i + 1].map((k) => {
        const [nr, ny] = slope(k);
        return Array.from({ length: around + 1 }, (_, j) => {
          const a = (j / around) * Math.PI * 2,
            q = at(k, a),
            n = vec(Math.sin(a) * nr, ny, Math.cos(a) * nr).normalize(),
            col = p.ink(k / (profile.length - 1), n);
          if (p.m) {
            q.applyMatrix4(p.m);
            n.applyMatrix3(N3!).normalize();
          }
          return into.put(
            { p: [q.x, q.y, q.z], n: [n.x, n.y, n.z], ink: col, skin: [a * Math.max(r0, r1), profile[k][1]] },
            p.stuff,
            p.seed ?? 3,
          );
        });
      });
    for (let j = 0; j < around; j++) {
      if (profile[i][0] > 1e-5) into.tri(row[0][j], row[0][j + 1], row[1][j + 1]);
      if (profile[i + 1][0] > 1e-5) into.tri(row[0][j], row[1][j + 1], row[1][j]);
    }
  }
};
/** 顺着一圈点往上长的墙：每一圈点数相同，从上往下看逆时针 */
export const loft = (
  into: Solid,
  rings: T.Vector3[][],
  o: {
    stuff: Stuff;
    ink(p: T.Vector3, n: T.Vector3): T.Color;
    open?(p: T.Vector3): number;
    /** 朝里看的，比如井壁 */ inward?: boolean;
    seed?: number;
    /** 顶上封平 */ lid?: boolean;
    /** 不接成一圈 */ gap?: boolean;
  },
) => {
  into.cut();
  const n = rings[0].length,
    J = (j: number) => (o.gap ? Math.min(n - 1, Math.max(0, j)) : (j + n) % n);
  let around = 0;
  const run = rings[0].map((p, j) => (around += j ? p.distanceTo(rings[0][j - 1]) : 0)),
    whole = around + rings[0][n - 1].distanceTo(rings[0][0]),
    ids = rings.map((ring, i) =>
      Array.from({ length: o.gap ? n : n + 1 }, (_, j) => {
        const p = ring[J(j)],
          side = ring[J(j + 1)].clone().sub(ring[J(j - 1)]),
          up = rings[Math.min(rings.length - 1, i + 1)][J(j)].clone().sub(rings[Math.max(0, i - 1)][J(j)]),
          N = side.cross(up).normalize();
        if (o.inward) N.negate();
        return into.put(
          {
            p: [p.x, p.y, p.z],
            n: [N.x, N.y, N.z],
            ink: o.ink(p, N),
            skin: [j < n ? run[j] : whole, p.y],
            open: o.open?.(p),
          },
          o.stuff,
          o.seed ?? 5,
        );
      }),
    );
  for (let i = 0; i + 1 < rings.length; i++)
    for (let j = 0; j + 1 < ids[0].length; j++) {
      const [a, b, c, d] = [ids[i][j], ids[i][j + 1], ids[i + 1][j + 1], ids[i + 1][j]];
      if (o.inward) into.quad(b, a, d, c);
      else into.quad(a, b, c, d);
    }
  if (o.lid) {
    const top = rings[rings.length - 1],
      mid = top.reduce((s, p) => s.add(p), vec(0, 0, 0)).multiplyScalar(1 / n),
      put = (p: T.Vector3) =>
        into.put(
          { p: [p.x, p.y, p.z], n: [0, 1, 0], ink: o.ink(p, UP), skin: [p.x, p.z], open: o.open?.(p) },
          o.stuff,
          o.seed ?? 5,
        ),
      hub = put(mid),
      l = top.map(put);
    for (let j = 0; j < n; j++) into.tri(hub, l[j], l[(j + 1) % n]);
  }
};
/** 圆角方形的一圈：从 +z 那面正中开始，往 +x 走。w、d 是全宽 */
export const corral = (w: number, d: number, r: number, y: number, turns = 3): T.Vector3[] => {
  const X = Math.max(0.01, w / 2),
    Z = Math.max(0.01, d / 2),
    q = Math.min(r, X * 0.9, Z * 0.9),
    out: T.Vector3[] = [],
    corner = (cx: number, cz: number, a: number) => {
      for (let i = 0; i <= turns; i++) {
        const t = a + (i / turns) * (Math.PI / 2);
        out.push(vec(cx + Math.sin(t) * q, y, cz + Math.cos(t) * q));
      }
    };
  const flank = (a: T.Vector3, b: T.Vector3) => {
    /* 直边两头各加一个点，圆角的明暗才不会拖满整面墙 */
    out.push(a.clone().lerp(b, 0.12), a.clone().lerp(b, 0.5), a.clone().lerp(b, 0.88));
  };
  out.push(vec(0, y, Z), vec((X - q) * 0.8, y, Z));
  corner(X - q, Z - q, 0);
  flank(vec(X, y, Z - q), vec(X, y, q - Z));
  corner(X - q, q - Z, Math.PI / 2);
  flank(vec(X - q, y, -Z), vec(q - X, y, -Z));
  corner(q - X, q - Z, Math.PI);
  flank(vec(-X, y, q - Z), vec(-X, y, Z - q));
  corner(q - X, Z - q, Math.PI * 1.5);
  out.push(vec((q - X) * 0.8, y, Z));
  return out;
};
export const hoop = (r: number, y: number, bits: number): T.Vector3[] =>
  Array.from({ length: bits }, (_, i) => {
    const a = (i / bits) * Math.PI * 2;
    return vec(Math.sin(a) * r, y, Math.cos(a) * r);
  });
