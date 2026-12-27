import { loose, rooted } from "./rooted";
import * as T from "three";
import { blend, dice, ink, lump, place, smooth, Solid, type Lump, type V3 } from "../../engine/kit/clay";
import { limb, type WoodInk } from "../../engine/kit/limb";
import { carve, chisel, stone, type Cut } from "../../engine/kit/stone";
import { num, str, type Asset, type Detail, type Values } from "../../engine/things/types";
import { creep, vine } from "../fences/vine";
import { glassTube } from "../houses/glass";
import { turned } from "../houses/slab";
import { cord, pole, ROPE } from "../scenes/common";
import { garland } from "./extras";
import { bouquet } from "./greens";
import { along, paintOf, timber, woodKnobs, woodLook, woodOf } from "./parts";
import { turn } from "./turn";

const LOOKS = 4,
  vec = (x: number, y: number, z: number) => new T.Vector3(x, y, z);

/** 圆圆的门洞：一圈木框，里面黑下去。朝 +z */
const door = (
  o: { r: number; detail: Detail; seed: number; ring: ReturnType<typeof woodLook> },
  m: T.Matrix4,
  into: Solid,
) => {
  const one = new Solid(),
    dark = ink("#7a5a50"),
    deep = ink("#6a4a3e");
  turn(
    {
      steps: [
        { r: o.r * 1.32, y: -0.004 },
        { r: o.r * 1.3, y: 0.012 },
        { r: o.r, y: 0.012, edge: 0.002, tag: "in" },
        { r: o.r * 0.94, y: 0.002, edge: 0, rib: 0, tag: "hole" },
        { r: 0, y: 0.001 },
      ],
      sides: o.detail === 2 ? 7 : 10,
      rib: 0.002,
      wobble: 0.02,
      face: (n, p, luck, tag) => (tag === "hole" ? deep : tag === "in" ? dark : o.ring.face(n, p, luck)),
      edge: o.ring.edge,
      open: (_p, tag) => (tag === "hole" ? 0.6 : 1),
      stuff: "wood",
      round: 0.3,
      seed: o.seed,
      detail: o.detail,
    },
    one,
  );
  into.add(one, m.clone().multiply(new T.Matrix4().makeRotationX(Math.PI / 2)));
};

/* ---------- 鸟屋 ---------- */
/** 屋顶几种做法，墙有多高、多宽也跟着变 */
const shapeOf = (v: Values) => {
  const k = num(v, "size"),
    form = str(v, "form"),
    holes = str(v, "holes"),
    pitch = form === "tent" ? 1.75 : num(v, "peak"),
    W = 0.1 * k * (form === "tent" ? 1.12 : 1) * (holes === "two" ? 1.42 : 1),
    tall = 0.17 * k * (form === "tent" ? 0.12 : 1) * (holes === "stack" ? 1.5 : 1),
    depth = 0.095 * k,
    /* 从地板到屋脊 */
    peak = form === "slope" ? tall + depth * 0.9 : form === "cone" ? tall + W * 1.25 : tall + W * pitch;
  return { k, form, holes, pitch, W, tall, depth, peak };
};
/** 一间小屋，地板在 y0 */
const birdHome = (l: Lump, v: Values, i: number, detail: Detail, y0: number) => {
  const { k, form, holes, pitch, W, tall, depth, peak } = shapeOf(v),
    r = dice(i * 109 + 5),
    plain = detail === 2,
    into = l.solid,
    colours = woodOf(v),
    wall = {
      base: str(v, "wall"),
      light: "#" + blend(ink(str(v, "wall")), ink("#fff7e6"), 0.5).getHexString(),
      shade: "#" + blend(ink(str(v, "wall")), ink("#8d7468"), 0.45).getHexString(),
    },
    tile = {
      base: str(v, "roof"),
      light: "#" + blend(ink(str(v, "roof")), ink("#f6f0d8"), 0.35).getHexString(),
      shade: "#" + blend(ink(str(v, "roof")), ink("#4b5570"), 0.35).getHexString(),
    },
    eave = num(v, "eave") * k,
    t = 0.026 * k,
    look = woodLook(wall, plain ? 0 : 0.004, i + 3);
  let n = i * 20 + 1;
  /* 托板 */
  timber(
    { size: [W * 2.5, depth * 2.7, 0.026], seed: ++n, bevel: 0.005, colours, detail },
    along([0, y0 - 0.012, -depth * 1.25], [0, y0 - 0.012, depth * 1.45], [0, 1, 0]),
    into,
  );
  if (form === "cone") {
    /* 圆筒的身子，一条条竖板拼的，扣一顶尖帽子 */
    turn(
      {
        steps: [
          { r: W * 0.94, y: y0 - 0.004 },
          { r: W, y: y0 + tall * 0.5, edge: 0 },
          { r: W * 0.97, y: y0 + tall },
        ],
        sides: plain ? 8 : 10,
        rib: 0.004,
        wobble: 0.012,
        face: (m, p, luck) => look.face(m, p, 0.5).multiplyScalar(0.94 + luck * 0.1),
        edge: look.edge,
        stuff: "wood",
        stave: true,
        round: 0.35,
        seed: i + 2,
        detail,
      },
      into,
    );
    const cap = woodLook(tile, plain ? 0 : 0.004, i + 5),
      far = W + eave * 1.5 + 0.012;
    turn(
      {
        steps: [
          { r: far * 0.86, y: y0 + tall - 0.022 },
          { r: far, y: y0 + tall - 0.026 },
          { r: far * 0.99, y: y0 + tall - 0.004 },
          { r: far * 0.52, y: y0 + tall + (peak - tall) * 0.52, edge: 0 },
          { r: 0.012, y: y0 + peak },
          { r: 0, y: y0 + peak + 0.004 },
        ],
        sides: plain ? 8 : 10,
        rib: 0.005,
        wobble: 0.02,
        face: (m, p, luck) => cap.face(m, p, 0.5).multiplyScalar(0.92 + luck * 0.14),
        edge: cap.edge,
        stuff: "wood",
        stave: true,
        round: 0.3,
        seed: i + 6,
        detail,
      },
      into,
    );
  } else {
    /* 屋身：长方块，顶上斜着切一刀或者两刀 */
    const mid = peak / 2,
      slope = vec(pitch, 1, 0).normalize(),
      cuts: Cut[] =
        form === "slope"
          ? [{ n: vec(0, 1, -0.45).normalize(), d: 0 }]
          : [1, -1].map((s) => ({ n: slope.clone().setX(s * slope.x), d: slope.y * (peak - mid) }));
    /* 单坡：前高后矮，斜面过 (前墙顶) 这一点 */
    if (form === "slope") cuts[0].d = cuts[0].n.dot(vec(0, tall + depth * 0.45 - mid, 0));
    into.add(
      chisel(carve([W, mid, depth], cuts), {
        ...look,
        face: (m, p, luck) => look.face(m.clone().setY(m.y * 0.5), p, luck),
      }),
      place([0, y0 + mid, 0]),
    );
    if (form === "slope") {
      const out = vec(0, 1, -0.45).normalize(),
        go = vec(0, -0.45, -1).normalize(),
        top = vec(0, y0 + tall + depth * 0.9, depth)
          .addScaledVector(out, t * 0.42)
          .addScaledVector(go, -eave * 1.5 - 0.012),
        low = top.clone().addScaledVector(go, depth * 2.2 + eave * 2.4 + 0.02);
      timber(
        {
          size: [(W + eave) * 2, top.distanceTo(low), t],
          seed: ++n,
          bevel: 0.005,
          wonky: 1.2,
          colours: tile,
          detail,
        },
        along([top.x, top.y, top.z], [low.x, low.y, low.z], [out.x, out.y, out.z]),
        into,
      );
    } else {
      /* 两片屋顶，一片压着另一片 */
      const long = Math.hypot(W + eave, (W + eave) * pitch) + t * 0.6;
      for (const s of [1, -1]) {
        const dir = vec(s, -pitch, 0).normalize(),
          out = vec(s * pitch, 1, 0).normalize(),
          top = vec(0, y0 + peak, 0)
            .addScaledVector(out, t * 0.42)
            .addScaledVector(dir, s > 0 ? -t * 0.75 : t * 0.25),
          low = top
            .clone()
            .addScaledVector(dir, (form === "tent" ? long * 0.97 : long) + (s > 0 ? t * 0.5 : -t * 0.5));
        timber(
          {
            size: [(depth + eave) * 2, top.distanceTo(low), t],
            seed: ++n,
            bevel: 0.005,
            wonky: 1.2,
            colours: tile,
            detail,
          },
          along([top.x, top.y, top.z], [low.x, low.y, low.z], [out.x, out.y, out.z]),
          into,
        );
      }
    }
  }
  /* 门洞和落脚的小木棍 */
  const at = y0 + (form === "tent" ? peak * 0.4 : holes === "stack" ? tall * 0.33 : tall * 0.72),
    z = form === "cone" ? W * 0.975 : depth,
    R = 0.036 * k * num(v, "hole") * (form === "tent" ? 0.92 : 1),
    spots: [number, number][] =
      holes === "two"
        ? [
            [-W * 0.46, at],
            [W * 0.46, at],
          ]
        : holes === "stack"
          ? [
              [0, at],
              [0, y0 + tall * 0.84],
            ]
          : [[0, at]];
  spots.forEach(([x, y], q) => {
    door(
      { r: R, detail, seed: i + 7 + q, ring: woodLook(colours, 0.002, i + 8 + q) },
      place([x, y, z]),
      into,
    );
    timber(
      { size: [0.022 * k, 0.085 * k, 0.022 * k], seed: ++n, bevel: 0.002, colours, detail },
      along([x, y - 0.075 * k, z - 0.01], [x + r.of(-0.004, 0.004), y - 0.072 * k, z + 0.075 * k], [0, 1, 0]),
      into,
    );
  });
};
/** 吊着的：横梁在多高，屋子挂在离柱子多远的地方 */
const armOf = (v: Values) => {
  const { peak, W } = shapeOf(v);
  return { x: W * 1.3 + 0.1, y: num(v, "tall") + peak + 0.1, drop: 0.085 };
};
/** 墙和屋顶一起换的几对颜色 */
const COTES: [wall: string, roof: string][] = [
  ["#f6d6ab", "#7fa7a0"],
  ["#f8ecd6", "#cd7862"],
  ["#eccb84", "#8c6d5e"],
  ["#a9c4c8", "#f0e0bf"],
  ["#c9a47c", "#7f9d6f"],
  ["#eebfab", "#7e90a8"],
  ["#b8cba6", "#b9805f"],
  ["#f6e3c0", "#d9a951"],
];

/** 鸟屋：一根木桩顶着一间小屋，正面一个圆洞。屋顶四种，也有吊在杆子上的 */
export const birdhouse: Asset = {
  id: "birdhouse",
  name: "鸟屋",
  group: "prop",
  place: "point",
  span: 0.35,
  deal: 7,
  staging: { as: ["near", "far"], mood: ["village", "farm", "garden", "wild", "valley"], wide: 0.2 },
  knobs: [
    {
      t: "num",
      key: "tall",
      name: "桩多高",
      min: 0.3,
      max: 1.6,
      step: 0.05,
      at: 0.72,
      u: "米",
      d: 2,
      roam: [0.5, 1],
    },
    {
      t: "sel",
      key: "mount",
      name: "怎么放",
      at: "post",
      options: [
        ["post", "立在桩上"],
        ["hang", "吊在杆子上"],
      ],
      roam: ["post", "post", "hang"],
    },
    {
      t: "num",
      key: "size",
      name: "屋子多大",
      min: 0.6,
      max: 1.8,
      step: 0.05,
      at: 1.15,
      u: "倍",
      d: 2,
      roam: [1, 1.45],
    },
    {
      t: "sel",
      key: "form",
      name: "屋顶样式",
      at: "gable",
      options: [
        ["gable", "两坡"],
        ["slope", "单坡"],
        ["cone", "圆锥帽"],
        ["tent", "一直斜到底"],
      ],
      roam: ["gable", "slope", "cone", "tent"],
    },
    {
      t: "num",
      key: "peak",
      name: "屋顶多尖",
      min: 0.3,
      max: 1.5,
      step: 0.05,
      at: 0.85,
      d: 2,
      roam: [0.6, 1.2],
      needs: { key: "form", is: ["gable"] },
    },
    {
      t: "num",
      key: "eave",
      name: "屋檐多宽",
      min: 0,
      max: 0.12,
      step: 0.005,
      at: 0.045,
      u: "厘米",
      k: 100,
      d: 1,
      roam: [0.025, 0.06],
    },
    {
      t: "sel",
      key: "holes",
      name: "几个门洞",
      at: "one",
      options: [
        ["one", "一个"],
        ["two", "左右两个"],
        ["stack", "上下两个"],
      ],
      roam: ["one", "one", "two", "stack"],
    },
    {
      t: "num",
      key: "hole",
      name: "门洞多大",
      min: 0.4,
      max: 1.4,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.85, 1.15],
    },
    {
      t: "sel",
      key: "extra",
      name: "上面有",
      at: "none",
      options: [
        ["none", "什么都没有"],
        ["ivy", "桩上爬着藤"],
        ["garland", "桩上挂着花环"],
      ],
      roam: ["none", "ivy", "garland"],
    },
    { t: "col", key: "wall", name: "墙", at: COTES[0][0], roam: COTES.map((c) => c[0]), tie: "cote" },
    { t: "col", key: "roof", name: "屋顶", at: COTES[0][1], roam: COTES.map((c) => c[1]), tie: "cote" },
    ...woodKnobs(),
  ],
  /* 前四种是桩子（立着的连屋子一起），后四种是吊着的那间屋子，原点在钩子上 */
  pieces: (v) => [
    ...Array.from({ length: LOOKS }, (_, i) => ({
      key: `birdhouse|${i}|${JSON.stringify(v)}`,
      make(detail: Detail) {
        const l = lump(),
          H = num(v, "tall"),
          colours = woodOf(v),
          hang = str(v, "mount") === "hang",
          extra = str(v, "extra"),
          arm = armOf(v),
          tall = hang ? arm.y + 0.05 : H;
        timber(
          { size: [0.074, tall + 0.08, 0.074], seed: i * 20 + 1, bevel: 0.006, wonky: 1.3, colours, detail },
          place([0, tall / 2 - 0.04, 0]),
          l.solid,
        );
        if (hang) {
          /* 横梁和一根斜撑，梁头拴一圈绳 */
          timber(
            {
              size: [0.054, arm.x + 0.14, 0.05],
              seed: i * 20 + 3,
              bevel: 0.005,
              wonky: 1.3,
              colours,
              detail,
            },
            along([-0.075, arm.y, 0], [arm.x + 0.065, arm.y + 0.006, 0], [0, 0, 1]),
            l.solid,
          );
          timber(
            { size: [0.038, 0.24, 0.036], seed: i * 20 + 4, bevel: 0.004, wonky: 1.4, colours, detail },
            along([0.02, arm.y - 0.17, 0], [arm.x * 0.62, arm.y - 0.012, 0], [0, 0, 1]),
            l.solid,
          );
        } else birdHome(l, v, i, detail, H + 0.018);
        if (extra === "ivy")
          for (const [u, long, seed] of [
            [0, H * 0.82, 3],
            [0.08, H * 0.5, 8],
          ])
            vine(
              l,
              {
                grips: creep(
                  (a, q) => {
                    const e = 0.5 + a / 0.05;
                    return q > H * 0.86
                      ? undefined
                      : {
                          p: vec(Math.sin(e) * 0.045, q, Math.cos(e) * 0.045),
                          n: vec(Math.sin(e), 0, Math.cos(e)),
                        };
                  },
                  { u, v: 0.01, heading: 1.2, length: long, wander: 0.2, seed: i * 7 + seed },
                ),
                dense: 0.8,
                shoots: 0,
                thick: 0.006,
                seed: i + seed,
                detail,
              },
              {
                leaf: 0.06,
                ink: { deep: "#55905a", main: "#86b75c", light: "#b9d87a" },
                bark: { base: "#94765a", light: "#b3936f", shade: "#6d5848" },
                bloom: 0.45,
                petal: ["#f3a9b8", "#fff1e0", "#f3cf7a", "#c9a7dc"][i],
              },
            );
        else if (extra === "garland")
          garland(l, place([0, H - 0.13, 0.05], 0, 1, -0.04), {
            R: 0.075,
            bloom: ["#f3a9b8", "#ec8a72", "#f3cf7a", "#c9a7dc"][i],
            seed: i + 9,
            detail,
          });
        return l;
      },
    })),
    ...Array.from({ length: LOOKS }, (_, i) => ({
      key: `birdhouse-hung|${i}|${JSON.stringify({ ...v, tall: 0 })}`,
      make(detail: Detail) {
        const l = lump(),
          { peak } = shapeOf(v),
          { drop } = armOf(v);
        cord(l.solid, [vec(0, 0.035, 0.03), vec(0, -drop - 0.012, 0)], { r: 0.0075, colour: ROPE, detail });
        if (detail < 2)
          cord(l.solid, [vec(0, 0.035, -0.03), vec(0, -drop - 0.012, 0)], {
            r: 0.0075,
            colour: ROPE,
            detail,
          });
        birdHome(l, v, i, detail, -drop - peak);
        return l;
      },
    })),
  ],
  lay(site, v) {
    const r = dice(site.seed * 113 + 3),
      [x, z] = site.points[0],
      s = site.r / 0.35,
      i = site.seed % LOOKS,
      hang = str(v, "mount") === "hang",
      m = place([x, 0, z], site.yaw, s, r.of(-0.025, 0.025), r.of(-0.035, 0.035)),
      tint = r.of(0.96, 1.04),
      arm = armOf(v);
    return {
      puts: [
        { piece: i, m, tint },
        ...(hang
          ? [
              {
                piece: LOOKS + i,
                m: m.clone().multiply(place([arm.x, arm.y - 0.03, 0], r.of(-0.25, 0.25))),
                tint,
                part: true,
                split: true,
                joint: "hang" as const,
              },
            ]
          : []),
      ],
      feet: [{ x, z, rx: 0.042 * s, rz: 0.042 * s, lush: 0.2, bare: 0.045 * s, dark: 0.5 }],
      blocks: [{ t: "post", x, z, r: 0.05 * s, top: (num(v, "tall") + 0.2) * s }],
    };
  },
};

/* ---------- 蜂箱 ---------- */
/** 一小罐蜂蜜：琥珀色的肚子，盖着一块花布，口上扎一道绳 */
export const honey = (into: Solid, m: T.Matrix4, r: number, detail: Detail, cloth = "#d98b76") => {
  const amber = ink("#e3a243"),
    bright = ink("#f8d07c"),
    top = ink(cloth),
    H = r * 2,
    around = [10, 7, 5][detail];
  /* 蜜只装到肩膀底下，上头空着一截，外面套一层透的玻璃 */
  turned(
    into,
    [
      [r * 0.78, H * 0.03],
      [r * 0.95, H * 0.13],
      [r * 0.96, H * 0.6],
      [0, H * 0.6],
    ],
    around,
    {
      stuff: "plaster",
      m,
      ink: (t, n) =>
        t > 0.8
          ? bright
          : blend(
              blend(amber, bright, smooth(0.2, 1, n.x * 0.6 + n.y * 0.5 + n.z * 0.4) * 0.7),
              ink("#a3633c"),
              smooth(0, -1, n.y) * 0.4,
            ),
    },
  );
  turned(
    into,
    [
      [r * 1.04, H * 0.76],
      [r * 0.8, H * 0.9],
      [r * 0.72, H * 1.02],
      [0, H * 1.06],
    ],
    around,
    {
      stuff: "plaster",
      m,
      ink: (_t, n) => blend(top, ink("#fff3e2"), smooth(0.3, 1, n.y * 0.7 + n.x * 0.4) * 0.3),
    },
  );
  glassTube(
    into,
    [
      [r * 0.84, 0],
      [r * 1.02, H * 0.12],
      [r * 1.04, H * 0.52],
      [r * 0.88, H * 0.74],
      [r * 0.74, H * 0.82],
    ],
    around,
    {
      m,
      heart: vec(0, H * 0.4, 0),
      kind: "none",
      ink: ink("#fbe6bf"),
      look: { clear: 0.7, shine: 1 },
      seed: 2,
    },
  );
};
/** 木箱叠的：几层箱子，层层换个颜色，盖一顶大出一圈的盖 */
const hiveBoxes = (l: Lump, v: Values, i: number, detail: Detail, S: number) => {
  const into = l.solid,
    r = dice(i * 31 + 7),
    R = num(v, "fat"),
    H = num(v, "tall"),
    n = Math.max(2, Math.min(4, Math.round(H / 0.13))),
    each = (H * 0.92) / n,
    w = R * 1.92,
    d = R * 1.7,
    colours = woodOf(v),
    paints = [paintOf(str(v, "paint")), paintOf("#f3e4c6")];
  let q = i * 30;
  const board = (size: V3, at: V3, c: WoodInk, wonky = 0.8) =>
    timber(
      { size: [size[1], size[0], size[2]], seed: ++q, bevel: 0.006, wonky, colours: c, detail },
      place(at).multiply(new T.Matrix4().makeRotationZ(Math.PI / 2)),
      into,
    );
  /* 底托往前伸出一截，是蜜蜂起落的地方 */
  board([w * 1.06, 0.03, d * 1.12], [0, S - 0.015, d * 0.06], colours, 1.2);
  for (let k = 0; k < n; k++) {
    const y = S + (k + 0.5) * each,
      c = paints[k % 2],
      dx = r.of(-0.006, 0.006);
    board([w, each - 0.004, d], [dx, y, 0], c, 0.5);
    if (detail < 2) {
      /* 抠手的槽 */
      const g = ink(c.shade),
        [gx, gy, z] = [w * 0.15, each * 0.1, d / 2 + 0.0018],
        ids = [
          [-gx, -gy],
          [gx, -gy],
          [gx, gy],
          [-gx, gy],
        ].map(([a, b]) =>
          into.put(
            { p: [dx + a, y + each * 0.1 + b, z], n: [0, 0.2, 1], ink: g, skin: [a, b], open: 0.6 },
            "wood",
            4,
          ),
        );
      if (k) into.quad(ids[0], ids[1], ids[2], ids[3]);
    }
  }
  /* 进出口：底下一道扁扁的黑缝 */
  const z = d / 2 + 0.003,
    hole = ink("#5f4038"),
    ids = [
      [-0.3, 0.004],
      [0.3, 0.004],
      [0.27, 0.03],
      [-0.27, 0.03],
    ].map(([a, y]) =>
      into.put({ p: [a * w, S + y, z], n: [0, 0, 1], ink: hole, skin: [a, y], open: 0.5 }, "wood", 4),
    );
  into.quad(ids[0], ids[1], ids[2], ids[3]);
  const y = S + n * each;
  if (i % 2) {
    /* 两坡的盖 */
    for (const s of [1, -1])
      timber(
        { size: [d * 1.2, w * 0.6, 0.028], seed: ++q, bevel: 0.005, wonky: 1, colours, detail },
        along([s > 0 ? -0.012 : 0.004, y + 0.075, 0], [s * w * 0.57, y + 0.008, 0], [0, 1, 0]),
        into,
      );
    into.add(
      chisel(
        carve(
          [w * 0.47, 0.04, d * 0.48],
          [1, -1].map((s) => ({ n: vec(s * 0.12, 0.98, 0).normalize(), d: 0.03 })),
        ),
        woodLook(paints[1], 0, i),
      ),
      place([0, y + 0.018, 0]),
    );
  } else board([w * 1.1, 0.036, d * 1.12], [0, y + 0.018, 0], colours, 1.2);
  return y;
};
/** 树桩式的：一截掏空的老木头立着，戴一顶草帽子 */
const hiveLog = (l: Lump, v: Values, i: number, detail: Detail, S: number) => {
  const into = l.solid,
    r = dice(i * 37 + 3),
    plain = detail === 2,
    R = num(v, "fat") * 0.92,
    H = num(v, "tall") * 1.16,
    bark = { base: "#a5866b", light: "#c6a785", shade: "#7a6353" },
    look = woodLook(bark, 0.004, i + 1),
    straw = ink(str(v, "straw")),
    deep = ink(str(v, "strawShade")),
    pale = blend(straw, ink("#fff0c8"), 0.45);
  turn(
    {
      steps: [
        { r: R * 1.1, y: S - 0.03 },
        { r: R * 1.02, y: S + H * 0.16, edge: 0 },
        { r: R * 0.95, y: S + H * 0.55, edge: 0 },
        { r: R, y: S + H },
      ],
      sides: plain ? 8 : 11,
      rib: 0.006,
      wobble: 0.04,
      face: (n, p, luck) => look.face(n, p, luck).multiplyScalar(0.86 + luck * 0.22),
      edge: (n, p, luck) => blend(look.edge(n, p, luck), ink(bark.base), 0.35),
      open: (p) => 0.7 + 0.3 * smooth(S, S + 0.1, p.y),
      stuff: "wood",
      stave: true,
      round: 0.3,
      seed: i + 4,
      detail,
    },
    into,
  );
  /* 两层草帽，一层压一层 */
  for (const [k, y, far, tall] of plain
    ? [[0, S + H * 0.92, 1.62, 0.62]]
    : [
        [0, S + H * 0.9, 1.6, 0.34],
        [1, S + H * 1.06, 1.24, 0.5],
      ])
    turn(
      {
        steps: [
          { r: R * far * 0.8, y: y - 0.02 },
          { r: R * far, y: y - 0.026, tag: "hem" },
          { r: R * far * 0.97, y: y + 0.006, edge: 0 },
          { r: R * far * 0.55, y: y + H * tall * 0.62, edge: 0 },
          { r: R * 0.08, y: y + H * tall },
          { r: 0, y: y + H * tall + 0.006 },
        ],
        sides: plain ? 8 : 14,
        rib: 0.004,
        groove: 0.006,
        seam: deep,
        wobble: 0.045,
        bend: (p, q, j) => {
          if (q === 1 || q === 2) p.y -= 0.016 * dice(i + k * 7 + 3).at(j);
        },
        face: (n, _p, luck) =>
          blend(
            blend(straw, pale, smooth(0.1, 0.9, n.y) * 0.7),
            deep,
            smooth(0.15, -0.6, n.y) * 0.75,
          ).multiplyScalar(0.9 + luck * 0.18),
        edge: () => pale,
        stuff: "plaster",
        stave: true,
        round: 0.5,
        seed: i * 3 + k + 1,
        detail,
      },
      into,
    );
  door(
    { r: R * 0.2, detail, seed: i + 5, ring: woodLook(woodOf(v), 0.002, i + 6) },
    place([0, S + H * 0.46, R * 0.94], r.of(-0.05, 0.05)),
    into,
  );
  if (detail < 2)
    /* 起落的小搁板 */
    timber(
      { size: [R * 0.72, 0.07, 0.016], seed: i + 8, bevel: 0.003, colours: woodOf(v), detail },
      along(
        [0, S + H * 0.46 - R * 0.36, R * 0.86],
        [0, S + H * 0.46 - R * 0.38, R * 0.95 + 0.055],
        [0, 1, 0],
      ),
      into,
    );
  return S + H * 1.4;
};

/** 蜂箱：草绳盘的圆顶、木箱叠的、掏空的树桩 */
export const beehive: Asset = {
  id: "beehive",
  name: "蜂箱",
  group: "prop",
  place: "point",
  span: 0.35,
  deal: 3,
  staging: { as: ["near", "far"], mood: ["village", "farm", "garden"], wide: 0.28, most: 2 },
  knobs: [
    {
      t: "sel",
      key: "kind",
      name: "哪种蜂箱",
      at: "skep",
      options: [
        ["skep", "草编的"],
        ["boxes", "木箱叠的"],
        ["log", "树桩式的"],
      ],
      roam: ["skep", "boxes", "boxes", "log"],
    },
    {
      t: "num",
      key: "fat",
      name: "多胖",
      min: 0.1,
      max: 0.32,
      step: 0.01,
      at: 0.175,
      u: "米",
      d: 2,
      roam: [0.15, 0.2],
    },
    {
      t: "num",
      key: "tall",
      name: "多高",
      min: 0.15,
      max: 0.55,
      step: 0.01,
      at: 0.32,
      u: "米",
      d: 2,
      roam: [0.26, 0.42],
    },
    {
      t: "num",
      key: "coils",
      name: "盘几圈",
      min: 4,
      max: 12,
      step: 1,
      at: 7,
      d: 0,
      roam: [5, 9],
      needs: { key: "kind", is: ["skep"] },
    },
    {
      t: "num",
      key: "puff",
      name: "草绳多鼓",
      min: 0,
      max: 2,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.7, 1.3],
      needs: { key: "kind", is: ["skep"] },
    },
    {
      t: "num",
      key: "stand",
      name: "凳子多高",
      min: 0.05,
      max: 0.6,
      step: 0.01,
      at: 0.22,
      u: "米",
      d: 2,
      roam: [0.12, 0.26],
    },
    {
      t: "sel",
      key: "base",
      name: "坐在什么上",
      at: "stool",
      options: [
        ["stool", "小木凳"],
        ["stump", "木墩"],
        ["stone", "石头"],
      ],
      roam: ["stool", "stool", "stump", "stone"],
    },
    {
      t: "sel",
      key: "extra",
      name: "旁边有",
      at: "none",
      options: [
        ["none", "什么都没有"],
        ["honey", "一罐蜂蜜"],
        ["flowers", "脚边几朵花"],
      ],
      roam: ["none", "honey", "honey", "flowers"],
    },
    {
      t: "col",
      key: "straw",
      name: "草",
      at: "#e6bd77",
      roam: ["#e6bd77", "#e6bd77", "#d6ab72", "#eccd92"],
      tie: "straw",
      needs: { key: "kind", is: ["skep", "log"] },
    },
    {
      t: "col",
      key: "strawShade",
      name: "草缝里",
      at: "#a87a48",
      roam: ["#a87a48", "#a87a48", "#94694a", "#b38c58"],
      tie: "straw",
      needs: { key: "kind", is: ["skep", "log"] },
    },
    {
      t: "col",
      key: "paint",
      name: "箱子刷的漆",
      at: "#e2b766",
      roam: ["#e2b766", "#9fb596", "#93b0ba", "#dd9a80"],
      needs: { key: "kind", is: ["boxes"] },
    },
    ...woodKnobs(),
  ],
  pieces: (v) =>
    Array.from({ length: LOOKS }, (_, i) => ({
      key: `beehive|${i}|${JSON.stringify(v)}`,
      make(detail) {
        const l = lump(),
          r = dice(i * 127 + 5),
          plain = detail === 2,
          kind = str(v, "kind"),
          base = str(v, "base"),
          R = num(v, "fat"),
          H = num(v, "tall"),
          S = kind === "log" ? 0 : num(v, "stand"),
          coils = num(v, "coils"),
          colours = woodOf(v),
          straw = ink(str(v, "straw")),
          deep = ink(str(v, "strawShade")),
          pale = blend(straw, ink("#fff0c8"), 0.45),
          each = H / coils,
          fat = each * 0.3 * num(v, "puff"),
          /* 圆顶的轮廓 */
          at = (y: number) => R * Math.max(0.02, 1 - Math.max(0, (y / H - 0.1) / 0.97) ** 2.1) ** 0.66;
        let n = i * 20;
        const wide = R * 1.32;
        if (kind === "log") {
          /* 直接立在地上，脚边垫几块石头 */
          for (let k = 0; k < (plain ? 0 : 4); k++) {
            const a = 0.5 + k * 1.6 + r.of(-0.2, 0.2),
              big = r.of(0.05, 0.07),
              one = new Solid();
            stone(
              { size: [big, big * 1.2, big * 0.9], cuts: 11, uneven: 0.7, seed: i * 9 + k + 2, sunk: 0.2 },
              undefined,
              one,
            );
            l.solid.add(one, place([Math.cos(a) * (R + 0.045), -0.012, Math.sin(a) * (R + 0.045)], a * 2));
          }
        } else if (base === "stool") {
          /* 凳子 */
          for (let k = 0; k < 2; k++)
            timber(
              { size: [wide - 0.004, wide * 2.1, 0.04], seed: ++n, bevel: 0.006, colours, detail },
              along(
                [-wide * 1.05, S - 0.02, (k - 0.5) * wide],
                [wide * 1.05, S - 0.02, (k - 0.5) * wide],
                [0, 1, 0],
              ),
              l.solid,
            );
          for (const x of [1, -1])
            for (const z of [1, -1])
              timber(
                { size: [0.055, S + 0.03, 0.055], seed: ++n, bevel: 0.005, colours, detail },
                along(
                  [x * wide * 0.86, -0.05, z * wide * 0.8],
                  [x * wide * 0.74, S - 0.03, z * wide * 0.7],
                  [0, 0, 1],
                ),
                l.solid,
              );
        } else if (base === "stump")
          pole(l.solid, vec(0, -0.05, 0), vec(0, S, 0), {
            from: R * 1.36,
            to: R * 1.26,
            colours: { base: "#a98a6e", light: "#c9ab88", shade: "#7f6858" },
            pale: "#efcda0",
            seed: i + 3,
            detail,
            sides: 12,
          });
        else {
          const one = new Solid();
          stone(
            {
              size: [R * 1.5, S + 0.07, R * 1.36],
              cuts: 14,
              uneven: 0.4,
              seed: i * 5 + 6,
              sunk: 0.42,
              flatTop: 0.3,
            },
            undefined,
            one,
          );
          let top = -1;
          for (let k = 1; k < one.pos.length; k += 3) top = Math.max(top, one.pos[k]);
          l.solid.add(one, place([0, S - top + 0.004, 0], i));
        }
        if (kind === "boxes") hiveBoxes(l, v, i, detail, S);
        else if (kind === "log") hiveLog(l, v, i, detail, S);
        else {
          /* 草绳：每一圈鼓出来，圈和圈之间收进去 */
          turn(
            {
              steps: [
                ...Array.from({ length: coils }, (_, k) => {
                  const y = S + k * each,
                    q = at((k + 0.5) * each);
                  return [
                    {
                      r: k ? Math.min(at(k * each), q + fat * 0.5) : q - fat * 0.4,
                      y,
                      edge: each * 0.07,
                      tag: "gap",
                    },
                    { r: q + fat * 0.72, y: y + each * 0.17, edge: 0 },
                    { r: q + fat, y: y + each * 0.46, edge: 0 },
                    { r: q + fat * 0.62, y: y + each * 0.82, edge: 0 },
                  ];
                }).flat(),
                { r: at(H) + fat * 0.2, y: S + H, edge: each * 0.05, tag: "gap" },
                { r: at(H) * 0.8, y: S + H + each * 0.2, edge: 0 },
                { r: at(H) * 0.4, y: S + H + each * 0.4, edge: 0, rib: 0 },
                { r: 0, y: S + H + each * 0.46 },
              ],
              sides: plain ? 9 : 14,
              rib: 0,
              wobble: 0.012,
              /* 每一圈往上盘半格，不是一层层死的 */
              bend: (p) => {
                p.y += (Math.atan2(p.z, p.x) / 6.2832) * each * 0.12 * (p.y > S + 0.01 ? 1 : 0);
              },
              face: (m, _p, luck) =>
                blend(
                  blend(straw, pale, smooth(0.1, 0.9, m.y) * 0.8),
                  deep,
                  smooth(0.15, -0.6, m.y) * 0.75,
                ).multiplyScalar(0.93 + luck * 0.13),
              edge: () => deep,
              stuff: "plaster",
              round: 0.65,
              seed: i * 3 + 1,
              detail,
            },
            l.solid,
          );
          door(
            { r: R * 0.17, detail, seed: i + 5, ring: woodLook(colours, 0.002, i + 6) },
            place([0, S + R * 0.25, at(R * 0.25) + fat * 0.6], 0, 1, -0.03).multiply(
              place([0, 0, 0], r.of(-0.05, 0.05)),
            ),
            l.solid,
          );
        }
        /* 旁边的 */
        const extra = str(v, "extra"),
          side = i % 2 ? 1 : -1;
        if (extra === "honey") {
          /* 凳子宽，搁在凳子上；别的就放在脚边 */
          const up = base === "stool" && kind === "skep";
          honey(
            l.solid,
            up
              ? place([side * wide * 0.84, S, wide * 0.6], 0.4)
              : place([side * (R * 1.5 + 0.05), -0.004, R * 0.95], 0.4),
            up ? 0.042 : 0.06,
            detail,
            ["#d98b76", "#8fb0a6", "#fbefda", "#92a9c0"][i],
          );
        } else if (extra === "flowers")
          bouquet(
            {
              at: vec(side * (R * 1.42 + 0.03), 0.02, R * 0.7),
              size: [0.1, 0.09, 0.09],
              leaf: 0.095,
              count: plain ? 7 : 11,
              blooms: plain ? 3 : 5,
              bloom: ["#f0a7b4", "#f3cf7a", "#c9a7dc", "#ec8a72"][i],
              seed: i * 3 + 2,
              detail: detail === 0 ? 0 : detail,
            },
            l,
          );
        return l;
      },
    })),
  lay(site, v) {
    const r = dice(site.seed * 131 + 3),
      [x, z] = site.points[0],
      s = site.r / 0.35,
      R = num(v, "fat") * s,
      log = str(v, "kind") === "log";
    return {
      puts: [
        { piece: site.seed % LOOKS, m: place([x, 0, z], site.yaw, s), lie: true, tint: r.of(0.96, 1.04) },
      ],
      feet: [
        {
          x,
          z,
          rx: R * (log ? 1.05 : 1.3),
          rz: R * (log ? 1.05 : 1.15),
          yaw: site.yaw,
          lush: 0,
          bare: 0.05 * s,
          dark: 0.5,
        },
      ],
      blocks: [
        {
          t: "post",
          x,
          z,
          r: R * (log ? 1.1 : 1.3),
          top: ((log ? 0 : num(v, "stand")) + num(v, "tall")) * s,
        },
      ],
    };
  },
};
/** 小木棍、小铁丝，别处也用 */
export const stick = (into: Solid, a: T.Vector3, b: T.Vector3, r: number, colours: WoodInk, detail: Detail) =>
  limb({ path: [a, b], radius: () => r, around: detail === 2 ? 3 : 5, rows: 1, colours, cap: true }, into);

export default [rooted(birdhouse, { at: 1.6, tall: 1.21, bare: 0.13, around: loose(0.07) }), rooted(beehive)];
