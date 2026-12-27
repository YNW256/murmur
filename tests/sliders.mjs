/**
 * 滑块拉了要有反应：每座房子、每种墙料和屋顶料下，卡上露着的每一根从头拉到尾，网格都得跟着变，
 * 中间也不许有一大截拉不动。不开浏览器，直接造网格来比。只查几座：node tests/sliders.mjs cottage hut
 */
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

/* 全查一遍要两三分钟，分成几份同时跑 */
const HANDS = 4,
  only = process.argv.slice(2);
if (!process.env.SHARD) {
  const parts = await Promise.all(
      Array.from(
        { length: only.length === 1 ? 1 : HANDS },
        (_, i, all) =>
          new Promise((done) => {
            let out = "";
            const p = spawn(process.execPath, [fileURLToPath(import.meta.url), ...only], {
              env: { ...process.env, SHARD: `${i}/${only.length === 1 ? 1 : HANDS}` },
              stdio: ["ignore", "pipe", "inherit"],
            });
            p.stdout.on("data", (d) => (out += d));
            p.on("close", (code) => done({ out, code }));
          }),
      ),
    ),
    lines = parts.flatMap((p) => p.out.trim().split("\n")),
    bad = lines.filter((l) => l.startsWith("没过")),
    many = lines.reduce((n, l) => n + +(l.match(/^查了 (\d+)/)?.[1] ?? 0), 0),
    died = parts.filter((p) => !p.out.includes("查了 ")).length;
  for (const l of bad) console.log(l);
  if (died) console.log(`没过   有 ${died} 份没跑完`);
  console.log(
    `滑块都有反应：拉了 ${many} 根${bad.length + died ? `，${bad.length + died} 处没过` : "，都有"}`,
  );
  process.exit(bad.length || died ? 1 : 0);
}
const { ASSETS, T, met, needsOf, usual, view } = await import("./raster.mjs"),
  [part, parts] = process.env.SHARD.split("/").map(Number),
  /** 从头到尾看几处。连着多少处不动就算拉不动：整数的（几扇窗）装满了就是满了，只看头尾 */ STOPS = 11,
  STUCK = 4,
  LINE = [
    [-1.6, 0],
    [-0.5, 0.2],
    [0.5, 0.1],
    [1.6, -0.2],
  ],
  world = { height: () => 0, inside: () => true, edge: () => 5 },
  /* 城墙画长一点：三米多的墙放不下第二座塔，“隔多远一座塔”拉到后半截就没得变 */
  long = (a) => (a.id === "city-wall" ? LINE.map(([x, z]) => [x * 2, z]) : LINE),
  site = (a, seed) => ({ points: a.place === "line" ? long(a) : [[0, 0]], r: a.span, yaw: 0, seed }),
  mix = (h, l) => {
    for (let i = 0; i < l.length; i++) {
      h = Math.imul(h ^ Math.round(l[i] * 2e4), 0x9e3779b1);
      h ^= h >>> 15;
    }
    return h;
  };
let pulled = 0;
const fail = (a, why) => console.log(`没过   ${a.name}：${why}`);

const tiles = new Map();
/** 看得见的都揉成一个数：网格、摆在哪、颜色深浅、灯、转多快、脚边的小草、软硬 */
const printOf = (a, v, seed) => {
  const laid = a.lay(site(a, seed), { ...v }, world),
    pieces = [...a.pieces(v), ...(laid.own ?? [])],
    seen = new Map(),
    mesh = (i) => {
      const p = pieces[i];
      let h = seen.get(i) ?? tiles.get(p.key);
      if (h === undefined) {
        const { solid, leafy } = p.make(1);
        /* 玻璃多透、反光多少、屋里摆多少，都写在 look 里 */
        h = [solid.pos, solid.ink, solid.look, leafy.pos, leafy.ink, [p.spin ?? 0]].reduce(mix, 7);
        /* 一种瓦到处用，记下来不用重造 */
        if (p.key.startsWith("tile|")) tiles.set(p.key, h);
      }
      seen.set(i, h);
      return h;
    };
  let h = 1;
  for (const p of laid.puts)
    h = mix(h, [mesh(p.piece) % 1e5, ...p.m.elements, ...[p.tint ?? 1].flat(), ...(p.skin ?? [])]);
  return h + JSON.stringify([laid.lamps, laid.fringe, laid.feel]);
};
/** 现在露在卡上的滑块 */
const shown = (a, v, seed) =>
  a.knobs.filter((k) => k.t === "num" && needsOf(a, k, seed).every((n) => met(n, (key) => v[key])));
const pull = (a, v, seed, k, note, whole) => {
  const n = Math.round((k.max - k.min) / k.step),
    stops = whole ? Math.min(n + 1, STOPS) : 3,
    at = Array.from({ length: stops }, (_, i) => k.min + Math.round((n * i) / (stops - 1)) * k.step),
    prints = at.map((x) => printOf(a, { ...v, [k.key]: +x.toFixed(6) }, seed));
  pulled++;
  if (new Set(prints).size < 2) return fail(a, `${note}：“${k.name}”从头拉到尾什么都没变`);
  if (!whole || k.step >= 1) return;
  let still = 0;
  for (let i = 1; i < stops; i++) {
    still = prints[i] === prints[i - 1] ? still + 1 : 0;
    if (still >= STUCK) {
      const from = at[i - still].toFixed(2);
      return fail(a, `${note}：“${k.name}”从 ${from} 拉到 ${at[i].toFixed(2)} 都不动`);
    }
  }
};

/* ---------- 石墙脚拉到头，窗还露着 ---------- */
/* 5 是灯罩那种发亮的料，6.5 以上是玻璃，见 engine/kit/glazing.ts */
const lit = (x) => x === 5 || x > 6.5,
  /** 从四面看过去，每一面的窗露出来几成：别的都不挡的时候有多大，挡着的时候还剩多少 */ glass = (
    a,
    v,
    seed,
  ) => {
    const p = a.lay(site(a, seed), { ...v }, world).puts[0],
      { solid } = a.pieces(v)[p.piece].make(1),
      m = new T.InstancedMesh(solid.geometry(), undefined, 1),
      g = new T.Group();
    m.setMatrixAt(0, p.m);
    g.add(m);
    return [0, 1, 2, 3].map((k) => {
      const c = Math.round(Math.cos((k * Math.PI) / 2)),
        s = Math.round(Math.sin((k * Math.PI) / 2)),
        [pane, all] = [lit, undefined].map((only) => {
          const what = [],
            far = view(g, {
              across: (q) => q[0] * c - q[2] * s,
              up: (q) => q[1],
              out: (q) => q[0] * s + q[2] * c,
              box: [-1.4, 1.4, 0, 2.6],
              wide: 260,
              what,
              only,
            });
          return { what, far };
        });
      /* 朝着这一面的玻璃，对面墙上的不算；自己的窗格不算挡着，压在上面的石头、屋檐才算 */
      let n = 0,
        hid = 0;
      pane.far.forEach((z, i) => {
        if (z < 0) return;
        n++;
        const w = all.what[i];
        if (!lit(w) && (w < 0.5 || all.far[i] > z + 0.035)) hid++;
      });
      /* 侧着只看得见一条边的不算 */
      return n > 25 ? 1 - hid / n : 1;
    });
  };
const windows = (a, v, seed, note) => {
  const k = a.knobs.find((q) => q.key === "plinth");
  if (
    !k ||
    a.place === "line" ||
    !a.knobs.some((q) => q.key === "pane") ||
    !needsOf(a, k, seed).every((n) => met(n, (key) => v[key]))
  )
    return;
  const low = glass(a, { ...v, plinth: k.min }, seed),
    high = glass(a, { ...v, plinth: k.max }, seed);
  low.forEach((n, i) => {
    pulled++;
    if (high[i] < n * 0.8)
      fail(a, `${note}：石墙脚拉到头，${"前右后左"[i]}面的窗只露出 ${Math.round(high[i] * 100)}%`);
  });
};

for (const [nth, a] of ASSETS.filter((a) =>
  only.length ? only.includes(a.id) : a.group === "build",
).entries()) {
  if (nth % parts !== part) continue;
  const v = usual(a);
  for (const k of shown(a, v, 5)) pull(a, v, 5, k, "平常的样子", true);
  for (const seed of [1, 2, 3, 4]) {
    for (const k of shown(a, v, seed)) pull(a, v, seed, k, `第 ${seed} 种长相`);
    windows(a, v, seed, `第 ${seed} 种长相`);
  }
  for (const s of a.knobs) {
    if (s.t !== "sel" || s.key === "herbLook") continue;
    const mine = (k) =>
      s.key === "skin" ? k.zone === "wall" : s.key === "cover" ? k.zone === "roof" : false;
    for (const [o, name] of s.options) {
      if (o === s.at) continue;
      const w = { ...v, [s.key]: o };
      if (!needsOf(a, s, 5).every((n) => met(n, (key) => v[key]))) continue;
      for (const k of shown(a, w, 5))
        if (mine(k)) pull(a, w, 5, k, `${s.name}换成${name}`, true);
        else if (!s.looks || k.zone === "open") pull(a, w, 5, k, `${s.name}换成${name}`);
      if (s.key === "skin" || s.key === "pane") windows(a, w, 5, `${s.name}换成${name}`);
      /* 房子最矮的时候最容易埋掉 */
      const tall = a.knobs.find((k) => k.key === "tall");
      if (s.key === "skin" && tall) windows(a, { ...w, tall: tall.min }, 5, `${s.name}换成${name}、墙最矮`);
    }
  }
}
console.log(`查了 ${pulled} 根`);
