/**
 * 换料：不开浏览器。每座房子 × 每种墙 × 每种屋顶都造一遍（坏点、面数、一段造多久），门窗每种一遍；
 * 旋钮归哪格、什么时候用得着、有没有图；现成的几套写得对不对；存了再读不变；
 * 换的那一下：没变的不动，一帧一帧不跳，停下来就是新的那一件。
 */
import fs from "node:fs";
import { bundle } from "./node.mjs";
/* 过渡那几个文件一上来就问系统要不要减少动画、往网页上写曲线，这里没有网页，给个空的 */
globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} });
globalThis.document ??= { documentElement: { style: { setProperty() {} } } };
const { ASSETS, RAW, absorb, origin, encode, decode, Recoat, zoneAt, turfing, dome, lump, option } =
  await bundle(`
export { ASSETS } from "ROOT/src/assets";
import { FULL } from "ROOT/src/assets/parcels/all.generated";
export const RAW = Object.values(FULL).flat();
export { absorb, origin } from "ROOT/src/app/doc";
export { encode, decode } from "ROOT/src/engine/paint/strokes";
export { Recoat } from "ROOT/src/engine/things/recoat";
export { zoneAt, lump } from "ROOT/src/engine/kit/clay";
export { turfing } from "ROOT/src/assets/houses/turf";
export { dome } from "ROOT/src/assets/houses/roof";
export { option } from "ROOT/src/ui/art";
`);
const LOOKS = JSON.parse(fs.readFileSync(new URL("../src/assets/looks.json", import.meta.url), "utf8")),
  THUMBS = JSON.parse(fs.readFileSync(new URL("../src/assets/thumbs.json", import.meta.url), "utf8")),
  only = process.argv.slice(2),
  world = { height: (x, z) => 0.05 * Math.sin(x) + 0.03 * z, inside: () => true },
  line = [
    [-1, 0],
    [-0.3, 0.1],
    [0.4, 0],
    [1.1, -0.2],
  ],
  /** 近处最多多少面，连脚边的叶子。没写的是两万三；城堡、画出来的按它们本来的样子放宽 */
  MOST = {
    "long-house": 47500,
    castle: 31000,
    treehouse: 25500,
    "city-wall": 27000,
    chapel: 28500,
    arcade: 33500,
    "timbered-house": 27500,
    cottage: 24500,
    /* 铺茅草的那一种，长的一座 */ "covered-bridge": 25000,
  };
let passed = 0;
const failed = [],
  check = (name, ok, more = "") => {
    if (ok) passed++;
    else failed.push(name + "  " + more);
  },
  usual = (a) => Object.fromEntries(a.knobs.map((k) => [k.key, k.at])),
  houses = ASSETS.filter(
    (a) =>
      a.knobs.some((k) => k.t === "sel" && (k.looks === "wall" || k.looks === "roof")) &&
      (!only.length || only.includes(a.id)),
  );

/* ---------- 都造得出来 ---------- */
const build = (a, v, seed, levels, note) => {
  const laid = a.lay(
      { points: a.place === "line" ? line : [[0, 0]], r: a.span, yaw: 0.7, seed },
      { ...v },
      world,
    ),
    pieces = [...a.pieces(v), ...(laid.own ?? [])],
    seen = new Map(),
    tris = [0, 0, 0];
  for (const p of laid.puts) {
    if (!pieces[p.piece] || p.m.elements.some((e) => !Number.isFinite(e)))
      return check(note, false, "零件或位置坏了");
    if (!seen.has(p.piece)) {
      const n = [0, 0, 0];
      for (const d of levels) {
        const { solid, leafy } = pieces[p.piece].make(d);
        for (const l of [solid, leafy]) {
          const top = l.pos.length / 3;
          if ([l.pos, l.nor, l.ink].some((s) => s.some((e) => !Number.isFinite(e))))
            return check(note, false, `第 ${d} 级有坏点`);
          if (l.idx.some((i) => i >= top)) return check(note, false, `第 ${d} 级编号越界`);
          n[d] += l.idx.length / 3;
        }
      }
      seen.set(p.piece, n);
    }
    seen.get(p.piece).forEach((n, d) => (tris[d] += n));
  }
  check(note, true);
  return tris;
};
for (const a of houses) {
  const v = usual(a),
    of = (key) => a.knobs.find((k) => k.key === key)?.options.map(([o]) => o) ?? [undefined],
    top = [0, 0],
    worst = ["", ""];
  for (const [i, skin] of of("skin").entries())
    for (const [j, cover] of of("cover").entries()) {
      const pick = { ...v, ...(skin && { skin }), ...(cover && { cover }) },
        note = `${a.name} ${skin ?? ""} ${cover ?? ""}`,
        t = build(a, pick, 1 + ((i + j * 2) % 5), [0, 2], note);
      for (const [k, d] of t
        ? [
            [0, 0],
            [1, 2],
          ]
        : [])
        if (t[d] > top[k]) [top[k], worst[k]] = [t[d], note];
    }
  for (const key of ["door-kind", "pane", "surround", "box", "shutter"]) {
    const k = a.knobs.find((q) => q.key === key);
    for (const o of k?.t === "sel" ? k.options.map(([o]) => o) : k ? [true, false] : [])
      build(a, { ...v, [key]: o }, 3, [0, 1, 2], `${a.name} ${k.name} ${o}`);
  }
  for (const s of a.styles ?? []) build(a, { ...v, ...s.values }, 2, [0, 1, 2], `${a.name} ${s.name}`);
  const most = MOST[a.id] ?? 23500;
  check(`${a.name}：换哪种料都不超过 ${most} 面`, top[0] <= most, `${Math.round(top[0])}：${worst[0]}`);
  check(
    `${a.name}：远处都省下来了`,
    top[1] <= Math.max(3600, most * 0.16),
    `${Math.round(top[1])}：${worst[1]}`,
  );
}

/* ---------- 旋钮 ---------- */
for (const a of houses) {
  const keys = a.knobs.map((k) => k.key),
    twice = keys.filter((k, i) => keys.indexOf(k) !== i);
  check(`${a.name}：没有重名的键`, !twice.length, twice.join());
  const names = a.knobs.map((k) => k.name).filter((n, i, l) => l.indexOf(n) !== i);
  check(`${a.name}：没有重名的参数`, !names.length, names.join());
  check(
    `${a.name}：每个数都写了归哪格`,
    a.knobs.every((k) => k.zone),
    a.knobs
      .filter((k) => !k.zone)
      .map((k) => k.key)
      .join(),
  );
  for (const k of a.knobs) {
    for (const need of [k.needs ?? []].flat().flatMap((n) => (n.or ? [n, n.or] : [n]))) {
      const by = a.knobs.find((q) => q.key === need.key);
      check(
        `${a.name}：${k.name}写的前提是真的`,
        by?.t === "sel" && by.options.some(([o]) => need.is.includes(o)),
        JSON.stringify(need),
      );
    }
    if (k.t === "sel" && k.looks) {
      /* 墙和屋顶用实物图，门窗用画的小图 */
      const none = k.options.filter(([o]) => !LOOKS[`${k.looks}:${o}`] && !option(`kit.${a.id}:${k.key}`, o));
      check(`${a.name}：${k.name}都有图`, !none.length, none.join());
    }
  }
  for (const s of a.styles ?? [])
    for (const [key, x] of Object.entries(s.values)) {
      const k = a.knobs.find((q) => q.key === key);
      check(
        `${a.name}·${s.name}：${key} 写得对`,
        k &&
          typeof k.at === typeof x &&
          (k.t !== "sel" || k.options.some(([o]) => o === x)) &&
          (k.t !== "num" || (x >= k.min && x <= k.max)),
        String(x),
      );
    }
  if (a.styles) {
    const bare = a.styles.filter((s) => !THUMBS[`${a.id}@${s.name}`]).map((s) => s.name);
    check(`${a.name}：每套现成的都拍了小图`, !bare.length, bare.join("、"));
    const all = a.styles.map((s) => JSON.stringify(s.values));
    check(
      `${a.name}：现成的几套各不一样`,
      new Set(all).size === all.length && a.styles.every((s) => [...s.name].length <= 4),
    );
  }
}
check(
  "主要的房子都有三到五套",
  houses.filter((a) => (a.styles?.length ?? 0) >= 3 && a.styles.length <= 5).length >= houses.length - 1,
);

/* ---------- 弯墙上的石头，磨完一块不少 ---------- */
if (!only.length)
  for (const [id, skin] of [
    ["city-wall", "rubble"],
    ["city-wall", "block"],
    ["tower", "rubble"],
    ["castle", "rubble"],
  ]) {
    const a = ASSETS.find((q) => q.id === id),
      v = { ...Object.fromEntries(a.knobs.map((k) => [k.key, k.at])), skin },
      bent = Array.from({ length: 18 }, (_, i) => [i * 0.14 - 1.2, 0.22 * Math.cos(i * 0.2)]),
      site = { points: a.place === "line" ? bent : [[0, 0]], r: a.span, yaw: 0, seed: 6 },
      /* 每块石头的外框多大，一块一个数：磨过的和没磨的一块块比 */
      sizes = (of) => {
        const l = of.lay(site, v, world),
          all = [...of.pieces(v), ...(l.own ?? [])];
        return [...new Set(l.puts.map((q) => q.piece))].flatMap((p) => {
          const { solid } = all[p].make(0);
          return solid.cuts.flatMap((from, k) => {
            const to = solid.cuts[k + 1] ?? solid.pos.length / 3;
            if (to === from || solid.look[from * 3] > 0.24) return [];
            return Math.hypot(
              ...[0, 1, 2].map((c) => {
                const l = Array.from({ length: to - from }, (_, i) => solid.pos[(from + i) * 3 + c]);
                return Math.max(...l) - Math.min(...l);
              }),
            );
          });
        });
      },
      [now, was] = [a, RAW.find((q) => q.id === id)].map(sizes),
      whole = (l) => l.reduce((s, x) => s + x, 0);
    check(
      `${a.name} ${skin}：磨完石头一块不少`,
      now.length >= was.length && whole(now) > whole(was) * 0.96,
      `${now.length} 块 ${was.length} 块，加起来 ${whole(now).toFixed(1)} ${whole(was).toFixed(1)}`,
    );
  }

/* ---------- 点到哪是哪 ---------- */
if (!only.length) {
  const a = ASSETS.find((q) => q.id === "cottage");
  for (const [skin, cover] of [
    ["plaster", "tile"],
    ["brick", "straw"],
    ["log", "turf"],
  ]) {
    const g = a.pieces({ ...usual(a), skin, cover })[1].make(2),
      shapes = [g.solid, g.leafy].filter((l) => !l.empty).map((l) => l.geometry()),
      /** 从 from 朝 way 看过去，头一个碰到的是哪个部位 */
      at = (from, way) => {
        let near = Infinity,
          zone;
        for (const geo of shapes) {
          const p = geo.attributes.position.array,
            ix = geo.index.array;
          for (let i = 0; i < ix.length; i += 3) {
            const [a, b, c] = [0, 1, 2].map((k) => [0, 1, 2].map((m) => p[ix[i + k] * 3 + m])),
              sub = (u, v) => u.map((x, m) => x - v[m]),
              dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2],
              cross = (u, v) => [
                u[1] * v[2] - u[2] * v[1],
                u[2] * v[0] - u[0] * v[2],
                u[0] * v[1] - u[1] * v[0],
              ],
              [e, f] = [sub(b, a), sub(c, a)],
              h = cross(way, f),
              k = dot(e, h);
            if (Math.abs(k) < 1e-12) continue;
            const s = sub(from, a),
              u = dot(s, h) / k,
              q = cross(s, e),
              v = dot(way, q) / k,
              t = dot(f, q) / k;
            if (u >= 0 && v >= 0 && u + v <= 1 && t > 1e-6 && t < near)
              [near, zone] = [t, zoneAt(geo, ix[i])];
          }
        }
        return zone;
      };
    check(`${skin}：点门是门窗`, at([0.03, 0.3, 4], [0, 0, -1]) === "open", at([0.03, 0.3, 4], [0, 0, -1]));
    check(`${skin}：点侧墙是墙`, at([4, 0.45, 0.02], [-1, 0, 0]) === "wall", at([4, 0.45, 0.02], [-1, 0, 0]));
    check(
      `${cover}：点屋面是屋顶`,
      at([0.3, 4, 0.02], [0, -1, 0]) === "roof",
      at([0.3, 4, 0.02], [0, -1, 0]),
    );
  }
}

/* ---------- 草皮首尾接得上 ---------- */
{
  let off = 0;
  for (const square of [2, 3.4, 9])
    for (const wide of [0.3, 0.7, 1.2])
      for (let seed = 0; seed < 4; seed++) {
        const skin = dome({ eave: 0.7, wide, deep: wide * 0.85, square, rise: wide, round: 0.4, droop: 0.1 }),
          l = lump();
        for (const _ of turfing(l, {
          skin,
          thick: 0.11,
          tall: 0,
          bloom: 0,
          colour: "#86bb56",
          seed,
          detail: 0,
        }));
        const { pos } = l.leafy,
          gap = (i) => Math.hypot(pos[i * 3] - pos[0], pos[i * 3 + 1] - pos[1], pos[i * 3 + 2] - pos[2]);
        let row = 9;
        while (gap(row - 1) > 0.02) row++;
        for (let j = 0; j * row < pos.length / 3; j++)
          for (let c = 0; c < 3; c++)
            off = Math.max(off, Math.abs(pos[j * row * 3 + c] - pos[(j * row + row - 1) * 3 + c]));
      }
  check("圆顶上的草皮首尾没有缝", off < 1e-6, off);
}

/* ---------- 存了再读 ---------- */
if (!only.length) {
  const mine = structuredClone(origin);
  mine.paint.strokes = "@bench~20~3~42 0,0;@round-tree~10~5~70 -90,-30";
  mine.kit["cottage:skin"] = "没有这种料";
  const back = absorb(JSON.parse(JSON.stringify(mine)));
  check("存了再读，摆着的一件没变", back.paint.strokes === mine.paint.strokes, back.paint.strokes);
  check("不认识的料，读成默认的", back.kit["cottage:skin"] === "plaster");
}

/* ---------- 换的那一下 ---------- */
if (!only.length) {
  const shapeOf = (id, change, d = 0) => {
      const a = ASSETS.find((q) => q.id === id),
        l = a.pieces({ ...usual(a), ...change })[1].make(d);
      return {
        solid: l.solid.empty ? undefined : l.solid.geometry(),
        leafy: l.leafy.empty ? undefined : l.leafy.geometry(),
        spins: false,
      };
    },
    /** 所有面加起来多大，和每一帧比 */
    area = (g) => {
      const p = g.attributes.position.array,
        ix = g.index.array;
      let s = 0;
      for (let i = 0; i < ix.length; i += 3) {
        const [a, b, c] = [ix[i] * 3, ix[i + 1] * 3, ix[i + 2] * 3],
          u = [0, 1, 2].map((k) => p[b + k] - p[a + k]),
          v = [0, 1, 2].map((k) => p[c + k] - p[a + k]);
        s += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2;
      }
      return s;
    },
    /** 位置一样的面，颜色、笔触最多差多少 */
    tinted = (a, b) => {
      const at = (g, i) =>
          [0, 1, 2]
            .map((k) =>
              [
                ...g.attributes.position.array.subarray(
                  g.index.array[i + k] * 3,
                  g.index.array[i + k] * 3 + 3,
                ),
              ].join(),
            )
            .join(),
        skin = (g, i) =>
          ["color", "aLook"].flatMap((n) =>
            [0, 1, 2].flatMap((k) => [
              ...g.attributes[n].array.subarray(g.index.array[i + k] * 3, g.index.array[i + k] * 3 + 3),
            ]),
          ),
        had = new Map();
      for (let i = 0; i < a.index.count; i += 3)
        had.set(at(a, i), [...(had.get(at(a, i)) ?? []), skin(a, i)]);
      let most = 0;
      for (let i = 0; i < b.index.count; i += 3) {
        const now = skin(b, i),
          was = had.get(at(b, i));
        if (was)
          most = Math.max(
            most,
            Math.min(...was.map((l) => Math.max(...l.map((v, j) => Math.abs(v - now[j]))))),
          );
      }
      return most;
    },
    play = (name, id, from, to) => {
      const [a, b] = [shapeOf(id, from), shapeOf(id, to)],
        t0 = 1000,
        r = Recoat.begin(a, b, t0);
      check(`${name}：一块块地换`, !!r);
      if (!r) return;
      const start = area(r.shape.solid),
        end = area(b.solid);
      check(
        `${name}：第一帧还是旧的样子`,
        Math.abs(start - area(a.solid)) < area(a.solid) * 0.01,
        `${start} ${area(a.solid)}`,
      );
      const off = tinted(a.solid, r.shape.solid);
      check(`${name}：第一帧颜色也没动`, off < 1e-4, off);
      check(`${name}：一秒半之内换完`, r.until - t0 < 1500, r.until - t0);
      let last = start,
        jump = 0,
        ms = [];
      for (let t = t0; t <= r.until + 17; t += 16.7) {
        const was = performance.now();
        r.step(t);
        ms.push(performance.now() - was);
        const now = area(r.shape.solid);
        jump = Math.max(jump, Math.abs(now - last) / Math.max(start, end));
        last = now;
      }
      check(`${name}：没有一帧突然跳`, jump < 0.14, jump.toFixed(3));
      check(`${name}：停下来就是新的那一件`, Math.abs(last - end) < end * 0.002, `${last} ${end}`);
      /* 最高的那一成不算：多半是别人在抢电脑 */
      const slow = ms.sort((x, y) => x - y)[Math.floor(ms.length * 0.9)];
      check(`${name}：每帧推一步不费`, slow < 4, slow.toFixed(1));
      return r;
    };
  play("灰泥换砖", "cottage", {}, { skin: "brick" });
  play("砖换圆木", "cottage", { skin: "brick" }, { skin: "log" });
  play("瓦换茅草", "cottage", {}, { cover: "straw" });
  play("瓦换草皮", "cottage", {}, { cover: "turf" });
  play("草皮换石片", "hut", { cover: "turf" }, { cover: "slate" });
  play("拱门换圆门", "cottage", {}, { "door-kind": "round" });
  play("塔换横板", "tower", {}, { skin: "lap" });
  /* 换到一半又改主意 */
  const half = Recoat.begin(shapeOf("cottage", {}), shapeOf("cottage", { skin: "brick" }), 0);
  half.step(400);
  const mid = area(half.shape.solid),
    back = Recoat.begin(half, shapeOf("cottage", { skin: "lap" }), 400);
  check(
    "换到一半又换：接着眼前的样子",
    back && Math.abs(area(back.shape.solid) - mid) < mid * 0.02,
    back && area(back.shape.solid) - mid,
  );
  for (let t = 400; t < 2200; t += 16.7) back.step(t);
  check(
    "换到一半又换：停下来是最后那一种",
    Math.abs(area(back.shape.solid) - area(shapeOf("cottage", { skin: "lap" }).solid)) < 0.05,
  );
  check(
    "加宽加高，不一块块地换",
    !Recoat.begin(shapeOf("cottage", {}), shapeOf("cottage", { wide: 2, tall: 1 }), 0),
  );
}
for (const f of failed) console.log("没过  ", f);
console.log(`换料：过了 ${passed} 项${failed.length ? `，${failed.length} 项没过` : ""}`);
if (failed.length) process.exitCode = 1;
