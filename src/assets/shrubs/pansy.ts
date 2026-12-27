import * as T from "three";
import { BLOOM, blend, dice, ink as dye, type Leafy, type V3 } from "../../engine/kit/clay";
import { num, str, type Detail } from "../../engine/things/types";
import { slider } from "../trees/parts/stand";
import { flat, flora, stand, sway, tufts, UP } from "./bed";
import { eyeball, facing } from "./blade";
import { dyes, GREENS, inkKnobs, inkOf } from "./common";

type Face = { top: T.Color; side: T.Color; mask: T.Color; eye: T.Color };
/**
 * 一张小脸：上面两片瓣在后，左右两片在前，底下一片最大。三片前瓣上各一块深色的斑，正中一点黄。
 * 每片瓣是一把圆扇子，在脸的平面里摆，前面的比后面的垫高一层
 */
const face = (
  into: Leafy,
  o: Face & {
    at: T.Vector3;
    m: T.Matrix4;
    size: number;
    dir: T.Vector3;
    /** 斑有多大 */ blot: number;
    detail: Detail;
    luck: number;
  },
) => {
  const hub: V3 = [o.at.x, o.at.y, o.at.z],
    far = o.detail === 2,
    n = o.dir
      .clone()
      .add(new T.Vector3(0, 0.6, 0))
      .normalize(),
    pale = dye("#fffaf0"),
    p = new T.Vector3(),
    /* x 朝上，z 朝右，y 朝外 */
    put = (x: number, z: number, y: number, c: T.Color) => {
      p.set(x, y, z).applyMatrix4(o.m);
      return into.put({ p: [p.x, p.y, p.z], n: [n.x, n.y, n.z], ink: c, side: BLOOM }, hub, 1, 0.4, o.luck);
    },
    fan = (
      a: number,
      long: number,
      wide: number,
      up: number,
      root: T.Color,
      tip: T.Color,
      curl: number,
      cut: number,
    ) => {
      const [c, s] = [Math.cos(a), Math.sin(a)],
        steps = far ? 3 : o.detail ? 4 : 8,
        on = (t: number, w: number, y: number, ink: T.Color) =>
          put(c * t * long - s * w * wide, s * t * long + c * w * wide, y, ink),
        mid = on(0.42, 0, up + 0.05, blend(root, tip, 0.45)),
        base = on(0, 0, up, root),
        rim = Array.from({ length: steps + 1 }, (_, k) => {
          /* 从瓣根左边绕过瓣尖到右边 */
          const b = -2.35 + (4.7 * k) / steps,
            dip = cut && Math.abs(k - steps / 2) < 0.6 ? 0.9 : 1;
          return on(
            0.52 + 0.5 * Math.cos(b) * dip,
            Math.sin(b),
            up + curl * Math.cos(b * 0.5),
            blend(tip, pale, k % 2 ? 0.16 : 0.04),
          );
        });
      into.tri(mid, base, rim[0]);
      for (let k = 0; k < steps; k++) into.tri(mid, rim[k], rim[k + 1]);
      into.tri(mid, rim[steps], base);
    },
    shade = (c: T.Color) => blend(c, dye("#4b3a6e"), 0.2);
  fan(0.52, 1.02, 0.52, 0, shade(o.top), o.top, 0.08, 0);
  fan(-0.52, 1.02, 0.52, 0.03, shade(o.top), o.top, 0.08, 0);
  fan(1.95, 0.92, 0.5, 0.08, blend(o.side, o.mask, 0.2), o.side, 0.05, 0);
  fan(-1.95, 0.92, 0.5, 0.08, blend(o.side, o.mask, 0.2), o.side, 0.05, 0);
  fan(Math.PI, 1.04, 0.66, 0.13, blend(o.side, o.mask, 0.2), o.side, 0.02, 1);
  /* 斑：比瓣小一圈的深色扇子，贴在前面三片上 */
  if (o.blot > 0.05 && !far) {
    const k = o.blot;
    for (const a of [1.95, -1.95]) fan(a, 0.6 * k, 0.3 * k, 0.15, o.mask, blend(o.mask, o.side, 0.12), 0, 0);
    fan(Math.PI, 0.64 * k, 0.4 * k, 0.2, o.mask, blend(o.mask, o.side, 0.12), 0, 0);
  }
  eyeball(into, {
    at: new T.Vector3(-0.06, far ? 0.16 : 0.2, 0).applyMatrix4(o.m),
    dir: o.dir,
    size: o.size * 0.13,
    high: 0.8,
    colour: far && o.blot > 0.05 ? blend(o.eye, o.mask, 0.5) : o.eye,
    round: far ? 4 : 6,
    hub: o.at,
    luck: o.luck,
  });
};

/** 三色堇：矮矮一丛，一张张带黑眉毛的小脸，都朝着外面看 */
export const pansy = flora({
  id: "pansy",
  name: "三色堇",
  span: 0.28,
  staging: { as: ["flower"], mood: ["garden", "town", "village", "festival"], wide: 0.24, most: 6 },
  habit: sway(0.56, 0.6, 0.3, { keys: ["one", "two"], size: 0.04 }),
  knobs: [
    slider("stems", "几朵花", 1, 18, 9, { step: 1, d: 0, roam: [5, 13] }),
    slider("high", "多高", 0.14, 0.44, 0.25, { step: 0.01, u: "米", roam: [0.2, 0.32] }),
    slider("wide", "一丛多宽", 0.06, 0.34, 0.18, { step: 0.01, u: "米", roam: [0.13, 0.24] }),
    slider("bloom", "花多大", 0.6, 1.8, 1, { u: "倍", roam: [0.84, 1.3] }),
    slider("blot", "脸上的斑多大", 0, 1.4, 1, { u: "倍", roam: [0.75, 1.3] }),
    slider("leaves", "底下几簇叶子", 2, 14, 8, { step: 1, d: 0, roam: [6, 10] }),
    ...dyes(
      "bloom",
      [
        ["one", "上面两瓣"],
        ["two", "下面三瓣"],
        ["mask", "脸上的斑"],
      ],
      ["#7c63bd", "#f6d25c", "#4a2f66"],
      [
        /* 白配紫斑、黄、蓝、藕粉、酒红配黄、橙 */
        ["#fbf6ee", "#f4eef8", "#6b4a9a"],
        ["#f8dc6a", "#f8d454", "#6a3a34"],
        ["#8aa4e6", "#c3d1f6", "#45488e"],
        ["#e7a6cd", "#f8dce9", "#8a3f78"],
        ["#a3405f", "#f4c65c", "#56203a"],
        ["#f2a24c", "#f8bd68", "#7a3c2c"],
      ],
    ),
    { t: "col", key: "eye", name: "花心", at: "#f8dc6c" },
    ...inkKnobs({ deep: "#3a8056", main: "#68a957", light: "#acd46e" }, [GREENS.dark]),
  ],
  grow(l, v, i, detail) {
    const r = dice(i * 191 + 37),
      ink = inkOf(v),
      turn = r() * 6.28,
      W = num(v, "wide"),
      c = Object.fromEntries(["one", "two", "mask", "eye"].map((k) => [k, dye(str(v, k))]));
    tufts(l.leafy, {
      n: num(v, "leaves"),
      wide: W * 1.05,
      size: 0.115,
      half: 0.3,
      leaves: 5,
      open: 0.42,
      ink,
      detail,
      turn,
      seed: i + 25,
      rows: 5,
      lit: [0.35, 0.8],
    });
    for (const s of stand(l.leafy, {
      n: num(v, "stems"),
      wide: W,
      high: num(v, "high"),
      slope: 0.36,
      uneven: 0.2,
      fat: 0.0045,
      ink,
      detail,
      turn,
      seed: i + 29,
      rows: 4,
    })) {
      const size = 0.047 * num(v, "bloom") * s.r.of(0.86, 1.12),
        look = flat(s.a + s.r.of(-0.5, 0.5)),
        dir = look
          .clone()
          .setY(0.85 - 0.35 * s.q)
          .normalize(),
        /* 脸要正着：瓣朝上的那一头尽量朝天 */
        up = UP.clone().addScaledVector(dir, -UP.dot(dir)).normalize(),
        at = s.top.clone().addScaledVector(dir, size * 0.12);
      face(l.leafy, {
        at,
        dir,
        m: facing(at, up, dir, size),
        size,
        top: c.one,
        side: c.two,
        mask: c.mask,
        eye: c.eye,
        blot: num(v, "blot"),
        detail,
        luck: s.luck,
      });
    }
  },
});

export default pansy;
