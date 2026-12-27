import * as T from "three";
import { blend, dice, ink, smooth, type Lump } from "../../engine/kit/clay";
import {
  core,
  domeSprays,
  leaf,
  lightSprays,
  OUTLINES,
  rosette,
  type LeafInk,
  type LeafShape,
} from "../../engine/kit/leaves";
import type { Outline } from "../../engine/kit/leaves";
import { limb } from "../../engine/kit/limb";
import type { Detail } from "../../engine/things/types";

/** 盆里、车里的叶子：和树、灌木同一路的黄绿到青绿 */
export const FRESH: LeafInk = { deep: "#4b9159", main: "#86bb56", light: "#bbda72" };

/** 舌头一样的长叶，头是圆的，和草叶一家 */
const TONGUE: Outline = (t) =>
  t < 0.66 ? 0.5 + 0.5 * smooth(0, 0.66, t) : Math.sqrt(Math.max(0, 1 - ((t - 0.66) / 0.34) ** 2));

/** 一朵五瓣小花，正面朝 dir */
export const blossom = (
  o: { at: T.Vector3; dir: T.Vector3; size: number; colour: string; seed: number; detail: Detail },
  l: Lump,
) => {
  const r = dice(o.seed),
    q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), o.dir),
    c = ink(o.colour).multiplyScalar(r.of(0.95, 1.06)),
    pale = blend(c, ink("#fff6ee"), 0.42),
    turn = r() * 6.28,
    shape: LeafShape = {
      outline: OUTLINES.spoon,
      length: 1,
      half: 0.42,
      rise: 0.22,
      curl: 0.06,
      sweep: 0,
      rows: o.detail === 0 ? 4 : 2,
    },
    puff = o.dir
      .clone()
      .add(new T.Vector3(0, 0.7, 0))
      .normalize();
  for (let k = 0; k < 5; k++)
    leaf(
      l.leafy,
      shape,
      { root: blend(c, ink("#c9607a"), 0.18), tip: pale },
      new T.Matrix4().compose(
        o.at,
        q.clone().multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), turn + k * 1.2566)),
        new T.Vector3(o.size, o.size, o.size),
      ),
      { hub: o.at, puff, own: 0.15, sway: 0.4, bloom: true },
    );
  if (o.detail === 2) return;
  /* 花心：六瓣的小鼓包 */
  const at = (a: number, far: number, up: number) =>
      new T.Vector3(Math.cos(a) * far, up, Math.sin(a) * far)
        .multiplyScalar(o.size)
        .applyQuaternion(q)
        .add(o.at),
    put = (p: T.Vector3, colour: string) =>
      l.leafy.put(
        { p: [p.x, p.y, p.z], n: [puff.x, puff.y, puff.z], ink: ink(colour) },
        [o.at.x, o.at.y, o.at.z],
        0.4,
        0,
        0,
      ),
    top = put(at(0, 0, 0.3), "#f8d976"),
    rim = Array.from({ length: 6 }, (_, k) => put(at(k * 1.0472, 0.24, 0.13), "#e8b04e"));
  for (let k = 0; k < 6; k++) l.leafy.tri(top, rim[(k + 1) % 6], rim[k]);
};

/** 一大捧：矮矮的一团叶子，上面开几朵花。装在车里、种在盆里 */
export const bouquet = (
  o: {
    at: T.Vector3;
    size: [number, number, number];
    leaf: number;
    count: number;
    blooms: number;
    bloom: string;
    seed: number;
    detail: Detail;
    ink?: LeafInk;
  },
  l: Lump,
) => {
  const colours = o.ink ?? FRESH,
    list = domeSprays({
      at: new T.Vector3(),
      radius: 1,
      squash: 1,
      count: o.count,
      from: 0.2,
      size: 1,
      seed: o.seed,
      loose: 0.7,
    }),
    where = (p: T.Vector3) => new T.Vector3(p.x * o.size[0], p.y * o.size[1], p.z * o.size[2]).add(o.at);
  for (const s of list) {
    s.at = where(s.at);
    s.size *= o.leaf;
  }
  lightSprays(list, { strength: 0.7, reach: 1.2 });
  core(l.leafy, o.at, [o.size[0] * 0.86, o.size[1] * 0.8, o.size[2] * 0.86], colours.deep, o.seed, 0.2);
  for (const s of list) {
    const puff = s.dir
      .clone()
      .add(new T.Vector3(0, 0.4, 0))
      .normalize();
    rosette(l.leafy, s, {
      shape: {
        outline: OUTLINES.spoon,
        length: 1,
        half: 0.42,
        rise: -0.1,
        curl: 0.12,
        sweep: 0,
        rows: [5, 3, 2][o.detail],
      },
      leaves: o.detail === 2 ? 4 : 5,
      open: 0.8,
      ink: colours,
      puff,
      sway: 0.35,
    });
  }
  const r = dice(o.seed + 70),
    /* 花挑朝上的簇开，隔开一点 */
    tops = list.filter((s) => s.dir.y > 0.25),
    taken: T.Vector3[] = [];
  for (let k = 0; taken.length < o.blooms && k < 80; k++) {
    const s = r.pick(tops);
    if (!s || taken.some((p) => p.distanceTo(s.at) < o.leaf * 0.8)) continue;
    taken.push(s.at);
    /* 花要高出叶子才不会被埋住；底下接一小截梗，才不像悬着 */
    const at = s.at.clone().addScaledVector(s.dir, o.leaf * 0.62);
    if (o.detail < 2)
      limb(
        {
          path: [s.at, s.at.clone().lerp(at, 0.5), at],
          radius: () => o.leaf * 0.035,
          around: 4,
          rows: 2,
          colours: { base: colours.main, light: colours.light, shade: colours.deep },
          stuff: "plaster",
        },
        l.solid,
      );
    blossom(
      {
        at,
        dir: s.dir
          .clone()
          .add(new T.Vector3(0, 0.3, 0))
          .normalize(),
        size: o.leaf * r.of(0.5, 0.66),
        colour: o.bloom,
        seed: o.seed + k,
        detail: o.detail,
      },
      l,
    );
  }
};

/** 一堆干草：蓬蓬的，草秆往四面八方支着 */
export const hay = (
  o: { at: T.Vector3; size: [number, number, number]; seed: number; detail: Detail },
  l: Lump,
) => {
  const list = domeSprays({
      at: new T.Vector3(),
      radius: 1,
      count: [30, 20, 12][o.detail],
      squash: 1,
      from: 0.12,
      size: 1,
      seed: o.seed,
      loose: 0.9,
      lift: 0.1,
    }),
    colours: LeafInk = { deep: "#b58a4c", main: "#dcb566", light: "#f3d995" };
  for (const s of list) {
    s.at.set(s.at.x * o.size[0], s.at.y * o.size[1], s.at.z * o.size[2]).add(o.at);
    s.size *= 0.13;
  }
  lightSprays(list, { strength: 0.6, reach: 1.1 });
  core(l.leafy, o.at, [o.size[0] * 0.95, o.size[1] * 0.92, o.size[2] * 0.95], "#c39a58", o.seed, 0.05);
  for (const s of list)
    rosette(l.leafy, s, {
      shape: {
        outline: TONGUE,
        length: 1,
        half: 0.13,
        rise: -0.3,
        curl: 0.16,
        sweep: 0.1,
        rows: [4, 3, 2][o.detail],
      },
      leaves: [7, 6, 5][o.detail],
      open: 0.96,
      ink: colours,
      puff: s.dir
        .clone()
        .add(new T.Vector3(0, 0.4, 0))
        .normalize(),
      sway: 0.1,
      vary: 0.3,
    });
};

/**
 * 一片宽大的圆叶，中间一道主脉：两半各往上翘一点，明暗分得出来。
 * 沿 +x 长，长 1，叶根和叶尖都要圆，所以点往两头挤，和公用的 leaf 不一样
 */
const broadLeaf = (
  o: {
    m: T.Matrix4;
    hub: T.Vector3;
    puff: T.Vector3;
    root: T.Color;
    tip: T.Color;
    droop: number;
    veer: number;
    luck: number;
    detail: Detail;
  },
  l: Lump,
) => {
  const rows = [9, 6, 4][o.detail],
    cols = o.detail ? [-1, 0, 1] : [-1, -0.55, 0, 0.55, 1],
    N3 = new T.Matrix3().getNormalMatrix(o.m),
    vein = blend(o.root, o.tip, 0.9).multiplyScalar(1.06),
    half = (t: number) =>
      (t < 0.38
        ? Math.sin((t / 0.38) * 1.5708) ** 0.75
        : Math.max(0, 1 - ((t - 0.38) / 0.62) ** 2.5) ** 0.62) * 0.43,
    at = (t: number, q: number) =>
      new T.Vector3(
        /* 叶根两边往后兜一点，像心形 */
        t - 0.09 * q * q * (1 - t) ** 3,
        0.16 * Math.sin(Math.PI * t * 0.9) -
          o.droop * t * t +
          Math.abs(q) * half(t) * 0.26 -
          q * q * half(t) * 0.12,
        q * half(t) + o.veer * t * t,
      ),
    put = (t: number, q: number, side: number) => {
      const p = at(t, q),
        e = 0.03,
        k = q || side * 0.05,
        along = at(Math.min(1, t + e), k).sub(at(Math.max(0, t - e), k)),
        across = at(Math.min(0.94, Math.max(0.06, t)), k + 0.1).sub(
          at(Math.min(0.94, Math.max(0.06, t)), k - 0.1),
        ),
        n = across.cross(along).applyMatrix3(N3).normalize().lerp(o.puff, 0.45).normalize(),
        c = blend(blend(o.root, o.tip, smooth(0, 0.9, t)), vein, q ? 0 : 0.5);
      p.applyMatrix4(o.m);
      return l.leafy.put(
        { p: [p.x, p.y, p.z], n: [n.x, n.y, n.z], ink: c },
        [o.hub.x, o.hub.y, o.hub.z],
        0.35,
        t,
        o.luck,
      );
    };
  /* 两半各做各的，主脉上的朝向才不会被抹平 */
  for (const side of [-1, 1]) {
    const mine = cols.filter((q) => q * side >= 0);
    let last: number[] = [];
    for (let i = 0; i <= rows; i++) {
      const t = 0.5 - 0.5 * Math.cos((Math.PI * i) / rows),
        row = mine.map((q) => put(t, q, side));
      if (i)
        for (let k = 0; k + 1 < row.length; k++) {
          l.leafy.tri(last[k], last[k + 1], row[k]);
          l.leafy.tri(last[k + 1], row[k + 1], row[k]);
        }
      last = row;
    }
  }
};

/** 圆叶植物：几根细柄各举一片宽大的心形叶子，上面的往上扬，下面的往外垂 */
export const broadLeaves = (
  o: { at: T.Vector3; size: number; count: number; leaf: number; ink: LeafInk; seed: number; detail: Detail },
  l: Lump,
) => {
  const r = dice(o.seed),
    deep = ink(o.ink.deep),
    main = ink(o.ink.main),
    light = ink(o.ink.light),
    turn = r() * 6.28;
  for (let i = 0; i < o.count; i++) {
    /* 0 是最顶上那片，1 是最外面垂下来的 */
    const k = (i + 0.35) / o.count,
      yaw = turn + i * 2.399963 + (r() - 0.5) * 0.3,
      out = new T.Vector3(Math.cos(yaw), 0, Math.sin(yaw)),
      far = o.size * (0.06 + 0.36 * k ** 0.8),
      high = o.size * (1.1 - 0.66 * k ** 1.25) * r.of(0.94, 1.06),
      tip = o.at
        .clone()
        .addScaledVector(out, far)
        .setY(o.at.y + high),
      size = o.leaf * (0.8 + 0.34 * Math.sin(Math.PI * Math.min(1, k + 0.18))) * r.of(0.92, 1.08),
      pitch = 0.42 - 1.15 * k,
      lit = 1 - k * 0.72,
      body = lit > 0.5 ? blend(main, light, lit * 2 - 1) : blend(deep, main, lit * 2);
    if (o.detail < 2)
      limb(
        {
          path: [
            o.at.clone().addScaledVector(out, o.size * 0.05),
            o.at
              .clone()
              .addScaledVector(out, far * 0.45)
              .setY(o.at.y + high * 0.62),
            tip,
          ],
          radius: (t) => o.size * (0.026 - 0.009 * t),
          around: 5,
          rows: 5,
          colours: { base: o.ink.main, light: o.ink.light, shade: o.ink.deep },
          stuff: "plaster",
          seed: i,
          open: (_p, t) => 0.55 + 0.45 * smooth(0.1, 0.6, t),
        },
        l.solid,
      );
    broadLeaf(
      {
        m: new T.Matrix4().compose(
          tip.clone().addScaledVector(out, -size * 0.04),
          new T.Quaternion()
            .setFromAxisAngle(new T.Vector3(0, 1, 0), -yaw)
            .multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), pitch))
            .multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), (r() - 0.5) * 0.5)),
          new T.Vector3(size, size, size),
        ),
        hub: tip,
        puff: out
          .clone()
          .multiplyScalar(0.7)
          .add(new T.Vector3(0, 0.9, 0))
          .normalize(),
        root: blend(body, deep, 0.3),
        tip: blend(body, light, 0.35),
        droop: 0.24 + 0.1 * k,
        veer: (r() - 0.5) * 0.14,
        luck: r(),
        detail: o.detail,
      },
      l,
    );
  }
};

/** 剑叶植物：一把直直往上的长叶子 */
export const swordLeaves = (
  o: { at: T.Vector3; size: number; count: number; ink: LeafInk; seed: number; detail: Detail },
  l: Lump,
) => {
  const r = dice(o.seed),
    deep = ink(o.ink.deep),
    main = ink(o.ink.main),
    light = ink(o.ink.light);
  for (let i = 0; i < o.count; i++) {
    const k = (i + 0.5) / o.count,
      yaw = i * 2.399963 + r() * 0.4,
      out = new T.Vector3(Math.cos(yaw), 0, Math.sin(yaw)),
      size = o.size * (1.05 - 0.45 * k) * r.of(0.9, 1.08),
      body = blend(blend(main, light, 0.55), deep, k * 0.55);
    leaf(
      l.leafy,
      {
        outline: TONGUE,
        length: 1,
        half: 0.115,
        rise: -0.06 - 0.2 * k,
        curl: 0.06,
        sweep: 0,
        rows: [8, 4, 2][o.detail],
        cup: 0.5,
      },
      { root: blend(body, deep, 0.7), tip: blend(body, light, 0.45) },
      new T.Matrix4().compose(
        o.at.clone().addScaledVector(out, o.size * 0.06 * (0.3 + k)),
        new T.Quaternion()
          .setFromAxisAngle(new T.Vector3(0, 1, 0), -yaw)
          .multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), 1.48 - 0.62 * k)),
        new T.Vector3(size, size, size),
      ),
      {
        hub: o.at,
        puff: out
          .clone()
          .multiplyScalar(0.8)
          .add(new T.Vector3(0, 0.7, 0))
          .normalize(),
        own: 0.4,
        sway: 0.3,
        luck: r(),
      },
    );
  }
};
