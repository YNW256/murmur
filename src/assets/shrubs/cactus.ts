import { rooted } from "../props/rooted";
import * as T from "three";
import { blend, dice, ink as dye, lump, smooth, type Leafy } from "../../engine/kit/clay";
import { num, str, type Asset, type Detail } from "../../engine/things/types";
import { eyeball } from "./blade";
import { BEDS, kinds, settle } from "./common";
import { egg, petals, spun, tube } from "./petals";

type Skin = { deep: T.Color; main: T.Color; light: T.Color; spine: T.Color };
/** 仙人掌的一截：带棱的胖柱，棱上隔一段一颗小白刺座。返回顶上开花的地方 */
const column = (
  into: Leafy,
  o: {
    path: T.Vector3[];
    fat: number;
    ribs: number;
    /** 球形的：两头都收 */ ball?: boolean;
    skin: Skin;
    detail: Detail;
    dots: number;
    seed: number;
  },
) => {
  const far = o.detail === 2,
    long = o.path.reduce((n, p, i) => (i ? n + p.distanceTo(o.path[i - 1]) : 0), 0),
    head = Math.min(0.5, (o.fat * 1.05) / long),
    radius = (t: number) => {
      if (o.ball) return o.fat * Math.max(0.02, Math.sin(Math.PI * Math.min(1, 0.2 + 0.8 * t))) ** 0.62;
      const e = Math.min(1, (1 - t) / head);
      return o.fat * (0.94 + 0.06 * Math.sin(Math.PI * t)) * Math.sqrt(Math.max(0.0006, 1 - (1 - e) ** 2));
    },
    rows = [o.ball ? 12 : 16, 9, 5][o.detail],
    on = tube(into, {
      path: o.path,
      radius,
      ribs: far ? Math.max(4, Math.round(o.ribs * 0.6)) : o.ribs,
      groove: far ? 0 : 0.17,
      per: far ? 1 : 2,
      rows,
      hub: o.path[0],
      sway: 0,
      ink: (t, ridge, up) =>
        blend(
          blend(o.skin.deep, o.skin.main, smooth(-0.1, 0.55, t) * 0.55 + ridge * 0.45),
          o.skin.light,
          ridge * 0.34 + smooth(0.1, 1, up) * 0.5,
        ),
    }),
    r = dice(o.seed);
  if (!far)
    for (let k = 0; k < o.ribs; k++) {
      /* 再高再密，一道棱上也不超过九颗 */
      const n = Math.min(9, Math.max(1, Math.round((long / 0.07) * o.dots * (o.detail ? 0.6 : 1))));
      for (let j = 0; j < n; j++) {
        const t = 0.1 + (0.8 * (j + (k % 2) * 0.5 + r.of(-0.1, 0.1))) / n,
          { p, n: out } = on(t, (k / o.ribs) * 6.2832);
        /* 一颗刺座只要四个面：小到看不出尖，数量却很多 */
        const R = 0.0095 * (o.detail ? 1.2 : 1);
        spun(into, {
          at: p,
          dir: out,
          hub: o.path[0],
          sway: 0,
          line: [
            [R, -R * 0.3],
            [0, R * 1.1],
          ],
          around: 4,
          ink: () => o.skin.spine.clone(),
          own: 0.55,
        });
      }
    }
  const end = o.path.at(-1)!,
    before = o.path.at(-2)!;
  return { at: end, dir: end.clone().sub(before).normalize() };
};
/** 顶上的小花：一圈尖圆的瓣，黄心 */
const topFlower = (
  into: Leafy,
  o: { at: T.Vector3; dir: T.Vector3; size: number; colour: T.Color; detail: Detail; seed: number },
) => {
  const S = o.size,
    far = o.detail === 2,
    deep = blend(o.colour, dye("#a53a60"), 0.35),
    light = blend(o.colour, dye("#fff0e6"), 0.42);
  for (const inner of far ? [0] : [0, 1])
    petals(into, {
      at: o.at,
      dir: o.dir,
      hub: o.at,
      sway: 0,
      turn: o.seed + inner * 0.45,
      count: inner ? 6 : 7,
      side: (t) => [S * (0.1 + (inner ? 0.62 : 0.94) * t), S * (0.06 + (inner ? 0.62 : 0.3) * t ** 1.2)],
      wide: (t) => S * 0.3 * Math.sin(Math.PI * Math.min(1, 0.12 + 0.84 * t)) ** 0.7,
      wrap: 0.2,
      cup: 0.25,
      ink: (t) => blend(blend(deep, o.colour, smooth(0, 0.6, t)), light, smooth(0.5, 1, t) * 0.7),
      rows: far ? 2 : 4,
      cols: 2,
      seed: o.seed + inner,
    });
  eyeball(into, {
    at: o.at.clone().addScaledVector(o.dir, S * 0.08),
    dir: o.dir,
    size: S * 0.25,
    high: 0.8,
    colour: dye("#f3c95c"),
    round: far ? 4 : 7,
    hub: o.at,
    sway: 0,
  });
};

/**
 * 团扇仙人掌：一片片扁扁的椭圆肉掌，一片长在一片的肩膀上，边上顶着小花和红果。
 * 掌片是截面压扁的管子，正反两面都鼓，不是一张纸
 */
const pads = (
  into: Leafy,
  o: {
    H: number;
    F: number;
    skin: Skin;
    detail: Detail;
    dots: number;
    petal: T.Color;
    bloom(s: { at: T.Vector3; dir: T.Vector3 }, k: number, seed: number): void;
    seed: number;
  },
) => {
  const r = dice(o.seed * 157 + 31),
    [around, rows] = [
      [12, 8],
      [8, 5],
      [6, 3],
    ][o.detail],
    root = new T.Vector3(),
    one = (at: T.Vector3, dir: T.Vector3, face: T.Vector3, long: number, tint: number) => {
      const side = new T.Vector3().crossVectors(dir, face).normalize(),
        wide = long * 0.4,
        thick = Math.max(0.016, o.F * 0.26),
        girth = (t: number) => Math.sin(Math.PI * Math.min(1, 0.07 + 0.93 * t ** 0.86)) ** 0.56,
        ids: number[][] = [];
      for (let i = 0; i <= rows; i++) {
        const t = i / rows,
          w = i === rows ? 0.02 : Math.max(0.16, girth(t));
        ids.push(
          Array.from({ length: around }, (_, j) => {
            const a = (j / around) * 6.2832,
              [c, s] = [Math.cos(a), Math.sin(a)],
              p = at
                .clone()
                .addScaledVector(dir, long * t)
                .addScaledVector(side, c * wide * w)
                .addScaledVector(face, s * thick * w ** 0.5),
              n = side
                .clone()
                .multiplyScalar(c * 0.5)
                .addScaledVector(face, s)
                .addScaledVector(dir, (t - 0.5) * 1.1 * Math.abs(c));
            n.y += 0.25;
            n.normalize();
            /* 掌边一道浅的，正面往下慢慢深 */
            return into.put(
              {
                p: [p.x, p.y, p.z],
                n: [n.x, n.y, n.z],
                ink: blend(
                  blend(o.skin.deep, o.skin.main, Math.min(1, 0.35 + t * 0.8)),
                  o.skin.light,
                  tint * 0.3 + Math.abs(c) ** 6 * 0.5 + 0.25 * t,
                ),
              },
              [root.x, root.y, root.z],
              0,
              0,
              0,
            );
          }),
        );
      }
      for (let i = 0; i < rows; i++)
        for (let j = 0; j < around; j++) {
          const k = (j + 1) % around;
          into.tri(ids[i][j], ids[i][k], ids[i + 1][j]);
          into.tri(ids[i][k], ids[i + 1][k], ids[i + 1][j]);
        }
      /* 刺座：正反面各稀稀的几颗 */
      if (o.detail < 2)
        for (const s of [1, -1])
          for (let k = 0; k < Math.round(9 * o.dots * (o.detail ? 0.6 : 1)); k++) {
            const t = 0.22 + 0.66 * r(),
              x = r.of(-0.7, 0.7) * girth(t),
              R = 0.0085 * (o.detail ? 1.2 : 1);
            spun(into, {
              at: at
                .clone()
                .addScaledVector(dir, long * t)
                .addScaledVector(side, x * wide)
                .addScaledVector(
                  face,
                  s * thick * girth(t) ** 0.5 * Math.sqrt(Math.max(0, 1 - x * x)) * 0.98,
                ),
              dir: face.clone().multiplyScalar(s),
              hub: root,
              sway: 0,
              line: [
                [R, -R * 0.3],
                [0, R * 1.1],
              ],
              around: 4,
              ink: () => o.skin.spine.clone(),
              own: 0.55,
            });
          }
      /** 掌边上的一点，和那里朝外的方向。u 从 -1 到 1，0 是掌尖 */
      return (u: number) => {
        const t = 1 - 0.34 * Math.abs(u) ** 1.6,
          x = Math.sign(u) * girth(Math.min(0.97, t)) * Math.min(1, Math.abs(u) * 1.6);
        return {
          at: at
            .clone()
            .addScaledVector(dir, long * t * 0.985)
            .addScaledVector(side, x * wide),
          dir: dir
            .clone()
            .multiplyScalar(1 - 0.35 * Math.abs(u))
            .addScaledVector(side, u * 0.9)
            .normalize(),
        };
      };
    },
    grow = (at: T.Vector3, dir: T.Vector3, face: T.Vector3, long: number, level: number, seed: number) => {
      const edge = one(at, dir, face, long, level / 2),
        r = dice(o.seed * 91 + seed * 17 + 5),
        kids = level === 0 ? 3 : level === 1 ? (seed % 2 ? 2 : 1) : 0,
        turn = r() < 0.5 ? 1 : -1;
      for (let k = 0; k < kids; k++) {
        const e = edge((kids === 1 ? 0.3 : (k / (kids - 1)) * 2 - 1) * turn * r.of(0.62, 0.82)),
          way = face.clone().applyAxisAngle(dir, r.of(-0.7, 0.7)).addScaledVector(e.dir, 0);
        way.addScaledVector(e.dir, -way.dot(e.dir)).normalize();
        grow(
          e.at.addScaledVector(e.dir, -0.012),
          e.dir,
          way,
          long * r.of(0.68, 0.84),
          level + 1,
          seed * 4 + k + 1,
        );
      }
      if (level === 0) return;
      /* 掌尖上：开着的花，或者一颗红果 */
      for (const u of level === 2 ? [r.of(-0.3, 0.3), 0.75] : [0.05]) {
        const e = edge(u * turn);
        if (r() < 0.42) o.bloom(e, 0.72, seed);
        else if (r() < 0.7) {
          const S = 0.021,
            red = blend(o.petal, dye("#c8455e"), 0.6);
          spun(into, {
            at: e.at.clone().addScaledVector(e.dir, -0.004),
            dir: e.dir,
            hub: root,
            sway: 0,
            line: egg(S * 2.1, S * 0.85, o.detail === 2 ? 3 : 4, 0.55),
            around: [7, 5, 4][o.detail],
            ink: (i, _a, up) => blend(red, dye("#ffd2b4"), 0.1 + 0.25 * Math.max(0, up) + (i > 3 ? 0.2 : 0)),
          });
        }
      }
    },
    a = r() * 0.8 - 0.4,
    face = new T.Vector3(Math.sin(a), 0, Math.cos(a));
  /* 三层掌片叠起来正好是 H 那么高 */
  grow(
    new T.Vector3(0, -0.03, 0),
    new T.Vector3(r.of(-0.08, 0.08), 1, r.of(-0.06, 0.06)).normalize(),
    face,
    o.H * 0.46,
    0,
    1,
  );
};

/** 仙人掌：一根带胳膊的胖柱，脚边蹲一两个圆球，头上各顶一朵小花 */
export const cactus: Asset = {
  id: "cactus",
  name: "仙人掌",
  group: "plant",
  place: "point",
  span: 0.35,
  looks: 8,
  plain: 38,
  styles: [
    { name: "团扇", values: { form: "pads" }, wild: 15 },
    { name: "一把蜡烛", values: { form: "candle" }, wild: 11 },
    { name: "一窝圆球", values: { form: "balls", balls: 5, ball: 1.15 }, wild: 36 },
  ],
  staging: {
    clime: "hot",
    as: ["far", "near"],
    mood: ["camp", "coast", "ruin", "garden"],
    wide: 0.32,
    most: 3,
  },
  knobs: [
    {
      t: "sel",
      key: "form",
      name: "哪一种",
      at: "column",
      options: [
        ["column", "柱子"],
        ["pads", "团扇"],
        ["candle", "蜡烛"],
        ["balls", "圆球"],
      ],
    },
    {
      t: "num",
      key: "high",
      name: "多高",
      min: 0.24,
      max: 1.3,
      step: 0.02,
      at: 0.56,
      u: "米",
      d: 2,
      roam: [0.4, 0.8],
    },
    {
      t: "num",
      key: "fat",
      name: "多胖",
      min: 0.05,
      max: 0.2,
      step: 0.005,
      at: 0.095,
      u: "厘米",
      k: 100,
      d: 1,
      roam: [0.075, 0.125],
    },
    { t: "num", key: "arms", name: "几根胳膊", min: 0, max: 6, step: 1, at: 2, d: 0, roam: [0, 4] },
    { t: "num", key: "balls", name: "旁边几个圆球", min: 0, max: 5, step: 1, at: 2, d: 0, roam: [0, 4] },
    {
      t: "num",
      key: "ball",
      name: "圆球多大",
      min: 0.5,
      max: 1.8,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.75, 1.35],
    },
    { t: "num", key: "ribs", name: "几道棱", min: 5, max: 14, step: 1, at: 9, d: 0, roam: [7, 11] },
    {
      t: "num",
      key: "dots",
      name: "刺多密",
      min: 0,
      max: 1.6,
      step: 0.1,
      at: 0.8,
      u: "倍",
      d: 1,
      roam: [0.4, 1.1],
    },
    {
      t: "num",
      key: "bloom",
      name: "花多大",
      min: 0,
      max: 2,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.7, 1.4],
    },
    {
      t: "col",
      key: "petal",
      name: "花",
      at: "#ee8ea2",
      roam: ["#ee8ea2", "#f6cf5e", "#f0985f", "#fbeedd", "#de6f9c"],
    },
    {
      t: "col",
      key: "main",
      name: "仙人掌",
      at: "#72a874",
      roam: ["#72a874", "#8fb56c", "#6fa394", "#72a874", "#a3ba70"],
    },
    { t: "col", key: "spine", name: "刺", at: "#f1dfbf" },
  ],
  pieces: (v) =>
    kinds(
      (i) => ({
        key: `cactus|${i}|${JSON.stringify(v)}`,
        make(detail) {
          const l = lump(),
            r = dice(i * 149 + 47),
            main = dye(str(v, "main")),
            skin: Skin = {
              deep: blend(main, dye("#2f6a55"), 0.5),
              main,
              light: blend(main, dye("#d5e29a"), 0.45),
              spine: dye(str(v, "spine")),
            },
            H = num(v, "high"),
            F = num(v, "fat"),
            ribs = num(v, "ribs"),
            dots = num(v, "dots"),
            a0 = r() * 6.28,
            petal = dye(str(v, "petal")),
            S = 0.074 * num(v, "bloom"),
            bloom = (s: { at: T.Vector3; dir: T.Vector3 }, k: number, seed: number) => {
              if (S > 0.004)
                topFlower(l.leafy, {
                  at: s.at.clone().addScaledVector(s.dir, -0.004),
                  dir: s.dir,
                  size: S * k,
                  colour: petal,
                  detail,
                  seed,
                });
            },
            form = str(v, "form"),
            tilt = new T.Vector3(r.of(-0.05, 0.05), 0, r.of(-0.05, 0.05)),
            on = (t: number) =>
              tilt
                .clone()
                .multiplyScalar(t * t)
                .setY(-0.03 + (H + 0.03) * t);
          if (form === "pads") {
            pads(l.leafy, { H, F, skin, detail, dots, bloom, petal, seed: i });
            return l;
          }
          if (form === "candle") {
            /* 一把高高低低的细柱，挤在一起长 */
            const n = 4 + num(v, "arms");
            for (let k = 0; k < n; k++) {
              const r = dice(i * 149 + k * 41 + 700),
                a = a0 + k * 2.39996,
                d = F * 1.45 * Math.sqrt(k),
                y = H * (k ? r.of(0.42, 0.92) * (1 - 0.05 * k) : 1),
                thin = F * r.of(0.62, 0.76),
                x = Math.cos(a) * d,
                z = Math.sin(a) * d,
                end = column(l.leafy, {
                  path: [0, 0.35, 0.7, 1].map(
                    (t) =>
                      new T.Vector3(x * (1 + 0.3 * t * t), -0.03 + (y + 0.03) * t, z * (1 + 0.3 * t * t)),
                  ),
                  fat: thin,
                  ribs: Math.max(5, Math.round(ribs * 0.7)),
                  skin,
                  detail: detail === 0 && n > 5 ? 1 : detail,
                  dots: dots * 0.7,
                  seed: i * 13 + k,
                });
              if (k % 2 === 0) bloom(end, 0.8, k);
            }
            return l;
          }
          if (form !== "balls")
            bloom(
              column(l.leafy, {
                path: [on(0), on(0.35), on(0.7), on(1)],
                fat: F,
                ribs,
                skin,
                detail,
                dots,
                seed: i,
              }),
              1.1,
              i,
            );
          /* 胳膊：平着伸出来，拐个圆弯朝上 */
          const arms = form === "balls" ? 0 : num(v, "arms");
          for (let k = 0; k < arms; k++) {
            const r = dice(i * 149 + k * 31 + 90),
              a = a0 + (k % 2) * Math.PI + Math.floor(k / 2) * 1.2 + r.of(-0.3, 0.3),
              out = new T.Vector3(Math.cos(a), 0, Math.sin(a)),
              thin = F * r.of(0.52, 0.62),
              low = H * r.of(0.3, 0.52),
              far = F + thin * 1.6,
              tall = H * r.of(0.22, 0.36),
              root = on(low / H).addScaledVector(out, F * 0.5),
              end = column(l.leafy, {
                path: [
                  root,
                  root
                    .clone()
                    .addScaledVector(out, far * 0.62)
                    .add(new T.Vector3(0, thin * 0.12, 0)),
                  root
                    .clone()
                    .addScaledVector(out, far * 0.98)
                    .add(new T.Vector3(0, thin * 0.95, 0)),
                  root
                    .clone()
                    .addScaledVector(out, far * 1.02)
                    .add(new T.Vector3(0, thin + tall, 0)),
                ],
                fat: thin,
                ribs: Math.max(5, Math.round(ribs * 0.75)),
                skin,
                detail,
                dots,
                seed: i * 7 + k,
              });
            if ((k + i) % 3 === 0) bloom(end, 0.75, k);
          }
          /* 圆球：挨着柱子脚边 */
          const balls = Math.max(num(v, "balls"), form === "balls" ? 1 : 0),
            alone = form === "balls";
          for (let k = 0; k < balls; k++) {
            const r = dice(i * 149 + k * 37 + 140),
              a = a0 + 1.35 + k * 2.3 + r.of(-0.25, 0.25),
              /* 自成一窝的：正中一颗大的，小的围着它 */
              R = 0.1 * num(v, "ball") * (k ? r.of(0.55, 0.75) : alone ? 1.35 : r.of(0.95, 1.08)),
              d = alone ? (k ? 0.128 * num(v, "ball") + R * 0.9 : 0) : F * 0.9 + R * 1.02,
              x = Math.cos(a) * d,
              z = Math.sin(a) * d,
              tall = R * 1.62;
            bloom(
              column(l.leafy, {
                path: [
                  new T.Vector3(x, -R * 0.12, z),
                  new T.Vector3(x, tall * 0.35, z),
                  new T.Vector3(x, tall * 0.7, z),
                  new T.Vector3(x, tall, z),
                ],
                fat: R,
                ribs: ribs + 1,
                ball: true,
                skin,
                detail,
                dots,
                seed: i * 11 + k,
              }),
              k ? 0.7 : 0.95,
              k + 3,
            );
          }
          return l;
        },
      }),
      BEDS,
    ),
  lay: (site, v) =>
    settle(site, {
      kinds: BEDS,
      span: 0.35,
      foot: num(v, "fat") + 0.06 * (num(v, "balls") ? num(v, "ball") : 0),
      dark: 0.45,
      stem: { r: num(v, "fat") * 1.1, top: num(v, "high") },
    }),
};

export default rooted(cactus, { tall: 0.83 });
