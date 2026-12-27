import * as T from "three";
import { blend, dice, ink, lump, smooth, type Leafy } from "../../engine/kit/clay";
import { num, str, when, type Asset } from "../../engine/things/types";
import { facing, SHAPES } from "./blade";
import { BEDS, inkOf, kinds, settle, dyes } from "./common";

type Sword = {
  /** 最宽处的一半，占长度 */ half: number;
  /** 多厚，占宽度 */ thick: number;
  /** 往外弯多少 */ bow: number;
  /** 浅边多宽，占半宽 */ rim: number;
  rows: number;
};
import { stalk } from "./arrange";
import { pom } from "./cluster";
/**
 * 一片厚剑叶：面上微微凹，背上鼓一道棱，两边一道真的浅边。
 * 薄片做不出龙舌兰的肉，所以它有正反两面。
 */
const sword = (
  into: Leafy,
  s: Sword,
  tone: { root: T.Color; tip: T.Color; rim: T.Color; back: T.Color },
  m: T.Matrix4,
  o: { puff: T.Vector3; luck: number },
) => {
  const N = new T.Matrix3().getNormalMatrix(m),
    p = new T.Vector3(),
    n = new T.Vector3(),
    side = 1 - s.rim,
    /* 截面一圈：[横着走到几成, 高低, 朝向横, 朝向竖, 哪种颜色] */
    ring: [number, number, number, number, 0 | 1 | 2][] = [
      [-side, 0.12, 0.25, 1, 0],
      [0, -0.16, 0, 1, 0],
      [side, 0.12, -0.25, 1, 0],
      [side, 0.12, 0.3, 0.9, 1],
      [1, -0.06, 0.7, 0.5, 1],
      [1, -0.06, 0.8, -0.4, 2],
      [0, -1, 0, -1, 2],
      [-1, -0.06, -0.8, -0.4, 2],
      [-1, -0.06, -0.7, 0.5, 1],
      [-side, 0.12, -0.3, 0.9, 1],
    ],
    strips = [
      [0, 1],
      [1, 2],
      [3, 4],
      [5, 6],
      [6, 7],
      [8, 9],
    ];
  let last: number[] = [];
  for (let i = 0; i <= s.rows; i++) {
    const t = 1 - (1 - i / s.rows) ** 1.8,
      w = s.half * Math.max(0.03, SHAPES.sword(t)),
      /* 根部最厚，梢头薄 */
      h = w * s.thick * (1.15 - 0.6 * t),
      y = -s.bow * t * t,
      ids = ring.map(([x, up, nx, ny, kind]) => {
        p.set(t, y + up * h, x * w).applyMatrix4(m);
        n.set(2 * s.bow * t * ny, ny, nx)
          .normalize()
          .applyMatrix3(N)
          .normalize()
          .lerp(o.puff, kind === 2 ? 0.55 : 0.72)
          .normalize();
        const c =
          kind === 1
            ? blend(tone.root, tone.rim, smooth(0.02, 0.3, t))
            : kind === 2
              ? blend(tone.root, tone.back, smooth(0, 0.7, t))
              : blend(tone.root, tone.tip, smooth(0, 0.85, t));
        return into.put({ p: [p.x, p.y, p.z], n: [n.x, n.y, n.z], ink: c }, [p.x, p.y, p.z], 0.35, t, o.luck);
      });
    if (i)
      for (const [a, b] of strips) {
        into.tri(last[a], last[b], ids[a]);
        into.tri(last[b], ids[b], ids[a]);
      }
    last = ids;
  }
};

/** 剑叶丛：像龙舌兰，一圈圈厚叶子往外张，叶边一道浅边 */
export const agave: Asset = {
  id: "agave",
  name: "剑叶丛",
  group: "plant",
  place: "point",
  span: 0.36,
  looks: 8,
  plain: 70,
  styles: [{ name: "抽花杆", values: { mast: 0.95 }, wild: 30 }],
  staging: {
    clime: "hot",
    as: ["far", "near"],
    mood: ["coast", "garden", "ruin", "camp"],
    wide: 0.36,
    most: 4,
  },
  knobs: [
    { t: "num", key: "leaves", name: "几片叶子", min: 6, max: 34, step: 1, at: 13, d: 0, roam: [10, 16] },
    {
      t: "num",
      key: "length",
      name: "叶子多长",
      min: 0.2,
      max: 0.8,
      step: 0.02,
      at: 0.38,
      u: "米",
      d: 2,
      roam: [0.26, 0.5],
    },
    {
      t: "num",
      key: "plump",
      name: "叶子多宽",
      min: 0.5,
      max: 1.8,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.66, 1.5],
    },
    {
      t: "num",
      key: "thick",
      name: "叶子多厚",
      min: 0.2,
      max: 1.2,
      step: 0.05,
      at: 0.55,
      d: 2,
      roam: [0.35, 0.8],
    },
    {
      t: "num",
      key: "open",
      name: "张得多开",
      min: 0.2,
      max: 1.2,
      step: 0.05,
      at: 0.8,
      d: 2,
      roam: [0.55, 1.05],
    },
    {
      t: "num",
      key: "bow",
      name: "往外弯",
      min: -0.3,
      max: 0.5,
      step: 0.02,
      at: 0.06,
      d: 2,
      roam: [-0.14, 0.26],
    },
    { t: "num", key: "rim", name: "浅边多宽", min: 0, max: 0.5, step: 0.02, at: 0.12, d: 2, roam: [0, 0.2] },
    { t: "num", key: "mast", name: "花杆多高", min: 0, max: 1.4, step: 0.05, at: 0, u: "米", d: 2 },
    when("mast", 0, {
      t: "col",
      key: "bloom",
      name: "花",
      at: "#f3cf62",
      roam: ["#f3cf62", "#ee9a66", "#f6e6a0"],
    }),
    ...dyes(
      "leaf",
      [
        ["edge", "浅边"],
        ["light", "里圈嫩叶"],
        ["main", "叶子"],
        ["deep", "叶根和背面"],
      ],
      ["#e3ecb4", "#aed79a", "#74b488", "#468874"],
      [
        /* 黄边、灰蓝、嫩绿、晒红了边的 */
        ["#f4e07c", "#9fcf86", "#5fa46c", "#3b7d5f"],
        ["#dce9e2", "#b5d0cb", "#83aeb0", "#547f8b"],
        ["#f0f0b8", "#cfe28a", "#97c06a", "#5f955c"],
        ["#eaa78f", "#bfd6a0", "#86b184", "#54846e"],
      ],
    ),
  ],
  pieces: (v) =>
    kinds(
      (i) => ({
        key: `agave|${i}|${JSON.stringify(v)}`,
        make(detail) {
          const l = lump(),
            r = dice(i * 59 + 43),
            { deep, main, light } = inkOf(v),
            n = num(v, "leaves"),
            turn = r() * 6.28;
          for (let k = 0; k < n; k++) {
            /* 从里往外：里圈立着短一点，外圈快躺平 */
            const q = (k + 0.4) / n,
              a = turn + k * 2.39996 + (r() - 0.5) * 0.16,
              lean = Math.min(1.5, (0.12 + 1.2 * q) * num(v, "open") + r.of(-0.05, 0.05)),
              out = new T.Vector3(Math.cos(a), 0, Math.sin(a)),
              along = out.clone().multiplyScalar(Math.sin(lean)).setY(Math.cos(lean)),
              face = out.clone().multiplyScalar(-Math.cos(lean)).setY(Math.sin(lean)),
              long =
                num(v, "length") *
                (0.8 + 0.26 * Math.sin(Math.PI * Math.min(1, q * 0.75 + 0.1))) *
                r.of(0.94, 1.06),
              body = blend(ink(main), ink(light), (1 - q) * 0.75 + r.of(-0.08, 0.08));
            sword(
              l.leafy,
              {
                half: 0.24 * num(v, "plump"),
                thick: num(v, "thick"),
                bow: num(v, "bow"),
                rim: detail === 2 ? 0 : num(v, "rim"),
                rows: [9, 5, 2][detail],
              },
              {
                root: blend(body, ink(deep), 0.72),
                tip: blend(body, ink(light), 0.4),
                rim: ink(str(v, "edge")),
                back: blend(body, ink(deep), 0.55),
              },
              facing(
                out
                  .clone()
                  .multiplyScalar(0.03 + 0.03 * q)
                  .setY(0.03 - 0.02 * q),
                along,
                face,
                long,
              ),
              { puff: new T.Vector3(out.x * 0.35, 1, out.z * 0.35).normalize(), luck: r() },
            );
          }
          /* 龙舌兰几十年开一回花：一根高杆，顶上几层平平伸开的小枝，枝头托着一团花 */
          const mast = num(v, "mast");
          if (mast > 0.05) {
            const r = dice(i * 59 + 300),
              lean = new T.Vector3(r.of(-0.06, 0.06), 0, r.of(-0.06, 0.06)),
              luck = r(),
              bloom = ink(str(v, "bloom")),
              stem = stalk(l.leafy, {
                path: [
                  new T.Vector3(),
                  lean
                    .clone()
                    .multiplyScalar(0.3)
                    .setY(mast * 0.5),
                  lean.clone().setY(mast),
                ],
                radius: (t) => 0.016 * (1 - 0.55 * t),
                low: main,
                high: light,
                rows: [6, 4, 2][detail],
                around: [6, 4, 3][detail],
                sway: 0.5,
                luck,
              }),
              arms = detail === 2 ? 5 : 9;
            for (let k = 0; k < arms; k++) {
              const t = 0.56 + 0.44 * (k / (arms - 1)),
                p = stem.getPointAt(t),
                a = k * 2.39996,
                far = mast * 0.2 * (1.15 - t) * 1.9 * (k === arms - 1 ? 0 : 1),
                out = new T.Vector3(Math.cos(a), 0, Math.sin(a)),
                end = p
                  .clone()
                  .addScaledVector(out, far)
                  .add(new T.Vector3(0, far * 0.42 + 0.02, 0));
              if (far > 0.01)
                stalk(l.leafy, {
                  path: [
                    p,
                    p
                      .clone()
                      .lerp(end, 0.6)
                      .add(new T.Vector3(0, -far * 0.08, 0)),
                    end,
                  ],
                  radius: () => 0.0065,
                  low: main,
                  high: light,
                  rows: 2,
                  around: 3,
                  hub: p,
                  sway: 0.5,
                  luck,
                });
              pom(l.leafy, {
                at: end.clone().add(new T.Vector3(0, 0.02, 0)),
                dir: new T.Vector3(out.x * 0.2, 1, out.z * 0.2).normalize(),
                size: 0.045 * (1.2 - 0.4 * t) * mast ** 0.5,
                low: blend(bloom, ink("#a9a34e"), 0.55),
                high: bloom,
                detail,
                hub: p,
                sway: 0.5,
                luck,
                seed: i * 7 + k,
              });
            }
          }
          return l;
        },
      }),
      BEDS,
    ),
  lay: (site) =>
    settle(site, {
      kinds: BEDS,
      span: 0.36,
      foot: 0.09,
      clear: 1,
      bare: 0.01,
      lush: 0.05,
      dark: 0.45,
      stem: { r: 0.06, top: 0.2 },
    }),
};

export default agave;
