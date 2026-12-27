import * as T from "three";
import { blend, dice, ink, lump, smooth, type Dice, type Lump, type Solid } from "../../engine/kit/clay";
import { carve, chisel, type Cut } from "../../engine/kit/stone";
import { num, str, type Asset, type Detail, type Values } from "../../engine/things/types";
import { looks, stand } from "../scenes/common";
import { cutsOf } from "./traits";
import { askew, dome, hew, hull, rockInkOf, rockInks, rockLook } from "./rock";

const KINDS = 4,
  UP = new T.Vector3(0, 1, 0);
/** 几种水晶：紫、天青、粉、浅绿、蜜黄、白。各是晶体、照亮的尖、根上深的 */
const GEMS: [string, string, string][] = [
  ["#a795d6", "#d8cdf2", "#7a6bb0"],
  ["#a795d6", "#d8cdf2", "#7a6bb0"],
  ["#86bdd6", "#cbe8ee", "#5b8fb0"],
  ["#e2a3b8", "#f7d3dc", "#b5748f"],
  ["#93c9a4", "#d2efcf", "#639c84"],
  ["#e6c078", "#f8e5b4", "#bd8d58"],
  ["#cfd8e2", "#f3f6f7", "#a2adc2"],
];
/** 一根六棱的晶柱：从 at 朝 dir 长出去，顶上斜斜地收成一个尖，尖不在正中 */
const shard = (
  into: Solid,
  v: Values,
  o: { at: T.Vector3; dir: T.Vector3; long: number; fat: number; seed: number; detail: Detail },
) => {
  const r = dice(o.seed * 31 + 7),
    [body, light, deep] = ["gem", "gemLight", "gemDeep"].map((k) => ink(str(v, k))),
    { long, fat } = o,
    turn = r() * 6.283,
    cuts: Cut[] = [],
    tip = Math.min(long * 0.42, fat * r.of(1.5, 2.1));
  for (let k = 0; k < 6; k++) {
    const a = turn + (k / 6) * 6.283 + r.of(-0.1, 0.1),
      c = Math.cos(a),
      s = Math.sin(a),
      wide = fat * r.of(0.84, 1.04);
    /* 柱身往上略粗一点，再由六个斜面收成尖 */
    cuts.push({ n: new T.Vector3(c, -0.035, s).normalize(), d: wide });
    const n = new T.Vector3(c * tip, fat * r.of(0.8, 1.15), s * tip).normalize();
    cuts.push({ n, d: n.y * long });
  }
  const look = chisel(
    carve([fat * 1.5, long, fat * 1.5], [...cuts, { n: UP.clone().negate(), d: fat * 0.5 }]),
    {
      /* 白天是普通的颜色，天黑了自己微微地亮 */
      stuff: "glow",
      bevel: o.detail === 2 ? 0 : Math.min(0.004, fat * 0.08),
      seed: o.seed,
      round: 0.1,
      face: (n, at, luck) =>
        blend(
          blend(deep, body, smooth(0, long * 0.55, at.y)),
          light,
          smooth(0.2, 0.95, n.y) * 0.5 + luck * 0.5 + smooth(long * 0.5, long, at.y) * 0.12,
        ),
      edge: (n, at) =>
        blend(
          blend(body, light, 0.35 + 0.5 * smooth(0, long, at.y)),
          ink("#ffffff"),
          0.12 + 0.12 * Math.max(0, n.y),
        ),
      open: () => 1.02,
    },
  );
  into.add(
    look,
    new T.Matrix4().compose(
      o.at,
      new T.Quaternion().setFromUnitVectors(UP, o.dir.clone().normalize()),
      new T.Vector3(1, 1, 1),
    ),
  );
};
/** 一簇：中间一根高的，周围的越往外越矮、越往外倒 */
const bunch = (
  l: Lump,
  v: Values,
  o: {
    at: T.Vector3;
    up: T.Vector3;
    count: number;
    tall: number;
    wide: number;
    seed: number;
    detail: Detail;
  },
  r: Dice,
) => {
  const side = new T.Vector3().crossVectors(o.up, new T.Vector3(0.3, 0.1, 0.94)).normalize(),
    other = new T.Vector3().crossVectors(o.up, side);
  for (let k = 0; k < o.count; k++) {
    const q = Math.sqrt(k / Math.max(1, o.count)),
      a = k * 2.399963 + o.seed,
      out = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(other, Math.sin(a)),
      long = o.tall * (k ? (1 - 0.62 * q) * r.of(0.72, 1.12) : 1);
    shard(l.solid, v, {
      at: o.at.clone().addScaledVector(out, o.wide * q),
      dir: o.up.clone().addScaledVector(out, (0.12 + 0.85 * q) * num(v, "spread") * r.of(0.7, 1.2)),
      long,
      fat: long * r.of(0.15, 0.19) * num(v, "thick") + 0.008,
      seed: o.seed * 17 + k,
      detail: o.detail,
    });
  }
};
/** 水晶簇：石头里长出来的一丛六棱晶柱；也有一根独大的，也有敲开的晶洞。天黑了自己微微发亮 */
export const crystal: Asset = {
  id: "crystal",
  name: "水晶簇",
  group: "stone",
  place: "point",
  span: 0.4,
  knobs: [
    {
      t: "sel",
      key: "kind",
      name: "怎么长",
      at: "bunch",
      options: [
        ["bunch", "一丛"],
        ["lone", "一根独大"],
        ["geode", "敲开的晶洞"],
      ],
      roam: ["bunch", "bunch", "lone", "geode", "geode"],
    },
    {
      t: "num",
      key: "tall",
      name: "多高",
      min: 0.2,
      max: 1.2,
      step: 0.02,
      at: 0.52,
      u: "米",
      d: 2,
      roam: [0.4, 0.72],
    },
    { t: "num", key: "count", name: "几根", min: 1, max: 16, step: 1, at: 8, d: 0, roam: [5, 12] },
    {
      t: "num",
      key: "thick",
      name: "多粗",
      min: 0.5,
      max: 1.8,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.8, 1.35],
    },
    {
      t: "num",
      key: "spread",
      name: "往外散多开",
      min: 0,
      max: 1.6,
      step: 0.05,
      at: 0.8,
      d: 2,
      roam: [0.5, 1.1],
    },
    { t: "num", key: "shine", name: "灯多亮", min: 0, max: 1.5, step: 0.05, at: 0.45, u: "倍", d: 2 },
    ...(
      [
        ["gem", "水晶"],
        ["gemLight", "亮的面"],
        ["gemDeep", "根上"],
      ] as const
    ).map(([key, name], i) => ({
      t: "col" as const,
      key,
      name,
      at: GEMS[0][i],
      roam: GEMS.map((g) => g[i]),
      tie: "gem",
      zone: "whole" as const,
    })),
    ...rockInks(undefined, ["warm", "warm", "blue", "pale", "dark"]),
  ],
  rock: {},
  sown: { many: 1.1, tall: 0.95 },
  staging: { as: ["hero", "near", "far"], mood: ["valley", "wild", "ruin", "winter", "festival"], wide: 0.4 },
  pieces: (v) =>
    looks(
      "crystal",
      v,
      (l, i, detail) => {
        const r = dice(i * 211 + 19),
          kind = str(v, "kind"),
          tall = num(v, "tall"),
          count = detail === 2 ? Math.min(5, num(v, "count")) : num(v, "count"),
          c = rockInkOf(v);
        if (kind === "geode") {
          /* 一块圆石斜着敲开，里头一圈浅色的壳，壳里挤满短短的晶柱 */
          const R = 0.24 + tall * 0.12,
            whole = hull({
              size: [R * 1.12, R * 1.5, R],
              profile: dome(2.3, 0.55),
              cuts: detail === 2 ? 14 : 26,
              uneven: 0.35,
              chips: detail === 2 ? 0 : 8,
              seed: i * 41 + 3,
            }),
            n = askew(new T.Vector3(0, 0.62, 0.78), 0.16, r() * 6.283),
            d = R * 0.52,
            look = rockLook(c, { height: R * 1.5, seed: i }),
            cutFace = (p: T.Vector3) => p.dot(n) > d - 0.001,
            half = carve([R * 2, R * 2, R * 2], [...cutsOf(whole), { n, d }]),
            shell = ink(str(v, "gemLight")),
            pale = blend(shell, ink("#f4ead9"), 0.6);
          hew(half, { ...look, hide: (f) => f.dot(n) > 0.98 }, l.solid);
          const rim = half.faces.reduce((a, f) => (f.n.dot(n) > a.n.dot(n) ? f : a)),
            pts = rim.ring.map((k) => half.points[k]).filter(cutFace),
            mid = pts.reduce((s, p) => s.add(p), new T.Vector3()).divideScalar(pts.length),
            deep = ink(str(v, "gemDeep")),
            /* 壳里头是凹进去的：一圈米白的壳边，一圈浅的，再往里就深了。每一道边都是清楚的，不晕开 */
            bands: [from: [k: number, sink: number], to: [k: number, sink: number], colour: T.Color][] = [
              [[1, 0], [0.9, 0.004], pale],
              [[0.9, 0.004], [0.83, 0.03], blend(shell, pale, 0.25)],
              [[0.83, 0.03], [0.72, 0.22], blend(shell, deep, 0.72)],
              [[0.72, 0.22], [0.42, 0.42], deep.clone().multiplyScalar(0.8)],
            ],
            spot = (e: T.Vector3, k: number, sink: number) =>
              mid
                .clone()
                .lerp(e, k)
                .addScaledVector(n, -sink * R),
            /* 朝里：碗底朝外，碗壁朝着正中 */
            put = (p: T.Vector3, face: T.Vector3, col: T.Color) =>
              l.solid.put(
                { p: [p.x, p.y, p.z], n: [face.x, face.y, face.z], ink: col, skin: [p.x, p.y], open: 0.9 },
                "plaster",
                5,
              ),
            wall = (q: [number, number], col: T.Color) =>
              pts.map((e) => {
                const inn = mid.clone().sub(e).normalize();
                return put(
                  spot(e, ...q),
                  n
                    .clone()
                    .addScaledVector(inn, q[1] > 0.01 ? 0.9 : 0)
                    .normalize(),
                  col,
                );
              }),
            rows = bands.map(([a, b, col]) => [wall(a, col), wall(b, col)]),
            floor = rows[rows.length - 1][1],
            heart = put(mid.clone().addScaledVector(n, -0.5 * R), n, deep.clone().multiplyScalar(0.72)),
            m = pts.length;
          for (let q = 0; q < m; q++) {
            const e = (q + 1) % m;
            for (const [a, b] of rows) l.solid.quad(a[q], a[e], b[e], b[q]);
            l.solid.tri(floor[q], floor[e], heart);
          }
          /* 晶柱贴着碗壁一圈圈长，都朝着正中探出来，越靠边越短 */
          const many = detail === 2 ? 8 : 14 + Math.round(count * 0.8),
            aim = mid.clone().addScaledVector(n, R * 0.75);
          for (let k = 0; k < many; k++) {
            const q = Math.sqrt((k + 0.5) / many) * 0.76,
              a = (((k * 0.618034 + i * 0.13) % 1) + 1) % 1,
              e0 = Math.floor(a * m),
              e = pts[e0].clone().lerp(pts[(e0 + 1) % m], a * m - e0),
              at = spot(e, q, q > 0.72 ? 0.2 : 0.42 + (0.72 - q) * 0.1);
            shard(l.solid, v, {
              at,
              dir: aim
                .clone()
                .sub(at)
                .add(new T.Vector3(r.of(-0.08, 0.08), r.of(-0.05, 0.08), 0)),
              long: R * r.of(0.42, 0.62) * (1.1 - q * 0.45),
              fat: R * r.of(0.1, 0.135) * num(v, "thick"),
              seed: i * 53 + k,
              detail: detail === 0 ? 0 : 2,
            });
          }
          return;
        }
        /* 底下趴着一两块石头，晶柱从石头里长出来 */
        const h = 0.13 + tall * 0.12;
        for (let k = 0; k < 2; k++) {
          const b = hull({
              size: k ? [0.13, h * 0.7, 0.11] : [0.21 * r.of(0.95, 1.1), h, 0.18],
              profile: dome(2.6, 0.5),
              cuts: detail === 2 ? 12 : 20,
              uneven: 0.5,
              chips: detail === 2 ? 0 : 6,
              seed: i * 37 + k * 5 + 1,
            }),
            one = lump();
          hew(b, rockLook(c, { height: h, seed: i * 3 + k }), one.solid);
          const a = i * 1.7 + 0.8;
          l.solid.add(
            one.solid,
            new T.Matrix4().makeTranslation(k ? Math.cos(a) * 0.23 : 0, 0, k ? Math.sin(a) * 0.17 : 0),
          );
        }
        if (kind === "lone") {
          shard(l.solid, v, {
            at: new T.Vector3(0, h * 0.35, 0),
            dir: askew(UP, r.of(0.05, 0.16), r() * 6.283),
            long: tall * 1.12,
            fat: tall * 0.17 * num(v, "thick") + 0.01,
            seed: i * 91 + 2,
            detail,
          });
          bunch(
            l,
            v,
            {
              at: new T.Vector3(0, h * 0.5, 0),
              up: UP.clone(),
              count: Math.max(3, Math.round(count * 0.6)) + 1,
              tall: tall * 0.44,
              wide: 0.2,
              seed: i * 7 + 3,
              detail,
            },
            r,
          );
          return;
        }
        bunch(
          l,
          v,
          {
            at: new T.Vector3(0, h * 0.4, 0),
            up: askew(UP, 0.08, r() * 6.283),
            count,
            tall,
            wide: 0.15,
            seed: i * 7 + 1,
            detail,
          },
          r,
        );
      },
      KINDS,
    ),
  lay(site, v) {
    const r = dice(site.seed * 73 + 5),
      tall = num(v, "tall"),
      geode = str(v, "kind") === "geode",
      R = geode ? 0.24 + tall * 0.12 : 0.2;
    return stand(site, 0.4, {
      puts: [{ piece: site.seed % KINDS, m: new T.Matrix4(), tint: r.of(0.97, 1.04) }],
      feet: [{ x: 0, z: 0, rx: R * 1.02, rz: R * 0.92, bare: 0.09, trim: 0.55, dark: 0.5 }],
      blocks: [
        { t: "ball", x: 0, y: 0.05, z: 0, r: R },
        ...(geode ? [] : [{ t: "post" as const, x: 0, z: 0, r: 0.1, top: tall * 0.8 }]),
      ],
      lamps:
        num(v, "shine") > 0
          ? [
              {
                x: 0,
                y: geode ? 0.3 : tall * 0.6,
                z: geode ? 0.12 : 0,
                r: 0.6,
                colour: str(v, "gemLight"),
                power: num(v, "shine"),
                body: 0.16,
              },
            ]
          : undefined,
    });
  },
};

export default crystal;
