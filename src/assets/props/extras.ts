import * as T from "three";
import { blend, dice, ink, place, smooth, Solid, type Lump, type V3 } from "../../engine/kit/clay";
import { leaf, OUTLINES } from "../../engine/kit/leaves";
import { limb } from "../../engine/kit/limb";
import type { Detail } from "../../engine/things/types";
import { blossom, FRESH } from "./greens";
import { moss } from "./parts";
import { round } from "./round";

/* 点缀：一圈花环、落叶、坐垫、台面上的青苔。各样东西的“旧一点、有人用过”都从这里拿 */

const vec = (x: number, y: number, z: number) => new T.Vector3(x, y, z);

/** 一圈花环，挂在 m 的 xy 面上，正面朝 +z。R 是圈的半径 */
export const garland = (
  l: Lump,
  m: T.Matrix4,
  o: { R: number; bloom: string; seed: number; detail: Detail; leaf?: number; blooms?: number },
) => {
  const r = dice(o.seed),
    n = [18, 14, 9][o.detail],
    size = o.leaf ?? o.R * 0.62,
    [deep, main, light] = [ink(FRESH.deep), ink(FRESH.main), ink(FRESH.light)];
  limb(
    {
      path: Array.from({ length: 9 }, (_, i) => {
        const a = (i / 8) * 6.2832;
        return vec(Math.cos(a) * o.R, Math.sin(a) * o.R, 0).applyMatrix4(m);
      }),
      radius: () => o.R * 0.07,
      around: o.detail === 2 ? 3 : 4,
      rows: [16, 12, 8][o.detail],
      colours: { base: "#94765a", light: "#b3936f", shade: "#6d5848" },
    },
    l.solid,
  );
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.2832 + r.of(-0.08, 0.08),
      side = i % 2 ? 1 : -1,
      at = vec(Math.cos(a) * o.R, Math.sin(a) * o.R, o.R * 0.05),
      hub = at.clone().applyMatrix4(m),
      lit = 0.35 + 0.35 * Math.sin(a) + r.of(0, 0.3),
      body = lit < 0.5 ? blend(deep, main, lit * 2) : blend(main, light, lit * 2 - 1),
      puff = vec(Math.cos(a) * 0.4, Math.sin(a) * 0.4 + 0.3, 1).transformDirection(m);
    /* 叶子顺着圈往一个方向倒，一片朝里一片朝外 */
    leaf(
      l.leafy,
      {
        outline: OUTLINES.oval,
        length: 1,
        half: 0.3,
        rise: 0.05,
        curl: 0.1,
        sweep: 0,
        rows: [4, 3, 2][o.detail],
      },
      { root: blend(body, deep, 0.5), tip: blend(body, light, 0.35) },
      m
        .clone()
        .multiply(place([at.x, at.y, at.z]))
        .multiply(new T.Matrix4().makeRotationZ(a + Math.PI / 2 - side * r.of(0.45, 0.75)))
        .multiply(new T.Matrix4().makeRotationX(Math.PI / 2))
        .multiply(place([0, 0, 0], 0, size * r.of(0.85, 1.1), 0, r.of(0.1, 0.4))),
      { hub, puff, own: 0.35, sway: 0.15, luck: r() },
    );
  }
  const many = o.blooms ?? 5;
  for (let i = 0; i < many; i++) {
    /* 花聚在下半圈，不匀着排 */
    const a = -Math.PI / 2 + (i - (many - 1) / 2) * (many > 5 ? 0.85 : 0.62) + r.of(-0.1, 0.1),
      p = vec(Math.cos(a) * o.R, Math.sin(a) * o.R, o.R * 0.22).applyMatrix4(m);
    blossom(
      {
        at: p,
        dir: vec(Math.cos(a) * 0.25, Math.sin(a) * 0.25 + 0.2, 1).transformDirection(m),
        size: o.R * (i === (many - 1) / 2 ? 0.42 : 0.33),
        colour: i % 2 ? "#fff1e0" : o.bloom,
        seed: o.seed * 3 + i,
        detail: o.detail === 0 ? 1 : o.detail,
      },
      l,
    );
  }
};

export const FALLEN = ["#e3ac52", "#d68650", "#c9c26a"];
/** 一片落叶，躺在原点，背微微拱着 */
export const fallen = (l: Lump, m: T.Matrix4, size: number, seed: number, detail: Detail) => {
  const c = ink(FALLEN[seed % 3]),
    hub = vec(0, 0, 0).applyMatrix4(m);
  leaf(
    l.leafy,
    {
      outline: OUTLINES.heart,
      length: 1,
      half: 0.36,
      rise: -0.05,
      curl: 0.13,
      sweep: 0.12,
      rows: [5, 4, 2][detail],
      cup: 0.35,
    },
    { root: blend(c, ink("#a4593f"), 0.45), tip: blend(c, ink("#fbe2a0"), 0.25) },
    m.clone().multiply(place([-size / 2, 0.004, 0], 0, size)),
    { hub, puff: vec(0, 1, 0), own: 0.5, sway: 0.05 },
  );
};

/**
 * 软垫、枕头：中间鼓、四边收薄。躺在 xz 面上，底在 y=0。
 * stripe 是条纹的第二种颜色，bands 是几条
 */
export const cushion = (
  into: Solid,
  m: T.Matrix4,
  o: {
    w: number;
    d: number;
    h: number;
    colour: string;
    stripe?: string;
    bands?: number;
    detail: Detail;
    seed?: number;
  },
) => {
  const base = ink(o.colour),
    other = ink(o.stripe ?? o.colour),
    bands = o.detail === 2 ? 4 : (o.bands ?? 7),
    cols = [bands, bands, 4][o.detail],
    rows = [8, 5, 3][o.detail],
    N3 = new T.Matrix3().getNormalMatrix(m),
    at = (u: number, v: number, s: number) => {
      /* 四角尖一点，边往里收一点，像塞满了棉花 */
      const k = (1 - Math.abs(u) ** 3) ** 0.5 * (1 - Math.abs(v) ** 3) ** 0.5,
        [x, z] = [u * (1 - 0.07 * (1 - v * v)), v * (1 - 0.07 * (1 - u * u))];
      return vec((x * o.w) / 2, o.h * (0.5 + 0.5 * s * k), (z * o.d) / 2);
    },
    /* 边上的点密一点，鼓起来的弧才圆 */
    ease = (t: number) => Math.sin(((t * 2 - 1) * Math.PI) / 2);
  for (const s of [1, -1])
    for (let c = 0; c < cols; c++) {
      const own = c % 2 ? other : base,
        light = blend(own, ink("#fffaf0"), 0.35),
        deep = blend(own, ink("#7a4e62"), 0.35),
        ids = [0, 1].map((e) =>
          Array.from({ length: rows + 1 }, (_, i) => {
            const u = ((c + e) / cols) * 2 - 1,
              v = ease(i / rows),
              p = at(u, v, s),
              q = 0.03,
              n = at(Math.min(1, u + q), v, s)
                .sub(at(Math.max(-1, u - q), v, s))
                .cross(at(u, Math.max(-1, v - q), s).sub(at(u, Math.min(1, v + q), s)))
                .normalize();
            if (n.y * s < 0) n.negate();
            const N = n.clone().applyMatrix3(N3).normalize(),
              P = p.applyMatrix4(m);
            return into.put(
              {
                p: [P.x, P.y, P.z],
                n: [N.x, N.y, N.z],
                ink: blend(
                  blend(own, light, smooth(0.5, 1, N.y) * 0.7),
                  deep,
                  smooth(0.35, -0.6, N.y) * 0.55,
                ),
                skin: [u * o.w, v * o.d],
              },
              "plaster",
              (o.seed ?? 3) + c,
            );
          }),
        );
      for (let i = 0; i < rows; i++)
        if (s > 0) into.quad(ids[0][i], ids[0][i + 1], ids[1][i + 1], ids[1][i]);
        else into.quad(ids[0][i], ids[1][i], ids[1][i + 1], ids[0][i + 1]);
    }
};

/** 一块平台面，往前沿走过了头就顺着垂下去：苔从台面搭到边上，不会悬在外面 */
export const ledge =
  (at: V3, front: number) =>
  (u: number, v: number): { p: T.Vector3; n: T.Vector3 } => {
    const over = at[2] + v - front,
      k = smooth(-0.012, 0.012, over);
    return {
      p: vec(at[0] + u, at[1] - Math.max(0, over), Math.min(front, at[2] + v)),
      n: vec(0, 1 - k, k + 0.0001).normalize(),
    };
  };
/** 台面、木板边上的一片青苔，外加旁边一两小点 */
export const mossy = (
  into: Solid,
  o: { at: V3; front: number; size: [number, number]; seed: number; detail: Detail },
) => {
  const r = dice(o.seed),
    on = ledge(o.at, o.front),
    far = o.detail === 2,
    ink2 = { light: "#c3da80", deep: "#8fb762" };
  moss(
    {
      on,
      size: o.size,
      thick: far ? 0.009 : 0.007,
      seed: o.seed,
      ...ink2,
      around: [17, 11, 7][o.detail],
      soft: 0.8,
      tooth: 0.016,
    },
    into,
  );
  if (far) return;
  for (let k = 0; k < 2; k++) {
    const u = (k ? 1 : -1) * o.size[0] * r.of(1.15, 1.45),
      v = r.of(-0.4, 0.5) * o.size[1],
      s = r.of(0.012, 0.02);
    moss(
      {
        on: (a, b) => on(u + a, v + b),
        size: [s * 1.3, s],
        thick: 0.005,
        seed: o.seed + k + 3,
        ...ink2,
        around: 6,
        soft: 0.8,
      },
      into,
    );
  }
};

/**
 * 搭在椅子上、箱沿上的一条毯子：沿着 path 走，across 是横过来的方向，几道彩条顺着长的方向排开。
 * 两个面、两道边都是真的
 */
export const runner = (
  into: Solid,
  path: T.Vector3[],
  across: T.Vector3,
  o: { wide: number; colour: string; stripe: string; detail: Detail; thick?: number },
) => {
  /* 远处不分条，两种颜色按宽窄混成一种，换级时才不跳 */
  const far = o.detail === 2,
    base = far ? blend(ink(o.colour), ink(o.stripe), 0.28) : ink(o.colour),
    other = ink(o.stripe),
    thick = o.thick ?? 0.009,
    side = across.clone().normalize(),
    /* 横着分几条：宽窄不一样才像织出来的 */
    cuts = o.detail === 2 ? [-1, 1] : [-1, -0.72, -0.56, -0.12, 0.12, 0.56, 0.72, 1],
    n = path.length,
    norm = path.map((_, i) => {
      const d = path[Math.min(n - 1, i + 1)].clone().sub(path[Math.max(0, i - 1)]);
      return new T.Vector3().crossVectors(side, d).normalize();
    }),
    put = (i: number, x: number, up: number, N: T.Vector3, c: T.Color, edge = 0) => {
      const p = path[i]
        .clone()
        .addScaledVector(side, (x * o.wide) / 2)
        .addScaledVector(norm[i], up);
      return into.put(
        { p: [p.x, p.y, p.z], n: [N.x, N.y, N.z], ink: c, skin: [x, i * 0.03], edge },
        "plaster",
        7,
      );
    };
  for (let i = 0; i + 1 < n; i++) {
    for (let k = 0; k + 1 < cuts.length; k++) {
      const own = k % 2 ? other : base,
        lit = (N: T.Vector3) => blend(own, ink("#fffaf0"), smooth(0.2, 1, N.y) * 0.25),
        a = put(i, cuts[k], thick, norm[i], lit(norm[i])),
        b = put(i, cuts[k + 1], thick, norm[i], lit(norm[i])),
        c = put(i + 1, cuts[k + 1], thick, norm[i + 1], lit(norm[i + 1])),
        d = put(i + 1, cuts[k], thick, norm[i + 1], lit(norm[i + 1]));
      into.quad(a, b, c, d);
    }
    for (const s of [1, -1]) {
      const N = side.clone().multiplyScalar(s),
        pale = blend(base, ink("#fff6e8"), 0.3),
        q = [
          put(i, s, thick, N, pale, 1),
          put(i, s, -0.002, N, pale, 1),
          put(i + 1, s, -0.002, N, pale, 1),
          put(i + 1, s, thick, N, pale, 1),
        ];
      if (s < 0) q.reverse();
      into.quad(q[0], q[1], q[2], q[3]);
    }
  }
  /* 两头收口 */
  for (const [i, s] of [
    [0, -1],
    [n - 1, 1],
  ]) {
    const N = path[Math.min(n - 1, i + (s > 0 ? 0 : 1))]
        .clone()
        .sub(path[Math.max(0, i - (s > 0 ? 1 : 0))])
        .normalize()
        .multiplyScalar(s),
      c = blend(base, ink("#fff6e8"), 0.3),
      q = [
        put(i, -1, thick, N, c, 1),
        put(i, 1, thick, N, c, 1),
        put(i, 1, -0.002, N, c, 1),
        put(i, -1, -0.002, N, c, 1),
      ];
    if (s > 0) q.reverse();
    into.quad(q[0], q[1], q[2], q[3]);
  }
};

/** 一朵小蘑菇，站在 m 的原点。树桩上、圆木上、墙角里零星长几朵 */
export const toadstool = (
  into: Solid,
  m: T.Matrix4,
  o: { tall: number; colour: string; seed: number; detail: Detail; spots?: boolean },
) => {
  const { tall: H, detail: d } = o,
    r = dice(o.seed),
    R = H * r.of(0.4, 0.5),
    c = ink(o.colour),
    light = blend(c, ink("#ffe0b8"), 0.45),
    deep = blend(c, ink("#7a4260"), 0.3),
    stem = ink("#f7e2bf"),
    shade = blend(stem, ink("#b98f74"), 0.5),
    one = new Solid();
  round(
    {
      line: (t) => [H * (0.13 + 0.06 * (1 - t) ** 3), H * (-0.1 + 0.75 * t)],
      around: [8, 6, 4][d],
      rows: d ? 1 : 2,
      ink: (_, p) => blend(stem, shade, smooth(H * 0.3, H * 0.62, p.y) * 0.7),
      seed: 2,
    },
    one,
  );
  round(
    {
      line: (t) => {
        /* 从伞底正中往外走到伞沿，再兜上去 */
        if (t < 0.25) return [R * 0.96 * (t / 0.25), H * 0.6 - H * 0.03 * (t / 0.25)];
        const a = ((t - 0.25) / 0.75) * 1.5708;
        return [t >= 1 ? 0 : R * Math.cos(a) ** 0.8, H * (0.58 + 0.42 * Math.sin(a))];
      },
      around: [12, 9, 6][d],
      rows: [8, 6, 4][d],
      ink: (n, _p, t) =>
        t < 0.2
          ? shade
          : blend(blend(c, light, smooth(0.3, 1, n.y) * 0.9), deep, smooth(0.42, 0.26, t) * 0.5),
      open: (_p, t) => (t < 0.2 ? 0.6 : 1),
      seed: 3,
    },
    one,
  );
  if (o.spots && !d)
    for (let k = 0; k < 5; k++) {
      const a = k * 2.4 + r(),
        e = k ? 0.62 : 1.35,
        n = vec(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)),
        p = vec(n.x * R * 1.06, H * (0.585 + 0.425 * n.y), n.z * R * 1.06),
        q = new T.Quaternion().setFromUnitVectors(vec(0, 1, 0), vec(n.x, n.y * 1.3, n.z).normalize()),
        ids = Array.from({ length: 7 }, (_, j) => {
          const b = (j / 7) * 6.2832,
            w = R * (k ? 0.16 : 0.2),
            e2 = vec(Math.cos(b) * w, 0, -Math.sin(b) * w)
              .applyQuaternion(q)
              .add(p);
          return one.put(
            { p: [e2.x, e2.y, e2.z], n: [n.x, n.y, n.z], ink: ink("#fff3dc"), skin: [0, 0] },
            "plaster",
          );
        });
      for (let j = 1; j < 6; j++) one.tri(ids[0], ids[j], ids[j + 1]);
    }
  into.add(one, m);
};
/** 一小簇蘑菇，两三朵挤着，坐在 m 的原点上 */
export const toadstools = (
  into: Solid,
  m: T.Matrix4,
  o: { tall: number; colour: string; count?: number; seed: number; detail: Detail; spots?: boolean },
) => {
  const r = dice(o.seed + 3);
  for (let k = 0; k < (o.count ?? 3); k++) {
    const a = k * 2.2 + r() * 0.6,
      far = k ? o.tall * r.of(0.5, 0.75) : 0;
    toadstool(
      into,
      m
        .clone()
        .multiply(
          place(
            [Math.cos(a) * far, -0.002, Math.sin(a) * far],
            r() * 6,
            1,
            Math.sin(a) * (k ? 0.16 : 0),
            -Math.cos(a) * (k ? 0.16 : 0),
          ),
        ),
      { ...o, tall: o.tall * (k ? r.of(0.5, 0.72) : 1), seed: o.seed + k },
    );
  }
};
/** 一把斧头：刃朝 -y，柄往 +y、+x 斜出去。砍在木头上的那一点在原点 */
export const axe = (into: Solid, m: T.Matrix4, k: number, detail: Detail, seed = 1) => {
  const one = new Solid(),
    iron = ink("#a3a09c"),
    bright = ink("#dedad0"),
    dark = ink("#7d7a7c"),
    put = (p: T.Vector3, n: T.Vector3, c: T.Color, edge = 0) =>
      one.put({ p: [p.x, p.y, p.z], n: [n.x, n.y, n.z], ink: c, skin: [p.x, p.y], edge }, "plaster", 5),
    /* 斧头侧面的轮廓：上头窄，刃口宽宽地撇开。x 是前后，y 是上下 */
    side: [number, number, number][] = [
      [-0.045, -0.02, 0],
      [0.05, -0.02, 0],
      [0.034, 0.045, 0.011],
      [0.03, 0.085, 0.016],
      [-0.03, 0.085, 0.016],
      [-0.026, 0.045, 0.011],
    ];
  for (const s of [1, -1]) {
    const ids = side.map(([x, y, z]) => vec(x, y, z * s)),
      n = vec(0, -0.12, s).normalize(),
      q = (l: number[], c: T.Color) => {
        const e = l.map((j) => put(ids[j], n, c));
        if (s < 0) e.reverse();
        one.quad(e[0], e[1], e[2], e[3]);
      };
    q([0, 1, 2, 5], bright);
    q([5, 2, 3, 4], iron);
  }
  /* 前后和背上的窄面 */
  for (const [a, b, n] of [
    [1, 2, vec(1, 0, 0)],
    [2, 3, vec(1, 0, 0)],
    [3, 4, vec(0, 1, 0)],
    [4, 5, vec(-1, 0, 0)],
    [5, 0, vec(-1, 0, 0)],
  ] as [number, number, T.Vector3][]) {
    const P = (j: number, s: number) => vec(side[j][0], side[j][1], side[j][2] * s),
      e = [P(a, 1), P(a, -1), P(b, -1), P(b, 1)].map((p) => put(p, n, dark));
    one.quad(e[0], e[1], e[2], e[3]);
  }
  /* 柄：从斧眼里穿过去，往后伸，尾巴上翘一点 */
  limb(
    {
      path: [vec(-0.05, 0.066, 0), vec(0.04, 0.068, 0), vec(0.2, 0.082, 0), vec(0.32, 0.075, 0)],
      radius: (t) => 0.0115 + 0.004 * smooth(0.75, 1, t),
      around: detail === 2 ? 4 : 6,
      rows: detail ? 3 : 7,
      colours: { base: "#c89a6c", light: "#e6c090", shade: "#96704f" },
      cap: true,
      seed,
    },
    one,
  );
  into.add(one, m.clone().multiply(place([0, 0, 0], 0, k)));
};
