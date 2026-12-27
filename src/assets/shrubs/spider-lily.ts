import * as T from "three";
import { BLOOM, blend, dice, ink as dye, smooth, type Leafy, type V3 } from "../../engine/kit/clay";
import { num, str, type Detail } from "../../engine/things/types";
import { slider } from "../trees/parts/stand";
import { basal, flat, flora, stand, sway } from "./bed";
import { SHAPES } from "./blade";
import { dyes, inkKnobs, inkOf } from "./common";
import { egg, spun } from "./petals";

/**
 * 一条弯弯的细带子：从 at 出发，朝 out 伸出去，先抬起来再翻卷。花瓣和长蕊都是它，只是宽窄、卷多少不一样。
 * curl 是朝 over 那边卷过去多少弧度
 */
const ribbon = (
  into: Leafy,
  o: {
    at: T.Vector3;
    /** 起头朝哪 */ dir: T.Vector3;
    /** 往哪边卷 */ over: T.Vector3;
    long: number;
    half: number;
    curl: number;
    root: T.Color;
    tip: T.Color;
    rows: number;
    hub: T.Vector3;
    luck: number;
    /** 花瓣：中间宽；长蕊：一样细，头上一颗小点 */ thread?: boolean;
    wave?: number;
    sway?: number;
  },
) => {
  const side = new T.Vector3().crossVectors(o.dir, o.over).normalize(),
    hub: V3 = [o.hub.x, o.hub.y, o.hub.z],
    p = o.at.clone(),
    d = o.dir.clone(),
    step = o.long / o.rows,
    n = new T.Vector3();
  let last: number[] = [];
  for (let i = 0; i <= o.rows; i++) {
    const t = i / o.rows,
      w = o.thread ? o.half * (1 - 0.4 * t) : o.half * Math.sin(Math.PI * Math.min(1, 0.1 + 0.86 * t)) ** 0.7,
      wave = (o.wave ?? 0) * Math.sin(t * 11 + o.luck * 6);
    n.crossVectors(side, d).normalize();
    if (n.y < 0) n.negate();
    n.y += 0.6;
    n.normalize();
    const c = blend(o.root, o.tip, smooth(0.05, 0.9, t)),
      ids = [-1, 1].map((s) => {
        const q = p
          .clone()
          .addScaledVector(side, s * w)
          .addScaledVector(n, s * wave);
        return into.put(
          { p: [q.x, q.y, q.z], n: [n.x, n.y, n.z], ink: c, side: BLOOM },
          hub,
          o.sway ?? 1,
          t * 0.5,
          o.luck,
        );
      });
    if (i) {
      into.tri(last[0], last[1], ids[0]);
      into.tri(last[1], ids[1], ids[0]);
    }
    last = ids;
    /* 越往梢头卷得越急 */
    d.applyAxisAngle(side, (o.curl / o.rows) * (0.15 + 1.7 * t * t + 0.5 * t)).normalize();
    p.addScaledVector(d, step);
  }
  if (o.thread) {
    /* 蕊头 */
    const R = o.half * 2,
      put = (v: T.Vector3) =>
        into.put(
          { p: [v.x, v.y, v.z], n: [0, 1, 0], ink: o.tip, side: BLOOM },
          hub,
          o.sway ?? 1,
          0.5,
          o.luck,
        );
    const [a, b, c, e] = [
      p.clone().addScaledVector(d, -R),
      p.clone().addScaledVector(side, R),
      p.clone().addScaledVector(d, R),
      p.clone().addScaledVector(side, -R),
    ].map(put);
    into.tri(a, b, c);
    into.tri(a, c, e);
  }
};

/** 一大朵：一圈带子一样的瓣往上翻卷，长蕊像爪子一样弯着伸出来 */
const crown = (
  into: Leafy,
  o: {
    at: T.Vector3;
    dir: T.Vector3;
    size: number;
    florets: number;
    curl: number;
    petal: T.Color;
    tip: T.Color;
    silk: T.Color;
    detail: Detail;
    luck: number;
    seed: number;
  },
) => {
  const S = o.size,
    r = dice(o.seed),
    q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), o.dir),
    n = o.florets,
    deep = blend(o.petal, dye("#7c2036"), 0.3 * (1 - smooth(0.4, 0.75, o.petal.g))),
    far = o.detail === 2,
    rows = [6, 4, 2][o.detail],
    /* 从花托上往一个方向伸出去的那一条，up 是抬头多少 */
    way = (a: number, up: number) =>
      flat(a).multiplyScalar(Math.cos(up)).setY(Math.sin(up)).applyQuaternion(q);
  /* 外面一圈宽带子：先摊开，再往上往里卷 */
  for (let k = 0; k < n + 3; k++) {
    const dir = way(((k + r.of(-0.14, 0.14)) / (n + 3)) * 6.2832, 0.02 + 0.34 * (k % 2)),
      c = o.petal.clone().multiplyScalar(r.of(0.94, 1.06));
    ribbon(into, {
      at: o.at.clone().addScaledVector(o.dir, S * 0.04),
      dir,
      over: o.dir,
      long: S * r.of(1.15, 1.35),
      half: S * (far ? 0.2 : 0.17),
      curl: o.curl * r.of(1.9, 2.5),
      root: blend(deep, c, 0.4),
      tip: blend(c, o.tip, 0.5),
      rows,
      hub: o.at,
      luck: o.luck,
    });
  }
  /* 几根长蕊，头上一点。根数少、粗一点，才是画出来的线，不是毛 */
  const silk = far ? 4 : 6;
  for (let k = 0; k < silk; k++)
    ribbon(into, {
      at: o.at,
      dir: way(((k + 0.5 + r.of(-0.1, 0.1)) / silk) * 6.2832, 0.34),
      over: o.dir,
      long: S * r.of(1.75, 2),
      half: S * 0.03,
      curl: r.of(1, 1.35),
      root: o.petal,
      tip: o.silk,
      rows: [5, 4, 2][o.detail],
      hub: o.at,
      luck: o.luck,
      thread: true,
    });
  /* 正中几瓣还没开，抱成一颗圆的 */
  spun(into, {
    at: o.at.clone().addScaledVector(o.dir, S * 0.02),
    dir: o.dir,
    hub: o.at,
    luck: o.luck,
    line: egg(S * 0.72, S * 0.25, far ? 2 : 4, 0.45),
    around: far ? 4 : 7,
    ink: (row) => blend(deep, o.petal, 0.4 + row * 0.2),
    own: 0.3,
  });
  spun(into, {
    at: o.at.clone().addScaledVector(o.dir, -S * 0.1),
    dir: o.dir,
    hub: o.at,
    luck: o.luck,
    line: egg(S * 0.36, S * 0.15, 3, 0.5),
    around: o.detail === 2 ? 4 : 6,
    ink: (row) => blend(dye("#7a9a58"), deep, row * 0.34),
  });
};

/** 彼岸花：光秃秃一根直茎，顶上一团火一样卷起来的细瓣，长长的蕊往外弯。开花的时候没有叶子 */
export const spiderLily = flora({
  id: "spider-lily",
  name: "彼岸花",
  staging: { as: ["flower"], mood: ["east", "ruin", "valley", "wild"], wide: 0.28, most: 6 },
  habit: sway(0.42, 0.25, 0.6, { keys: ["petal", "tip"], size: 0.045 }),
  plain: 75,
  styles: [{ name: "花叶同在", values: { leaves: 12, high: 0.42 }, wild: 25 }],
  knobs: [
    slider("stems", "几朵花", 1, 12, 5, { step: 1, d: 0, roam: [2, 6] }),
    slider("buds", "几个花苞", 0, 6, 1, { step: 1, d: 0, roam: [0, 4] }),
    slider("high", "多高", 0.26, 0.8, 0.5, { step: 0.02, u: "米", roam: [0.38, 0.62] }),
    slider("wide", "一丛多宽", 0.04, 0.4, 0.18, { step: 0.01, u: "米", roam: [0.12, 0.25] }),
    slider("bloom", "花多大", 0.6, 1.7, 1, { u: "倍", roam: [0.84, 1.2] }),
    slider("florets", "一朵几瓣花", 3, 8, 5, { step: 1, d: 0, roam: [4, 6] }),
    slider("curl", "花瓣卷多少", 0.3, 1.5, 1, { roam: [0.7, 1.25] }),
    slider("leaves", "几片叶子", 0, 24, 0, { step: 1, d: 0 }),
    ...dyes(
      "bloom",
      [
        ["petal", "花"],
        ["tip", "瓣尖"],
        ["silk", "长蕊"],
      ],
      ["#dc4a45", "#f58d74", "#f0a27c"],
      [
        /* 白、金黄、粉 */
        ["#f8efdc", "#fffaf0", "#f0d68c"],
        ["#f2b03e", "#fbdc82", "#f6cd74"],
        ["#ee8ea6", "#fbd0d8", "#f7bcae"],
      ],
      3,
    ),
    ...inkKnobs({ deep: "#3f7f58", main: "#73a95e", light: "#aecb7c" }),
  ],
  grow(l, v, i, detail) {
    const r = dice(i * 199 + 53),
      ink = inkOf(v),
      turn = r() * 6.28,
      n = num(v, "stems"),
      size = 0.1 * num(v, "bloom"),
      [petal, tip, silk] = ["petal", "tip", "silk"].map((k) => dye(str(v, k)));
    for (const s of stand(l.leafy, {
      n: n + num(v, "buds"),
      wide: num(v, "wide"),
      foot: num(v, "wide") * 0.7,
      high: num(v, "high"),
      slope: 0.2,
      uneven: 0.24,
      splay: 0.22,
      fat: 0.0075,
      ink,
      detail,
      turn,
      seed: i + 43,
    })) {
      if (s.k >= n) {
        /* 花苞：几支细长的红笔头攒在一起 */
        for (let j = 0; j < (detail === 2 ? 2 : 4); j++) {
          const out = flat(s.a + j * 1.57);
          spun(l.leafy, {
            at: s.top,
            dir: s.dir.clone().addScaledVector(out, 0.42).normalize(),
            hub: s.top,
            luck: s.luck,
            line: egg(size * 0.62, size * 0.17, detail === 2 ? 2 : 4, 0.6),
            around: detail === 2 ? 3 : 5,
            ink: (row) => blend(dye(ink.light), petal, row * 0.45),
          });
        }
        continue;
      }
      crown(l.leafy, {
        at: s.top,
        dir: s.dir,
        size: size * s.r.of(0.86, 1.1),
        florets: num(v, "florets"),
        curl: num(v, "curl"),
        petal,
        tip,
        silk,
        detail,
        luck: s.luck,
        seed: i * 43 + s.k,
      });
    }
    if (num(v, "leaves"))
      basal(l.leafy, {
        n: num(v, "leaves"),
        outline: SHAPES.strap,
        long: num(v, "high") * 0.62,
        half: 0.045,
        lean: [0.2, 0.95],
        bow: 0.34,
        cup: 0.5,
        wide: num(v, "wide") * 0.5,
        ink,
        detail,
        turn,
        seed: i + 47,
        rows: 6,
      });
  },
});

export default spiderLily;
