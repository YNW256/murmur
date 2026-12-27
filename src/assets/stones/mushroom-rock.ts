import * as T from "three";
import { dice, place, Solid } from "../../engine/kit/clay";
import { num, str, type Asset } from "../../engine/things/types";
import { looks, stand } from "../scenes/common";
import { hew, hull, moved, rockInkOf, rockInks, rockLook } from "./rock";
import { stoneBlock } from "../../engine/kit/stone";
import { coverKnob, growKnob, growOn, mossOver, shaped } from "./traits";

const KINDS = 5;
/** 几根柱子各站在哪、有多大。第一根是主的 */
const CREW: [x: number, z: number, k: number][] = [
  [0, 0, 1],
  [0.36, 0.1, 0.66],
  [-0.3, 0.2, 0.5],
];
/** 蘑菇石：底下让风沙磨细了，顶上还扣着一大块，像一朵石头蘑菇。常常三两个站在一起 */
export const mushroomRock: Asset = {
  id: "mushroom-rock",
  name: "蘑菇石",
  group: "stone",
  place: "point",
  span: 0.5,
  knobs: [
    { t: "num", key: "count", name: "几个", min: 1, max: 3, step: 1, at: 2, d: 0, roam: [0.7, 3.4] },
    {
      t: "num",
      key: "tall",
      name: "多高",
      min: 0.4,
      max: 1.6,
      step: 0.05,
      at: 0.85,
      u: "米",
      d: 2,
      roam: [0.65, 1.1],
    },
    {
      t: "num",
      key: "cap",
      name: "顶多宽",
      min: 0.6,
      max: 1.6,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.8, 1.3],
    },
    {
      t: "num",
      key: "neck",
      name: "脖子多粗",
      min: 0.4,
      max: 1.6,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.75, 1.3],
    },
    { t: "num", key: "layers", name: "几层", min: 1, max: 6, step: 1, at: 3, d: 0, roam: [1.6, 5.4] },
    coverKnob(0.5, -0.35),
    growKnob(["none", "tuft", "fern", "bloom", "sprout"], ["none", "none", "sprout", "tuft", "bloom"]),
    ...rockInks(undefined, ["warm", "warm", "ochre", "ochre", "rose", "rose", "pale"]),
  ],
  rock: {},
  sown: { many: 1.1, tall: 1.05 },
  staging: { as: ["hero", "far"], mood: ["valley", "wild", "coast", "ruin"], wide: 0.55 },
  pieces: (v) =>
    looks(
      "mushroom-rock",
      v,
      (l, i, detail) => {
        const r = dice(i * 239 + 11),
          c = rockInkOf(v),
          far = detail === 2;
        for (let k = 0; k < num(v, "count"); k++) {
          const [x, z, size] = CREW[k],
            q = i % 2 ? -1 : 1,
            K = size * r.of(0.92, 1.08),
            H = num(v, "tall") * K,
            neck = 0.115 * num(v, "neck") * (0.5 + K * 0.5),
            wide = 0.29 * num(v, "cap") * (0.35 + K * 0.65),
            up = H * r.of(0.56, 0.64),
            seed = i * 31 + k * 7,
            look = rockLook(c, { height: H, seed, round: 0.24 }),
            home = new T.Matrix4().makeTranslation(x * q, 0, z);
          /* 底座：脚下撑开，往上收成细脖子 */
          const foot = hull({
            size: [neck * 1.95, up * 0.55, neck * 1.75],
            profile: (t) => 1 - 0.52 * Math.max(0, t) ** 0.7,
            cuts: far ? 9 : 15,
            uneven: 0.4,
            chips: far ? 0 : 4,
            seed,
          });
          hew(moved(foot, home), look, l.solid);
          const stem = stoneBlock({
            size: [neck * r.of(0.95, 1.08), up * 0.72, neck * r.of(0.9, 1.05)],
            cuts: far ? 8 : 13,
            uneven: 0.3,
            seed: seed + 3,
            sunk: 0.12,
            flatTop: 0.06,
          });
          hew(
            moved(stem, home.clone().multiply(place([r.of(-0.01, 0.01), up * 0.36, r.of(-0.01, 0.01)]))),
            {
              ...look,
              seed: seed + 3,
              hideBelow: undefined,
              open: (p) => 1 - 0.32 * Math.max(0, (p.y - up * 0.72) / (up * 0.3)),
            },
            l.solid,
          );
          /* 顶：扁扁的一大块，肚子最宽，底下往里收 */
          const cap = moved(
              stoneBlock({
                size: [wide * r.of(0.95, 1.1), H - up * 0.93, wide * r.of(0.84, 0.98)],
                cuts: far ? 13 : 24,
                uneven: 0.35,
                seed: seed + 5,
                sunk: 0.16,
                flatTop: 0.1,
              }),
              home
                .clone()
                .multiply(
                  place(
                    [r.of(-0.03, 0.03) * K, up * 0.93, r.of(-0.02, 0.02) * K],
                    r() * 6,
                    1,
                    r.of(-0.05, 0.05),
                    r.of(-0.08, 0.08),
                  ),
                ),
            ),
            paint = {
              ...look,
              seed: seed + 5,
              hideBelow: undefined,
              /* 帽子自己算高低：底下冷，顶上暖 */
              face: (n: T.Vector3, p: T.Vector3, luck: number) =>
                look.face(n, new T.Vector3(p.x, (p.y - up * 0.9) * 1.7, p.z), luck),
              open: () => 1,
            },
            layers = num(v, "layers");
          let top = cap;
          if (layers > 1 && !far) top = strataOf(l.solid, cap, layers, up * 0.93, H, paint, seed, detail);
          else hew(cap, paint, l.solid);
          if (!k || size > 0.6) mossOver(l.solid, top, num(v, "cover") * 0.7, H, seed, detail);
          if (!k) growOn(l, str(v, "grow"), top, { seed, detail, k: 1.5, off: 0.12 });
        }
      },
      KINDS,
    ),
  lay(site, v) {
    const r = dice(site.seed * 83 + 9),
      i = site.seed % KINDS,
      q = i % 2 ? -1 : 1,
      crew = CREW.slice(0, num(v, "count"));
    return stand(site, 0.5, {
      puts: [{ piece: i, m: new T.Matrix4(), tint: r.of(0.97, 1.04) }],
      feet: crew.map(([x, z, k]) => ({
        x: x * q,
        z,
        rx: 0.215 * num(v, "neck") * (0.5 + k * 0.5),
        rz: 0.19 * num(v, "neck") * (0.5 + k * 0.5),
        bare: 0.1,
        trim: 0.6,
        dark: 0.55,
      })),
      blocks: crew.map(([x, z, k]) => ({
        t: "post" as const,
        x: x * q,
        z,
        r: 0.16 * num(v, "neck"),
        top: num(v, "tall") * k,
      })),
    });
  },
};
/** 帽子上的层理：一层探出来一层缩进去 */
const strataOf = (
  into: Parameters<typeof shaped>[0],
  cap: Parameters<typeof shaped>[1],
  layers: number,
  low: number,
  high: number,
  look: Parameters<typeof shaped>[3]["look"],
  seed: number,
  detail: Parameters<typeof shaped>[3]["detail"],
) => {
  /* shaped 从地面算起分层，所以先把帽子放到地上，分好再抬回去 */
  const down = moved(cap, new T.Matrix4().makeTranslation(0, -low, 0)),
    up = new T.Matrix4().makeTranslation(0, low, 0),
    one = new Solid(),
    top = shaped(one, down, "strata", {
      h: high - low,
      seed,
      detail,
      layers,
      inn: 0.015,
      flip: true,
      look: { ...look, face: (n, p, luck) => look.face(n, new T.Vector3(p.x, p.y + low, p.z), luck) },
    });
  into.add(one, up);
  return moved(top, up);
};

export default mushroomRock;
