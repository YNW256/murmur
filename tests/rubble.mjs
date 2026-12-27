/** 毛石墙怎么切：不开浏览器。切得满不满、有没有叠在一起、十字缝、挖洞、墙上开门以后有没有石头伸进门洞 */
import { bundle } from "./node.mjs";
const {
  rubble,
  areaOf,
  minus,
  within,
  slim,
  boxOf,
  middle,
  shift,
  rock,
  rockInk,
  ROCK,
  placeAll,
  kitDefaults,
  ASSETS,
} = await bundle(`
export * from "ROOT/src/engine/kit/rubble";
export { rock, rockInk, ROCK } from "ROOT/src/engine/kit/rock";
export { placeAll } from "ROOT/src/engine/things/placing";
export { kitDefaults, ASSETS } from "ROOT/src/assets";`);
let passed = 0;
const failed = [];
const check = (name, ok, detail = "") => {
  if (ok) passed++;
  else failed.push(name);
  console.log(ok ? "  过  " : "没过  ", name, detail);
};
const convex = (r) =>
  r.every((a, i) => {
    const b = r[(i + 1) % r.length],
      c = r[(i + 2) % r.length];
    return (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) > -1e-7;
  });

/* ---------- 切墙面 ---------- */
{
  let [least, most, bent, thin, odd, n, cross, joints, worst, seams, many] = [
    9, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  ];
  for (let seed = 1; seed <= 40; seed++)
    for (const loop of [true, false])
      for (const [wide, high, size] of [
        [2.5, 0.36, 0.145],
        [1.1, 0.8, 0.12],
        [3, 2.2, 0.2],
        [0.4, 0.3, 0.15],
      ]) {
        const o = { wide, high, size, seed, loop, wild: (seed % 5) / 4, pins: 0.2 },
          t = rubble(o),
          rings = t.flatMap((q) => [q.ring, ...q.pins]);
        n++;
        many += t.length;
        if (JSON.stringify(rubble(o)) !== JSON.stringify(t)) odd++;
        bent += rings.filter((r) => !convex(r)).length;
        thin += t.filter((q) => slim(q.ring) < size * 0.22).length;
        /* 墙头是起伏的，只量它下面 */
        const lid = [
            [-9, 0],
            [9, 0],
            [9, high * 0.7],
            [-9, high * 0.7],
          ],
          cover = rings.reduce((s, r) => s + Math.max(0, areaOf(within(r, lid))), 0) / (wide * high * 0.7);
        least = Math.min(least, cover);
        most = Math.max(most, cover);
        /* 四块碰在一个点上的 */
        const corner = new Map();
        for (const { slab: s } of t)
          for (const u of [s.u0, s.u1])
            for (const v of [s.v0, s.v1]) {
              const k = `${Math.round((((u % wide) + wide) % wide) * 1e4)},${Math.round(v * 1e4)}`;
              corner.set(k, (corner.get(k) ?? 0) + 1);
            }
        joints += corner.size;
        cross += [...corner.values()].filter((c) => c > 3).length;
        /* 一条竖缝连着多高：不该超过三块石头 */
        const runs = new Map();
        for (const { slab: s } of t)
          for (const u of [s.u0, s.u1]) {
            if (!loop && (u < 1e-6 || u > wide - 1e-6)) continue;
            const k = Math.round((((u % wide) + wide) % wide) * 1e4);
            runs.set(k, [...(runs.get(k) ?? []), [s.v0, s.v1]]);
          }
        for (const l of runs.values()) {
          let [from, to] = [0, -1];
          for (const [a, b] of l.sort((x, y) => x[0] - y[0])) {
            if (a > to + 1e-6) from = a;
            to = Math.max(to, b);
            if (to - from > size * 3.2) {
              worst++;
              break;
            }
          }
          seams++;
        }
      }
  check("同样的输入，切出来一样", !odd);
  check("每块都是凸的", !bent, bent);
  check("切得满，不叠也不漏", least > 0.985 && most < 1.015, `${least.toFixed(3)} 到 ${most.toFixed(3)}`);
  check("细条很少", thin / many < 0.004, `${thin}/${many}`);
  check("四块碰在一点的很少", cross / joints < 0.02, `${((cross / joints) * 100).toFixed(1)}%`);
  check("竖缝很少连着超过三块", worst / seams < 0.02, `${worst}/${seams}`);
}
{
  /* 挖洞：剩下的加上挖掉的，等于原来的 */
  let off = 0;
  const hole = [
    [0.3, -1],
    [0.7, -1],
    [0.7, 0.33],
    [0.5, 0.45],
    [0.3, 0.33],
  ];
  for (const { ring } of rubble({ wide: 1, high: 0.8, size: 0.14, seed: 3 })) {
    const left = minus(ring, hole, 0).reduce((s, r) => s + areaOf(r), 0),
      gone = areaOf(within(ring, hole));
    off = Math.max(off, Math.abs(left + Math.max(0, gone) - areaOf(ring)));
  }
  check("挖洞不多不少", off < 1e-6, off);
}
/* ---------- 变成石头 ---------- */
{
  let bad = 0,
    out = 0,
    n = 0;
  for (const cap of ["flat", "upright"])
    for (const t of rubble({ wide: 2.5, high: 0.36, size: 0.145, seed: 8, loop: true, cap, capHigh: 0.1 })) {
      const b = boxOf(t.ring),
        [u, v] = [(b.u0 + b.u1) / 2, (b.v0 + b.v1) / 2],
        ring = t.ring.map((p) => [p[0] - u, p[1] - v]);
      for (const detail of [0, 1, 2])
        for (const snug of [undefined, () => true]) {
          const s = rock(
            { ring, front: 0.1, back: 0.1, worn: 1.6, loose: 1.7, bevel: 0, seed: n++, snug, lean: 0.06 },
            ROCK,
            detail,
          );
          if ([...s.pos, ...s.nor, ...s.ink].some((x) => !Number.isFinite(x)) || !s.idx.length) bad++;
          for (let i = 0; i < s.pos.length; i += 3)
            if (
              Math.abs(s.pos[i]) > (b.u1 - b.u0) / 2 + 0.002 ||
              Math.abs(s.pos[i + 1]) > (b.v1 - b.v0) / 2 + 0.004 ||
              Math.abs(s.pos[i + 2]) > 0.13
            )
              out++;
        }
    }
  check("石头的网格没有坏点", !bad, bad);
  check("石头不超出自己的格子", !out, `${out} 个点，查了 ${n} 块`);
}
{
  /* 缝底的土藏在石头里：棱削得深的地方，不许从石面后头冒出来 */
  let out = 0,
    n = 0;
  for (const cap of ["flat", "upright"])
    for (const t of rubble({ wide: 2.5, high: 0.36, size: 0.145, seed: 5, loop: true, cap, capHigh: 0.1 })) {
      const [u, v] = middle(t.ring),
        { pos, idx, look } = rock(
          {
            ring: shift(t.ring, -u, -v),
            front: 0.1,
            back: 0.1,
            worn: 1.6,
            loose: 1.7,
            bevel: 0,
            lean: 0.06,
            seed: t.luck,
          },
          ROCK,
          0,
        ),
        at = (i) => [0, 1, 2].map((k) => pos[i * 3 + k]),
        planes = [];
      for (let i = 0; i < idx.length; i += 3) {
        if (look[idx[i] * 3] > 0.5) continue;
        const [a, b, c] = [at(idx[i]), at(idx[i + 1]), at(idx[i + 2])],
          [e, f] = [b, c].map((q) => q.map((x, k) => x - a[k])),
          m = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]],
          l = Math.hypot(...m);
        if (l > 1e-9) planes.push([m.map((x) => x / l), m.reduce((s, x, k) => s + (x / l) * a[k], 0)]);
      }
      for (let i = 0; i < pos.length / 3; i++) {
        if (look[i * 3] < 1.5) continue;
        n++;
        const p = at(i);
        if (planes.some(([m, d]) => m[0] * p[0] + m[1] * p[1] + m[2] * p[2] - d > 1e-4)) out++;
      }
    }
  check("缝底的土不从石头里露出来", !out, `${out}/${n}`);
}
{
  /* 贴在房子外墙上的那种：只有正面，不往墙里伸 */
  let bad = 0;
  for (const t of rubble({ wide: 1.2, high: 0.9, size: 0.14, seed: 4 })) {
    const [u, v] = middle(t.ring);
    for (const detail of [0, 1, 2]) {
      const { pos, nor, idx } = rock(
        {
          ring: shift(t.ring, -u, -v),
          front: 0.05,
          back: 0,
          blind: true,
          worn: 1,
          loose: 1,
          bevel: 0,
          seed: t.luck,
        },
        rockInk("#c0b3a5"),
        detail,
      );
      if (!idx.length || pos.some((x, i) => i % 3 === 2 && (x < -1e-6 || x > 0.075))) bad++;
      if (nor.some((x, i) => i % 3 === 2 && x < -0.95)) bad++;
    }
  }
  check("贴在外墙上的石头只有正面，不往里伸", !bad, bad);
}
/* ---------- 墙 ---------- */
const kit = kitDefaults(),
  world = { height: () => 0, inside: () => true },
  stroke = (id, r, points, seed = 5) => ({ tool: "thing", r, a: 1, thing: { id, yaw: 0.4, seed }, points }),
  walk = (a, b, n = 40) => Array.from({ length: n + 1 }, (_, i) => a.map((v, k) => v + ((b[k] - v) * i) / n)),
  /** 每块石头从哪到哪（顺着 x） */
  spans = (p) =>
    p.laid.puts
      .filter((q) => p.pieces[q.piece].key.startsWith("stone-wall|"))
      .map((q) => {
        const { pos } = p.pieces[q.piece].make(2).solid,
          e = q.m.elements;
        let [a, b] = [9, -9];
        for (let i = 0; i < pos.length; i += 3) {
          const x = e[0] * pos[i] + e[4] * pos[i + 1] + e[8] * pos[i + 2] + e[12];
          a = Math.min(a, x);
          b = Math.max(b, x);
        }
        return [a, b];
      });
{
  let [poke, apart, n] = [0, 0, 0];
  for (let seed = 1; seed <= 12; seed++)
    for (const r of [0.16, 0.24]) {
      const [wall] = placeAll(
          [
            stroke("stone-wall", 0.2, walk([-1.6, 0], [1.6, 0]), seed),
            stroke("flagstones", r, walk([0, 1.4], [0, -1.4])),
          ],
          kit,
          world,
          "door" + seed + r,
          true,
        ),
        arch = wall.laid.puts.find((q) => wall.pieces[q.piece].key.startsWith("stone-arch|")),
        wide = JSON.parse(wall.pieces[arch.piece].key.split("|")[2]).wide / 2,
        s = spans(wall);
      n++;
      poke += s.filter(([a, b]) => a < wide - 0.004 && b > -wide + 0.004).length;
      /* 门柱外皮那里还有石头，才算顶住了 */
      for (const q of [-1, 1])
        if (!s.some(([a, b]) => a < q * (wide + 0.12) && b > q * (wide + 0.12))) apart++;
    }
  check("没有石头伸进门洞", !poke, `${poke} 块，${n} 道墙`);
  check("墙顶着门柱，没有空隙", !apart, apart);
}
{
  /* 接着往前画：离笔尖一米以外的石头一块都不动，名字也不变 */
  const a = ASSETS.find((q) => q.id === "stone-wall"),
    v = Object.fromEntries(a.knobs.map((k) => [k.key, k.at]));
  let moved = 0;
  for (let seed = 1; seed <= 20; seed++) {
    let was;
    for (let long = 1; long < 3; long += 0.05) {
      const l = a.lay(
          { points: walk([-1.5, 0], [-1.5 + long, 0.1 * long], 30), r: 0.2, yaw: 0, seed },
          v,
          world,
        ),
        now = new Map(l.puts.filter((q) => q.as).map((q) => [q.as, q]));
      if (now.size !== l.puts.filter((q) => q.as).length) moved++;
      if (was)
        for (const [k, q] of was)
          if (q.m.elements[12] < -1.5 + long - 1.05) {
            const w = now.get(k);
            if (!w || w.m.elements.some((e, i) => Math.abs(e - q.m.elements[i]) > 1e-3)) moved++;
          }
      was = now;
    }
  }
  check("接着画，后面的石头不动，名字不重样", !moved, moved);
}
console.log(`毛石墙：过了 ${passed} 项${failed.length ? `，没过：${failed.join("、")}` : ""}`);
if (failed.length) process.exitCode = 1;
