import * as T from "three";
import { blend, dice, ink, place, smooth, Solid } from "../../engine/kit/clay";
import { limb } from "../../engine/kit/limb";
import { stone } from "../../engine/kit/stone";
import { num, str, type Asset, type Detail } from "../../engine/things/types";
import { glassTube } from "../houses/glass";
import { turned, type XY } from "../houses/slab";
import { LOOKS, looks, pole, stand, vec, wraps } from "../scenes/common";
import { star } from "../winter/festive";
import { dial, hue, metres, pick } from "./dials";
import { rooted } from "./rooted";
import { round } from "./round";

/** 瓶子的轮廓：圆底、直身、圆肩、细脖子、口上一圈厚边。半径、高都按 1 算 */
const SHAPES: Record<string, XY[]> = {
  wine: [
    [0.86, 0],
    [1, 0.04],
    [1, 0.56],
    [0.86, 0.66],
    [0.4, 0.76],
    [0.34, 0.92],
    [0.46, 0.925],
    [0.46, 0.975],
    [0.36, 0.98],
  ],
  round: [
    [0.6, 0],
    [0.84, 0.04],
    [1.16, 0.2],
    [1.22, 0.36],
    [1.02, 0.54],
    [0.46, 0.68],
    [0.34, 0.78],
    [0.33, 0.92],
    [0.48, 0.925],
    [0.48, 0.975],
    [0.36, 0.98],
  ],
  square: [
    [0.92, 0],
    [1.06, 0.03],
    [1.06, 0.6],
    [0.98, 0.66],
    [0.44, 0.71],
    [0.38, 0.8],
    [0.38, 0.92],
    [0.52, 0.925],
    [0.52, 0.975],
    [0.4, 0.98],
  ],
};
/** 压扁、放大的小圆团：花瓣、叶子都用它 */
const petal = (into: Solid, m: T.Matrix4, size: [number, number, number], colour: string, detail: Detail) => {
  const c = ink(colour),
    light = blend(c, ink("#fffaf0"), 0.4),
    one = new Solid();
  round(
    {
      line: (t) => [t <= 0 || t >= 1 ? 0 : Math.sin(Math.PI * t), -Math.cos(Math.PI * t)],
      around: detail ? 5 : 8,
      rows: detail ? 3 : 5,
      ink: (n) => blend(c, light, smooth(-0.2, 1, n.z * 0.6 + n.y * 0.5)),
      seed: 3,
    },
    one,
  );
  into.add(one, m.clone().multiply(new T.Matrix4().makeScale(...size)));
};
/** 一只玻璃瓶，站在原点，正面朝 +z。玻璃是真透的，里头的信、花都是真放进去的 */
const glassBottle = (
  into: Solid,
  m: T.Matrix4,
  o: {
    R: number;
    H: number;
    shape: string;
    glass: string;
    inside: string;
    ribbon: string;
    seed: number;
    detail: Detail;
  },
) => {
  const { R, H, detail } = o,
    plain = detail === 2,
    line = SHAPES[o.shape].map(([r, y]): XY => [r * R, y * H]),
    belly = H * (o.shape === "round" ? 0.33 : 0.32),
    one = new Solid();
  if (o.inside === "letter") {
    /* 卷起来的信：一卷纸斜靠在瓶里，两头看得见卷芯，腰上扎一道丝带 */
    const r = R * 0.5,
      h = H * 0.23,
      paper = ink("#fff3d6"),
      dark = ink("#c79f6f"),
      silk = ink(o.ribbon),
      at = place([0, belly, 0], 0.3, 1, 0, 0.16);
    turned(
      one,
      [
        [r * 0.45, -h],
        [r, -h],
        [r * 0.97, 0],
        [r, h],
        [r * 0.45, h],
        [r * 0.4, h - 0.012],
        [0, h - 0.012],
      ],
      plain ? 6 : 11,
      {
        stuff: "plaster",
        m: at,
        crisp: true,
        ink: (t, n) => (t > 0.78 ? dark : blend(paper, dark, smooth(0.3, -1, n.x * 0.8 + n.y * 0.4) * 0.45)),
      },
    );
    turned(
      one,
      [
        [r * 1.0, -h * 0.17],
        [r * 1.07, -h * 0.17],
        [r * 1.07, h * 0.17],
        [r * 1.0, h * 0.17],
      ],
      plain ? 6 : 11,
      { stuff: "plaster", m: at, ink: (_t, n) => blend(silk, ink("#fff3e2"), smooth(0.2, 1, n.x) * 0.35) },
    );
  } else {
    /* 一枝花：细梗弯着，两片叶，一朵开着的 */
    const green = { base: "#6f9a5f", light: "#a3c07a", shade: "#4f7a55" },
      top = vec(R * 0.12, H * 0.5, R * 0.1);
    limb(
      {
        path: [vec(-R * 0.2, H * 0.03, 0), vec(-R * 0.12, H * 0.26, R * 0.04), top],
        radius: () => R * 0.055,
        around: plain ? 3 : 5,
        rows: plain ? 2 : 5,
        colours: green,
        cap: true,
      },
      one,
    );
    for (const [s, y] of [
      [1, 0.2],
      [-1, 0.31],
    ])
      petal(
        one,
        place([s * R * 0.3 - R * 0.13, H * y, R * 0.06], 0, 1, 0, -s * 0.9),
        [R * 0.13, R * 0.36, R * 0.04],
        green.base,
        detail,
      );
    const face = place([top.x, top.y, top.z + R * 0.06], 0.1, 1, -0.25);
    for (let k = 0; k < 5; k++) {
      const a = k * 1.2566 + 0.3;
      petal(
        one,
        face
          .clone()
          .multiply(place([Math.cos(a) * R * 0.3, Math.sin(a) * R * 0.3, 0], 0, 1, 0, a - Math.PI / 2)),
        [R * 0.2, R * 0.27, R * 0.07],
        o.ribbon,
        detail,
      );
    }
    petal(
      one,
      face.clone().multiply(place([0, 0, R * 0.07])),
      [R * 0.15, R * 0.15, R * 0.09],
      "#f3cf6a",
      detail,
    );
  }
  /* 软木塞 */
  turned(
    one,
    [
      [0, H * 0.9],
      [R * 0.3, H * 0.9],
      [R * 0.35, H * 0.985],
      [R * 0.4, H * 1.07],
      [0, H * 1.075],
    ],
    plain ? 5 : 9,
    {
      stuff: "wood",
      seed: 3,
      ink: (_t, n) => blend(ink("#c89a6c"), ink("#f0d2a4"), smooth(0, 1, n.y) * 0.7),
    },
  );
  glassTube(one, [[0.0005, 0], ...line], plain ? 8 : detail ? 12 : 18, {
    heart: vec(0, belly, 0),
    kind: "none",
    ink: ink(o.glass),
    look: { clear: 0.68, shine: 0.8 },
    seed: o.seed + 1,
  });
  into.add(one, m);
  /* 脖子上绕两圈麻绳 */
  wraps(into, {
    m: m.clone().multiply(place([0, H * 0.84, 0])),
    r: R * 0.36,
    thick: R * 0.16,
    count: plain ? 1 : 2,
    seed: o.seed,
    detail,
  });
};
/** 一小片沙：中间微微拱着，边上不齐 */
const sand = (into: Solid, R: number, seed: number, detail: Detail) => {
  const c = ink("#eed8a8"),
    light = ink("#fbedc9"),
    wet = ink("#d9bb8c"),
    n = [26, 16, 10][detail],
    r = dice(seed),
    [w1, w2] = [r() * 6, r() * 6],
    rows: [k: number, y: number][] = [
      [0, 0.03],
      [0.45, 0.027],
      [0.8, 0.014],
      [1, -0.012],
    ],
    ids = rows.map(([k, y], q) =>
      Array.from({ length: n }, (_, j) => {
        const a = (j / n) * Math.PI * 2,
          far =
            R * k * (1 + (q === 3 ? 1 : 0.5) * (0.09 * Math.sin(a * 2 + w1) + 0.06 * Math.sin(a * 5 + w2))),
          up = y + 0.004 * Math.sin(a * 3 + w2) * k;
        return into.put(
          {
            p: [Math.sin(a) * far, up, Math.cos(a) * far],
            n: vec(Math.sin(a) * k * 0.25, 1, Math.cos(a) * k * 0.25)
              .normalize()
              .toArray(),
            ink: q === 3 ? wet : blend(c, light, 0.5 + 0.5 * Math.sin(a * 4 + k * 9 + w1)),
            skin: [Math.sin(a) * far, Math.cos(a) * far],
          },
          "plaster",
          5,
        );
      }),
    );
  for (let q = 0; q + 1 < rows.length; q++)
    for (let j = 0; j < n; j++)
      into.quad(ids[q][j], ids[q + 1][j], ids[q + 1][(j + 1) % n], ids[q][(j + 1) % n]);
};
/** 一只扇贝，半埋在沙里，背朝上 */
const shell = (into: Solid, m: T.Matrix4, r: number, colour: string, detail: Detail) => {
  const c = ink(colour),
    pale = blend(c, ink("#fffaf0"), 0.6),
    n = detail === 2 ? 5 : 11,
    one = new Solid(),
    hub = one.put(
      { p: [0, r * 0.16, -r * 0.5], n: [0, 1, -0.4], ink: blend(c, ink("#a86f62"), 0.3), skin: [0, 0] },
      "plaster",
      4,
    ),
    row = (k: number, up: number) =>
      Array.from({ length: n + 1 }, (_, j) => {
        const a = -1.2 + (2.4 * j) / n,
          ridge = j % 2 ? 0.05 : -0.02;
        return one.put(
          {
            p: [
              Math.sin(a) * r * 1.15 * k,
              r * (up * 1.25 + ridge * k),
              -r * 0.5 + Math.cos(a) * r * 1.35 * k,
            ],
            n: vec(Math.sin(a) * 0.5, 1, Math.cos(a) * 0.3)
              .normalize()
              .toArray(),
            ink: j % 2 ? pale : c,
            skin: [0, 0],
          },
          "plaster",
          4,
        );
      }),
    a = row(0.58, 0.44),
    b = row(1, 0.0);
  for (let j = 0; j < n; j++) {
    one.tri(hub, a[j], a[j + 1]);
    one.quad(a[j], b[j], b[j + 1], a[j + 1]);
  }
  into.add(one, m);
};

/** 瓶中信：一小片沙上搁着漂来的瓶子，里头一卷信，或者一枝花 */
const messageBottle: Asset = {
  id: "message-bottle",
  name: "瓶中信",
  group: "prop",
  place: "point",
  span: 0.35,
  deal: 6,
  sways: true,
  habit: { give: 0.9, hz: 5.2, hush: 0.2, rustle: 0, stiff: true },
  staging: { as: ["near", "hero"], mood: ["coast", "wild", "festival"], wide: 0.28 },
  knobs: [
    pick("pose", "怎么放", { lying: "斜躺着", stuck: "半截插在沙里", rock: "靠着石头" }),
    metres("long", "瓶子多长", [0.2, 0.6], 0.38, [0.34, 0.44]),
    dial("fat", "瓶子多胖", [0.6, 1.5], 1, [0.88, 1.12]),
    pick("shape", "瓶子的样子", { wine: "直身的", round: "圆肚子", square: "方肩膀" }),
    pick("inside", "瓶里", { letter: "一卷信", flower: "一枝花" }, ["letter", "letter", "flower"]),
    pick("beside", "旁边有", { shells: "几只贝壳", starfish: "一只海星", wood: "一截浮木" }),
    hue("glass", "玻璃", ["#a9d3cb", "#b5cfe0", "#bcd3a6", "#9cc7dd", "#cfc3e0"]),
    hue("ribbon", "丝带和花", ["#d8705d", "#e59aa8", "#7f9fbd", "#e4b153"]),
  ],
  pieces: (v) =>
    looks("message-bottle", v, (l, i, detail) => {
      const into = l.solid,
        H = num(v, "long"),
        R = H * 0.185 * num(v, "fat"),
        side = i % 2 ? 1 : -1,
        pose = str(v, "pose"),
        o = {
          R,
          H,
          shape: str(v, "shape"),
          glass: str(v, "glass"),
          inside: str(v, "inside"),
          ribbon: str(v, "ribbon"),
          seed: i,
          detail,
        };
      sand(into, 0.27, i * 3 + 1, detail);
      if (pose === "stuck") {
        /* 底下埋进去一截，歪着 */
        const m = place([0, -H * 0.1, 0], -0.3 * side, 1, -0.12, -0.3 * side);
        glassBottle(into, m, o);
      } else if (pose === "rock") {
        const one = new Solid(),
          x = side * 0.11;
        stone(
          { size: [0.13, 0.22, 0.11], cuts: 13, uneven: 0.6, seed: i * 7 + 3, sunk: 0.26 },
          undefined,
          one,
        );
        into.add(one, place([x, -0.004, -0.07], i));
        glassBottle(
          into,
          place([-side * 0.12, 0.018 + R * 0.5, 0.05], -0.25 * side, 1, -0.12, -0.95 * side),
          o,
        );
      } else {
        /* 躺着，脖子往上翘一点；正面转到朝上又朝前 */
        const m = new T.Matrix4()
          .makeTranslation(side * H * 0.42, 0.022 + R * 0.86, 0.02)
          .multiply(new T.Matrix4().makeRotationY(0.22 * side))
          .multiply(new T.Matrix4().makeRotationZ(side * (Math.PI / 2 - 0.2)))
          .multiply(new T.Matrix4().makeRotationY(side * 0.72));
        glassBottle(into, m, o);
      }
      const beside = str(v, "beside"),
        r = dice(i * 41 + 3),
        cols = ["#f2b8a4", "#f0d7a6", "#d6c3dc", "#f6e7d3"];
      if (beside === "shells")
        for (let k = 0; k < (detail === 2 ? 2 : 4); k++) {
          const a = [0.5, -0.7, 0.05, 1.5][k] * side;
          shell(
            into,
            place([Math.sin(a) * 0.19, 0.012, Math.cos(a) * 0.17], r() * 6, 1, 0.12),
            [0.06, 0.05, 0.04, 0.046][k],
            cols[(k + i) % 4],
            detail,
          );
        }
      else if (beside === "starfish") {
        star(into, place([-side * 0.13, 0.034, 0.15], 0.4, 1, -Math.PI / 2 + 0.12, 0.3), {
          size: 0.062,
          thick: 0.02,
          colour: ["#e58f6c", "#e2b25e", "#d98a94", "#e58f6c"][i],
          detail,
          seed: i,
        });
        shell(into, place([side * 0.16, 0.012, 0.16], 1 + i, 1, 0.1), 0.05, cols[i], detail);
      } else {
        pole(into, vec(-side * 0.24, 0.028, 0.15), vec(side * 0.12, 0.05, 0.21), {
          from: 0.026,
          to: 0.017,
          colours: { base: "#b9a692", light: "#dccbb4", shade: "#8d7b6c" },
          pale: "#ead9c0",
          ends: "both",
          seed: i + 2,
          detail,
          sides: 7,
          bend: 0.012,
        });
        if (detail < 2)
          limb(
            {
              path: [
                vec(-side * 0.06, 0.04, 0.18),
                vec(-side * 0.03, 0.085, 0.19),
                vec(-side * 0.04, 0.12, 0.2),
              ],
              radius: (t) => 0.011 * (1 - 0.5 * t),
              around: 5,
              rows: 3,
              colours: { base: "#b9a692", light: "#dccbb4", shade: "#8d7b6c" },
              cap: true,
            },
            into,
          );
      }
    }),
  lay(site, v) {
    const r = dice(site.seed * 131 + 7),
      H = num(v, "long");
    return stand(site, 0.35, {
      puts: [
        { piece: site.seed % LOOKS, m: place([0, 0, 0], r.of(-0.2, 0.2)), lie: true, tint: r.of(0.98, 1.03) },
      ],
      feet: [{ x: 0, z: 0, rx: 0.235, rz: 0.235, bare: 0.05, dark: 0.18 }],
      blocks: [{ t: "post", x: 0, z: 0, r: 0.11, top: str(v, "pose") === "stuck" ? H * 0.7 : 0.14 }],
    });
  },
};

export default rooted(messageBottle, { at: 0.8 });
