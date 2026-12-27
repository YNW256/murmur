/** 每样摆件的网格：不开浏览器，直接造出来查。有没有坏点、面数、每个数拉到两头会不会坏、同样的输入是不是同样的结果 */
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { bundle } from "./node.mjs";
/* 全查一遍要一分多钟，就分成几份同时跑：SHARD=第几份/几份。点名查几样的不用分 */
const HANDS = 4;
if (process.argv.length < 3 && !process.env.SHARD) {
  const parts = await Promise.all(
      Array.from(
        { length: HANDS },
        (_, i) =>
          new Promise((done) => {
            let out = "";
            const p = spawn(process.execPath, [fileURLToPath(import.meta.url)], {
              env: { ...process.env, SHARD: `${i}/${HANDS}` },
              stdio: ["ignore", "pipe", "inherit"],
            });
            p.stdout.on("data", (d) => (out += d));
            p.on("close", (code) => done({ out, code }));
          }),
      ),
    ),
    lines = parts.flatMap((p) => p.out.trim().split("\n")),
    sum = (r) => lines.reduce((n, l) => n + +(l.match(r)?.[1] ?? 0), 0),
    bad = sum(/，(\d+) 处没过/),
    /* 有一份中途倒下，也算没过 */ died = parts.filter((p) => !p.out.includes("摆件网格：")).length;
  for (const l of lines) if (!l.startsWith("摆件网格：")) console.log(l);
  if (died) console.log(`没过   有 ${died} 份没跑完`);
  console.log(
    `摆件网格：查了 ${sum(/查了 (\d+) 种/)} 种情况${bad + died ? `，${bad + died} 处没过` : "，都好"}`,
  );
  process.exit(bad || died || parts.some((p) => p.code) ? 1 : 0);
}
const { ASSETS } = await bundle(`export { ASSETS } from "ROOT/src/assets";`);

const [part, parts] = (process.env.SHARD ?? "0/1").split("/").map(Number),
  only = process.argv.slice(2),
  world = { height: (x, z) => 0.05 * Math.sin(x) + 0.03 * z, inside: () => true },
  LIMIT = {
    tree: 9500,
    shrub: 9500,
    build: 26000,
    fence: 26000,
    path: 40000,
    water: 30000,
    stone: 5000,
    prop: 9000,
    vine: 9500,
    plant: 6000,
    lamp: 6000,
  },
  /** 个头是同类两三倍的 */ BIG = { "rock-arch": 6500, "stone-ring": 9000, "rock-terrace": 5200 },
  lines = {
    直: [
      [-1, 0],
      [-0.3, 0.1],
      [0.4, 0],
      [1.1, -0.2],
    ],
    急弯: [
      [-0.8, 0.4],
      [0, -0.4],
      [0.1, 0.5],
      [0.9, 0.4],
    ],
    一点: [[0, 0]],
    自己交叉: [
      [-0.8, -0.5],
      [0.8, 0.5],
      [0.8, -0.5],
      [-0.8, 0.5],
    ],
    绕回来: [
      [-0.7, -0.5],
      [0.7, -0.5],
      [0.7, 0.5],
      [-0.7, 0.5],
      [-0.7, -0.5],
    ],
  };
let passed = 0;
const failed = [];
const fail = (a, why) => failed.push(`${a.name}：${why}`);
/** 一套数下，造出来看看 */
const look = (a, v, points, seed, note) => {
  const site = { points, r: a.span, yaw: 0.7, seed },
    laid = a.lay(structuredClone(site), { ...v }, world),
    again = a.lay(structuredClone(site), { ...v }, world),
    sum = (l) =>
      JSON.stringify([l.puts.map((p) => [p.piece, p.m.elements.map((e) => +e.toFixed(5))]), l.feet]);
  if (sum(laid) !== sum(again)) fail(a, `${note}：同样的输入，两次摆得不一样`);
  const pieces = [...a.pieces(v), ...(laid.own ?? [])];
  if (!laid.puts.length && !laid.pools?.length) fail(a, `${note}：什么都没摆出来`);
  for (const p of laid.puts) {
    if (!pieces[p.piece]) return fail(a, `${note}：用了没有的零件 ${p.piece}`);
    if (p.m.elements.some((e) => !Number.isFinite(e))) return fail(a, `${note}：位置里有坏数`);
  }
  for (const f of laid.feet)
    if (![f.x, f.z, f.rx, f.rz].every(Number.isFinite) || f.rx <= 0 || f.rz <= 0)
      fail(a, `${note}：脚下的椭圆有坏数`);
  const tris = [0, 0, 0];
  for (const detail of [0, 1, 2]) {
    const seen = new Map();
    for (const p of laid.puts) {
      let n = seen.get(p.piece);
      if (n === undefined) {
        const { solid, leafy } = pieces[p.piece].make(detail);
        for (const l of [solid, leafy]) {
          const top = l.pos.length / 3;
          if (
            l.pos.some((e) => !Number.isFinite(e)) ||
            l.nor.some((e) => !Number.isFinite(e)) ||
            l.ink.some((e) => !Number.isFinite(e))
          )
            return fail(a, `${note}：第 ${detail} 级网格里有坏数`);
          if (l.idx.some((e) => e >= top || e < 0)) return fail(a, `${note}：第 ${detail} 级网格的编号越界`);
        }
        n = (solid.idx.length + leafy.idx.length) / 3;
        seen.set(p.piece, n);
      }
      tris[detail] += n;
    }
  }
  /* 嵌在地里的和地差不多平，画在路面上的没有厚度：石子一颗颗鼓起来，比路还抢眼 */
  if (note === "默认")
    for (const p of laid.puts) {
      const piece = pieces[p.piece];
      if (!piece.flat && !piece.paint) continue;
      const { pos } = piece.make(0).solid,
        e = p.m.elements;
      let high = 0;
      /* 颜料照着地面的高低铺，一张有一两米见方，高低要跟它自己脚下的地比 */
      for (let i = 0; i < pos.length; i += 3) {
        const [x, y, z] = [0, 1, 2].map(
          (k) => e[k] * pos[i] + e[k + 4] * pos[i + 1] + e[k + 8] * pos[i + 2] + e[k + 12],
        );
        high = Math.max(high, piece.paint ? y - world.height(x, z) + world.height(e[12], e[14]) : y);
      }
      /* 颜料的深度算抬高了五毫米，比它还矮的会被盖住，见 material/road-paint.ts */
      if (!piece.paint && high < 0.006)
        fail(
          a,
          `${note}：${piece.key.split("|")[0]} 只露出 ${(high * 1000).toFixed(1)} 毫米，会被路面的颜料盖住`,
        );
      if (high > (piece.paint ? 0.03 : 0.065)) {
        fail(a, `${note}：${piece.key.split("|")[0]} 高出地面 ${(high * 100).toFixed(1)} 厘米`);
        break;
      }
    }
  passed++;
  return tris;
};
for (const [nth, a] of ASSETS.entries()) {
  if (nth % parts !== part) continue;
  /* 石面、小草、软硬这几组是后来统一加上去的，别和它自己的参数撞名 */
  const keys = a.knobs.map((k) => k.key),
    twice = keys.filter((k, i) => keys.indexOf(k) !== i);
  if (twice.length) fail(a, `有两个参数都叫 ${twice.join("、")}`);
  if (only.length && !only.includes(a.id)) continue;
  const v = Object.fromEntries(a.knobs.map((k) => [k.key, k.at])),
    base = a.place === "line" ? lines.直 : [[0, 0]];
  let most = [0, 0, 0];
  for (const seed of [1, 2, 3, 77]) {
    const t = look(a, v, base, seed, "默认");
    if (t) most = most.map((m, i) => Math.max(m, t[i]));
  }
  if (a.place === "line") for (const [name, pts] of Object.entries(lines)) look(a, v, pts, 5, name);
  for (const k of a.knobs) {
    const ends =
      k.t === "num"
        ? [k.min, k.max]
        : k.t === "tog"
          ? [true, false]
          : k.t === "sel"
            ? k.options.map((o) => o[0])
            : [];
    for (const e of ends) {
      look(a, { ...v, [k.key]: e }, base, 3, `${k.name}=${e}`);
      /* 画成一圈会铺满的，铺满时也要拉一遍 */
      if (a.fills) look(a, { ...v, [k.key]: e }, lines.绕回来, 3, `铺满，${k.name}=${e}`);
    }
  }
  /* 长屋按长度算：测试的那条线 2.1 米，每米一万五 */
  if (most[0] > (a.id === "long-house" ? 31500 : (BIG[a.id] ?? LIMIT[a.group] ?? 9500)))
    fail(a, `近处 ${Math.round(most[0])} 个面，太多`);
  /* 近处本来就省的（几块石头），远处剩一千来个面也够了 */
  /* 矮石墙脚边的叶子归草场以后，三级都少了，近处少得最多，比例就高一点 */
  if (most[2] > Math.max(1300, most[0] * (a.id === "stone-wall" ? 0.56 : 0.52)) && most[0] > 400)
    fail(a, `远处那一级没省下来：${Math.round(most[2])} 对 ${Math.round(most[0])}`);
  console.log(
    `${a.id.padEnd(18)} ${a.name.padEnd(8)} 近 ${Math.round(most[0])}  中 ${Math.round(most[1])}  远 ${Math.round(most[2])} 面`,
  );
}
for (const f of failed) console.log("没过  ", f);
console.log(`摆件网格：查了 ${passed} 种情况${failed.length ? `，${failed.length} 处没过` : "，都好"}`);
if (failed.length) process.exitCode = 1;
