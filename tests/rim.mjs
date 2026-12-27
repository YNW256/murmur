/** 摆在地块边上：不开浏览器。脚边的小草只长在有地的地方；石头、树站在边上，侧面的草帘不断；路快到边上就提前散开，草帘不断；画出去一大截的才切到边，断口有石头和草；侧面从顶面接着弯下去，没有缝也没有折线 */
import { bundle } from "./node.mjs";
const {
  ASSETS,
  Land,
  placeAll,
  feetOf,
  underFeet,
  drapes,
  fullField,
  defaults,
  toU,
  toV,
  createHerbSower,
  fringesOf,
  sideGeometry,
} = await bundle(
  `export { ASSETS } from "ROOT/src/assets"; export { Land } from "ROOT/src/engine/land";
  export { placeAll, feetOf } from "ROOT/src/engine/things/placing"; export { underFeet } from "ROOT/src/engine/things/feet";
  export { drapes, fullField } from "ROOT/src/engine/ground/field"; export { defaults } from "ROOT/src/engine/params";
  export { toU, toV } from "ROOT/src/engine/plot"; export { createHerbSower, fringesOf } from "ROOT/src/engine/grass/herbs/sow";
  export { sideGeometry } from "ROOT/src/engine/ground/side";`,
);
let passed = 0;
const failed = [];
const check = (name, ok, detail = "") => {
  if (ok) passed++;
  else failed.push(name);
  console.log(ok ? "  过  " : "没过  ", name, detail);
};
const land = new Land();
land.set({ bevel: 0.34, depth: 0.13, corner: 0.26 });
const world = {
    height: (x, z) => land.height(x, z),
    inside: (x, z) => land.inside(x, z) > 0,
    edge: (x, z) => land.inside(x, z),
    hang: 0.27,
  },
  /** 右边那条边上的一点，和中间的一点 */ rim = land.rim(0.3),
  put = (id, points, r) =>
    placeAll(
      [{ tool: "thing", r, a: 1, thing: { id, yaw: 0.6, seed: 5 }, points }],
      {},
      world,
      "rim-test",
      false,
    );
/* 在草坡上摆得远的，收成小块时先不摆；画出去一半的，只留地上那一半 */
{
  const left = [],
    half = [];
  for (const a of ASSETS) {
    const line = a.place === "line",
      away = line
        ? [
            [3, 0],
            [3.4, 0.1],
            [3.8, 0],
            [4.3, 0.1],
          ]
        : [[3.2, 0]];
    if (put(a.id, away, a.span).length) left.push(a.name);
    if (!line || a.group === "build") continue;
    for (const p of put(
      a.id,
      [
        [0.6, 0],
        [1.2, 0.1],
        [1.8, 0],
        [2.6, 0.1],
        [3.4, 0],
      ],
      a.span,
    ))
      if (!p.laid.pools && p.laid.puts.some((q) => land.inside(q.m.elements[12], q.m.elements[14]) < -0.1))
        half.push(a.name);
  }
  check("外面的东西，收成小块就先收着", !left.length, left.join());
  check("画出去一半的，外面那一半也收着", !half.length, half.join());
}
const floating = [];
let near = 0;
for (const a of ASSETS) {
  if (a.place !== "point") continue;
  const list = put(a.id, [[rim.x - rim.nx * 0.16, rim.z - rim.nz * 0.16]], a.span),
    sower = createHerbSower({
      set: defaults.herbs,
      fringes: list.flatMap((p) => fringesOf(p.laid)),
      feet: feetOf(list),
      field: fullField(defaults.ground),
      leaves: defaults.ground,
      inside: (x, z) => land.inside(x, z),
    });
  for (const k of sower.busy)
    for (const s of sower.tile(k)) {
      near++;
      if (land.inside(s.x, s.z) < 0) floating.push(a.name);
    }
  /* 落在树脚边的花瓣、果子是整件的：一片一片地看 */
  for (const p of list)
    for (const q of p.laid.puts) {
      const piece = p.pieces[q.piece],
        [x, z] = [q.m.elements[12], q.m.elements[14]];
      if (!piece.key.includes("脚边")) continue;
      const { hub } = piece.make(0).leafy;
      for (let i = 0; i < hub.length; i += 4) {
        const e = q.m.elements,
          X = e[0] * hub[i] + e[4] * hub[i + 1] + e[8] * hub[i + 2] + x,
          Z = e[2] * hub[i] + e[6] * hub[i + 1] + e[10] * hub[i + 2] + z;
        if (land.inside(X, Z) < -0.03) {
          floating.push(a.name);
          break;
        }
      }
    }
}
check(
  "脚边的小草都踩着地",
  !floating.length && near > 400,
  [...new Set(floating)].join("、") || `查了 ${near} 丛`,
);

/** 摆好以后，沿口一圈有几段的草帘断了 */
const torn = (id, points, r) => {
  const field = underFeet(fullField(defaults.ground), feetOf(put(id, points, r)), defaults.ground.edgeWidth);
  let n = 0;
  for (let i = 0; i < 240; i++) {
    const p = land.rim(i / 240);
    if (!drapes(field, toU(p.x * 0.995), toV(p.z * 0.995), true)) n++;
  }
  return n;
};
{
  const at = [[rim.x - rim.nx * 0.1, rim.z - rim.nz * 0.1]],
    broken = ["boulder", "mossy-stone", "round-tree", "stump", "campfire", "well", "cottage"].filter((id) =>
      torn(id, at, ASSETS.find((a) => a.id === id).span),
    );
  check("石头、树、房子站在边上，侧面的草帘不断", !broken.length, broken.join("、"));
  const out = [
    [0, 0],
    [rim.x, rim.z],
    [rim.x + rim.nx, rim.z + rim.nz],
  ];
  check(
    "路和溪水通到边上，草帘照样断开",
    ["flagstones", "stream"].every((id) => torn(id, out, 0.3) > 3),
  );
}

for (const id of [
  "flagstones",
  "gravel",
  "brick-path",
  "board-path",
  "curb-stones",
  "log-path",
  "mosaic-path",
]) {
  const count = (points) => {
      const [p] = put(id, points, 0.3);
      return p.laid.puts.filter((q) => p.pieces[q.piece].key.startsWith("brink")).length;
    },
    out = [
      [0, 0],
      [0.6, 0.02],
      [1.4, 0],
      [2.2, 0.03],
      [land.rim(0.3).x + 0.5, 0],
    ],
    through = [[-out[4][0], 0], ...out],
    within = out.slice(0, 3),
    /* 只画到边沿跟前，或者刚探出去一点 */
    upTo = [-0.15, 0.03, 0.24].map((d) => [...out.slice(0, 4), [land.rim(0.3).x + d, 0]]);
  check(`${id} 画出去一大截，切到边上`, count(out) === 1 && count(through) === 2 && !count(within));
  check(
    `${id} 快到边上就散开，前面的草帘是完整的`,
    upTo.every((l) => {
      const [p] = put(id, l, 0.3),
        /* 每只脚的圈上取一圈点，看离边沿最近的有多近 */
        gap = Math.min(
          ...p.laid.feet.flatMap((f) =>
            Array.from({ length: 24 }, (_, k) => {
              const [c, s] = [Math.cos(f.yaw ?? 0), Math.sin(f.yaw ?? 0)],
                x = (f.rx + (f.bare ?? 0)) * Math.cos(k * 0.2618),
                z = (f.rz + (f.bare ?? 0)) * Math.sin(k * 0.2618);
              return land.inside(f.x + x * c + z * s, f.z - x * s + z * c);
            }),
          ),
        );
      return !count(l) && gap > 0.02 && p.laid.feet.some((f) => land.inside(f.x, f.z) < 0.4);
    }),
  );
}
/* 侧面：滑块拉到哪，都从顶面的边上接着弯下去 */
for (const [name, set] of Object.entries({
  平常: defaults.land,
  又宽又高: { bevel: 0.9, depth: 0.45, corner: 1.2 },
  又窄又高: { bevel: 0.08, depth: 0.3, corner: 0 },
  没有坡: { bevel: 0, depth: 0, corner: 0 },
  没有坡但是圆角: { bevel: 0, depth: 0, corner: 0.5 },
})) {
  const l = new Land();
  l.set(set);
  const top = l.geometry().attributes.position.array,
    ring = l.steps(),
    n = ring.length,
    edge = top.slice(top.length - n * 3),
    round = (cross) =>
      Array.from({ length: 240 }, (_, i) => {
        const { x, z } = l.rim(i / 240);
        return { x, z, on: 0, cross };
      }),
    side = (cross) => sideGeometry(l, defaults.rules, round(cross), 7).attributes.position.array,
    all = side(0),
    K = all.length / 3 / (n + 1),
    at = (a, i, k) => a.slice((i * K + k) * 3, (i * K + k) * 3 + 3);
  let gap = 0,
    bend = 0,
    out = 0,
    flat = 0;
  const cut = side(1);
  for (let i = 0; i < n; i++) {
    const own = at(all, i, 1),
      { nx, nz } = ring[i],
      far = (p) => (p[0] - own[0]) * nx + (p[2] - own[2]) * nz;
    gap = Math.max(gap, Math.hypot(...own.map((v, k) => v - edge[i * 3 + k])));
    /* 从坡的方向开始，一段一段地转过去；底下那一圈平的不算。直角上两条边互相挡着，那儿本来就有棱 */
    let was = -l.brow;
    for (let k = 1; k < K - 2 && (set.corner || nx * nz === 0); k++) {
      const [a, b] = [at(all, i, k), at(all, i, k + 1)],
        dx = far(b) - far(a),
        dy = b[1] - a[1];
      if (Math.hypot(dx, dy) < 1e-3) continue;
      let turn = Math.atan2(dy, dx);
      if (turn > 1) turn -= Math.PI * 2;
      bend = Math.max(bend, Math.abs(turn - was));
      was = turn;
    }
    for (let k = 1; k < K; k++) {
      out = Math.max(out, far(at(all, i, k)));
      flat = Math.max(flat, far(at(cut, i, k)));
    }
  }
  check(`台子的边${name}：侧面和顶面接得上，没有缝`, gap < 1e-5, gap);
  check(
    `台子的边${name}：一路弯下去，没有折线`,
    bend < 0.42,
    `最急的一下转 ${((bend * 180) / Math.PI).toFixed(0)} 度`,
  );
  check(
    `台子的边${name}：鼓得不多，有路的地方不鼓`,
    out < 0.07 && flat < 0.01,
    `${out.toFixed(3)} ${flat.toFixed(3)}`,
  );
}
console.log(`地块边上：过了 ${passed} 项${failed.length ? "，没过：" + failed.join("、") : ""}`);
if (failed.length) process.exitCode = 1;
