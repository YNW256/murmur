import * as T from "three";
import { blend, dice, ink, lump, place, type Leafy, type Solid } from "../../engine/kit/clay";
import { leaf, OUTLINES } from "../../engine/kit/leaves";
import { num, str, type Asset, type Put, type Values } from "../../engine/things/types";

/** 一片浮叶：半径 1 的圆，缺一个尖口，边上微微翘起，叶脉从缺口散出去 */
const pad = (into: Solid, seed: number, v: Values, detail: number) => {
  const r = dice(seed * 71 + 3),
    n = detail === 0 ? 30 : detail === 1 ? 18 : 10,
    notch = (num(v, "notch") * Math.PI) / 180 / 2,
    main = ink(str(v, "leaf")),
    light = ink(str(v, "rim")),
    dark = blend(main, ink("#3c7f5a"), 0.4),
    veins = 9,
    warp = r() * 6,
    /* 缺口两边的角是圆的；整片不是正圆 */
    rim = (a: number) => {
      const k = Math.min(1, (Math.PI - Math.abs(a) - notch) / 0.24);
      return (
        (1 + 0.03 * Math.sin(a * 3 + warp) + 0.02 * Math.sin(a * 5 - warp)) *
        (0.9 + 0.1 * Math.sqrt(Math.max(0, 1 - (1 - k) ** 2)))
      );
    },
    /* 叶心在缺口尖上 */
    heart: [number, number] = [-0.12, 0],
    up = (q: number, a: number) => 0.012 + 0.05 * q ** 5 * (0.6 + 0.4 * Math.sin(a * 2 + warp)),
    at = (q: number, a: number, y = 0) => {
      const R = rim(a);
      return [
        heart[0] + (Math.cos(a) * R - heart[0]) * q,
        up(q, a) + y,
        heart[1] + (Math.sin(a) * R - heart[1]) * q,
      ] as [number, number, number];
    },
    rings = detail === 0 ? [0.34, 0.7, 0.93, 1] : [0.6, 0.93, 1];
  const middle = into.put(
    { p: [heart[0], up(0, 0), heart[1]], n: [0, 1, 0], ink: blend(main, light, 0.5), skin: [0, 0] },
    "moss",
    seed,
  );
  const rows = rings.map((q, k) =>
    Array.from({ length: n + 1 }, (_, i) => {
      const a = -Math.PI + notch + (i / n) * (Math.PI - notch) * 2,
        p = at(q, a),
        /* 一瓣一瓣的深浅，叶脉处浅 */
        wave = Math.abs((((i / n) * veins) % 1) - 0.5) * 2,
        body = blend(
          blend(main, dark, 0.28 * (1 - wave) * (1 - q * 0.4)),
          light,
          wave ** 5 * 0.45 + (q > 0.8 ? 0.12 : 0),
        );
      return into.put(
        {
          p,
          n: [Math.cos(a) * 0.1 * q, 1, Math.sin(a) * 0.1 * q],
          ink: k === rings.length - 1 ? light : body,
          skin: [p[0] * 0.15, p[2] * 0.15],
          edge: k >= rings.length - 1 ? 1 : 0,
        },
        "moss",
        seed,
      );
    }),
  );
  for (let i = 0; i < n; i++) into.tri(middle, rows[0][i + 1], rows[0][i]);
  for (let k = 0; k + 1 < rows.length; k++)
    for (let i = 0; i < n; i++) into.quad(rows[k][i], rows[k][i + 1], rows[k + 1][i + 1], rows[k + 1][i]);
  if (detail === 2) return;
  /* 一圈薄薄的厚度，缺口里也有 */
  const side: [number, number][] = [
    [0, 0],
    ...Array.from({ length: n + 1 }, (_, i): [number, number] => [
      1,
      -Math.PI + notch + (i / n) * (Math.PI - notch) * 2,
    ]),
    [0, 0],
  ];
  for (let i = 0; i + 1 < side.length; i++) {
    const [p, q] = [at(...side[i]), at(...side[i + 1])],
      nx = q[2] - p[2],
      nz = p[0] - q[0],
      l = Math.hypot(nx, nz) || 1,
      put = (c: [number, number, number], y: number) =>
        into.put(
          { p: [c[0], c[1] - y, c[2]], n: [nx / l, 0.2, nz / l], ink: dark, skin: [0, 0], open: y ? 0.7 : 1 },
          "moss",
          seed,
        );
    into.quad(put(p, 0), put(q, 0), put(q, 0.05), put(p, 0.05));
  }
};
/** 一朵睡莲：外面一圈张开，里面一圈收着，中间一撮黄 */
const bloom = (into: Leafy, seed: number, v: Values, detail: number) => {
  const r = dice(seed * 37 + 5),
    tip = ink(str(v, "petal")),
    root = ink(str(v, "blush")),
    heart = ink(str(v, "heart")),
    rounds = [
      { n: 8, rise: 0.28, size: 1, warm: 0.15 },
      { n: 7, rise: 0.72, size: 0.88, warm: 0.4 },
      { n: 5, rise: 1.12, size: 0.7, warm: 0.7 },
    ].slice(0, detail === 2 ? 2 : 3);
  rounds.forEach((o, k) => {
    for (let i = 0; i < o.n; i++) {
      const yaw = ((i + k * 0.5 + (r() - 0.5) * 0.25) / o.n) * Math.PI * 2,
        m = new T.Matrix4()
          .makeTranslation(0, 0.1 + k * 0.03, 0)
          .multiply(new T.Matrix4().makeRotationY(yaw))
          .multiply(new T.Matrix4().makeRotationZ(o.rise + (r() - 0.5) * 0.12)),
        dir = new T.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
      leaf(
        into,
        {
          outline: OUTLINES.oval,
          length: o.size * r.of(0.92, 1.06),
          half: 0.24 * o.size,
          rise: 0.16,
          curl: 0.06,
          sweep: 0,
          rows: detail === 0 ? 6 : 3,
          cup: 0.5,
        },
        { root: blend(tip, root, 0.55 + o.warm * 0.45), tip: blend(tip, root, 0.05 + 0.12 * r()) },
        m,
        {
          hub: new T.Vector3(0, 0, 0),
          puff: new T.Vector3(0, 1, 0).addScaledVector(dir, 0.45 - k * 0.15).normalize(),
          own: 0.3,
          sway: 0,
          luck: r(),
        },
      );
    }
  });
  for (let i = 0; i < (detail === 0 ? 11 : 5); i++) {
    const m = new T.Matrix4()
      .makeTranslation(0, 0.14, 0)
      .multiply(new T.Matrix4().makeRotationY(i * 2.4))
      .multiply(new T.Matrix4().makeRotationZ(1.25 - (i % 3) * 0.2));
    leaf(
      into,
      { outline: OUTLINES.spoon, length: 0.4, half: 0.05, rise: 0, curl: 0, sweep: 0, rows: 2 },
      { root: blend(heart, ink("#d98f2f"), 0.5), tip: heart },
      m,
      {
        hub: new T.Vector3(),
        puff: new T.Vector3(0, 1, 0),
        sway: 0,
      },
    );
  }
};

/** 睡莲：几片带缺口的圆叶浮在水面上，旁边开一两朵粉白的花 */
export const lily: Asset = {
  id: "lily",
  name: "睡莲",
  group: "water",
  place: "point",
  span: 0.3,
  wet: true,
  knobs: [
    { t: "num", key: "pads", name: "几片叶子", min: 1, max: 12, step: 1, at: 5, d: 0, roam: [2.6, 9.4] },
    {
      t: "num",
      key: "size",
      name: "叶子多大",
      min: 0.2,
      max: 0.7,
      step: 0.02,
      at: 0.4,
      u: "倍",
      d: 2,
      roam: [0.3, 0.52],
    },
    {
      t: "num",
      key: "vary",
      name: "大小差多少",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0.5,
      d: 2,
      roam: [0.2, 0.85],
    },
    {
      t: "num",
      key: "notch",
      name: "缺口多大",
      min: 6,
      max: 90,
      step: 2,
      at: 34,
      u: "度",
      d: 0,
      roam: [14, 60],
    },
    { t: "num", key: "blooms", name: "几朵花", min: 0, max: 5, step: 1, at: 1, d: 0, roam: [-0.4, 3.4] },
    {
      t: "num",
      key: "bloom",
      name: "花多大",
      min: 0.1,
      max: 0.5,
      step: 0.01,
      at: 0.24,
      u: "倍",
      d: 2,
      roam: [0.18, 0.32],
    },
    {
      t: "col",
      key: "leaf",
      name: "叶子",
      at: "#86bd5c",
      roam: ["#86bd5c", "#86bd5c", "#6fae74", "#a3b75f"],
      tie: "leaf",
    },
    {
      t: "col",
      key: "rim",
      name: "叶边和叶脉",
      at: "#b9da7c",
      roam: ["#b9da7c", "#b9da7c", "#a7d3a0", "#d6ab7f"],
      tie: "leaf",
    },
    {
      t: "col",
      key: "petal",
      name: "花瓣",
      at: "#fff3ee",
      roam: ["#fff3ee", "#fff3ee", "#fdf6df", "#f7b3c4", "#e6d3f4"],
      tie: "petal",
    },
    {
      t: "col",
      key: "blush",
      name: "花瓣根部",
      at: "#f3a9bb",
      roam: ["#f3a9bb", "#f3a9bb", "#f3d06a", "#d9688c", "#a78ad2"],
      tie: "petal",
    },
    {
      t: "col",
      key: "heart",
      name: "花心",
      at: "#f6cf57",
      roam: ["#f6cf57", "#f6cf57", "#efb13f", "#f8d873", "#f6d36a"],
      tie: "petal",
    },
  ],
  staging: { as: ["water"], mood: ["garden", "east", "valley", "village"], wide: 0.35, most: 3 },
  pieces: (v) => {
    const key = JSON.stringify(v);
    return [
      ...Array.from({ length: 5 }, (_, i) => ({
        key: `lily-pad|${i}|${key}`,
        make(detail: number) {
          const l = lump();
          pad(l.solid, i + 1, v, detail);
          return l;
        },
      })),
      ...Array.from({ length: 3 }, (_, i) => ({
        key: `lily-bloom|${i}|${key}`,
        make(detail: number) {
          const l = lump();
          bloom(l.leafy, i + 1, v, detail);
          return l;
        },
      })),
    ];
  },
  lay(site, v) {
    const r = dice(site.seed * 59 + 13),
      [cx, cz] = site.points[0],
      n = num(v, "pads"),
      spots: { x: number; z: number; R: number }[] = [],
      puts: Put[] = [];
    /* 大的先放，后面的挨着前面的，不压在一起 */
    for (let i = 0; i < n; i++) {
      const R =
        site.r * num(v, "size") * (1 - num(v, "vary") * (i / Math.max(1, n - 1)) * 0.75) * r.of(0.92, 1.08);
      let best = { x: cx, z: cz, R },
        far = Infinity;
      for (let t = 0; i && t < 40; t++) {
        const s = spots[Math.floor(r() * spots.length)],
          a = r() * Math.PI * 2,
          d = s.R + R * r.of(1.02, 1.3),
          x = s.x + Math.cos(a) * d,
          z = s.z + Math.sin(a) * d,
          miss = Math.hypot(x - cx, z - cz);
        if (miss > far || spots.some((q) => Math.hypot(q.x - x, q.z - z) < (q.R + R) * 1.01)) continue;
        /* 不要都挤成一团：离中心远近只是大概 */
        if (r() < 0.35 && far < Infinity) continue;
        far = miss;
        best = { x, z, R };
      }
      if (i && far === Infinity) continue;
      spots.push(best);
      puts.push({
        piece: (site.seed + i * 2) % 5,
        m: place([best.x, 0.003, best.z], r() * Math.PI * 2, R),
        tint: [r.of(0.93, 1.06), r.of(0.95, 1.04), r.of(0.9, 1.05)],
        wet: "float",
        room: R,
      });
    }
    for (let i = 0; i < num(v, "blooms"); i++) {
      const s = spots[Math.min(spots.length - 1, i * 2 + (spots.length > 2 ? 1 : 0))],
        a = Math.atan2(cz - s.z, cx - s.x) + r.of(-0.7, 0.7) + (i ? Math.PI : 0),
        size = site.r * num(v, "bloom") * r.of(0.88, 1.12);
      puts.push({
        piece: 5 + ((site.seed + i) % 3),
        m: place([s.x + Math.cos(a) * s.R * 0.95, 0.002, s.z + Math.sin(a) * s.R * 0.95], r() * 6.28, size),
        tint: r.of(0.97, 1.03),
        wet: "float",
      });
    }
    return { puts, feet: [] };
  },
};

export default lily;
