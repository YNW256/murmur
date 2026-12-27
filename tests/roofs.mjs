/**
 * 换料、按“随机”的那一下：一帧一帧看房子有没有秃。不开浏览器，把 Things 真的跑起来，从上面（屋顶）、
 * 前面和侧面（墙）看过去量深浅：比换之前、换好以后都矮了一截的地方，就是露出了底下的光板。
 * 只查几座：node tests/roofs.mjs cottage hut；TRACE=1 把每一次都打出来
 */
import { ASSETS, placed, theatre, view } from "./raster.mjs";

const only = process.argv.slice(2),
  trace = !!process.env.TRACE,
  /** 盖着的至少几成 */ LEAST = 0.8,
  LINE = [
    [-1.6, 0],
    [-0.5, 0.2],
    [0.5, 0.1],
    [1.6, -0.2],
  ];
let passed = 0;
const failed = [],
  check = (name, ok, more = "") => {
    if (ok) passed++;
    else failed.push(`${name}  ${more}`);
    if (trace) console.log(ok ? "  过  " : "没过  ", name, more);
  };
/** 看哪一面：横、竖、朝着眼睛；deep 是陷下去多少算露底，米。瓦比光板高三四厘米，砖只高两厘米 */
const FACES = {
  屋顶: ({ min, max }) => ({
    across: (q) => q[0],
    up: (q) => -q[2],
    out: (q) => q[1],
    box: [min.x, max.x, -max.z, -min.z],
    deep: 0.014,
    /* 只看屋顶那么高的 */ from: min.y + (max.y - min.y) * 0.42,
  }),
  正面: ({ min, max }) => ({
    across: (q) => q[0],
    up: (q) => q[1],
    out: (q) => q[2],
    box: [min.x, max.x, 0.02, max.y],
    deep: 0.008,
    from: min.z + (max.z - min.z) * 0.6,
  }),
  侧面: ({ min, max }) => ({
    across: (q) => -q[2],
    up: (q) => q[1],
    out: (q) => q[0],
    box: [-max.z, -min.z, 0.02, max.y],
    deep: 0.008,
    from: min.x + (max.x - min.x) * 0.6,
  }),
};
const swap = (a, faces, from, to, seeds, name) => {
  const { things, step, rest } = theatre(),
    line = a.place === "line" ? LINE : undefined,
    [A, B] = [placed(a, from, seeds[0], undefined, line), placed(a, to, seeds[1], undefined, line)],
    look = (o) => view(things.group, { ...o, wide: 84 });
  things.set([A], true);
  rest();
  const sides = faces.map((f) => FACES[f](things.boxOf(A.id))),
    was = sides.map(look),
    films = sides.map(() => []);
  things.set([B]);
  for (let i = 0; i < 150 && things.busy; i++) {
    step();
    if (i % 2 === 0) sides.forEach((o, k) => films[k].push(look(o)));
  }
  check(`${name}：停得下来`, !things.busy);
  rest();
  sides.forEach((o, k) => {
    const end = look(o),
      floor = was[k].map((v, i) => Math.min(v, end[i])),
      here = [...floor.keys()].filter((i) => floor[i] > o.from),
      over = films[k].map((f) => here.filter((i) => f[i] > floor[i] - o.deep).length / here.length),
      least = Math.min(...over);
    check(
      `${name}：${faces[k]}一直盖着`,
      least >= LEAST,
      `第 ${over.indexOf(least) * 2} 帧只剩 ${(least * 100).toFixed(0)}%`,
    );
  });
};
const optionsOf = (a, key) =>
    a.knobs.find((k) => k.key === key && k.t === "sel")?.options.map(([o]) => o) ?? [],
  pairs = (l) => l.flatMap((x) => l.filter((y) => y !== x).map((y) => [x, y])),
  houses = ASSETS.filter(
    (a) =>
      a.knobs.some((k) => k.t === "sel" && (k.looks === "roof" || k.looks === "wall")) &&
      (!only.length || only.includes(a.id)),
  );
for (const a of houses) {
  const covers = optionsOf(a, "cover"),
    skins = optionsOf(a, "skin"),
    name = (key, o) => a.knobs.find((k) => k.key === key).options.find((q) => q[0] === o)[1],
    /* 灰泥小屋把三十种都换一遍，别的房子挑几种：瓦换草、草换瓦、瓦换瓦、草换草 */
    all = a.id === "cottage" || only.length > 0,
    some = [
      ["tile", "straw"],
      ["straw", "pan"],
      ["shake", "turf"],
      ["turf", "tile"],
      ["slate", "shake"],
      ["straw", "turf"],
    ];
  for (const [x, y] of all ? pairs(covers) : some)
    if (covers.includes(x) && covers.includes(y))
      swap(
        a,
        ["屋顶"],
        { cover: x },
        { cover: y },
        [5, 5],
        `${a.name} ${name("cover", x)}换${name("cover", y)}`,
      );
  for (const x of all ? covers : covers.filter((c) => c === "tile" || c === "turf"))
    swap(a, ["屋顶", "正面"], { cover: x }, { cover: x }, [5, 6], `${a.name} ${name("cover", x)}随机`);
  for (const [i, [x, y]] of pairs(skins).entries())
    if (all || i % 7 === 3)
      swap(
        a,
        ["正面", "侧面"],
        { skin: x },
        { skin: y },
        [5, 5],
        `${a.name} ${name("skin", x)}换${name("skin", y)}`,
      );
  for (const key of ["door-kind", "pane", "surround", "shutter"]) {
    const [x, , y] = optionsOf(a, key);
    if (y && (all || key === "pane"))
      swap(
        a,
        ["正面", "侧面"],
        { [key]: x },
        { [key]: y },
        [5, 5],
        `${a.name} ${name(key, x)}换${name(key, y)}`,
      );
  }
}
for (const f of failed) console.log("没过  ", f);
console.log(`换料不秃：过了 ${passed} 项${failed.length ? `，${failed.length} 项没过` : ""}`);
if (failed.length) process.exitCode = 1;
