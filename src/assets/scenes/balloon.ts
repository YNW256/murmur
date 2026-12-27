import { rooted } from "../props/rooted";
import * as T from "three";
import { blend, dice, ink, place, smooth, Solid } from "../../engine/kit/clay";
import { num, str, type Asset, type Values } from "../../engine/things/types";
import { colour, count, metres } from "../houses/common";
import { corral, loft } from "../houses/slab";
import { woodInk } from "../houses/wall";
import { lampKnobs, lampOf } from "../props/lanterns";
import { turn } from "../props/turn";
import { cord, LOOKS, looks, pole, stand, vec, wraps } from "./common";
import { bunting, choice, fill, roam, suit, type Load } from "./trinkets";

const SPAN = 0.8,
  /** 篮子和气囊之间的绳多长，米 */ ROPE = 0.17;

/** 拴它的绳：桩子在哪，系在篮子边上哪一点。m 站在桩子上，y 轴指着系的那一点 */
const tied = (v: Values, i: number) => {
  const s = i % 2 ? 1 : -1,
    B = num(v, "basket") / 2,
    peg = vec(s * (B + 0.3), 0.11, 0.16),
    from = vec(s * B * 0.98, num(v, "high") + B * 1.5 - 0.01, B * 0.4),
    way = from.clone().sub(peg),
    long = way.length();
  return {
    s,
    peg,
    from,
    long,
    m: new T.Matrix4().compose(
      peg,
      new T.Quaternion().setFromUnitVectors(vec(0, 1, 0), way.divideScalar(long)),
      vec(1, 1, 1),
    ),
  };
};
/** 小热气球：胖胖的条纹气囊，吊着一只藤篮，绳子拴在木桩上。天黑了从里面透出光来 */
export const balloon: Asset = {
  id: "balloon",
  name: "小热气球",
  group: "yard",
  place: "point",
  span: SPAN,
  knobs: [
    choice(
      "print",
      "气囊的花样",
      "gores",
      [
        ["gores", "竖条"],
        ["spiral", "斜着转的条"],
        ["bands", "几道横带"],
        ["zigzag", "错落的一圈"],
        ["quilt", "三色拼的"],
      ],
      ["gores", "spiral", "bands", "zigzag", "quilt", "gores", "spiral", "bands", "zigzag", "quilt"],
    ),
    roam(metres("big", "气囊多大", 0.25, 0.9, 0.5, 0.02), [0.42, 0.58]),
    {
      t: "num",
      key: "tall",
      name: "气囊多高",
      min: 0.8,
      max: 1.5,
      step: 0.02,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.86, 1.32],
    },
    roam(count("gores", "几道条纹", 6, 20, 10), [8, 15]),
    roam(metres("high", "篮子离地多高", 0, 1.6, 0.16, 0.02), [0.02, 0.34]),
    roam(metres("basket", "篮子多大", 0.14, 0.5, 0.31, 0.01), [0.26, 0.36]),
    choice(
      "cargo",
      "篮子里",
      "none",
      [
        ["none", "空着"],
        ["flowers", "满满一篮花"],
        ["apples", "一篮果子"],
        ["cloth", "毯子和垫子"],
      ],
      ["none", "flowers", "apples", "cloth"],
    ),
    choice(
      "trim",
      "篮子外面",
      "bags",
      [
        ["bags", "挂着沙袋"],
        ["flags", "一圈小旗"],
      ],
      ["bags", "flags"],
    ),
    roam(count("bags", "几只沙袋", 0, 8, 4), [2, 7]),
    { t: "num", key: "lean", name: "歪多少", min: 0, max: 1, step: 0.05, at: 0.35, d: 2, roam: 0.3 },
    ...lampKnobs(0.5, 1.6),
    ...suit(
      "cloth:0:3",
      [
        ["#e98a72", "#fff0d8", "#f1c06a"],
        ["#e98a72", "#fff0d8", "#f1c06a"],
        ["#7fb0a4", "#f8f1da", "#e9a05f"],
        ["#7f9fc8", "#f7f1e4", "#ef9d86"],
        ["#eebb5c", "#fff5dc", "#7fa99c"],
        ["#c98fb4", "#fff0e8", "#8fa9cc"],
        ["#9fbb78", "#fbf3d8", "#e98a72"],
      ],
      colour("a", "第一种条纹", "#e98a72"),
      colour("b", "第二种条纹", "#fff0d8"),
      colour("c", "腰上的花边", "#f1c06a"),
    ),
  ],
  pieces: (v) => [
    /* 气囊和篮子是一整块，飘着的；桩子钉在地上；中间那根绳一头跟着篮子走 */
    ...looks("balloon", { ...v, lean: 0, power: 0, reach: 0, glow: 0 }, (l, i, detail) => {
      const into = l.solid,
        r = dice(i * 49 + 7),
        plain = detail === 2,
        R = num(v, "big"),
        K = num(v, "tall"),
        B = num(v, "basket") / 2,
        y0 = num(v, "high"),
        deep = B * 1.5,
        rim = y0 + deep,
        neck = rim + ROPE,
        n = Math.max(6, Math.round(num(v, "gores") / 2) * 2),
        a = ink(str(v, "a")),
        b = ink(str(v, "b")),
        /* 气囊的轮廓：底下一个口，慢慢鼓成球，顶上微微收平 */
        rows = [11, 7, 5][detail],
        H = R * 2 * K,
        round = (t: number) => {
          const k = Math.min(1, t / 0.6);
          return t < 0.6
            ? R * (0.32 + 0.68 * Math.sin(k * 1.5708) ** 1.1)
            : R * Math.sqrt(Math.max(0, 1 - ((t - 0.6) / 0.4) ** 2.15));
        },
        cols = plain ? 1 : 3,
        at = (g: number, u: number, t: number) => {
          const q = ((g + u) / n) * Math.PI * 2,
            /* 一瓣一瓣鼓着，瓣和瓣之间勒进去一点 */
            far = Math.max(0.0005, round(t)) * (0.955 + 0.045 * Math.sin(Math.PI * u) ** 0.7);
          return vec(Math.sin(q) * far, neck + H * t, Math.cos(q) * far);
        };
      /* 一格一种颜色，上下两格各有各的点，颜色的边才利落 */
      const print = str(v, "print"),
        c3 = ink(str(v, "c")),
        /* 第 g 瓣、从下往上走到几成的这一格是第几种颜色：0、1、2 */
        which = (g: number, t: number) => {
          if (print === "spiral") return (g + Math.floor(t * 4.99)) % 4 < 2 ? 0 : 1;
          if (print === "bands") return t < 0.3 ? 0 : t < 0.44 ? 1 : t < 0.6 ? 2 : t < 0.78 ? 1 : 0;
          if (print === "zigzag")
            return t < 0.42 + (g % 2 ? 0.15 : 0) ? 0 : t < 0.62 + (g % 2 ? 0.15 : 0) ? 2 : 1;
          if (print === "quilt") return (g + Math.floor(t * 3.99) * 2) % 3;
          return g % 2;
        };
      for (let g = 0; g < n; g++)
        for (let k = 0; k < rows; k++) {
          /* 顶上弯得急，点挤密一点，才是圆的 */
          const step = (q: number) => 1 - (1 - q / rows) ** 1.7,
            kind = which(g, (step(k) + step(k + 1)) / 2),
            main = [a, b, c3][kind],
            light = blend(main, ink("#fff6e6"), 0.3),
            dim = blend(main, ink("#7d5a70"), 0.28),
            ids = [k, k + 1].map((q) =>
              Array.from({ length: cols + 1 }, (_, c) => {
                const u = c / cols,
                  t = step(q),
                  p = at(g, u, t),
                  e = 0.02,
                  nn = at(g, Math.min(1, u + e), Math.min(0.985, Math.max(0.015, t)))
                    .sub(at(g, Math.max(0, u - e), Math.min(0.985, Math.max(0.015, t))))
                    .cross(at(g, u, Math.min(0.999, t + e)).sub(at(g, u, Math.max(0, t - e))))
                    .normalize();
                if (q === rows) nn.set(0, 1, 0);
                return into.put(
                  {
                    p: [p.x, p.y, p.z],
                    n: [nn.x, nn.y, nn.z],
                    ink: blend(
                      blend(main, light, smooth(-0.1, 0.9, nn.y) * 0.7),
                      dim,
                      smooth(0, -0.9, nn.y) * 0.5,
                    ),
                    skin: [u * R * 0.5, t * H],
                    open: 0.86 + 0.14 * Math.sin(Math.PI * u),
                  },
                  /* 浅色的几瓣夜里透光，像一盏大灯笼 */
                  kind === 1 ? "glow" : "plaster",
                  g,
                );
              }),
            );
          for (let c = 0; c < cols; c++) into.quad(ids[0][c], ids[0][c + 1], ids[1][c + 1], ids[1][c]);
        }
      /* 口上一圈布边，肚子上一圈花边 */
      const hem = (t: number, wide: number, c: T.Color, out: number) =>
        turn(
          {
            steps: [
              { r: round(t) * 0.99 + out * 0.3, y: neck + H * t - wide / 2 },
              { r: round(t) * 0.99 + out, y: neck + H * t - wide / 2 },
              { r: round(t + wide / H / 2) * 0.99 + out, y: neck + H * t + wide / 2 },
              { r: round(t + wide / H / 2) * 0.99 + out * 0.3, y: neck + H * t + wide / 2 },
            ],
            sides: plain ? n : n * 2,
            rib: 0,
            wobble: 0,
            face: (m) => blend(c, ink("#fff4e0"), smooth(0, 1, m.y) * 0.3),
            edge: () => blend(c, ink("#fff4e0"), 0.4),
            stuff: "plaster",
            round: 0.9,
            seed: 3,
            detail,
          },
          into,
        );
      hem(0.005, 0.035, blend(a, ink("#a24f45"), 0.35), 0.008);
      if (!plain) hem(0.36, 0.045, blend(c3, b, 0.1), 0.006);
      /* 篮子：圆角方的，一格压一格编出来 */
      const weave = [ink("#d8a66f"), ink("#edc592")],
        tall = plain ? 2 : 5,
        /* 圆角方的一圈点，一格一格隔着上色 */
        ring = (k: number, y: number) => corral(B * 2 * k, B * 2 * k, B * 0.5, y, plain ? 1 : 2);
      for (let k = 0; k < tall; k++) {
        const t0 = k / tall,
          t1 = (k + 1) / tall,
          low = ring(0.86 + 0.14 * t0, y0 + deep * t0),
          high = ring(0.86 + 0.14 * t1, y0 + deep * t1),
          m = low.length;
        for (let j = 0; j < m; j++) {
          const q = (j + 1) % m,
            P = [low[j], low[q], high[q], high[j]],
            nn = P[1].clone().sub(P[0]).cross(P[3].clone().sub(P[0]));
          if (nn.lengthSq() < 1e-12) continue;
          nn.normalize();
          const c = weave[(j + k) % 2].clone().multiplyScalar(0.96 + r() * 0.08),
            ids = P.map((p) =>
              into.put(
                {
                  p: [p.x, p.y, p.z],
                  n: [nn.x, nn.y, nn.z],
                  ink: c,
                  skin: [p.x + p.z, p.y],
                  open: 0.72 + 0.28 * smooth(y0, y0 + deep * 0.4, p.y),
                },
                "plaster",
                j,
              ),
            );
          into.quad(ids[0], ids[1], ids[2], ids[3]);
        }
      }
      loft(into, [ring(0.95, rim - 0.004), ring(0.88, y0 + 0.02)], {
        stuff: "plaster",
        inward: true,
        ink: () => ink("#a87a52"),
        open: (p) => 0.4 + 0.6 * smooth(y0, rim, p.y),
      });
      loft(into, [ring(0.88, y0 + 0.018), ring(0.86, y0 + 0.02)], {
        stuff: "wood",
        ink: () => ink("#9a704e"),
        lid: true,
        open: () => 0.5,
      });
      loft(
        into,
        [ring(0.8, y0 - 0.001), ring(0.86, y0)].reverse().map((q) => q.reverse()),
        { stuff: "plaster", ink: () => ink("#a87a52"), lid: true },
      );
      /* 篮口一圈厚边 */
      const lip = [
        ring(0.9, rim - 0.018),
        ring(1.08, rim - 0.014),
        ring(1.09, rim + 0.012),
        ring(0.96, rim + 0.02),
        ring(0.9, rim + 0.008),
      ];
      loft(into, lip, {
        stuff: "wood",
        ink: (_p, m) => blend(ink("#b98457"), ink("#efcb9a"), smooth(-0.2, 0.9, m.y)),
        seed: 2,
      });
      /* 吊绳：四角各一根，连到气囊口上 */
      for (const x of [1, -1])
        for (const z of [1, -1]) {
          const q = B * 0.88,
            top = R * 0.33;
          cord(
            into,
            [
              vec(x * q, rim, z * q),
              vec(x * (q * 0.45 + top * 0.45), (rim + neck) / 2, z * (q * 0.45 + top * 0.45)),
              vec(x * top * 0.72, neck + 0.012, z * top * 0.72),
            ],
            { r: 0.0125, detail, rows: 4 },
          );
        }
      /* 篮子里的小火炉：一点光 */
      turn(
        {
          steps: [
            { r: 0.03, y: rim + (neck - rim) * 0.42 },
            { r: 0.036, y: rim + (neck - rim) * 0.62 },
            { r: 0.02, y: rim + (neck - rim) * 0.78 },
            { r: 0.001, y: rim + (neck - rim) * 1.0 },
          ],
          sides: plain ? 5 : 8,
          rib: 0,
          wobble: 0.01,
          face: (_m, p) => (p.y > rim + (neck - rim) * 0.62 ? ink("#ffc061") : ink("#8f8a88")),
          edge: () => ink("#c9c2ba"),
          stuff: "glow",
          round: 0.8,
          seed: 4,
          detail: 2,
        },
        into,
      );
      /* 沙袋 */
      const cargo = str(v, "cargo");
      if (cargo !== "none")
        fill(
          l,
          cargo as Load,
          vec(0, rim - (cargo === "flowers" ? 0.03 : 0.012), 0),
          B * 0.82,
          i + 3,
          detail,
          true,
        );
      if (str(v, "trim") === "flags")
        for (const [x0, z0, x1, z1] of [
          [-1, 1, 1, 1],
          [1, 1, 1, -1],
          [1, -1, -1, -1],
          [-1, -1, -1, 1],
        ])
          bunting(
            l,
            vec(x0 * B * 1.06, rim + 0.004, z0 * B * 1.06),
            vec(x1 * B * 1.06, rim + 0.004, z1 * B * 1.06),
            {
              sag: 0.02,
              flags: plain ? 2 : 4,
              size: B * 0.42,
              inks: [str(v, "c"), str(v, "a"), str(v, "b")],
              detail: 2,
              seed: i,
            },
          );
      const bags = plain || str(v, "trim") !== "bags" ? 0 : num(v, "bags");
      for (let k = 0; k < bags; k++) {
        const q = ((k + 0.5) / bags) * Math.PI * 2,
          far = B * 1.13,
          x = Math.max(-far, Math.min(far, Math.sin(q) * far * 1.35)),
          z = Math.max(-far, Math.min(far, Math.cos(q) * far * 1.35)),
          one = new Solid(),
          c = blend(ink("#d9b48a"), ink("#c99572"), r() * 0.6);
        turn(
          {
            steps: [
              { r: 0.001, y: -0.075 },
              { r: 0.026, y: -0.068 },
              { r: 0.031, y: -0.035 },
              { r: 0.02, y: -0.008 },
              { r: 0.008, y: 0 },
              { r: 0.013, y: 0.014 },
            ].map((p) => ({ ...p, edge: 0 })),
            sides: 7,
            rib: 0,
            wobble: 0.03,
            face: (m) => blend(c, ink("#fff0d8"), smooth(0, 1, m.y) * 0.35),
            edge: () => c,
            stuff: "plaster",
            round: 0.7,
            seed: k,
            detail: 1,
          },
          one,
        );
        into.add(one, place([x, rim - 0.03 - r() * 0.015, z]));
      }
    }),
    ...looks("balloon-peg", { basket: v.basket }, (l, i, detail) => {
      const into = l.solid,
        { s, peg } = tied(v, i);
      pole(into, vec(peg.x + s * 0.025, -0.08, peg.z), vec(peg.x - s * 0.012, 0.18, peg.z), {
        from: 0.042,
        to: 0.038,
        colours: woodInk("#c08f66"),
        seed: i + 3,
        detail,
        sides: 7,
      });
      wraps(into, {
        m: place([peg.x, peg.y, peg.z], 0, 1, 0, s * 0.16),
        r: 0.04,
        thick: 0.018,
        count: 2,
        seed: i,
        detail,
      });
    }),
    ...looks("balloon-rope", { basket: v.basket, high: v.high }, (l, i, detail) => {
      const { peg, from, m } = tied(v, i),
        one = new Solid();
      cord(
        one,
        [
          from,
          from
            .clone()
            .lerp(peg, 0.5)
            .add(vec(0, -Math.min(0.1, num(v, "high") * 0.3 + 0.03), 0)),
          peg,
        ],
        { r: 0.0115, detail },
      );
      l.solid.add(one, m.clone().invert());
    }),
  ],
  lay(site, v) {
    const r = dice(site.seed * 21 + 71),
      R = num(v, "big"),
      B = num(v, "basket") / 2,
      y0 = num(v, "high"),
      neck = y0 + B * 1.5 + ROPE,
      tilt = num(v, "lean") * 0.09,
      look = site.seed % LOOKS,
      rope = tied(v, look),
      { s } = rope,
      m = place([0, 0, 0], 0, 1, r.of(-0.6, 0.6) * tilt, -s * r.of(0.4, 1) * tilt),
      tint = r.of(0.98, 1.02);
    return stand(site, SPAN, {
      puts: [
        { piece: look, m, tint, joint: "float" },
        { piece: LOOKS + look, m, tint, part: true },
        {
          piece: LOOKS * 2 + look,
          m: m.clone().multiply(rope.m),
          tint,
          part: true,
          split: true,
          joint: "strand",
          room: rope.long,
        },
      ],
      feet: [
        { x: 0, z: 0, rx: B * 1.05, rz: B * 1.05, bare: 0.1, dark: y0 > 0.4 ? 0.2 : 0.45 },
        { x: s * (B + 0.3), z: 0.16, rx: 0.045, rz: 0.045, bare: 0.07, dark: 0.4 },
      ],
      blocks: [
        { t: "ball", x: 0, y: y0 + B * 0.75, z: 0, r: B * 1.15 },
        { t: "ball", x: 0, y: neck + R * num(v, "tall") * 1.15, z: 0, r: R },
        { t: "post", x: s * (B + 0.3), z: 0.16, r: 0.035, top: 0.15 },
      ],
      lamps: [lampOf(v, 0, neck + 0.12, 0, 1)],
    });
  },
};

balloon.staging = { as: ["hero", "far"], mood: ["festival", "camp", "valley", "wild"], wide: 0.6 };
export default rooted(balloon);
