import * as T from "three";
import { blend, dice, FALLS, ink, type V3 } from "../../../engine/kit/clay";
import type { LeafInk } from "../../../engine/kit/leaves";
import { around, type Crown, type LeafForm } from "./crown";

/** 花瓣：和草地里的小花同一种轮廓，靠外宽、尖端圆 */
export const PETAL: LeafForm = {
  outline: (t) => Math.sin(Math.PI * Math.min(1, t * 0.985)) ** 0.5 * (0.65 + 0.35 * t) * 1.1,
  half: 0.4,
  rise: 0.1,
  curl: 0.05,
  cup: 0.16,
  ragged: 0.03,
  fade: 0.5,
  grain: 3,
};
/** 一种花色变成花瓣从里到外的三个颜色：靠花心暖一点，边上浅一点 */
export const petalInk = (colour: string, heart: string): LeafInk => {
  const c = ink(colour),
    hex = (x: T.Color) => "#" + x.getHexString();
  return {
    deep: hex(blend(c, ink(heart), 0.14).multiplyScalar(0.88)),
    main: hex(c),
    light: hex(blend(c, ink("#fff9e9"), 0.4)),
  };
};
export type FlowerShape = {
  at: T.Vector3;
  dir: T.Vector3;
  /** 花瓣多长，米 */ size: number;
  petals: LeafInk;
  heart: string;
  seed: number;
  sway?: number;
  /** 躺在地上的不用受整棵树的光 */ puff?: T.Vector3;
  /** 花瓣换一种样子 */ form?: LeafForm;
};
/** 一朵五瓣花：五片花瓣，中间一颗鼓起来的黄花心 */
export const flower = (c: Crown, s: FlowerShape) => {
  if (c.ground?.(s.at) === false) return;
  const r = dice(s.seed),
    turn = r() * 6.28,
    puff = s.puff ?? s.dir,
    hub: V3 = [s.at.x, s.at.y, s.at.z],
    luck = r(),
    sway = s.sway ?? 1;
  if (c.detail === 2) {
    /* 远处：一颗五角的小圆片，心是黄的 */
    const pale = ink(s.petals.main),
      put = (p: T.Vector3, col: T.Color) =>
        c.into.put({ p: [p.x, p.y, p.z], n: [puff.x, puff.y, puff.z], ink: col }, hub, sway, 0, luck + FALLS),
      mid = put(s.at, blend(pale, ink(s.heart), 0.5)),
      rim = Array.from({ length: 10 }, (_, i) =>
        put(
          s.at
            .clone()
            .addScaledVector(around(s.dir, turn + (i * Math.PI) / 5), s.size * (i % 2 ? 0.74 : 0.98)),
          pale,
        ),
      );
    for (let i = 0; i < 10; i++) c.into.tri(mid, rim[i], rim[(i + 1) % 10]);
    return;
  }
  for (let i = 0; i < 5; i++) {
    const along = around(s.dir, turn + (i / 5) * Math.PI * 2 + (r() - 0.5) * 0.12);
    c.add({
      form: s.form ?? PETAL,
      at: s.at.clone().addScaledVector(along, s.size * 0.06),
      along,
      face: s.dir,
      length: s.size * r.of(0.93, 1.05),
      lit: 0.62 + (r() - 0.5) * 0.12,
      puff,
      hub: s.at,
      sway,
      luck,
      fate: FALLS,
      ink: s.petals,
      bright: true,
    });
  }
  const n = 6,
    R = s.size * 0.27,
    yolk = ink(s.heart),
    rimInk = blend(yolk, ink("#e59a45"), 0.45),
    put = (p: T.Vector3, dir: T.Vector3, col: T.Color) =>
      c.into.put({ p: [p.x, p.y, p.z], n: [dir.x, dir.y, dir.z], ink: col }, hub, sway, 0, luck + FALLS),
    top = put(s.at.clone().addScaledVector(s.dir, R * 0.62), s.dir, yolk),
    ring = (k: number, h: number, col: T.Color) =>
      Array.from({ length: n }, (_, i) => {
        const out = around(s.dir, (i / n) * Math.PI * 2);
        return put(
          s.at
            .clone()
            .addScaledVector(out, R * k)
            .addScaledVector(s.dir, R * h),
          out.clone().lerp(s.dir, 0.5).lerp(puff, 0.5).normalize(),
          col,
        );
      }),
    a = ring(0.62, 0.5, yolk),
    b = ring(1, 0.08, rimInk);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    c.into.tri(top, a[i], a[j]);
    c.into.tri(a[i], b[i], b[j]);
    c.into.tri(a[i], b[j], a[j]);
  }
};
/** 落在树脚下的一片：花瓣或者叶子，平躺着，微微翘 */
export const fallen = (
  c: Crown,
  o: {
    form: LeafForm;
    ink: LeafInk;
    n: number;
    from: number;
    to: number;
    size: number;
    seed: number;
    inks?: LeafInk[];
    /** 是花瓣，不是叶子：花谢完了地上也就没有了 */ petals?: boolean;
  },
) => {
  const r = dice(o.seed),
    up = new T.Vector3(0, 1, 0);
  for (let i = 0; i < o.n; i++) {
    const a = i * 2.399963 + r() * 0.9,
      far = r.of(o.from, o.to),
      face = new T.Vector3(r.of(-0.3, 0.3), 1, r.of(-0.3, 0.3)).normalize();
    c.add({
      form: o.form,
      at: new T.Vector3(Math.cos(a) * far, 0.016 + r() * 0.008, Math.sin(a) * far),
      along: around(face, r() * 6.28),
      face,
      length: o.size * r.of(0.8, 1.15),
      lit: 0.5 + (r() - 0.5) * 0.3,
      puff: up,
      sway: 0,
      ink: o.inks ? r.pick(o.inks) : o.ink,
      bright: true,
      fate: o.petals ? FALLS : undefined,
    });
  }
};
/** 还没开的一颗：圆圆的花苞，底下一小圈花托 */
export const bud = (
  c: Crown,
  s: {
    at: T.Vector3;
    dir: T.Vector3;
    size: number;
    petals: LeafInk;
    calyx: string;
    seed: number;
    sway?: number;
  },
) => {
  const [around2, rows] = c.detail === 2 ? [4, 2] : c.detail ? [5, 3] : [7, 4],
    q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), s.dir),
    main = ink(s.petals.main),
    light = blend(main, ink(s.petals.light), 0.6),
    deep = ink(s.petals.deep),
    cup = ink(s.calyx),
    hub: V3 = [s.at.x, s.at.y, s.at.z],
    luck = dice(s.seed)(),
    ids: number[][] = [];
  for (let i = 0; i <= rows; i++) {
    const a = (i / rows) * Math.PI;
    ids.push(
      Array.from({ length: around2 }, (_, j) => {
        const b = (j / around2) * Math.PI * 2,
          n = new T.Vector3(Math.cos(b) * Math.sin(a), Math.cos(a), Math.sin(b) * Math.sin(a)),
          p = n
            .clone()
            .multiply(new T.Vector3(0.86, 1.1, 0.86))
            .add(new T.Vector3(0, 0.9, 0))
            .applyQuaternion(q)
            .multiplyScalar(s.size)
            .add(s.at),
          N = n.clone().applyQuaternion(q),
          tone =
            i >= rows - 1 && c.detail < 2 ? cup : blend(blend(deep, main, 0.5 + 0.5 * n.y), light, N.y * 0.8);
        N.y += 0.3;
        N.normalize();
        return c.into.put(
          { p: [p.x, p.y, p.z], n: [N.x, N.y, N.z], ink: tone },
          hub,
          s.sway ?? 0,
          0,
          luck + FALLS,
        );
      }),
    );
  }
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < around2; j++) {
      const k = (j + 1) % around2;
      if (i) c.into.tri(ids[i][j], ids[i][k], ids[i + 1][j]);
      if (i < rows - 1) c.into.tri(ids[i][k], ids[i + 1][k], ids[i + 1][j]);
    }
};
/**
 * 花云里的一小朵：五个圆瓣连成一片，花心凹下去、颜色深一点。
 * 樱花、海棠这种开得看不见叶子的，用几百朵它铺满；一朵只有十几个面
 */
export const floret = (
  c: Crown,
  s: {
    at: T.Vector3;
    /** 花朝哪 */ dir: T.Vector3;
    /** 整团在这里朝外的方向，受光主要看它 */ puff: T.Vector3;
    size: number;
    /** 有多亮，和叶子同一把尺 */ lit: number;
    hub: T.Vector3;
    ink?: LeafInk;
    seed: number;
    /** 被压在里层的，省一点 */ plain?: boolean;
    /** 省的那种，瓣和瓣之间凹进去多少，1 是不凹。单独一朵朵看得清的要凹深一点 */ notch?: number;
    sway?: number;
  },
) => {
  const r = dice(s.seed),
    turn = r() * 6.28,
    luck = r() + c.fate,
    x = around(s.dir, turn),
    z = new T.Vector3().crossVectors(s.dir, x),
    hub: V3 = [s.hub.x, s.hub.y, s.hub.z],
    n = s.puff.clone().multiplyScalar(0.75).addScaledVector(s.dir, 0.25).normalize(),
    put = (a: number, d: number, up: number, k: number) => {
      const p = s.at
        .clone()
        .addScaledVector(x, Math.cos(a) * d * s.size)
        .addScaledVector(z, Math.sin(a) * d * s.size)
        .addScaledVector(s.dir, up * s.size);
      return c.into.put(
        {
          p: [p.x, p.y, p.z],
          n: [n.x, n.y, n.z],
          ink: c.colour(k, s.ink),
          /* 雪落在朝上的那几瓣，朝下的还是粉的 */
          side: Math.max(0, 1.1 - (1.5 * (p.y - s.at.y)) / s.size),
        },
        hub,
        s.sway ?? 1,
        d * 0.6,
        luck,
      );
    },
    mid = put(0, 0, -0.1, s.lit - 0.3),
    far = c.detail === 2,
    plain = s.plain || c.detail > 0,
    rim = Array.from({ length: 5 }, (_, j) => {
      const a = (j / 5) * 6.2832,
        k = s.lit + r.of(-0.05, 0.07),
        long = r.of(0.93, 1.05);
      if (far) return [put(a, long, 0.1, k)];
      const gap = put(a + 0.6283, plain ? (s.notch ?? 0.8) : 0.66, 0.02, s.lit - 0.1);
      /* 省的那种一瓣一个点，凹口浅一点：还是一朵圆圆的小花，不是五角星 */
      return plain
        ? [put(a, long, 0.1, k), gap]
        : [put(a - 0.32, long * 0.96, 0.1, k), put(a + 0.32, long * 0.96, 0.1, k), gap];
    }).flat();
  rim.forEach((p, j) => c.into.tri(mid, p, rim[(j + 1) % rim.length]));
};
