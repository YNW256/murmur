import { rooted } from "./rooted";
import * as T from "three";
import { blend, dice, ink, lump, place, smooth, Solid } from "../../engine/kit/clay";
import { BARK, type WoodInk } from "../../engine/kit/limb";
import { carve, chisel } from "../../engine/kit/stone";
import { num, str, type Asset, type Detail, type Put, type Values } from "../../engine/things/types";
import { axe } from "./extras";
import { along, rings, timber, woodKnobs, woodLook, woodOf } from "./parts";
import { turn } from "./turn";

const DOWN = new T.Matrix4().makeBasis(
    new T.Vector3(0, 0, 1),
    new T.Vector3(1, 0, 0),
    new T.Vector3(0, 1, 0),
  ),
  SORTS = 4,
  vec = (x: number, y: number, z: number) => new T.Vector3(x, y, z);

/** 一根圆的短木头，横躺着，两头露着年轮 */
const billet = (v: Values, i: number, detail: Detail, into: Solid) => {
  const up = new Solid(),
    r = dice(i * 71 + 33),
    plain = detail === 2,
    half = num(v, "long") / 2,
    R = num(v, "fat") * r.of(0.94, 1.03),
    wood = woodOf(v),
    sides = plain ? 6 : 9,
    look = woodLook(wood, 0.003, i + 1, new T.Quaternion().setFromRotationMatrix(DOWN)),
    cut = { pale: str(v, "pale"), line: str(v, "line"), count: detail ? 1 : 2, seed: i + 3 },
    ends = turn(
      {
        steps: [
          { r: R * 0.86, y: -half },
          { r: R, y: -half, edge: 0.004 },
          { r: R * 0.98, y: 0, edge: 0 },
          { r: R, y: half, edge: 0.004 },
          { r: R * 0.86, y: half },
        ],
        sides,
        rib: 0.004,
        wobble: 0.04,
        face: (n, p, luck) => look.face(n, p, luck).multiplyScalar(0.9 + luck * 0.16),
        edge: (n, p, luck) => blend(look.edge(n, p, luck), ink(wood.base), 0.35),
        open: (p) => 0.86 + 0.14 * smooth(half * 0.5, half, Math.abs(p.y)),
        stuff: "wood",
        stave: true,
        round: 0.3,
        seed: i * 9 + 5,
        detail,
      },
      up,
    );
  rings(ends[4].toReversed(), new T.Vector3(0, 1, 0), cut, up);
  rings(ends[0], new T.Vector3(0, -1, 0), cut, up);
  into.add(up, DOWN);
};
/** 劈开的一瓣：两个新劈的平面，背上还带着树皮。沿 x 躺着，尖朝下 */
const wedge = (v: Values, i: number, detail: Detail, into: Solid) => {
  const r = dice(i * 43 + 9),
    R = num(v, "fat") * r.of(1.02, 1.16),
    half = num(v, "long") / 2,
    wood = woodOf(v),
    pale = ink(str(v, "pale")),
    line = ink(str(v, "line")),
    bark = woodLook(wood, 0.004, i + 2),
    low = R * 0.62,
    open = 0.82 + r.of(-0.08, 0.12),
    arc = [open - 0.24, 1.5708, Math.PI - open + 0.24].map((a) => {
      const n = vec(0, Math.sin(a), Math.cos(a));
      return { n, d: R * 0.98 - low * Math.sin(a) + low * Math.sin(a) * 0.36 };
    }),
    flat = [open, Math.PI - open].map((a, k) => ({
      n: vec(0, -Math.cos(a) * (k ? -1 : 1), Math.sin(a) * (k ? -1 : 1)).normalize(),
      d: low * Math.abs(Math.cos(a)) + R * 0.04,
    }));
  /* 两个平面朝下外侧，背朝上 */
  flat[0].n.set(0, -Math.cos(open), Math.sin(open));
  flat[1].n.set(0, -Math.cos(open), -Math.sin(open));
  into.add(
    chisel(
      carve(
        [half * 1.02, R, R * 1.1],
        [
          ...arc,
          ...flat,
          { n: vec(1, r.of(-0.06, 0.06), 0).normalize(), d: half },
          { n: vec(-1, r.of(-0.06, 0.06), 0).normalize(), d: half },
        ],
      ),
      {
        ...bark,
        bevel: detail === 2 ? 0 : 0.004,
        face: (n, at, luck) =>
          Math.abs(n.x) > 0.8
            ? blend(pale, line, 0.15 + luck * 0.2)
            : n.y > 0.2
              ? bark.face(n, at, luck)
              : blend(pale, line, 0.25 + luck * 0.35),
        edge: () => blend(pale, ink("#fff3dc"), 0.35),
      },
    ),
  );
};
/** 架子：两头各两根立柱，底下垫两根横木。roof 再加一片斜屋顶 */
const rack = (v: Values, detail: Detail, into: Solid, roof: boolean) => {
  const half = num(v, "long") / 2,
    R = num(v, "fat"),
    base = num(v, "base"),
    rows = Math.min(num(v, "rows"), base),
    /* 架着的一堆两边是直的 */
    wide = R * base + 0.03,
    tall = R * (2 + 1.73 * (rows - 1)) + 0.09,
    wood: WoodInk = { base: "#a98360", light: "#cda983", shade: "#7a5d4b" };
  let n = 0;
  const bar = (
    w: number,
    d: number,
    a: [number, number, number],
    b: [number, number, number],
    face: [number, number, number],
    c = wood,
  ) =>
    timber(
      {
        size: [w, vec(...a).distanceTo(vec(...b)), d],
        seed: ++n,
        bevel: 0.005,
        wonky: 1.3,
        colours: c,
        detail,
      },
      along(a, b, face),
      into,
    );
  for (const z of [1, -1])
    for (const x of [1, -1])
      bar(
        0.044,
        0.044,
        [x * half * 0.62, -0.06, z * wide],
        [x * half * 0.62, tall + (roof ? (z < 0 ? 0.0 : 0.09) : 0), z * (wide + 0.012)],
        [0, 0, 1],
      );
  for (const x of [1, -1])
    bar(0.04, 0.03, [x * half * 0.62, 0.012, -wide], [x * half * 0.62, 0.012, wide], [0, 1, 0]);
  if (roof) {
    const y = tall + 0.05,
      w = wide * 2 + 0.16,
      m = detail === 2 ? 2 : 4,
      c: WoodInk = { base: "#8fa79a", light: "#bfd0c0", shade: "#64796f" };
    for (let k = 0; k < m; k++) {
      const x = ((k + 0.5) / m - 0.5) * (half * 2 + 0.12);
      bar(
        (half * 2 + 0.12) / m - 0.005,
        0.026,
        [x, y - 0.055 + 0.002 * (k % 2), -w / 2],
        [x, y + 0.07 + 0.002 * (k % 2), w / 2],
        [0, 1, 0],
        c,
      );
    }
  }
};

/** 柴堆：几根短圆木码成一摞，两头露着年轮。也有劈开的，也有码在架子里的 */
export const woodpile: Asset = {
  id: "woodpile",
  name: "柴堆",
  group: "prop",
  place: "point",
  turn: 62,
  span: 0.4,
  deal: 20,
  staging: { as: ["near", "far"], mood: ["farm", "village", "camp", "winter", "valley"], wide: 0.4 },
  knobs: [
    { t: "num", key: "rows", name: "码几层", min: 1, max: 5, step: 1, at: 3, d: 0, roam: [1.6, 4.4] },
    { t: "num", key: "base", name: "最底下几根", min: 1, max: 7, step: 1, at: 4, d: 0, roam: [3, 5.4] },
    {
      t: "num",
      key: "long",
      name: "多长",
      min: 0.2,
      max: 0.9,
      step: 0.02,
      at: 0.44,
      u: "米",
      d: 2,
      roam: [0.32, 0.58],
    },
    {
      t: "num",
      key: "fat",
      name: "多粗",
      min: 0.03,
      max: 0.13,
      step: 0.005,
      at: 0.078,
      u: "厘米",
      k: 100,
      d: 1,
      roam: [0.058, 0.092],
    },
    { t: "num", key: "messy", name: "多乱", min: 0, max: 1, step: 0.05, at: 0.4, d: 2, roam: [0.1, 0.9] },
    {
      t: "sel",
      key: "kind",
      name: "什么样的柴",
      at: "round",
      options: [
        ["round", "圆木"],
        ["split", "劈开的"],
        ["mix", "混着"],
      ],
      roam: ["round", "split", "mix"],
    },
    {
      t: "sel",
      key: "rack",
      name: "怎么码",
      at: "heap",
      options: [
        ["heap", "堆成一堆"],
        ["posts", "码在架子里"],
        ["roof", "架子上搭个小棚"],
      ],
      roam: ["heap", "heap", "posts", "roof"],
    },
    {
      t: "sel",
      key: "extra",
      name: "上面有",
      at: "none",
      options: [
        ["none", "什么都没有"],
        ["axe", "一把斧头"],
      ],
      roam: ["none", "axe"],
    },
    {
      t: "col",
      key: "pale",
      name: "锯开的面",
      at: "#ffcc9f",
      roam: ["#ffcc9f", "#ffcc9f", "#f2bd86", "#f0d9b6"],
      tie: "cut",
    },
    {
      t: "col",
      key: "line",
      name: "年轮",
      at: "#e0a37a",
      roam: ["#e0a37a", "#e0a37a", "#cb8a5e", "#cdb08c"],
      tie: "cut",
    },
    ...woodKnobs(BARK),
  ],
  /* 前四种圆的，中间四种劈开的，再往后是架子、斧头、鸟 */
  pieces: (v) => {
    const own = JSON.stringify([v.long, v.fat, v.pale, v.line, v.wood, v.woodShade]);
    return [
      ...Array.from({ length: SORTS }, (_, i) => ({
        key: `woodpile|${i}|${own}`,
        make(detail: Detail) {
          const l = lump();
          billet(v, i, detail, l.solid);
          return l;
        },
      })),
      ...Array.from({ length: SORTS }, (_, i) => ({
        key: `woodpile-split|${i}|${own}`,
        make(detail: Detail) {
          const l = lump();
          wedge(v, i, detail, l.solid);
          return l;
        },
      })),
      {
        key: `woodpile-rack|${JSON.stringify([v.long, v.fat, v.base, v.rows, v.rack])}`,
        make(detail: Detail) {
          const l = lump();
          rack(v, detail, l.solid, str(v, "rack") === "roof");
          return l;
        },
      },
      {
        key: "woodpile-axe",
        make(detail: Detail) {
          const l = lump();
          axe(l.solid, place([0, 0, 0], 0, 1, 0, 0.35), 1.1, detail);
          return l;
        },
      },
    ];
  },
  lay(site, v) {
    const r = dice(site.seed * 59 + 7),
      [x, z] = site.points[0],
      s = site.r / 0.4,
      R = num(v, "fat") * s,
      half = (num(v, "long") / 2) * s,
      base = num(v, "base"),
      rows = Math.min(num(v, "rows"), base),
      kind = str(v, "kind"),
      framed = str(v, "rack") !== "heap",
      messy = num(v, "messy") * (framed ? 0.5 : 1),
      c = Math.cos(site.yaw),
      n = Math.sin(site.yaw),
      top = R * (2 + 1.73 * (rows - 1)),
      puts: Put[] = [];
    for (let row = 0; row < rows; row++) {
      /* 架子里的一层一样多，隔层错开半根；堆着的往上少一根 */
      const many = framed ? base - (row % 2) : base - row;
      for (let q = 0; q < many; q++) {
        /* 从最底下中间那根开始：整堆的地面高低都跟着它，坡上才不会散 */
        const k = row ? q : (q + Math.floor(base / 2)) % base;
        const side = (k - (many - 1) / 2) * R * 2.02,
          slip = (r() - 0.5) * 0.16 * messy * s,
          roll = Math.floor(r() * 6),
          split = kind === "split" || (kind === "mix" && r.at(900 + row * 11 + k) < 0.5),
          m = place(
            [x + c * slip + n * side, R * 0.94 + row * R * 1.73, z - n * slip + c * side],
            site.yaw + (r() - 0.5) * 0.13 * messy + (r() < 0.5 ? Math.PI : 0),
            s,
          );
        /* 自己滚一滚、掉个头，同一根看不出是同一根。劈开的一上一下地扣着，才码得紧 */
        m.multiply(
          split
            ? place([0, (k + row) % 2 ? num(v, "fat") * 0.1 : -num(v, "fat") * 0.02, 0]).multiply(
                new T.Matrix4().makeRotationX(
                  ((k + row) % 2 ? Math.PI : 0) + (r.at(700 + row * 7 + k) - 0.5) * 0.5,
                ),
              )
            : new T.Matrix4().makeRotationX((roll * Math.PI) / 4),
        );
        puts.push({
          piece: ((site.seed + row * 5 + k * 2 + (k >> 1)) % SORTS) + (split ? SORTS : 0),
          m,
          part: puts.length > 0,
          tint: r.of(0.88, 1.08) * (0.94 + 0.06 * row),
        });
      }
    }
    const tip = (a: number, y: number, b: number, yaw: number): T.Matrix4 =>
      place([x + c * a + n * b, y, z - n * a + c * b], site.yaw + yaw, s);
    if (framed) puts.push({ piece: SORTS * 2, m: tip(0, 0, 0, 0), part: true });
    if (str(v, "extra") === "axe")
      /* 砍在最上头一根上；有棚的砍不着，就省了 */
      str(v, "rack") !== "roof" &&
        puts.push({
          piece: SORTS * 2 + 1,
          m: tip(-half * 0.2, top - 0.012 * s, 0, site.seed % 2 ? 0.7 : 2.4),
          part: true,
        });
    return {
      puts,
      feet: [
        { x, z, rx: half * 0.98, rz: R * base * 0.96, yaw: site.yaw, lush: 0.1, bare: 0.05 * s, dark: 0.55 },
      ],
      blocks: [
        {
          t: "slab",
          x,
          z,
          rx: half,
          rz: R * Math.max(1, framed ? base : base - rows + 1),
          yaw: site.yaw,
          top,
        },
        { t: "post", x, z, r: Math.min(half, R * base) * 0.9, top: R * 2 },
      ],
    };
  },
};

export default rooted(woodpile, { box: (v) => [num(v, "long") / 2, num(v, "fat") * num(v, "base")] });
