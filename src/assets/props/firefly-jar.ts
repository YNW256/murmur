import * as T from "three";
import { blend, dice, ink, lump, place, smooth, Solid } from "../../engine/kit/clay";
import { num, str, when, type Asset, type Detail, type Values } from "../../engine/things/types";
import { glassTube } from "../houses/glass";
import { stand, wraps } from "../scenes/common";
import { lampKnobs, lampOf } from "./lanterns";
import { METAL } from "./parts";
import { rooted } from "./rooted";
import { turn } from "./turn";

/* 萤火虫瓶：透明的玻璃罐子，里面一层苔、几根草，草间飞着几点会亮的小虫 */

const SPAN = 0.3,
  LOOKS = 3,
  FLY = "#e9f28c";
type Shape = "round" | "jar" | "flask";
/** 罐身的轮廓：高 1、最宽处 1 */
const LINE: Record<Shape, [r: number, y: number][]> = {
  jar: [
    [0.6, 0],
    [0.92, 0.03],
    [1, 0.14],
    [1, 0.68],
    [0.9, 0.82],
    [0.7, 0.9],
    [0.7, 0.97],
  ],
  round: [
    [0.45, 0],
    [0.74, 0.06],
    [0.96, 0.26],
    [1, 0.44],
    [0.88, 0.68],
    [0.62, 0.86],
    [0.54, 0.97],
  ],
  flask: [
    [0.7, 0],
    [0.96, 0.05],
    [1, 0.16],
    [0.86, 0.38],
    [0.52, 0.62],
    [0.36, 0.74],
    [0.35, 0.97],
  ],
};
const at = (line: [number, number][], y: number) => {
  let i = 0;
  while (i < line.length - 2 && line[i + 1][1] < y) i++;
  const [a, b] = [line[i], line[i + 1]],
    t = Math.min(1, Math.max(0, (y - a[1]) / (b[1] - a[1])));
  return a[0] + (b[0] - a[0]) * t;
};
/** 一只罐子，底在原点。R 半径，H 罐身多高 */
const jar = (v: Values, o: { R: number; H: number; seed: number; detail: Detail }) => {
  const into = new Solid(),
    { R, H, detail } = o,
    r = dice(o.seed * 13 + 5),
    line = LINE[str(v, "shape") as Shape],
    glass = ink(str(v, "glass")),
    pale = blend(glass, ink("#ffffff"), 0.45),
    far = detail === 2,
    sides = [18, 12, 8][detail],
    /** 罐子里能放东西的地方：y 是几成高，离玻璃留一点 */ room = (y: number) => R * at(line, y) * 0.93,
    lathe = (
      steps: [number, number][],
      n: number,
      face: (n: T.Vector3, p: T.Vector3) => T.Color,
      seed: number,
      bend?: (p: T.Vector3) => void,
    ) =>
      turn(
        {
          steps: steps.map(([q, y]) => ({ r: q, y, edge: 0 })),
          sides: n,
          rib: 0,
          wobble: 0,
          face,
          edge: face,
          bend,
          stuff: "plaster",
          round: 0.85,
          seed,
          detail: detail === 2 ? 2 : 1,
        },
        into,
      );
  /* 底下一层土、一层苔：中间鼓起来，高低不平 */
  const soil = ink("#8a6a55"),
    moss = ink("#8fae5c"),
    fresh = ink("#bfd07c"),
    top = 0.17;
  lathe(
    [
      [room(0.02) * 0.98, 0.02 * H],
      [room(0.08), 0.08 * H],
      [room(top * 0.8), top * 0.8 * H],
      [room(top) * 0.8, (top + 0.03) * H],
      [room(top) * 0.45, (top + 0.075) * H],
      [0.0005, (top + 0.09) * H],
    ],
    sides,
    (n, p) =>
      p.y < H * 0.1
        ? soil
        : blend(moss, fresh, smooth(0.5, 1, n.y) * 0.55 + 0.25 * Math.sin(Math.atan2(p.z, p.x) * 3 + o.seed)),
    o.seed,
    (p) => {
      if (p.y > H * 0.1)
        p.y += H * 0.028 * Math.sin((p.x / R) * 5 + o.seed * 1.7) * Math.cos((p.z / R) * 4 + o.seed);
    },
  );
  /* 苔上两颗小石子 */
  for (let k = 0; k < (far ? 0 : 2); k++) {
    const a = o.seed * 1.9 + k * 1.3,
      q = R * (0.5 + 0.1 * k),
      s = R * (0.17 - k * 0.05),
      one = new Solid();
    turn(
      {
        steps: [
          { r: s * 0.7, y: -s * 0.5, edge: 0 },
          { r: s, y: 0, edge: 0 },
          { r: s * 0.7, y: s * 0.5, edge: 0 },
          { r: 0.0004, y: s * 0.68, edge: 0 },
        ],
        sides: 7,
        rib: 0,
        wobble: 0.12,
        face: (n) => blend(ink("#a9a29c"), ink("#e6dccb"), smooth(-0.1, 0.9, n.y)),
        edge: () => ink("#e6dccb"),
        stuff: "plaster",
        round: 0.7,
        seed: o.seed + k,
        detail: 2,
      },
      one,
    );
    into.add(one, place([Math.cos(a) * q, (top + 0.055) * H, Math.sin(a) * q]));
  }
  /* 几根草：从苔上长起来，往外弯，碰到玻璃就贴着往上 */
  for (let k = 0; k < (far ? 5 : detail ? 9 : 13); k++) {
    const a = k * 2.4 + r.of(-0.3, 0.3),
      foot = R * r.of(0.05, 0.42),
      tall = r.of(0.42, 0.8),
      out = r.of(0.35, 0.85),
      w = r.of(0.0032, 0.0046) * (0.7 + R * 5),
      c = blend(ink("#6f9a4b"), ink("#b7cc72"), r()),
      dark = blend(c, ink("#4f7347"), 0.5),
      rows = far ? 2 : 4,
      way = [Math.cos(a), Math.sin(a)],
      ids = [1, -1].map((s) =>
        Array.from({ length: rows + 1 }, (_, e) => {
          const t = e / rows,
            y = top + (tall - top) * t,
            q = Math.min(room(y) * 0.96, foot + (room(0.5) * out - foot) * t * t),
            half = w * (1 - t * 0.92);
          return [-half, half].map((h) =>
            into.put(
              {
                p: [way[0] * q - way[1] * h, y * H, way[1] * q + way[0] * h],
                n: [way[0] * s * 0.6, 0.75, way[1] * s * 0.6],
                ink: blend(dark, c, t),
                skin: [h, y],
              },
              "plaster",
              4,
            ),
          );
        }),
      );
    ids.forEach((g, side) => {
      for (let e = 0; e < rows; e++) {
        const f = [g[e][0], g[e + 1][0], g[e + 1][1], g[e][1]];
        if (side) f.reverse();
        into.quad(f[0], f[1], f[2], f[3]);
      }
    });
  }
  /* 萤火虫：悬在草间的一颗颗小亮点 */
  const many = Math.round(num(v, "flies") * (far ? 0.6 : 1)),
    /* 比平常的颜色还亮一点：正午也压得过旁边的草 */
    core = ink(str(v, "glow")).offsetHSL(0, 0.2, -0.1).multiplyScalar(1.35),
    warm = blend(ink(str(v, "glow")), ink("#f0c84a"), 0.35).multiplyScalar(1.3);
  for (let k = 0; k < many; k++) {
    const a = k * 2.4 + r.of(-0.4, 0.4),
      y = 0.34 + 0.46 * ((k * 0.618 + r.of(-0.06, 0.06) + 1) % 1),
      q = room(y) * r.of(0.3, 0.82),
      fat = r.of(0.007, 0.0096) * (0.6 + R * 6),
      one = new Solid();
    turn(
      {
        steps: (far ? [-1, 0, 1] : [-1, -0.62, 0.1, 0.74, 1]).map((t) => ({
          r: fat * Math.sqrt(Math.max(0.0001, 1 - t * t)),
          y: fat * t,
          edge: 0,
        })),
        sides: far ? 4 : 7,
        rib: 0,
        wobble: 0,
        face: (n) => blend(core, warm, smooth(0.1, -0.8, n.y)),
        edge: () => core,
        /* 白天也亮自己本来的颜色 */
        open: () => 1.02,
        stuff: "glow",
        round: 1,
        seed: k,
        detail: 2,
      },
      one,
    );
    into.add(one, place([Math.cos(a) * q, y * H, Math.sin(a) * q]));
  }
  /* 玻璃：外面整个罩着，底厚一圈，口上卷一道边 */
  glassTube(
    into,
    (far ? line.filter((_, k) => k % 2 === 0) : line).map(([q, y]) => [q * R, y * H]),
    [22, 14, 8][detail],
    {
      heart: new T.Vector3(0, H * 0.5, 0),
      kind: "none",
      ink: glass,
      look: { clear: 0.62, shine: 0.95 },
      seed: o.seed + 1,
    },
  );
  lathe(
    [
      [line[0][0] * R * 0.9, 0.001],
      [line[0][0] * R * 1.03, 0.004],
      [R * at(line, 0.03) * 1.012, 0.028 * H],
      [R * at(line, 0.035) * 0.96, 0.036 * H],
    ],
    sides,
    (n) => blend(glass, pale, smooth(-0.2, 0.9, n.y)),
    3,
  );
  /* 瓶口：木塞、扎着布、铁盖 */
  const neck = line[line.length - 1][0] * R,
    y = H * 0.97,
    kind = str(v, "lid"),
    c =
      kind === "cork"
        ? [ink("#c79a6e"), ink("#e6c598"), ink("#97704f")]
        : kind === "cloth"
          ? [
              ink(str(v, "cloth")),
              blend(ink(str(v, "cloth")), ink("#fff4e2"), 0.4),
              blend(ink(str(v, "cloth")), ink("#5b4660"), 0.35),
            ]
          : [ink(METAL.base), ink(METAL.edge), ink(METAL.shade)],
    cap = (steps: [number, number][], bend?: (p: T.Vector3, k: number, j: number) => void, n = sides) =>
      turn(
        {
          steps: steps.map(([q, h]) => ({ r: q, y: y + h, edge: far ? 0 : 0.0018 })),
          sides: n,
          rib: 0,
          wobble: 0.006,
          bend,
          face: (m) => blend(blend(c[0], c[1], smooth(0.1, 1, m.y) * 0.9), c[2], smooth(0, -1, m.y) * 0.6),
          edge: () => c[1],
          stuff: kind === "cork" ? "wood" : "plaster",
          round: 0.7,
          seed: 4,
          detail: far ? 2 : 0,
        },
        into,
      );
  if (kind === "cork")
    cap([
      [neck * 0.92, -0.004],
      [neck * 0.94, 0.004],
      [neck * 1.06, 0.03 + R * 0.12],
      [0.0005, 0.031 + R * 0.12],
    ]);
  else if (kind === "cloth") {
    cap(
      [
        [neck * 1.5, -R * 0.42],
        [neck * 1.06, -R * 0.1],
        [neck * 1.05, 0.004],
        [neck * 0.7, R * 0.12],
        [0.0005, R * 0.14],
      ],
      (p, k, j) => {
        if (k) return;
        const f = j % 2 ? 0.86 : 1.06;
        p.x *= f;
        p.z *= f;
        p.y += (j % 2 ? 1 : -1) * R * 0.05;
      },
      far ? 8 : 16,
    );
  } else {
    cap([
      [neck * 1.08, -R * 0.12],
      [neck * 1.12, -R * 0.1],
      [neck * 1.12, R * 0.1],
      [neck * 1.02, R * 0.13],
      [0.0005, R * 0.135],
    ]);
  }
  if (!far && kind !== "tin")
    wraps(into, {
      m: place([0, y - (kind === "cloth" ? R * 0.1 : H * 0.045), 0]),
      r: neck * (kind === "cloth" ? 1.06 : 1.0),
      thick: 0.0085,
      count: 2,
      seed: o.seed,
      detail,
    });
  return into;
};
/** 几只罐子各多大、摆在哪：最大的居中，小的挨着往前排 */
const spots = (v: Values, i: number) => {
  const r = dice(i * 29 + 7),
    n = Math.round(num(v, "count")),
    R = 0.078 * num(v, "size"),
    out: { x: number; z: number; R: number; H: number; yaw: number }[] = [];
  for (let k = 0; k < n; k++) {
    const q = R * (k ? r.of(0.58, 0.86) : 1),
      a = [0, 0.7, -0.95, 2.4][k] + r.of(-0.25, 0.25),
      far = k ? (R + q) * r.of(1.04, 1.2) : 0;
    out.push({
      x: Math.sin(a) * far,
      z: Math.cos(a) * far,
      R: q,
      H: q * num(v, "tall") * r.of(0.94, 1.1),
      yaw: r() * 6,
    });
  }
  return out;
};

export const fireflyJar: Asset = {
  id: "firefly-jar",
  name: "萤火虫瓶",
  group: "lamp",
  place: "point",
  span: SPAN,
  sways: true,
  habit: { give: 0.7, hz: 5, hush: 0.2, rustle: 0, stiff: true },
  knobs: [
    { t: "num", key: "count", name: "几个", min: 1, max: 4, step: 1, at: 2, d: 0, roam: [0.7, 4] },
    {
      t: "num",
      key: "size",
      name: "多大",
      min: 0.6,
      max: 2,
      step: 0.05,
      at: 1.25,
      u: "倍",
      d: 2,
      roam: [1, 1.5],
    },
    {
      t: "num",
      key: "tall",
      name: "多高",
      min: 1.4,
      max: 3.4,
      step: 0.05,
      at: 2.3,
      u: "倍",
      d: 2,
      roam: [1.9, 2.9],
    },
    {
      t: "sel",
      key: "shape",
      name: "罐子",
      at: "jar",
      options: [
        ["jar", "直筒罐"],
        ["round", "圆肚子"],
        ["flask", "细脖子"],
      ],
      roam: ["flask", "jar", "round", "jar"],
    },
    {
      t: "sel",
      key: "lid",
      name: "瓶口",
      at: "cork",
      options: [
        ["cork", "木塞"],
        ["cloth", "扎着布"],
        ["tin", "铁盖"],
      ],
      roam: ["cork", "cloth", "tin"],
    },
    { t: "num", key: "flies", name: "几只萤火虫", min: 2, max: 16, step: 1, at: 7, d: 0, roam: [4, 11] },
    ...lampKnobs(0.45, 0.8).filter((k) => k.key !== "glow"),
    { t: "col", key: "glow", name: "灯光", at: FLY, roam: [FLY, FLY, "#ffe08a", "#b9f0c0"] },
    {
      t: "col",
      key: "glass",
      name: "玻璃",
      at: "#cfe9dd",
      roam: ["#cfe9dd", "#e0d8ea", "#dfe9c6", "#cfe9dd", "#cde3ec"],
    },
    when("lid", ["cloth"], {
      t: "col",
      key: "cloth",
      name: "布",
      at: "#e2a08a",
      roam: ["#e2a08a", "#8fb0b8", "#e6c77f"],
    }),
  ],
  staging: { as: ["lamp", "near"], mood: ["garden", "camp", "wild", "valley"], wide: 0.16, most: 3 },
  pieces: (v) =>
    Array.from({ length: LOOKS }, (_, i) => ({
      key: `firefly-jar|${i}|${JSON.stringify({ ...v, power: 0, reach: 0 })}`,
      make(detail) {
        const l = lump();
        for (const [k, q] of spots(v, i).entries())
          l.solid.add(jar(v, { R: q.R, H: q.H, seed: i * 5 + k, detail }), place([q.x, 0, q.z], q.yaw));
        return l;
      },
    })),
  lay(site, v) {
    const look = site.seed % LOOKS,
      all = spots(v, look);
    return stand(site, SPAN, {
      puts: [{ piece: look, m: place([0, 0, 0]), lie: true }],
      feet: all.map((q) => ({ x: q.x, z: q.z, rx: q.R * 0.94, rz: q.R * 0.94, bare: 0.06, dark: 0.35 })),
      blocks: all.map((q) => ({ t: "post" as const, x: q.x, z: q.z, r: q.R, top: q.H })),
      lamps: [lampOf(v, all[0].x, all[0].H * 0.5, all[0].z, 1, all[0].R * 1.05)],
    });
  },
};

export default rooted(fireflyJar, { tall: 0.85, bare: 0.09, low: 0.6 });
