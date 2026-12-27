import * as T from "three";
import { blend, dice, ink, smooth, type Leafy, type Lump, type Solid, type V3 } from "../../engine/kit/clay";
import { leaf, OUTLINES, type LeafInk } from "../../engine/kit/leaves";
import { limb, type WoodInk } from "../../engine/kit/limb";
import type { Detail } from "../../engine/things/types";
import { round } from "../props/round";
import { herbInk } from "../stones/herbs";
import { vec } from "./common";

/* 地里长的：南瓜、卷心菜、胡萝卜、番茄，还有它们的叶子。菜地和南瓜堆都从这里拿 */

/** 瓜藤和瓜蒂：绿里带褐 */
export const VINE_STEM: WoodInk = { base: "#7fa354", light: "#a9c670", shade: "#5a7f50" };
const STALK: WoodInk = { base: "#a5825a", light: "#c7a878", shade: "#7b6350" };

/** 一只南瓜：一瓣一瓣鼓着，顶上凹下去，蹲一截歪歪的蒂。坐在 at 上 */
export const pumpkin = (
  into: Solid,
  o: {
    at: V3;
    r: number;
    /** 高是宽的几成 */ squash: number;
    ribs: number;
    colour: string;
    seed: number;
    detail: Detail;
    /** 往哪边歪一点 */ tip?: number;
    /** 小的、成排种的，省一点面 */ small?: boolean;
  },
) => {
  const r = dice(o.seed),
    { detail } = o,
    ribs = detail === 2 ? Math.min(7, o.ribs) : o.ribs,
    /* 一瓣横着分几段：近处中间有个平面，两边是肩 */
    cut = [o.small ? [0, 0.28, 0.72] : [0, 0.16, 0.5, 0.84], [0, 0.5], [0, 0.5]][detail],
    rows = [o.small ? 7 : 9, 6, 4][detail],
    base = ink(o.colour),
    light = blend(base, ink("#ffd98e"), 0.42),
    deep = blend(base, ink("#a2513f"), 0.42),
    H = o.r * o.squash,
    q = new T.Quaternion().setFromEuler(
      new T.Euler(r.of(-0.12, 0.12), r() * 6.28, o.tip ?? r.of(-0.12, 0.12)),
    ),
    luck = Array.from({ length: ribs }, () => r.of(0.93, 1.07)),
    size = Array.from({ length: ribs }, () => r.of(0.95, 1.05)),
    at = (rib: number, u: number, phi: number) => {
      const a = ((rib + u) / ribs) * Math.PI * 2,
        k = Math.sin(Math.PI * u) ** 0.6,
        flat = Math.sin(phi),
        /* 瓣和瓣之间收进去，越靠近两头收得越紧 */
        far = o.r * flat ** 0.84 * (0.87 + 0.13 * k * (u ? size[rib % ribs] : 1)),
        y =
          H * Math.cos(phi) * (0.94 + 0.06 * k) -
          o.r * 0.34 * Math.exp(-((flat / 0.42) ** 2)) * Math.sign(Math.cos(phi)) * (phi < 1.5 ? 1 : 0.5);
      return vec(Math.sin(a) * far, y, Math.cos(a) * far);
    },
    lift = H * 0.93,
    put = (rib: number, u: number, i: number) => {
      const phi = 0.12 + ((Math.PI - 0.24) * i) / rows,
        p = at(rib, u, phi),
        e = 0.03,
        n = at(rib, Math.min(1, u + e), phi)
          .sub(at(rib, Math.max(0, u - e), phi))
          .cross(at(rib, u, phi - e).sub(at(rib, u, phi + e)));
      if (!u || u === 1) n.set(p.x, p.y * 0.8, p.z);
      n.normalize();
      const groove = 1 - Math.sin(Math.PI * u) ** 0.6,
        up = smooth(-0.1, 0.95, n.y),
        col = blend(
          blend(base, light, up * 0.75 + (u === 0.5 ? 0.08 : 0)),
          deep,
          groove * 0.55 + smooth(0, -0.9, n.y) * 0.5,
        );
      col.multiplyScalar(u && u < 1 ? luck[rib] : 1);
      p.applyQuaternion(q);
      n.applyQuaternion(q);
      return into.put(
        {
          p: [o.at[0] + p.x, o.at[1] + lift + p.y, o.at[2] + p.z],
          n: [n.x, n.y, n.z],
          ink: col,
          skin: [u * o.r * 0.6 + rib, phi * o.r],
          open: (1 - 0.28 * groove) * (0.62 + 0.38 * smooth(-H, -H * 0.45, p.y)),
        },
        "plaster",
        o.seed + rib,
      );
    };
  for (let k = 0; k < ribs; k++) {
    const ids = [...cut, 1].map((u) => Array.from({ length: rows + 1 }, (_, i) => put(k, u, i)));
    for (let c = 0; c + 1 < ids.length; c++)
      for (let i = 0; i < rows; i++) into.quad(ids[c][i], ids[c][i + 1], ids[c + 1][i + 1], ids[c + 1][i]);
  }
  /* 蒂：底下张开几个角，往上收，头上锯平 */
  const turn = r() * 6.28,
    tall = o.r * r.of(0.5, 0.66),
    foot = lift + H * 0.94 - o.r * 0.34 - 0.004,
    path = [
      vec(0, foot, 0),
      vec(0, foot + tall * 0.5, 0),
      vec(Math.sin(turn) * tall * 0.36, foot + tall, Math.cos(turn) * tall * 0.36),
    ].map((p) =>
      p
        .sub(vec(0, lift, 0))
        .applyQuaternion(q)
        .add(vec(o.at[0], o.at[1] + lift, o.at[2])),
    );
  limb(
    {
      path,
      radius: (t) => o.r * (0.115 + 0.11 * Math.exp(-t * 7)),
      around: [o.small ? 6 : 8, 5, 4][detail],
      rows: [o.small ? 3 : 5, 3, 1][detail],
      lobe: (a, t) => 1 + 0.16 * Math.cos(a * 4) * (1 - t * 0.6),
      cap: true,
      colours: STALK,
      seed: o.seed,
    },
    into,
  );
};

/** 掌形叶的半边：角度（弧度，0 是叶尖）和多远。五个圆角，中间收进去 */
const PALM: [number, number][][] = [
  [
    [0.2, 0.84],
    [0.42, 0.68],
    [0.62, 0.8],
    [0.86, 0.9],
    [1.16, 0.74],
    [1.38, 0.66],
    [1.66, 0.78],
    [2.0, 0.72],
    [2.42, 0.5],
    [2.8, 0.24],
  ],
  [
    [0.44, 0.7],
    [0.84, 0.9],
    [1.34, 0.66],
    [1.8, 0.78],
    [2.5, 0.44],
  ],
  [
    [0.84, 0.86],
    [1.8, 0.74],
  ],
];
/** 一片掌形的大叶子：瓜叶、葡萄叶。叶柄接在 at，往 tip 伸，正面朝 face */
export const palm = (
  into: Leafy,
  o: {
    at: T.Vector3;
    tip: T.Vector3;
    face: T.Vector3;
    size: number;
    ink: LeafInk;
    /** 受多少光 */ lit: number;
    puff: T.Vector3;
    hub?: T.Vector3;
    sway: number;
    luck: number;
    detail: Detail;
    droop?: number;
  },
) => {
  const X = o.tip.clone().normalize(),
    Y = o.face.clone().addScaledVector(X, -o.face.dot(X)).normalize(),
    Z = new T.Vector3().crossVectors(X, Y),
    droop = o.droop ?? 0.3,
    [deep, main, light] = [ink(o.ink.deep), ink(o.ink.main), ink(o.ink.light)],
    body = o.lit < 0.5 ? blend(deep, main, o.lit * 2) : blend(main, light, o.lit * 2 - 1),
    root = blend(body, deep, 0.4),
    end = blend(body, light, 0.3 + 0.25 * o.lit),
    vein = blend(end, ink("#eef3b4"), 0.3),
    hub = o.hub ?? o.at,
    H: V3 = [hub.x, hub.y, hub.z],
    half = PALM[o.detail],
    /* 叶心往前挪一点，叶柄在缺口里 */
    put = (a: number, far: number, side: number, on: boolean) => {
      const x = (Math.cos(a) * far + 0.22) * 0.82,
        z = Math.sin(a) * far * side * 0.82,
        /* 几条主脉是凸起的折，叶边往下垂 */
        y = -droop * far * far * 0.62 + (on ? 0.045 : -0.035) * far + 0.04,
        p = o.at
          .clone()
          .addScaledVector(X, x * o.size)
          .addScaledVector(Y, y * o.size)
          .addScaledVector(Z, z * o.size),
        n = Y.clone()
          .addScaledVector(X, droop * Math.cos(a) * far * 1.1)
          .addScaledVector(Z, droop * Math.sin(a) * far * side * 1.1)
          .normalize()
          .lerp(o.puff, 0.45)
          .normalize(),
        c = blend(root, end, smooth(0.05, 0.75, far));
      if (on) c.lerp(vein, 0.45 * (1 - far * 0.6));
      c.multiplyScalar(side > 0 ? 1.03 : 0.965);
      return into.put({ p: [p.x, p.y, p.z], n: [n.x, n.y, n.z], ink: c }, H, o.sway, far, o.luck);
    };
  for (const side of [1, -1]) {
    const heart = put(0, 0, side, true),
      rim = [
        put(0, 1.02, side, true),
        ...half.map(([a, far]) => put(a, far, side, far > 0.77)),
        put(Math.PI, 0.02, side, false),
      ];
    for (let i = 0; i + 1 < rim.length; i++)
      if (side > 0) into.tri(heart, rim[i + 1], rim[i]);
      else into.tri(heart, rim[i], rim[i + 1]);
  }
};
/** 一根打卷的须 */
export const tendril = (into: Solid, at: T.Vector3, yaw: number, size: number, detail: Detail, seed = 1) => {
  const turns = 1.6,
    path = Array.from({ length: detail ? 7 : 11 }, (_, i, l = detail ? 6 : 10) => {
      const t = i / l,
        a = t * turns * Math.PI * 2 - 1.4,
        k = size * 0.34 * (1 - t * 0.62) * smooth(0, 0.3, t),
        x = size * smooth(0, 0.55, t) * 0.8 + Math.cos(a) * k,
        y = size * (0.55 * Math.sin(Math.min(1, t * 1.6) * 1.57) + 0.1) + Math.sin(a) * k - size * 0.1;
      return at.clone().add(vec(Math.cos(yaw) * x, y, -Math.sin(yaw) * x + size * 0.12 * t));
    });
  limb(
    {
      path,
      radius: (t) => size * 0.05 * (1 - t * 0.6),
      around: 3,
      rows: [14, 9, 6][detail],
      colours: VINE_STEM,
      stuff: "plaster",
      seed,
    },
    into,
  );
};

/** 包着球长的一片菜叶：从根上兜出去，叶边打褶 */
const wrap = (
  into: Leafy,
  o: {
    at: V3;
    yaw: number;
    /** 走到半高、走到叶尖时，离轴多远、多高 */ mid: [number, number];
    end: [number, number];
    half: number;
    tone: { root: T.Color; tip: T.Color; vein: T.Color };
    frill: number;
    luck: number;
    detail: Detail;
  },
) => {
  const rows = [4, 3, 2][o.detail],
    cols = o.detail === 2 ? [-1, 0, 1] : [-1, -0.42, 0.42, 1],
    ids: number[][] = [];
  for (let i = 0; i <= rows; i++) {
    const t = 0.06 + (0.94 * i) / rows,
      far = 2 * (1 - t) * t * o.mid[0] + t * t * o.end[0] + (1 - t) ** 2 * 0.012,
      y = 2 * (1 - t) * t * o.mid[1] + t * t * o.end[1],
      w =
        o.half *
        (t < 0.6 ? 0.42 + 0.58 * smooth(0, 0.6, t) : Math.sqrt(Math.max(0.2, 1 - ((t - 0.6) / 0.44) ** 2)));
    ids.push(
      cols.map((k) => {
        const edge = Math.abs(k) * smooth(0.1, 0.7, t) + smooth(0.8, 1, t) * 0.6,
          wave = o.frill * edge * Math.sin(k * 5.2 + t * 7 + o.luck * 9),
          /* 叶子横着也兜着球弯 */
          a = o.yaw + (k * w) / Math.max(far, w * 0.95),
          R = far + wave * 0.6,
          p = vec(Math.sin(a) * R, y + wave * 0.5 - Math.abs(k) * w * 0.1, Math.cos(a) * R),
          n = vec(Math.sin(a), 0.75, Math.cos(a)).normalize(),
          c = blend(o.tone.root, o.tone.tip, smooth(0.1, 1, Math.max(t, Math.abs(k) * 0.9)));
        if (Math.abs(k) < 0.5) c.lerp(o.tone.vein, 0.32 * (1 - t * 0.6));
        return into.put(
          { p: [o.at[0] + p.x, o.at[1] + p.y, o.at[2] + p.z], n: [n.x, n.y, n.z], ink: c },
          [o.at[0], o.at[1], o.at[2]],
          0.12,
          t,
          o.luck,
        );
      }),
    );
  }
  for (let i = 0; i < rows; i++)
    for (let k = 0; k + 1 < cols.length; k++) {
      into.tri(ids[i][k], ids[i][k + 1], ids[i + 1][k]);
      into.tri(ids[i][k + 1], ids[i + 1][k + 1], ids[i + 1][k]);
    }
};
/** 一棵卷心菜：中间抱成球，外面几片张开。r 是整棵的半径 */
export const cabbage = (l: Lump, o: { at: V3; r: number; ink: LeafInk; seed: number; detail: Detail }) => {
  const r = dice(o.seed),
    [deep, main, light] = [ink(o.ink.deep), ink(o.ink.main), ink(o.ink.light)],
    pale = blend(light, ink("#f2f6c4"), 0.4),
    ball = o.r * 0.58,
    turn = r() * 6.28,
    layer = (
      n: number,
      from: number,
      k: { mid: [number, number]; end: [number, number]; half: number },
      lit: number,
      frill: number,
    ) => {
      for (let i = 0; i < n; i++) {
        const luck = r(),
          s = r.of(0.92, 1.08),
          body = lit < 0.5 ? blend(deep, main, lit * 2) : blend(main, light, lit * 2 - 1);
        wrap(l.leafy, {
          at: o.at,
          yaw: turn + from + ((i + r.of(-0.1, 0.1)) / n) * Math.PI * 2,
          mid: [k.mid[0] * o.r * s, k.mid[1] * o.r],
          end: [k.end[0] * o.r * s, k.end[1] * o.r * r.of(0.9, 1.1)],
          half: k.half * o.r,
          tone: { root: blend(body, deep, 0.3), tip: blend(body, light, 0.4), vein: pale },
          frill: frill * o.r,
          luck,
          detail: o.detail,
        });
      }
    };
  /* 芯子：一颗淡绿的球，几片叶子一层压一层抱着它 */
  const g = new T.IcosahedronGeometry(1, o.detail === 2 ? 0 : 1),
    pos = g.attributes.position,
    ids: number[] = [];
  for (let i = 0; i < pos.count; i++) {
    const n = vec(pos.getX(i), pos.getY(i), pos.getZ(i)).normalize();
    ids.push(
      l.leafy.put(
        {
          p: [o.at[0] + n.x * ball, o.at[1] + o.r * 0.62 + n.y * ball * 0.9, o.at[2] + n.z * ball],
          n: [n.x, n.y, n.z],
          ink: blend(blend(main, pale, 0.55 + 0.45 * n.y), deep, smooth(0.1, -0.7, n.y) * 0.6),
        },
        o.at,
        0.05,
        0,
        0,
      ),
    );
  }
  for (let i = 0; i < ids.length; i += 3) l.leafy.tri(ids[i], ids[i + 1], ids[i + 2]);
  g.dispose();
  layer(o.detail === 2 ? 5 : 6, 0, { mid: [1.0, 0.0], end: [1.12, 0.42], half: 0.56 }, 0.36, 0.07);
  if (o.detail < 2) layer(4, 0.5, { mid: [0.98, 0.12], end: [0.86, 0.78], half: 0.6 }, 0.58, 0.05);
  layer(o.detail === 2 ? 3 : 4, 0.2, { mid: [0.94, 0.3], end: [0.56, 1.04], half: 0.52 }, 0.82, 0.02);
};

/** 一根胡萝卜：埋在土里，只露一点橙色的圆肩膀，上面一把缨子。at 是土面 */
export const carrot = (
  l: Lump,
  o: { at: V3; r: number; colour: string; ink: LeafInk; seed: number; detail: Detail },
) => {
  const r = dice(o.seed),
    base = ink(o.colour),
    light = blend(base, ink("#ffd38c"), 0.45),
    deep = blend(base, ink("#b3573a"), 0.45),
    /* 露出土面多高 */
    up = o.r * r.of(0.5, 0.64);
  round(
    {
      line: (t) => {
        const a = (t - 0.34) * (Math.PI / 2 / 0.66),
          q = Math.max(0, Math.cos(a));
        return [
          t >= 1 ? 0 : o.r * q ** 0.8,
          /* 顶心凹一点，缨子从那里长出来 */
          up * Math.sin(a) - o.r * 0.16 * Math.exp(-((q / 0.4) ** 2)) * (a > 0 ? 1 : 0),
        ];
      },
      around: [10, 8, 6][o.detail],
      rows: [5, 4, 3][o.detail],
      fat: (a) => 1 + 0.03 * Math.sin(a * 3 + o.seed),
      bend: (p) => p.add(vec(...o.at)),
      ink: (n, _, t) =>
        blend(
          blend(base, light, smooth(0.35, 1, n.y) * 0.6),
          deep,
          smooth(0.42, 0.25, t) * 0.55 + smooth(0.86, 1, t) * 0.5,
        ),
      open: (_, t) => 0.6 + 0.4 * smooth(0.3, 0.55, t),
      seed: o.seed % 97,
    },
    l.solid,
  );
  const top = vec(o.at[0], o.at[1] + up * 0.8, o.at[2]),
    [d, m, li] = [ink(o.ink.deep), ink(o.ink.main), ink(o.ink.light)],
    n = [8, 6, 5][o.detail],
    turn = r() * 6.28;
  for (let i = 0; i < n; i++) {
    /* 中间几片立着，外面的往外弯 */
    const mid = i < 3,
      yaw = turn + (i / n) * 6.28 * (mid ? 2.4 : 1) + r.of(-0.2, 0.2),
      size = o.r * (mid ? r.of(3.3, 4) : r.of(2.6, 3.3)),
      lit = mid ? 0.8 : r.of(0.4, 0.7),
      body = lit < 0.5 ? blend(d, m, lit * 2) : blend(m, li, lit * 2 - 1);
    leaf(
      l.leafy,
      {
        outline: OUTLINES.oval,
        length: 1,
        half: 0.19,
        rise: mid ? -0.08 : -0.26,
        curl: 0.08,
        sweep: r.of(-0.08, 0.08),
        rows: [3, 3, 2][o.detail],
        cup: 0.25,
      },
      { root: blend(body, d, 0.55), tip: blend(body, li, 0.4) },
      new T.Matrix4().compose(
        top,
        new T.Quaternion().setFromEuler(new T.Euler(0, yaw, mid ? r.of(1.25, 1.45) : r.of(0.7, 1.05), "YXZ")),
        vec(size, size, size),
      ),
      {
        hub: top,
        puff: vec(Math.cos(yaw) * 0.5, 0.85, -Math.sin(yaw) * 0.5).normalize(),
        own: 0.35,
        sway: 0.7,
        luck: r(),
      },
    );
  }
};
/** 一颗小果子：番茄、葡萄。圆球 */
export const berry = (
  into: Solid,
  o: {
    at: V3;
    r: number;
    colour: string;
    seed: number;
    detail: Detail;
    /** 多扁 */ squash?: number;
    /** 会发光的小灯泡 */ glow?: boolean;
    /** 个头大、凑近看得清的，切得更圆 */ fine?: boolean;
  },
) => {
  const base = ink(o.colour),
    light = blend(base, ink("#ffe0bc"), 0.42),
    deep = o.glow ? blend(base, ink("#ffb56a"), 0.4) : blend(base, ink("#6b3558"), 0.32),
    around = (o.fine ? [10, 7, 5] : [8, 6, 4])[o.detail],
    rows = (o.fine ? [6, 5, 3] : [5, 4, 3])[o.detail],
    turn = dice(o.seed)() * 6.28,
    k = o.squash ?? 0.92,
    ids = Array.from({ length: rows + 1 }, (_, i) => {
      const phi = (Math.PI * i) / rows;
      return Array.from({ length: around + 1 }, (_, j) => {
        const a = turn + ((j + (i % 2) * 0.5) / around) * Math.PI * 2,
          n = vec(Math.sin(a) * Math.sin(phi), Math.cos(phi), Math.cos(a) * Math.sin(phi));
        return into.put(
          {
            p: [o.at[0] + n.x * o.r, o.at[1] + n.y * o.r * k, o.at[2] + n.z * o.r],
            n: [n.x, n.y, n.z],
            ink: blend(blend(base, light, smooth(0.1, 1, n.y) * 0.8), deep, smooth(0.1, -0.9, n.y) * 0.65),
            skin: [a * o.r, phi * o.r],
          },
          o.glow ? "glow" : "plaster",
          o.seed,
        );
      });
    });
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < around; j++) {
      const [a, b, c, d] = [ids[i][j], ids[i + 1][j], ids[i + 1][j + 1], ids[i][j + 1]];
      /* 上下两圈错开半格，三角形跟着换边 */
      if (i % 2) {
        if (i < rows - 1) into.tri(a, b, c);
        into.tri(a, i < rows - 1 ? c : b, d);
      } else {
        if (i) into.tri(a, b, d);
        if (i < rows - 1) into.tri(i ? d : a, b, c);
      }
    }
};
/** 菜叶的颜色：给一个主色，深浅自己配 */
export const cropInk = (main: string, cool = 0): LeafInk => {
  const c = herbInk(main);
  return cool
    ? {
        deep: "#" + blend(ink(c.deep), ink("#3f8f7c"), cool).getHexString(),
        main: "#" + blend(ink(c.main), ink("#69b28a"), cool).getHexString(),
        light: c.light,
      }
    : c;
};
