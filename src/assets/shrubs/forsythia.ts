import * as T from "three";
import { BLOOM, blend, dice, ink as dye, lump, smooth, type V3 } from "../../engine/kit/clay";
import { num, str, type Asset } from "../../engine/things/types";
import { slider } from "../trees/parts/stand";
import { blade, facing, SHAPES, toneOf } from "./blade";
import { stalk } from "./arrange";
import { tufts } from "./bed";
import { dyes, FOOT, inkKnobs, inkOf, kinds, settle, STEM } from "./common";

/** 连翘：一大蓬枝条喷泉一样弯出来，从头到尾缀满圆圆的四瓣黄花，间着几片嫩叶 */
export const forsythia: Asset = {
  id: "forsythia",
  name: "连翘",
  group: "shrub",
  place: "point",
  span: 0.5,
  looks: 6,
  plain: 70,
  styles: [
    { name: "垂下来", values: { droop: 1, high: 0.8, reach: 0.64 }, wild: 12 },
    { name: "花叶同在", values: { leaves: 0.36, blooms: 14 }, wild: 18 },
  ],
  staging: { as: ["far", "flower"], mood: ["garden", "village", "valley", "east"], wide: 0.6, most: 3 },
  habit: {
    give: 4,
    hz: 1.4,
    hush: 0.1,
    rustle: 1.1,
    soft: true,
    bloom: true,
    wood: { flex: 0.12, hz: 3.4, hush: 0.2, take: 0.5, shape: 1.1 },
    litter: [{ kind: "petal", many: 7, size: 0.04, inks: (v) => [str(v, "one"), str(v, "two")] }],
  },
  knobs: [
    slider("canes", "几根长枝", 4, 32, 11, { step: 1, d: 0, roam: [9, 13] }),
    slider("high", "多高", 0.4, 1.3, 0.8, { u: "米", roam: [0.62, 1] }),
    slider("reach", "张得多开", 0.2, 1, 0.52, { step: 0.02, u: "米", roam: [0.38, 0.64] }),
    slider("droop", "枝条往下垂", 0, 1.2, 0.6, { roam: [0.25, 0.9] }),
    slider("blooms", "一枝几朵花", 3, 32, 10, { step: 1, d: 0, roam: [8, 12] }),
    slider("bloom", "花多大", 0.6, 1.8, 1, { u: "倍", roam: [0.86, 1.2] }),
    slider("leaves", "长了几成叶子", 0, 1, 0.25, { roam: [0.12, 0.4] }),
    ...dyes(
      "bloom",
      [
        ["one", "花"],
        ["two", "花瓣尖"],
      ],
      ["#f3c53a", "#fbe37a"],
      [
        /* 连翘只有黄的：嫩黄、奶黄、金黄 */
        ["#f7d95e", "#fdf0a6"],
        ["#f1e08c", "#fdf6cf"],
        ["#eab232", "#f8d566"],
      ],
      3,
    ),
    { t: "col", key: "bark", name: "枝条", at: "#a08362" },
    ...inkKnobs({ deep: "#4d8a55", main: "#86b85a", light: "#cbdf7c" }),
  ],
  pieces: (v) =>
    kinds((i) => ({
      key: `forsythia|${i}|${JSON.stringify(v)}`,
      make(detail) {
        const l = lump(),
          r = dice(i * 257 + 97),
          ink = inkOf(v),
          far = detail === 2,
          turn = r() * 6.28,
          /* 远处少几根，花大一点 */
          canes = Math.round(num(v, "canes") * (far ? 0.6 : 1)),
          H = num(v, "high"),
          R = num(v, "reach"),
          droop = num(v, "droop"),
          [one, two] = [dye(str(v, "one")), dye(str(v, "two"))],
          deep = blend(one, dye("#c98a2c"), 0.3),
          bark = str(v, "bark");
        for (let k = 0; k < canes; k++) {
          const r = dice(i * 257 + k * 23 + 700),
            q = Math.sqrt((k + 0.3) / canes),
            a = turn + k * 2.39996 + r.of(-0.3, 0.3),
            out = new T.Vector3(Math.cos(a), 0, Math.sin(a)),
            d = R * q * r.of(0.86, 1.14),
            y = H * (1.06 - 0.3 * q) * r.of(0.86, 1.08),
            luck = r(),
            /* 一道圆弧：先直着上去，过了顶再垂下来 */
            path = Array.from({ length: 7 }, (_, j) => {
              const t = j / 6,
                drop = droop * (0.35 + 0.75 * q);
              return out
                .clone()
                .multiplyScalar(0.03 + 0.03 * q + d * (0.32 * t + 0.86 * t * t))
                .setY(1.24 * y * (1.62 * t - 0.62 * t * t) * (1 - 0.8 * drop * smooth(0.45, 1.12, t)));
            }),
            curve = stalk(l.leafy, {
              path,
              radius: (t) => 0.0095 * (1 - 0.3 * t),
              low: STEM.shade,
              high: bark,
              rows: [11, 6, 4][detail],
              around: 3,
              sway: 0.9,
              luck,
            }),
            n = Math.round(num(v, "blooms") * (far ? 0.5 : 1));
          for (let j = 0; j < n; j++) {
            const t = 0.2 + 0.78 * ((j + r.of(0.1, 0.9)) / n),
              p = curve.getPointAt(t),
              /* 花和叶各挂在自己长着的那一点上，和枝条一起动 */
              hub = p,
              go = curve.getTangentAt(t),
              b = j * 2.39996 + r.of(-0.4, 0.4),
              u = new T.Vector3().crossVectors(go, new T.Vector3(0.31, 0.2, 0.93)).normalize(),
              w = new T.Vector3().crossVectors(go, u),
              dir = u
                .multiplyScalar(Math.cos(b))
                .addScaledVector(w, Math.sin(b))
                .add(new T.Vector3(0, 0.45, 0))
                .normalize(),
              S = 0.072 * num(v, "bloom") * r.of(0.84, 1.14) * (1 - 0.25 * t) * (far ? 1.6 : 1);
            /* 长了叶子的地方就少一朵花 */
            if (r() < num(v, "leaves")) {
              for (const s of far ? [1] : [1, -1])
                blade(
                  l.leafy,
                  {
                    outline: SHAPES.paddle,
                    length: 1,
                    half: 0.34,
                    rise: -0.12,
                    curl: 0.1,
                    cup: 0.2,
                    rows: [3, 2, 0][detail],
                  },
                  toneOf(ink, 0.5 + 0.3 * t, r),
                  facing(
                    p,
                    go
                      .clone()
                      .multiplyScalar(0.7)
                      .addScaledVector(dir, s * 0.8)
                      .normalize(),
                    new T.Vector3(0, 1, 0),
                    0.1 * r.of(0.85, 1.15),
                  ),
                  { hub, puff: dir, own: 0.35, sway: 0.9, luck },
                );
              continue;
            }
            /* 四瓣小花：瓣窄窄的，微微往外翻 */
            const at = p.clone().addScaledVector(dir, S * 0.22),
              x = new T.Vector3()
                .crossVectors(dir, Math.abs(dir.y) > 0.9 ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 1, 0))
                .normalize(),
              z = new T.Vector3().crossVectors(dir, x),
              spin = r() * 6.28,
              m = dir
                .clone()
                .add(new T.Vector3(0, 0.7, 0))
                .normalize(),
              H3: V3 = [hub.x, hub.y, hub.z],
              put = (c: number, e: number, up: number, colour: T.Color) => {
                const q2 = at
                  .clone()
                  .addScaledVector(x, c * S)
                  .addScaledVector(z, e * S)
                  .addScaledVector(dir, up * S);
                return l.leafy.put(
                  { p: [q2.x, q2.y, q2.z], n: [m.x, m.y, m.z], ink: colour, side: BLOOM },
                  H3,
                  0.9,
                  0.3,
                  luck,
                );
              },
              mid = put(0, 0, -0.12, deep);
            for (let h = 0; h < 4; h++) {
              const c = spin + h * 1.5708,
                on = (da: number, w2: number, up: number, colour: T.Color) =>
                  put(Math.cos(c + da) * w2, Math.sin(c + da) * w2, up, colour),
                pale = blend(one, two, 0.7);
              if (detail) {
                l.leafy.tri(
                  mid,
                  on(0.42, 0.9, 0.12, h % 2 ? one : pale),
                  on(-0.42, 0.9, 0.12, h % 2 ? one : pale),
                );
                continue;
              }
              /* 一瓣五个点，头是圆的 */
              const rim = [
                on(0.62, 0.5, 0.08, one),
                on(0.4, 0.9, 0.16, pale),
                on(0, 1.08, 0.22, two),
                on(-0.4, 0.9, 0.16, pale),
                on(-0.62, 0.5, 0.08, one),
              ];
              for (let g = 0; g < 4; g++) l.leafy.tri(mid, rim[g], rim[g + 1]);
            }
          }
        }
        tufts(l.leafy, { n: 8, wide: 0.24, size: 0.1, ink: FOOT, detail, turn, seed: i + 71, rows: 4 });
        return l;
      },
    })),
  lay: (site, v) =>
    settle(site, {
      span: 0.5,
      foot: 0.18 + num(v, "reach") * 0.16,
      bare: 0.06,
      lush: -0.5,
      stem: { r: 0.08, top: num(v, "high") * 0.6 },
    }),
};

export default forsythia;
