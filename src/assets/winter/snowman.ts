import * as T from "three";
import { blend, dice, ink, lump, place, smooth, Solid, type V3 } from "../../engine/kit/clay";
import { limb, type WoodInk } from "../../engine/kit/limb";
import { num, str, type Asset, type Block, type Detail, type Values } from "../../engine/things/types";
import { pole, stand } from "../scenes/common";
import { ribbon, vec } from "./festive";
import { round } from "../props/round";
import { rooted } from "../props/rooted";
import { turn } from "../props/turn";

/* 雪人：两三个雪球摞起来，胡萝卜鼻子，煤球眼睛，帽子围巾，两根树枝胳膊 */

const SPAN = 0.4,
  LOOKS = 3,
  /** 雪：迎光是暖白，背光偏蓝，不发灰 */ SNOW = "#f5f3ee",
  COAL = "#4c474e";
const TWIG: WoodInk = { base: "#8a6a53", light: "#b08d6f", shade: "#634c43" };
const snowInk = () => ({
  base: ink(SNOW),
  light: ink("#ffffff"),
  cool: ink("#c3d2e6"),
  deep: ink("#a9bcd8"),
});
/** 一个雪球：不很圆，有几处微微扁一点 */
export const snowball = (into: Solid, at: V3, size: V3, seed: number, detail: Detail) => {
  const c = snowInk(),
    one = new Solid(),
    [w1, w2] = [seed * 1.7, seed * 2.9];
  round(
    {
      line: (t) => [t <= 0 || t >= 1 ? 0 : Math.sin(Math.PI * t), -Math.cos(Math.PI * t)],
      around: [20, 13, 8][detail],
      rows: [13, 8, 5][detail],
      fat: (a, t) =>
        1 + 0.022 * Math.sin(a * 2 + w1) * Math.sin(Math.PI * t) + 0.016 * Math.sin(a * 3 + w2 + t * 4),
      ink: (n) => {
        const patch = Math.sin(n.x * 4.3 + n.y * 2.1 + w1) * Math.sin(n.z * 3.9 - n.y * 2.7 + w2) * 0.06;
        return blend(
          blend(blend(c.base, c.light, smooth(0, 0.9, n.y)), c.cool, smooth(0.25, -0.75, n.y) * 0.85),
          c.deep,
          smooth(-0.35, -1, n.y) * 0.5 + patch,
        );
      },
      stuff: "plaster",
      seed: seed % 97,
    },
    one,
  );
  into.add(one, place(at, seed, size));
};
type Plan = {
  balls: { y: number; r: number; x: number }[];
  H: number;
  head: { x: number; y: number; r: number };
};
/** 几个球各多大、摞多高 */
const plan = (v: Values, i: number): Plan => {
  const r = dice(i * 41 + 7),
    k = num(v, "size"),
    n = str(v, "form") === "two" ? 2 : 3,
    fat = num(v, "fat"),
    sizes = (n === 2 ? [0.25, 0.165] : [0.24, 0.175, 0.13]).map((q) => q * k * r.of(0.95, 1.06)),
    balls: Plan["balls"] = [];
  let y = 0;
  sizes.forEach((q, e) => {
    const tall = q * (e ? 0.92 : 0.88);
    y = e ? y + tall * 0.72 : tall * 0.86;
    balls.push({ y, r: q * (e === n - 1 ? 1 : fat), x: e ? r.of(-0.018, 0.018) * k : 0 });
    y += tall * 0.8;
  });
  const top = balls[balls.length - 1];
  return { balls, H: y, head: { x: top.x, y: top.y, r: top.r } };
};
const bead = (into: Solid, at: V3, q: number, c: T.Color, detail: Detail, squash: V3 = [1, 1, 1]) => {
  const one = new Solid(),
    up = blend(c, ink("#ffffff"), 0.32);
  round(
    {
      line: (t) => [t <= 0 || t >= 1 ? 0 : Math.sin(Math.PI * t), -Math.cos(Math.PI * t)],
      around: detail === 0 ? 12 : 6,
      rows: detail === 0 ? 7 : 4,
      ink: (n) => blend(c, up, smooth(0.1, 1, n.y) * 0.7),
      stuff: "plaster",
      seed: 3,
    },
    one,
  );
  into.add(one, place(at, 0, [q * squash[0], q * squash[1], q * squash[2]]));
};
/** 帽子，戴在 (x, y) 处半径 r 的头上 */
const hat = (into: Solid, v: Values, m: T.Matrix4, r: number, detail: Detail, seed: number) => {
  const kind = str(v, "hat");
  if (kind === "none") return;
  const sides = [16, 11, 7][detail],
    make = (
      line: [number, number][],
      c: string,
      band?: { from: number; to: number; c: string },
      stuff: "plaster" | "wood" = "plaster",
      bend?: (p: T.Vector3, k: number, j: number) => void,
    ) => {
      const base = ink(c),
        up = blend(base, ink("#fff3e2"), 0.34),
        deep = blend(base, ink("#4a3c50"), 0.34),
        belt = band && ink(band.c),
        one = new Solid();
      turn(
        {
          steps: line.map(([q, y]) => ({ r: q * r, y: y * r, edge: detail ? 0 : 0.0035 })),
          sides,
          rib: 0,
          wobble: 0.01,
          bend,
          face: (n, p, luck) => {
            const own = belt && p.y > band.from * r && p.y < band.to * r ? belt : base;
            return blend(
              blend(own, up, smooth(0.1, 1, n.y) * 0.7),
              deep,
              smooth(0.1, -0.9, n.y) * 0.7,
            ).multiplyScalar(0.97 + luck * 0.06);
          },
          edge: () => up,
          stuff,
          round: 0.75,
          seed,
          detail,
        },
        one,
      );
      into.add(one, m);
    },
    hue = str(v, "cloth");
  if (kind === "top")
    make(
      [
        [0.5, 0],
        [1.12, -0.03],
        [1.16, 0.05],
        [0.72, 0.08],
        [0.68, 0.24],
        [0.69, 0.25],
        [0.74, 0.86],
        [0.7, 0.92],
        [0.0005, 0.93],
      ],
      "#5c5660",
      { from: 0.1, to: 0.24, c: hue },
    );
  if (kind === "bucket") {
    make(
      [
        [0.74, -0.06],
        [0.78, 0.02],
        [0.72, 0.05],
        [0.56, 0.72],
        [0.58, 0.78],
        [0.5, 0.79],
        [0.0005, 0.77],
      ],
      "#8d9aa3",
    );
  }
  if (kind === "straw")
    make(
      [
        [0.5, -0.02],
        [1.34, -0.1],
        [1.38, -0.04],
        [0.74, 0.08],
        [0.7, 0.3],
        [0.5, 0.46],
        [0.0005, 0.5],
      ],
      "#e0bd7c",
      { from: 0.08, to: 0.24, c: hue },
      "wood",
    );
  if (kind === "beanie") {
    /* 毛线帽：一圈翻边，一条条竖纹，顶上一个绒球 */
    make(
      [
        [0.96, -0.3],
        [1.06, -0.26],
        [1.08, 0.02],
        [0.96, 0.06],
        [0.92, 0.2],
        [0.72, 0.52],
        [0.36, 0.74],
        [0.0005, 0.79],
      ],
      hue,
      { from: -0.3, to: 0.05, c: "#f3e8d4" },
      "plaster",
      (p, _k, j) => {
        if (detail || !(j % 2)) return;
        p.x *= 0.955;
        p.z *= 0.955;
      },
    );
    bead(
      into,
      new T.Vector3(0, r * 0.88, 0).applyMatrix4(m).toArray() as V3,
      r * 0.24,
      ink("#f6eddc"),
      detail,
    );
  }
};
const build = (v: Values, i: number, detail: Detail) => {
  const l = lump(),
    into = l.solid,
    r = dice(i * 67 + 13),
    k = num(v, "size"),
    g = plan(v, i),
    coal = ink(COAL),
    far = detail === 2;
  for (const [e, b] of g.balls.entries())
    snowball(into, [b.x, b.y, 0], [b.r, b.r * (e ? 0.93 : 0.88), b.r * 0.98], i * 9 + e + 1, detail);
  /* 脚下一小堆雪，圆圆地摊开 */
  snowball(into, [0, -0.012 * k, 0], [g.balls[0].r * 1.32, 0.062 * k, g.balls[0].r * 1.24], i + 20, detail);
  /* 雪面上的一点：方向 a（0 是正前方）、往上 up 弧度 */
  const on = (b: Plan["balls"][number], a: number, up: number, out = 1): V3 => [
      b.x + Math.sin(a) * Math.cos(up) * b.r * out,
      b.y + Math.sin(up) * b.r * 0.93 * out,
      Math.cos(a) * Math.cos(up) * b.r * 0.98 * out,
    ],
    head = g.balls[g.balls.length - 1],
    chest = g.balls[g.balls.length - 2];
  /* 脸 */
  if (!far) {
    for (const s of [-1, 1]) bead(into, on(head, s * 0.36, 0.26, 0.98), head.r * 0.105, coal, detail);
    for (let e = 0; e < 5; e++) {
      const t = (e - 2) / 2;
      bead(into, on(head, t * 0.46, -0.34 + t * t * 0.17, 0.985), head.r * 0.055, coal, detail);
    }
  }
  /* 胡萝卜鼻子 */
  const carrot = ink("#ee9148"),
    pale = blend(carrot, ink("#ffe0a8"), 0.4),
    nose = new Solid(),
    long = head.r * r.of(0.6, 0.85);
  turn(
    {
      steps: [
        [head.r * 0.12, 0],
        [head.r * 0.135, long * 0.12],
        [head.r * 0.085, long * 0.55],
        [0.0005, long],
      ].map(([q, y]) => ({ r: q, y, edge: 0 })),
      sides: far ? 4 : 8,
      rib: 0,
      wobble: 0.03,
      face: (_n, _p, luck) => blend(carrot, pale, luck * 0.6),
      edge: () => pale,
      stuff: "plaster",
      round: 0.6,
      seed: 5,
      detail: far ? 2 : 1,
    },
    nose,
  );
  into.add(nose, place(on(head, 0, 0.04, 0.95), r.of(-0.12, 0.12), 1, Math.PI / 2 - 0.05));
  /* 扣子 */
  if (!far)
    for (let e = 0; e < 3; e++)
      bead(
        into,
        on(
          e < 2 && g.balls.length > 2 ? chest : g.balls[0],
          0,
          e < 2 && g.balls.length > 2 ? 0.34 - e * 0.52 : [0.62, 0.3, 0.42][e],
          0.99,
        ),
        0.0165 * k,
        coal,
        detail,
      );
  /* 胳膊：两根枝杈，举着、摊着或者垂着 */
  const pose = str(v, "arms");
  for (const s of [-1, 1]) {
    const up =
        pose === "up" ? r.of(0.75, 0.95) : pose === "wave" && s > 0 ? r.of(0.85, 1.05) : r.of(-0.12, 0.2),
      a = on(chest, s * 1.5, 0.16, 0.9),
      L1 = 0.27 * k,
      dir = vec(s * Math.cos(up), Math.sin(up), r.of(0.05, 0.3)).normalize(),
      from = vec(...a),
      elbow = from.clone().addScaledVector(dir, L1 * 0.55),
      tip = from
        .clone()
        .addScaledVector(dir, L1)
        .add(vec(0, L1 * 0.16, 0));
    limb(
      {
        path: [from, elbow, tip],
        radius: (t) => 0.0135 * k * (1 - 0.35 * t),
        around: far ? 4 : 6,
        rows: far ? 2 : 5,
        cap: true,
        colours: TWIG,
        seed: i + 3,
      },
      into,
    );
    if (!far)
      for (const [e, q] of [
        [0.8, 0.7],
        [0.8, -0.6],
      ] as const) {
        const base = from.clone().lerp(tip, e),
          out = dir.clone().applyAxisAngle(vec(0, 0, 1), q * s);
        limb(
          {
            path: [
              base,
              base.clone().addScaledVector(out, L1 * 0.16),
              base.clone().addScaledVector(out, L1 * 0.3),
            ],
            radius: (t) => 0.0085 * k * (1 - 0.4 * t),
            around: 5,
            rows: 3,
            cap: true,
            colours: TWIG,
            seed: e * 10,
          },
          into,
        );
      }
  }
  /* 围巾：绕脖子一圈，前头垂两截 */
  if (str(v, "scarf") !== "none") {
    const hue = str(v, "cloth"),
      c = ink(hue),
      up = blend(c, ink("#fff3e2"), 0.36),
      deep = blend(c, ink("#5a3d50"), 0.32),
      cream = ink("#f5ead6"),
      striped = str(v, "scarf") === "stripe",
      y = (head.y - head.r * 0.8 + chest.y + chest.r * 0.72) / 2,
      R = head.r * 0.86,
      ring = new Solid(),
      n = [20, 12, 8][detail],
      m = far ? 4 : 7,
      /* 一格一种颜色，条纹的边才利落：每一格自己带四条边上的点 */
      row = (e: number, own: T.Color) => {
        const a = (e / n) * Math.PI * 2;
        return Array.from({ length: m + 1 }, (_, q) => {
          const t = (q / m) * Math.PI * 2,
            out = Math.cos(t) * 0.033 * k,
            h = Math.sin(t) * 0.036 * k + Math.sin(a * 2 + i) * 0.005,
            nn = vec(Math.cos(a) * Math.cos(t), Math.sin(t), Math.sin(a) * Math.cos(t));
          return ring.put(
            {
              p: [Math.cos(a) * (R + out), h, Math.sin(a) * (R + out)],
              n: nn.toArray(),
              ink: blend(
                blend(own, own === c ? up : ink("#ffffff"), Math.max(0, nn.y) * 0.6),
                deep,
                Math.max(0, -nn.y) * 0.5,
              ),
              skin: [a, t],
            },
            "plaster",
            4,
          );
        });
      };
    for (let e = 0; e < n; e++) {
      const own = striped && e % 2 ? cream : c,
        [p0, p1] = [row(e, own), row(e + 1, own)];
      for (let q = 0; q < m; q++) ring.quad(p0[q], p0[q + 1], p1[q + 1], p1[q]);
    }
    into.add(ring, place([head.x * 0.5 + chest.x * 0.5, y, 0], 0, 1, 0.07));
    const side = i % 2 ? 1 : -1;
    if (!far)
      for (const [e, [drop, tilt]] of (
        [
          [0.24, 0.1],
          [0.17, 0.42],
        ] as const
      ).entries()) {
        const x0 = side * R * 0.42 + e * side * 0.02,
          D = drop * k,
          /* 贴着肚子垂下去：这一点上雪球鼓到哪，它就搭在哪外面 */
          lie = (x: number, h: number, more: number) =>
            Math.max(
              R * 0.8,
              ...g.balls.map((q) =>
                Math.sqrt(Math.max(0, q.r ** 2 - (x - q.x) ** 2 - ((h - q.y) / 0.93) ** 2)),
              ),
            ) *
              0.985 +
            more,
          pts = [0, 0.35, 0.7, 1].map((t) => {
            const [x, h] = [x0 + side * D * tilt * t, y + 0.006 - D * t];
            return vec(x, h, t ? lie(x, h, 0.014 + e * 0.012) : R * 0.95 + 0.03 * k);
          });
        ribbon(into, pts, vec(1, 0, -0.3), {
          wide: (t) => 0.062 * k * (0.9 + 0.2 * t),
          thick: 0.013,
          colour: striped && e ? "#f5ead6" : hue,
          rows: detail ? 3 : 5,
          seed: e + 2,
        });
      }
  }
  hat(
    into,
    v,
    place([head.x, head.y + head.r * 0.72, -head.r * 0.05], 0.3, 1, -0.06, r.of(-0.2, 0.2)),
    head.r,
    detail,
    i + 5,
  );
  /* 旁边：扫帚、一个小雪人 */
  const by = str(v, "by");
  if (by === "broom") {
    const s = i % 2 ? -1 : 1,
      x = s * (g.balls[0].r * 1.12 + 0.05);
    pole(into, vec(x + s * 0.05, 0.13 * k, 0.09), vec(x - s * 0.045, 0.72 * k, 0.03), {
      from: 0.012,
      colours: TWIG,
      seed: i + 30,
      detail,
      sides: 6,
    });
    const straw = ink("#d9b56f"),
      light = ink("#f0d79b"),
      one = new Solid();
    turn(
      {
        steps: [
          [0.075, -0.13],
          [0.062, -0.05],
          [0.032, 0.03],
          [0.018, 0.06],
        ].map(([q, y]) => ({ r: q * k, y: y * k, edge: 0 })),
        sides: far ? 5 : 11,
        rib: 0,
        wobble: 0.04,
        bend: (p, e, j) => {
          if (!e && j % 2) p.y += 0.018 * k;
          p.z *= 0.6;
        },
        face: (_n, _p, luck) => blend(straw, light, luck * 0.7),
        edge: () => light,
        stuff: "wood",
        round: 0.3,
        seed: 6,
        detail: far ? 2 : 1,
      },
      one,
    );
    into.add(one, place([x + s * 0.05, 0.13 * k, 0.09], 0.4 * s, 1, 0.1, s * 0.16));
  }
  if (by === "kid") {
    const s = i % 2 ? 1 : -1,
      x = s * (g.balls[0].r * 1.3 + 0.1 * k),
      q = 0.115 * k;
    snowball(into, [x, q * 0.8, 0.1], [q, q * 0.88, q], i + 40, detail);
    snowball(into, [x, q * 1.98, 0.1], [q * 0.7, q * 0.66, q * 0.69], i + 41, detail);
    if (!far)
      for (const e of [-1, 1])
        bead(into, [x + e * q * 0.24, q * 2.08, 0.1 + q * 0.63], q * 0.075, coal, detail);
    const n2 = new Solid();
    n2.add(nose);
    into.add(n2, place([x, q * 1.96, 0.1 + q * 0.62], 0, 0.5, Math.PI / 2));
    hat(
      into,
      { ...v, hat: "beanie", cloth: str(v, "cloth") },
      place([x, q * 2.42, 0.1], 0, 1, -0.08, -s * 0.12),
      q * 0.68,
      detail,
      i + 6,
    );
  }
  return l;
};

export const snowman: Asset = {
  id: "snowman",
  name: "雪人",
  group: "prop",
  place: "point",
  span: SPAN,
  sways: true,
  habit: { give: 0.3, hz: 4.6, hush: 0.26, rustle: 0, stiff: true },
  knobs: [
    {
      t: "num",
      key: "size",
      name: "多大",
      min: 0.6,
      max: 1.7,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.82, 1.18],
    },
    {
      t: "sel",
      key: "form",
      name: "几个雪球",
      at: "three",
      options: [
        ["two", "两个"],
        ["three", "三个"],
      ],
      roam: ["three", "three", "two"],
    },
    {
      t: "num",
      key: "fat",
      name: "多胖",
      min: 0.8,
      max: 1.4,
      step: 0.02,
      at: 1.04,
      u: "倍",
      d: 2,
      roam: [0.92, 1.18],
    },
    {
      t: "sel",
      key: "hat",
      name: "帽子",
      at: "top",
      options: [
        ["top", "礼帽"],
        ["beanie", "毛线帽"],
        ["bucket", "铁桶"],
        ["straw", "草帽"],
        ["none", "没戴"],
      ],
      roam: ["beanie", "top", "top", "beanie", "bucket", "straw"],
    },
    {
      t: "sel",
      key: "scarf",
      name: "围巾",
      at: "plain",
      options: [
        ["plain", "一个颜色"],
        ["stripe", "条纹"],
        ["none", "没围"],
      ],
      roam: ["plain", "stripe", "stripe"],
    },
    {
      t: "sel",
      key: "arms",
      name: "胳膊",
      at: "wave",
      options: [
        ["wave", "招手"],
        ["up", "都举着"],
        ["down", "摊开"],
      ],
      roam: ["wave", "up", "down"],
    },
    {
      t: "sel",
      key: "by",
      name: "旁边",
      at: "none",
      options: [
        ["none", "没有"],
        ["broom", "立着扫帚"],
        ["kid", "跟着小雪人"],
      ],
      roam: ["none", "broom", "kid"],
    },
    {
      t: "col",
      key: "cloth",
      name: "围巾",
      at: "#d4685a",
      roam: ["#d4685a", "#6d9a86", "#7a99c2", "#e0ae58", "#a884ad"],
    },
  ],
  staging: { as: ["hero", "near", "mid"], mood: ["winter", "festival"], wide: 0.38 },
  pieces: (v) =>
    Array.from({ length: LOOKS }, (_, i) => ({
      key: `snowman|${i}|${JSON.stringify(v)}`,
      make: (d: Detail) => build(v, i, d),
    })),
  lay(site, v) {
    const look = site.seed % LOOKS,
      g = plan(v, look),
      r = dice(site.seed * 31 + 3),
      R = g.balls[0].r;
    return stand(site, SPAN, {
      puts: [{ piece: look, m: place([0, 0, 0], 0, 1, r.of(-0.03, 0.03), r.of(-0.04, 0.04)) }],
      feet: [{ x: 0, z: 0, rx: R * 1.12, rz: R * 1.06, bare: 0.04, dark: 0.35 }],
      blocks: g.balls.map((b): Block => ({ t: "ball", x: b.x, y: b.y, z: 0, r: b.r * 0.96 })),
    });
  },
};

export default rooted(snowman, { at: 0.6, tall: 0.8, bare: 0.05, low: 0.5 });
