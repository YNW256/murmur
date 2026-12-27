import { rooted } from "./rooted";
import * as T from "three";
import { blend, dice, ink, lump, place, smooth, Solid } from "../../engine/kit/clay";
import type { Detail } from "../../engine/things/types";
import { num, str, type Asset, type Put, type Values } from "../../engine/things/types";
import { round, type Point } from "./round";
import { mossy } from "./extras";
import { pole } from "../scenes/common";

type Cap = {
  /** 伞多宽（半径）、多高 */ R: number;
  dome: number;
  /** 从哪个角度起转：几道浅浅的鼓包 */ turn: number;
  form: Form;
};
/** 伞的样子：圆、平、尖、翻边 */
type Form = "dome" | "flat" | "cone" | "flare";
/** 伞面的轮廓：t 从卷进去的伞沿 0 到伞顶 1。半个压扁的球，下沿往里兜一圈 */
const arc = (c: Cap, t: number): Point => {
  const a = -0.62 + t * (Math.PI / 2 + 0.62),
    q = Math.max(0, Math.cos(a)),
    s = Math.sin(a);
  if (c.form === "flat")
    /* 平的：边上圆，上面几乎是平的 */
    return t >= 1
      ? [0, c.dome * 0.62]
      : [c.R * q ** 0.5, c.dome * (a < 0 ? 0.3 : 0.62) * (a < 0 ? s : s ** 0.9)];
  if (c.form === "cone") {
    /* 尖的：从伞沿一路直着收上去，只在顶上圆一点 */
    if (a < 0) return [c.R * 0.94 * q ** 0.9, c.dome * 0.36 * s];
    const u = a / (Math.PI / 2);
    return t >= 1 ? [0, c.dome * 1.42] : [c.R * 0.94 * (1 - u ** 1.25) ** 0.9, c.dome * 1.42 * u ** 1.05];
  }
  if (c.form === "flare") {
    /* 翻边的：像只浅碗，伞沿往上翘，当中凹下去 */
    if (a < 0) return [c.R * (1.02 + 0.04 * s), c.dome * (0.72 + 0.26 * s)];
    const u = a / (Math.PI / 2);
    return t >= 1
      ? [0, c.dome * 0.1]
      : [c.R * 1.02 * (1 - u) ** 0.9, c.dome * (0.1 + 0.62 * (1 - u) ** 2.1 + 0.05 * Math.sin(u * 3.14))];
  }
  return t >= 1
    ? [0, c.dome]
    : a < 0
      ? [c.R * q ** 0.9, c.dome * 0.36 * s]
      : [c.R * q ** 0.9, c.dome * s ** 1.02];
};
/** 不是正圆：几处微微鼓一点 */
const fat = (c: Cap, a: number) =>
  1 +
  0.022 * Math.sin(a * 2 + c.turn) +
  0.016 * Math.sin(a * 3 - c.turn * 2) +
  /* 翻边的，伞沿起几道波浪 */ (c.form === "flare" ? 0.055 * Math.sin(a * 5 + c.turn) : 0);
/** 从伞肚子里往 dir 看，伞面在哪、朝哪 */
const onCap = (c: Cap, dir: T.Vector3) => {
  const want = Math.asin(Math.min(1, Math.max(-1, dir.y))),
    az = Math.atan2(dir.x, dir.z);
  let lo = 0,
    hi = 1;
  for (let i = 0; i < 18; i++) {
    const m = (lo + hi) / 2,
      [r, y] = arc(c, m);
    if (Math.atan2(y, r) < want) lo = m;
    else hi = m;
  }
  const [r, y] = arc(c, lo),
    [r1, y1] = arc(c, Math.min(0.999, lo + 0.01)),
    [r0, y0] = arc(c, Math.max(0, lo - 0.01)),
    l = Math.hypot(r1 - r0, y1 - y0) || 1,
    q = r * fat(c, az);
  return {
    p: new T.Vector3(Math.sin(az) * q, y, Math.cos(az) * q),
    n: new T.Vector3(
      (Math.sin(az) * (y1 - y0)) / l,
      (r0 - r1) / l,
      (Math.cos(az) * (y1 - y0)) / l,
    ).normalize(),
  };
};
/** 白点：圆圆的一小块，贴着伞面鼓起来 */
const spot = (
  into: Solid,
  c: Cap,
  dir: T.Vector3,
  size: number,
  pale: T.Color,
  seed: number,
  detail: Detail,
) => {
  const u = new T.Vector3().crossVectors(dir, new T.Vector3(0.3, 0.2, 0.93)).normalize(),
    v = new T.Vector3().crossVectors(dir, u),
    n = [size < 0.022 ? 11 : 17, 10, 7][detail],
    [w1, w2] = [seed * 1.7, seed * 2.9],
    thick = Math.min(0.012, size * 0.2) + (detail === 2 ? 0.004 : 0),
    low = blend(pale, ink("#cf9a86"), 0.42),
    rows = [
      { k: 1, up: -0.3, out: 0.9 },
      { k: 0.97, up: 0.55, out: 0.75 },
      { k: 0.78, up: 1, out: 0.25 },
      ...(detail ? [] : [{ k: 0.4, up: 1.12, out: 0.08 }]),
    ],
    put = (a: number, k: number, up: number, out: number, colour: T.Color) => {
      const far = (size / c.R) * k * (1 + 0.07 * Math.sin(a * 2 + w1) + 0.04 * Math.sin(a * 3 + w2)),
        side = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a)),
        f = onCap(c, dir.clone().addScaledVector(side, far).normalize()),
        p = f.p.addScaledVector(f.n, thick * up),
        N = f.n
          .multiplyScalar(1 - out)
          .addScaledVector(side, out)
          .normalize();
      return into.put(
        { p: [p.x, p.y, p.z], n: [N.x, N.y, N.z], ink: colour, skin: [p.x, p.z] },
        "plaster",
        seed,
      );
    },
    ids = rows.map((q, j) =>
      Array.from({ length: n }, (_, i) => put((i / n) * 6.2832, q.k, q.up, q.out, j ? pale : low)),
    ),
    mid = put(0, 0, 1.12, 0, pale);
  for (let j = 0; j + 1 < ids.length; j++)
    for (let i = 0; i < n; i++)
      into.quad(ids[j][i], ids[j][(i + 1) % n], ids[j + 1][(i + 1) % n], ids[j + 1][i]);
  ids[ids.length - 1].forEach((a, i, l) => into.tri(a, l[(i + 1) % n], mid));
};

/** 一朵的大小和歪法。杆子站在原点，伞盖坐在 seat 上：伞盖单独一块，摸到了会颤，球砸上去会弹 */
const shapeOf = (v: Values, i: number) => {
  const r = dice(i * 61 + 17),
    /* 单数号是矮的小胖子 */
    small = i % 2 === 1,
    H = num(v, "tall"),
    R = H * num(v, "wide") * r.of(0.94, 1.06) * (small ? 0.92 : 1),
    dome = H * num(v, "dome") * r.of(0.93, 1.07),
    rimAt = H - dome,
    thick = H * 0.17 * num(v, "thick") * (small ? 1.25 : 1),
    lean = new T.Vector3(r.of(-0.03, 0.03), 0, r.of(-0.03, 0.03)),
    bend = (p: T.Vector3) => {
      p.addScaledVector(lean, Math.sin(Math.min(1, Math.max(0, p.y / H)) * 1.6) * 1.4);
    },
    cap: Cap = { R, dome, turn: r() * 6.28, form: str(v, "form") as Form },
    neck = thick * 0.8,
    seat = new T.Vector3(0, rimAt, 0);
  bend(seat);
  return { r, small, H, R, dome, rimAt, thick, bend, cap, neck, seat };
};
const inksOf = (v: Values) => {
  const red = ink(str(v, "cap")),
    stem = ink(str(v, "stem"));
  return {
    red,
    light: blend(red, ink("#ffd9b0"), 0.42),
    deep: blend(red, ink("#7a4260"), 0.3),
    stem,
    shade: blend(stem, ink("#b98f74"), 0.5),
    pale: blend(stem, ink("#fff6e4"), 0.55),
  };
};
const stalk = (v: Values, i: number, detail: Detail, into: Solid) => {
  const { H, dome, rimAt, thick, neck, bend } = shapeOf(v, i),
    { stem, shade, pale } = inksOf(v);
  /* 伞柄：底下胖胖一团，腰细一点，到伞底又撑开一点 */
  round(
    {
      line: (t) => {
        const y = -0.03 + t * (rimAt + dome * 0.12 + 0.03),
          k = Math.max(0, y) / rimAt;
        return [
          neck + (thick * 1.24 - neck) * Math.exp(-((k / 0.34) ** 2)) + thick * 0.2 * smooth(0.72, 1.05, k),
          y,
        ];
      },
      around: [18, 12, 8][detail],
      rows: [9, 5, 3][detail],
      fat: (a) => 1 + 0.03 * Math.sin(a * 2 + i) + 0.02 * Math.sin(a * 3),
      bend,
      ink: (_, p) =>
        blend(
          blend(stem, pale, smooth(H * 0.05, H * 0.2, p.y) * 0.35),
          shade,
          smooth(H * 0.25, rimAt * 1.1, p.y) * 0.6 + smooth(0.05, 0, p.y) * 0.25,
        ),
      open: (p) => (0.7 + 0.3 * smooth(0, 0.05, p.y)) * (1 - 0.3 * smooth(rimAt * 0.6, rimAt, p.y)),
      seed: i + 3,
    },
    into,
  );
};
/** 伞盖，坐在原点上 */
const hood = (v: Values, i: number, detail: Detail, into: Solid) => {
  const { r, small, R, dome, cap, neck } = shapeOf(v, i),
    { red, light, deep, shade, pale } = inksOf(v),
    plain = detail === 2,
    top = new Solid();
  /* 伞盖 */
  round(
    {
      line: (t) => arc(cap, t),
      around: [small ? 24 : 36, small ? 16 : 20, small ? 9 : 12][detail],
      rows: [small ? 10 : 14, small ? 6 : 8, small ? 4 : 5][detail],
      fat: (a) => fat(cap, a),
      ink: (n, _, t) =>
        blend(blend(red, light, smooth(0.25, 0.98, n.y) * 0.95), deep, (1 - smooth(0.12, 0.5, t)) * 0.6),
      seed: i * 3 + 1,
    },
    top,
  );
  /* 伞底：一圈浅色的边，再往里是一条条褶，收到柄上 */
  const [r0, y0] = arc(cap, 0),
    folds = plain ? 12 : detail ? 20 : small ? 30 : 40,
    put = (k: number, far: number, y: number, n: T.Vector3, c: T.Color, open: number) => {
      const a = (k / folds) * Math.PI * 2,
        q = far * (far > neck * 1.5 ? fat(cap, a) : 1);
      return top.put(
        { p: [Math.sin(a) * q, y, Math.cos(a) * q], n: [n.x, n.y, n.z], ink: c, skin: [far, a * far], open },
        "plaster",
        i + 5,
      );
    },
    down = new T.Vector3(0, -1, 0),
    line: [number, number, number][] = [
      [r0, y0, 0.95],
      [r0 * 0.93, y0 - dome * 0.005, 0.92],
      ...((cap.form === "flare"
        ? /* 翻边的，褶子从伞沿往下收到柄上 */ [
            [(r0 + neck) * 0.55, y0 * 0.55, 0.8],
            [neck * 0.95, -dome * 0.12, 0.6],
          ]
        : [
            [(r0 + neck) * 0.52, y0 + dome * 0.16, 0.74],
            [neck * 0.9, y0 + dome * 0.24, 0.5],
          ]) as [number, number, number][]),
    ];
  for (let k = 0; k < folds; k++) {
    const a = ((k + 0.5) / folds) * Math.PI * 2,
      way = plain ? 0 : k % 2 ? 0.34 : -0.34,
      n = new T.Vector3(
        Math.cos(a) * way - Math.sin(a) * 0.25,
        -1,
        -Math.sin(a) * way - Math.cos(a) * 0.25,
      ).normalize(),
      tone = blend(shade, pale, plain ? 0.55 : k % 2 ? 0.95 : 0.3);
    for (let j = 0; j < 3; j++) {
      const [ra, ya, oa] = line[j],
        [rb, yb, ob] = line[j + 1],
        c = j ? tone : pale,
        N = j ? n : down;
      top.quad(
        put(k + 1, ra, ya, N, c, oa),
        put(k, ra, ya, N, c, oa),
        put(k, rb, yb, N, c, ob),
        put(k + 1, rb, yb, N, c, ob),
      );
    }
  }
  /* 白点绕着伞撒开，大小岔开，挤在一起的不要 */
  const many = cap.form === "flare" ? 0 : Math.round(num(v, "spots") * (small ? 0.7 : 1)),
    done: { d: T.Vector3; r: number }[] = [];
  for (let k = 0; k < many; k++) {
    const up = k === many - 1 && many > 3 ? 1.35 : 0.3 + 0.62 * ((k * 0.618 + 0.3) % 1),
      a = cap.turn + k * 2.399963 + r.of(-0.15, 0.15),
      d = new T.Vector3(Math.sin(a) * Math.cos(up), Math.sin(up), Math.cos(a) * Math.cos(up)),
      size = R * [0.2, 0.12, 0.155][k % 3] * num(v, "spot") * (small ? 1.12 : 1);
    if (done.some((q) => q.d.distanceTo(d) * R < (q.r + size) * 1.12)) continue;
    done.push({ d, r: size });
    spot(top, cap, d, size, pale, k + i * 7, detail);
  }
  into.add(top, place([0, 0, 0], 0, 1, r.of(-0.1, 0.1), r.of(-0.1, 0.1)));
};

/** 托着蘑菇的那截木头多粗，半径 */
const THICK = 0.075;
const SORTS = 8,
  LOG = SORTS * 2;
/** 伞盖和柄一起换的几对颜色：红、棕、杏黄、丁香紫、奶白、豆沙 */
const HATS: [cap: string, stem: string][] = [
  ["#d9735c", "#fbddb4"],
  ["#b98a66", "#f5e4c8"],
  ["#e8b45c", "#fdeccb"],
  ["#b7a0c6", "#f8ead8"],
  ["#f1d9bd", "#fff2dc"],
  ["#d9735c", "#fbddb4"],
  ["#cf8f86", "#fbe6cf"],
  ["#8fae9f", "#f6ead2"],
];
/** 蘑菇一丛：一朵大的，旁边几朵小的 */
export const mushrooms: Asset = {
  id: "mushrooms",
  name: "蘑菇",
  group: "prop",
  place: "point",
  span: 0.35,
  deal: 5,
  staging: { as: ["near", "far"], mood: ["wild", "valley", "village", "camp", "garden"], wide: 0.3, most: 4 },
  knobs: [
    {
      t: "num",
      key: "tall",
      name: "多高",
      min: 0.2,
      max: 0.7,
      step: 0.01,
      at: 0.37,
      u: "米",
      d: 2,
      roam: [0.28, 0.46],
    },
    {
      t: "sel",
      key: "form",
      name: "伞的样子",
      at: "dome",
      options: [
        ["dome", "圆的"],
        ["flat", "平的"],
        ["cone", "尖的"],
        ["flare", "翻着边"],
      ],
      roam: ["dome", "dome", "dome", "flat", "flat", "cone", "cone", "flare"],
    },
    {
      t: "num",
      key: "wide",
      name: "伞盖多大",
      min: 0.26,
      max: 0.65,
      step: 0.01,
      at: 0.49,
      d: 2,
      roam: [0.38, 0.56],
    },
    {
      t: "num",
      key: "dome",
      name: "伞盖多鼓",
      min: 0.2,
      max: 0.62,
      step: 0.01,
      at: 0.41,
      d: 2,
      roam: [0.34, 0.48],
    },
    {
      t: "num",
      key: "thick",
      name: "柄多粗",
      min: 0.5,
      max: 1.8,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.75, 1.3],
    },
    { t: "num", key: "pals", name: "几朵小的", min: 0, max: 5, step: 1, at: 2, d: 0, roam: [0.6, 4.4] },
    { t: "num", key: "spots", name: "几个白点", min: 0, max: 14, step: 1, at: 8, d: 0, roam: [0, 12] },
    {
      t: "num",
      key: "spot",
      name: "白点多大",
      min: 0.4,
      max: 1.6,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.7, 1.25],
    },
    {
      t: "sel",
      key: "on",
      name: "长在哪",
      at: "ground",
      options: [
        ["ground", "地上"],
        ["log", "一截木头上"],
      ],
      roam: ["ground", "ground", "ground", "log"],
    },
    { t: "col", key: "cap", name: "伞盖", at: HATS[0][0], roam: HATS.map((c) => c[0]), tie: "hat" },
    { t: "col", key: "stem", name: "柄和白点", at: HATS[0][1], roam: HATS.map((c) => c[1]), tie: "hat" },
  ],
  /* 前八种是杆子，后八种是伞盖，最后一样是托着它们的木头 */
  pieces: (v) => [
    ...([stalk, hood] as const).flatMap((build, k) =>
      Array.from({ length: SORTS }, (_, i) => ({
        key: `mushrooms${k ? "-cap" : ""}|${i}|${JSON.stringify({ ...v, pals: 0, on: 0 })}`,
        make(detail: Detail) {
          const l = lump();
          build(v, i, detail, l.solid);
          return l;
        },
      })),
    ),
    {
      key: "mushrooms-log",
      make(detail: Detail) {
        const l = lump();
        pole(l.solid, new T.Vector3(-0.27, THICK * 0.82, 0.01), new T.Vector3(0.26, THICK * 0.86, -0.01), {
          from: THICK,
          to: THICK * 0.88,
          colours: { base: "#a08069", light: "#c0a083", shade: "#776052" },
          pale: "#eecba0",
          ends: "both",
          seed: 4,
          detail,
          sides: 10,
        });
        mossy(l.solid, { at: [0.12, THICK * 1.66, 0.01], front: 0.05, size: [0.1, 0.05], seed: 6, detail });
        return l;
      },
    },
  ],
  lay(site, v) {
    const r = dice(site.seed * 29 + 11),
      [x, z] = site.points[0],
      s = site.r / 0.35,
      H = num(v, "tall") * s,
      R = H * num(v, "wide"),
      foot = H * 0.2 * num(v, "thick"),
      stem = 1 - num(v, "dome") * 0.96,
      puts: Put[] = [],
      grow = (piece: number, m: T.Matrix4, tint: number) => {
        const { seat } = shapeOf(v, piece);
        puts.push(
          { piece, m, tint, joint: "stalk" },
          {
            piece: SORTS + piece,
            m: m.clone().multiply(new T.Matrix4().makeTranslation(seat)),
            tint,
            part: "last",
            split: true,
            joint: "cap",
          },
        );
      },
      feet = [{ x, z, rx: foot, rz: foot, lush: 0, bare: 0.09 * s, dark: 0.45 }],
      /* 只有杆子是硬的。伞盖是软的，见 life/cushion.ts */
      blocks = [{ t: "post" as const, x, z, r: foot * 0.95, top: H * stem }];
    if (str(v, "on") === "log") {
      /* 顺着木头排开：大的在当中，小的往两头 */
      const c = Math.cos(site.yaw),
        n = Math.sin(site.yaw),
        on = (a: number, b: number, k: number, piece: number, lean: number) =>
          grow(
            piece,
            place(
              [x + (c * a + n * b) * s, THICK * 1.62 * s, z + (c * b - n * a) * s],
              site.yaw + r.of(-0.5, 0.5),
              s * k,
              0,
              lean,
            ),
            r.of(0.96, 1.05),
          );
      puts.push({ piece: LOG, m: place([x, 0, z], site.yaw, s), tint: r.of(0.95, 1.05) });
      on(-0.03, 0, 0.72, (site.seed % 4) * 2, 0);
      const many = Math.min(4, Math.max(1, num(v, "pals")));
      for (let i = 0; i < many; i++)
        on(
          [0.16, -0.19, 0.235, -0.1][i],
          [0.012, 0.016, -0.02, 0.05][i],
          [0.42, 0.48, 0.3, 0.28][i],
          ((site.seed + i * 3) % 4) * 2 + 1,
          [-0.12, 0.12, -0.16, 0.05][i],
        );
      const at = (t: number) => ({ x: x + c * t * s, z: z - n * t * s });
      return {
        puts,
        feet: [
          { x, z, rx: 0.25 * s, rz: THICK * 0.8 * s, yaw: site.yaw, lush: 0, bare: 0.06 * s, dark: 0.5 },
        ],
        blocks: [-0.17, 0, 0.17].map((t) => ({
          t: "ball" as const,
          ...at(t),
          y: THICK * 0.8 * s,
          r: THICK * s,
        })),
      };
    }
    grow((site.seed % 4) * 2, place([x, 0, z], site.yaw, s), r.of(0.97, 1.04));
    let a = site.yaw * -1 + 1.9;
    for (let i = 0; i < num(v, "pals"); i++) {
      const k = r.of(0.46, 0.62) * (i > 2 ? 0.8 : 1),
        far = R * r.of(0.86, 1.02) + R * k * 0.42,
        px = x + Math.cos(a) * far,
        pz = z + Math.sin(a) * far;
      grow(
        ((site.seed + i * 3) % 4) * 2 + 1,
        /* 往外歪一点，像是从大的脚边挤出来的 */
        place([px, 0, pz], r() * 6.28, s * k, Math.sin(a) * 0.13, -Math.cos(a) * 0.13),
        r.of(0.95, 1.06),
      );
      feet.push({ x: px, z: pz, rx: foot * k * 1.2, rz: foot * k * 1.2, lush: 0, bare: 0.07 * s, dark: 0.4 });
      blocks.push({ t: "post", x: px, z: pz, r: foot * k * 1.1, top: H * k * stem });
      a -= i % 2 ? 1.05 + r() * 0.5 : 1.25 + r() * 0.5;
    }
    return { puts, feet, blocks };
  },
};

export default rooted(mushrooms, { tall: 0.83, bare: 0.12 });
