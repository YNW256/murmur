import { loose, rooted } from "../props/rooted";
import * as T from "three";
import { blend, dice, ink, lump, place, smooth, Solid } from "../../engine/kit/clay";
import {
  num,
  on,
  str,
  type Asset,
  type Block,
  type Foot,
  type Lamp,
  type Piece,
  type Put,
} from "../../engine/things/types";
import { colour, count, metres } from "../houses/common";
import { woodInk } from "../houses/wall";
import { may, tones } from "../fences/dress";
import { GLOWS, lampKnobs, paper } from "../props/lanterns";
import { turn } from "../props/turn";
import { berry } from "./crops";
import { luckOf } from "../fences/run";
import { star } from "../winter/festive";
import { cord, looks, pole, vec, wraps } from "./common";

const SPAN = 0.35,
  LOOKS = 3;
/** 小旗子的几种颜色，都偏灰偏柔 */
const FLAGS = ["#dd8a78", "#f0cf8c", "#8fb6ae", "#f3ece0", "#a9b7d4"];

/** 灯串：一根根杆子之间挂着小圆灯，沿着笔迹一直拉过去；点一下就是两根杆一串灯 */
export const stringLights: Asset = {
  id: "string-lights",
  name: "灯串",
  group: "lamp",
  place: "line",
  span: SPAN,
  knobs: [
    {
      t: "sel",
      key: "kind",
      name: "挂什么灯",
      at: "bulb",
      options: [
        ["bulb", "圆灯泡"],
        ["paper", "小纸灯笼"],
        ["star", "星星"],
        ["flag", "灯泡夹小旗"],
      ],
      roam: ["paper", "flag", "bulb", "bulb", "star"],
    },
    may(metres("gap", "隔多远一根杆", 0.6, 3, 1.3, 0.05), [1.1, 1.5]),
    may(metres("tall", "杆多高", 0.5, 2, 1, 0.02), [0.84, 1.2]),
    {
      t: "sel",
      key: "pole",
      name: "杆子",
      at: "wood",
      options: [
        ["wood", "圆木"],
        ["bamboo", "竹竿"],
        ["white", "刷白的"],
      ],
      roam: ["bamboo", "white", "wood", "wood"],
    },
    may(metres("thick", "杆多粗", 0.02, 0.1, 0.052, 0.002), [0.038, 0.062]),
    {
      t: "num",
      key: "sag",
      name: "绳子垂多少",
      min: 0,
      max: 0.5,
      step: 0.01,
      at: 0.16,
      d: 2,
      roam: [0.08, 0.27],
    },
    may(count("bulbs", "一段几盏灯", 1, 14, 6), [4, 9]),
    may(metres("bulb", "灯多大", 0.015, 0.09, 0.045, 0.001), [0.036, 0.054]),
    { t: "tog", key: "mixed", name: "灯有几种颜色", at: false, roam: 0.45 },
    { t: "num", key: "lean", name: "歪多少", min: 0, max: 1, step: 0.05, at: 0.4, d: 2, roam: [0.1, 0.8] },
    ...lampKnobs(0.4, 1.2, GLOWS),
    may(colour("wood", "木头", "#b98462"), ["#b98462", "#b98462", "#a0735a", "#cda57c", "#a4998b"]),
  ],
  staging: { as: ["fence", "lamp"], mood: ["festival", "garden", "camp", "village", "winter"], wide: 0.12 },
  pieces: (v) =>
    looks(
      "string-pole",
      { pole: v.pole, tall: v.tall, thick: v.thick, wood: v.wood },
      (l, i, detail) => {
        const R = num(v, "thick"),
          H = num(v, "tall"),
          kind = str(v, "pole");
        if (kind === "bamboo") {
          /* 竹竿：细一点，隔一截鼓一道节，顶上斜着削 */
          const green = ink("#b9bd78").lerp(ink(str(v, "wood")), 0.2),
            pale = blend(green, ink("#f2efc6"), 0.5),
            deep = blend(green, ink("#6f7450"), 0.45),
            r = R * 0.8,
            n = Math.max(3, Math.round(H / 0.24));
          turn(
            {
              steps: [
                { r, y: -0.14, edge: 0 },
                ...Array.from({ length: n }, (_, k) => {
                  const y = (H * (k + 0.6 + (i % 3) * 0.1)) / (n + 0.3);
                  return [
                    { r: r * 0.97, y: y - 0.008, edge: 0 },
                    { r: r * 1.13, y, edge: detail === 2 ? 0 : 0.004 },
                    { r: r * 0.95, y: y + 0.008, edge: 0 },
                  ];
                }).flat(),
                { r: r * 0.92, y: H, edge: 0 },
                { r: 0.001, y: H + 0.002, edge: 0 },
              ],
              sides: detail === 2 ? 6 : 9,
              rib: 0,
              wobble: 0.01,
              face: (e, p) => blend(blend(green, pale, smooth(0.2, 1, e.y)), deep, smooth(0.3, 0, p.y) * 0.4),
              edge: () => deep,
              stuff: "wood",
              round: 0.8,
              seed: i + 3,
              detail,
            },
            l.solid,
          );
        } else
          pole(l.solid, vec(0, -0.14, 0), vec(0, H, 0), {
            from: R * 1.08,
            to: R * 0.94,
            colours: kind === "white" ? tones("#e9e2d4", "#fbf6ea") : woodInk(str(v, "wood")),
            seed: i * 5 + 2,
            detail,
            sides: 8,
          });
        wraps(l.solid, {
          m: place([0, H - R * 2, 0]),
          r: R * 0.98,
          thick: R * 0.6,
          count: 3,
          seed: i + 4,
          detail,
        });
      },
      LOOKS,
    ),
  lay(site, v, world) {
    const s = site.r / SPAN,
      H = num(v, "tall"),
      R = num(v, "thick"),
      gap = num(v, "gap") * s,
      /* 重新走一遍笔迹：画得太短就从中间往两边给够一段 */
      line = site.points,
      far = [0];
    for (let i = 1; i < line.length; i++)
      far.push(far[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
    const long = far[far.length - 1],
      at = (d: number): [number, number] => {
        let i = 1;
        while (i < line.length - 1 && far[i] < d) i++;
        const t = (d - far[i - 1]) / Math.max(1e-6, far[i] - far[i - 1]);
        return [
          line[i - 1][0] + (line[i][0] - line[i - 1][0]) * t,
          line[i - 1][1] + (line[i][1] - line[i - 1][1]) * t,
        ];
      },
      spots: [number, number][] =
        long < gap * 0.5
          ? [-0.5, 0.5].map((t) => [
              line[0][0] + Math.cos(site.yaw) * gap * t,
              line[0][1] - Math.sin(site.yaw) * gap * t,
            ])
          : /* 从头一根一根往前立，最后一根落在收笔的地方：接着画，前面的杆子不挪 */
            [
              ...Array.from({ length: Math.max(1, Math.ceil(long / gap - 0.4)) }, (_, i) => at(gap * i)),
              at(long),
            ],
      puts: Put[] = [],
      feet: Foot[] = [],
      blocks: Block[] = [],
      lamps: Lamp[] = [],
      own: Piece[] = [],
      lean = num(v, "lean") * 0.09,
      /* 杆头在哪：杆子歪了，绳子拴的地方也跟着歪 */
      heads: T.Vector3[] = spots.map(([x, z], i) => {
        const r = luckOf(site.seed + 23, i),
          pitch = r.of(-1, 1) * lean,
          roll = r.of(-1, 1) * lean,
          m = place([x, 0, z], r() * 6.28, s, pitch, roll);
        puts.push({ piece: (site.seed + i) % LOOKS, m, tint: r.of(0.94, 1.05) });
        feet.push({ x, z, rx: R * 1.3 * s, rz: R * 1.3 * s, bare: 0.09, dark: 0.45 });
        blocks.push({ t: "post", x, z, r: R * 1.2 * s, top: H * s });
        const tie = vec(0, H - R * 2, 0).applyMatrix4(m);
        return tie.setY(tie.y + world.height(x, z));
      }),
      bulbs = num(v, "bulbs"),
      kind = str(v, "kind"),
      size = num(v, "bulb") * s,
      hues = on(v, "mixed") ? [str(v, "glow"), "#f59a86", "#9fd8b8", "#8fc3e8", "#f6d36e"] : [str(v, "glow")];
    /* 灯不能太多：一段只点两三盏真的灯，够照亮脚下就行 */
    for (let i = 0; i + 1 < heads.length; i++) {
      const a = heads[i],
        b = heads[i + 1],
        mid = a.clone().lerp(b, 0.5),
        floor = world.height(mid.x, mid.z),
        flat = Math.hypot(b.x - a.x, b.z - a.z),
        drop = Math.min(num(v, "sag") * flat, H * s * 0.55),
        home = vec(mid.x, floor, mid.z),
        wire = (t: number) =>
          a
            .clone()
            .lerp(b, t)
            .add(vec(0, -drop * 4 * t * (1 - t), 0))
            .sub(home),
        round = (q: T.Vector3) => q.toArray().map((e) => Math.round(e * 500) / 500),
        seed = (site.seed * 7 + i) % 97;
      own.push({
        key: `string-wire|${JSON.stringify([round(a.clone().sub(home)), round(b.clone().sub(home)), drop.toFixed(3), kind, bulbs, size, hues, seed])}`,
        make(detail) {
          const l = lump(),
            d = dice(seed),
            plain = detail === 2;
          cord(
            l.solid,
            Array.from({ length: 9 }, (_, q) => wire(q / 8)),
            { r: 0.009 * s, colour: "#8a6a58", detail, rows: plain ? 8 : 15 },
          );
          /* 两盏灯中间夹一面三角小旗，微微往外鼓 */
          if (kind === "flag")
            for (let k = 0; k <= bulbs; k++) {
              const t = (k + 0.2) / (bulbs + 0.4),
                [a1, b1] = [wire(Math.max(0.02, t - 0.032)), wire(Math.min(0.98, t + 0.032))],
                wide = b1.clone().sub(a1),
                out = vec(-wide.z, 0, wide.x).normalize(),
                long = size * 3,
                c1 = ink(FLAGS[(k + i) % FLAGS.length]),
                tip = a1
                  .clone()
                  .lerp(b1, 0.5)
                  .add(vec(0, -long, 0))
                  .addScaledVector(out, d.of(-0.012, 0.012)),
                mid = a1
                  .clone()
                  .lerp(b1, 0.5)
                  .add(vec(0, -long * 0.42, 0))
                  .addScaledVector(out, d.of(-0.014, 0.014));
              for (const q of [1, -1]) {
                const n = out
                    .clone()
                    .multiplyScalar(q)
                    .add(vec(0, 0.25, 0))
                    .normalize(),
                  put = (p: T.Vector3, tone: number) =>
                    l.solid.put(
                      {
                        p: p
                          .clone()
                          .addScaledVector(out, q * 0.0008)
                          .toArray(),
                        n: n.toArray(),
                        ink: blend(c1, ink("#fff4e0"), 0.22 * tone),
                        skin: [p.x, p.y],
                      },
                      "plaster",
                      k + 5,
                    ),
                  [A, B, M, C] = [put(a1, 1), put(b1, 0.7), put(mid, 0.4), put(tip, 0)];
                for (const f of [
                  [A, C, M],
                  [C, B, M],
                  [B, A, M],
                ])
                  if (q > 0) l.solid.tri(f[0], f[1], f[2]);
                  else l.solid.tri(f[0], f[2], f[1]);
              }
            }
          for (let k = 0; k < bulbs; k++) {
            const p = wire((k + 0.7) / (bulbs + 0.4)),
              c = paper({ ...v, glow: hues[(k + i) % hues.length] }),
              one = new Solid(),
              cap = ink("#8f6f5b"),
              capLight = blend(cap, ink("#ffe0b8"), 0.45);
            /* 灯口 */
            turn(
              {
                steps: [
                  { r: size * 0.42, y: -size * 0.62 },
                  { r: size * 0.5, y: -size * 0.5 },
                  { r: size * 0.44, y: size * 0.12 },
                  { r: size * 0.2, y: size * 0.3 },
                ],
                sides: plain ? 4 : 6,
                rib: plain ? 0 : size * 0.04,
                wobble: 0.01,
                face: (m) => blend(cap, capLight, smooth(-0.2, 1, m.y) * 0.6),
                edge: () => capLight,
                stuff: "plaster",
                round: 0.5,
                seed: k,
                detail: plain ? 2 : 1,
              },
              one,
            );
            if (kind === "star") {
              star(one, place([0, -size * 1.75, 0], d() * 0.8), {
                size: size * 1.45,
                thick: size * 0.5,
                colour: "#" + blend(ink(c.mid), ink("#fff3d0"), 0.3).getHexString(),
                stuff: "glow",
                detail: plain ? 2 : 1,
                seed: k,
              });
            } else if (kind === "paper") {
              /* 小纸灯笼：扁圆的，几道竹骨 */
              const mid = ink(c.mid),
                rim = ink(c.rim),
                R = size * 1.42,
                rows = plain ? 3 : 5;
              turn(
                {
                  steps: Array.from({ length: rows + 1 }, (_, q) => {
                    const t = q / rows;
                    return {
                      r: R * (0.42 + 0.58 * Math.sin(Math.PI * (0.06 + 0.88 * t)) ** 0.85),
                      y: -size * 0.55 - R * 1.9 * (1 - t),
                      edge: plain ? 0 : size * 0.07,
                    };
                  }),
                  sides: plain ? 6 : 10,
                  rib: 0,
                  wobble: 0.004,
                  face: (_n, p) =>
                    blend(
                      mid,
                      rim,
                      smooth(0.15, 0.55, Math.abs((p.y + size * 0.55 + R * 0.95) / (R * 1.9))) * 0.8,
                    ),
                  edge: () => blend(rim, ink("#c98b52"), 0.35),
                  stuff: "glow",
                  round: 0.9,
                  seed: k,
                  detail: plain ? 2 : 1,
                },
                one,
              );
              turn(
                {
                  steps: [
                    { r: R * 0.3, y: -size * 0.6 - R * 2.06 },
                    { r: R * 0.46, y: -size * 0.6 - R * 2.02 },
                    { r: R * 0.46, y: -size * 0.5 - R * 1.86 },
                  ],
                  sides: plain ? 4 : 7,
                  rib: 0,
                  wobble: 0.01,
                  face: () => cap,
                  edge: () => capLight,
                  stuff: "plaster",
                  round: 0.6,
                  seed: k,
                  detail: 2,
                },
                one,
              );
            } else
              /* 灯泡：一颗圆圆的亮球 */
              berry(one, {
                at: [0, -size * 1.42, 0],
                r: size * 1.02,
                colour: "#" + blend(ink(c.mid), ink("#fff8e8"), 0.5).getHexString(),
                seed: k,
                detail: plain ? 2 : 0,
                squash: 1.02,
                glow: true,
              });
            l.solid.add(
              one,
              place([p.x, p.y - size * 0.25, p.z], d() * 6, 1, d.of(-0.12, 0.12), d.of(-0.12, 0.12)),
            );
          }
          return l;
        },
      });
      puts.push({ piece: LOOKS + own.length - 1, m: place([mid.x, 0, mid.z]) });
      const real = Math.min(3, bulbs);
      for (let k = 0; k < real; k++) {
        /* 真的灯正好在某一颗灯泡上 */
        const nth = Math.min(bulbs - 1, Math.floor(((k + 0.5) / real) * bulbs)),
          p = wire((nth + 0.7) / (bulbs + 0.4)).add(home);
        lamps.push({
          x: p.x,
          y: p.y - size * 1.4 - world.height(p.x, p.z),
          z: p.z,
          r: num(v, "reach") * s,
          colour: hues[(nth + i) % hues.length],
          power: num(v, "power"),
        });
      }
    }
    return { puts, feet, blocks, lamps, own };
  },
};

export default rooted(stringLights, { at: 1.4, tall: 1.17, bare: 0.1, around: loose(0.08, 0.35) });
