/**
 * 场景和“随机生成”：每处场景换几种样子、随机摆几十处，看规矩守没守住。不开浏览器，也不造网格：
 * 只问每样东西摆在哪、球会撞到它的哪里（blocks）、门开在哪（feet），所以很省。
 *   node tests/compose.mjs                          全部，交活前跑一遍
 *   node tests/compose.mjs lake,cherry              只看几处；roll 是随机生成
 *   node tests/compose.mjs roll --takes 3 --rolls 15   少看几种、几个种子，改的时候用
 *   node tests/compose.mjs cottage --mesh           造出网格来细查有没有穿：慢、占内存，一次几处
 */
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import v8 from "node:v8";
import vm from "node:vm";
import { takeCpu } from "../tools/cpu.mjs";
import { bundle } from "./node.mjs";
v8.setFlagsFromString("--expose_gc");
/** 摆过的随手收走：不催它，几百处摆下来要攒到六七百兆 */
const sweep = vm.runInNewContext("gc");
const args = process.argv.slice(2),
  opt = (name, usual) => {
    const i = args.indexOf(name);
    return i < 0 ? usual : args.splice(i, 2)[1];
  },
  part = opt("--part", ""),
  /** 每处场景看几种样子，随机的看几个种子 */ TAKES = +opt("--takes", 8),
  ROLLS = +opt("--rolls", 60),
  mesh = args.includes("--mesh") && !!args.splice(args.indexOf("--mesh"), 1),
  only = args[0]?.split(","),
  PARTS = 4;
/* 全部看一遍：分成几段，一段一个进程，前一段的内存还回去了再开下一段 */
if (!only && !part) {
  await takeCpu();
  let bad = 0;
  for (let i = 0; i < PARTS; i++)
    bad += spawnSync(
      process.execPath,
      [
        fileURLToPath(import.meta.url),
        "--part",
        String(i),
        "--takes",
        String(TAKES),
        "--rolls",
        String(ROLLS),
      ],
      { stdio: "inherit" },
    ).status
      ? 1
      : 0;
  process.exit(bad ? 1 : 0);
}
/** 编号里的 m- 可以不写。最后一段是随机生成 */
const wanted = (id, i) =>
    only
      ? only.includes(id) || only.includes(id.replace(/^m-/, ""))
      : +part < PARTS - 1 && i % (PARTS - 1) === +part,
  rolling = only ? only.includes("roll") : +part === PARTS - 1;
const {
  compose,
  sizeOf,
  stagingOf,
  floats,
  assetOf,
  ASSETS,
  REACH,
  decode,
  placedIn,
  SCENES,
  SHELVES,
  PALETTES,
  paletteOf,
  paletteNow,
  kitDefaults,
} = await bundle(`
export { compose, SCENES, SHELVES } from "ROOT/src/scenes";
export { sizeOf, stagingOf } from "ROOT/src/scenes/kit/cast";
export { floats } from "ROOT/src/scenes/kit/plan";
export { default as REACH } from "ROOT/src/scenes/kit/reach.json";
export { placedIn } from "ROOT/src/app/order";
export { PALETTES, paletteOf, paletteNow } from "ROOT/src/app/palettes";
export { ASSETS, assetOf, kitDefaults } from "ROOT/src/assets";
export { decode } from "ROOT/src/engine/paint/strokes";`);
const { clashes } = mesh ? await import("./clash.mjs") : {};
let passed = 0;
const failed = [];
const check = (name, ok, detail = "") => {
  if (ok) passed++;
  else failed.push(name);
  if (!ok || !process.env.QUIET) console.log(ok ? "  过  " : "没过  ", name, detail);
};
const things = (doc) => decode(doc.paint.strokes).filter((s) => s.tool === "thing"),
  group = (id) => assetOf(id).group,
  some = (l, n = 5) =>
    [...new Set(l)].slice(0, n).join("，") + (new Set(l).size > n ? ` 等 ${new Set(l).size} 处` : "");

/** 本来就该挨着、叠着、飘着的，不算穿 */
const LOOSE = new Set(["path", "plant", "vine", "shrub", "water"]),
  loose = (id) => LOOSE.has(group(id)) || floats(id) || /string-lights|sky-lanterns|dock|wood-deck/.test(id);
/** 一件东西的硬身子：一个个圆，厘米不论高矮，只记顶有多高 */
const bodies = (p) =>
  (p.laid.blocks ?? []).flatMap((q) =>
    q.t === "ball" || q.door
      ? []
      : q.t === "post"
        ? [{ x: q.x, z: q.z, r: q.r, top: q.top }]
        : [{ x: q.x, z: q.z, r: Math.min(q.rx, q.rz), top: q.top }],
  );
/** 两样东西的硬身子插进去多深，米；树是树冠扎进屋里多深 */
const deep = (a, b) => {
  let most = 0;
  for (const p of a.body)
    for (const q of b.body)
      if (Math.min(p.top, q.top) > 0.14) most = Math.max(most, p.r + q.r - Math.hypot(p.x - q.x, p.z - q.z));
  return Math.min(most, 9);
};
const poke = (tree, house) => {
  let near = 9;
  for (const q of house.body) near = Math.min(near, Math.hypot(q.x - tree.x, q.z - tree.z) - q.r);
  return tree.crown - near;
};
const rocky = (id) => group(id) === "stone" || id === "cascade";
const crossing = (list, asked) => {
  const out = [],
    /* 摆出来的和笔画是一个顺序对不上的，用位置去找它有多大 */
    all = list
      .filter((p) => !loose(p.asset))
      .map((p) => {
        const s = asked.find((q) => q.thing.id === p.asset && p.id.includes(String(q.thing.seed))),
          one = s?.points.length === 1 ? s.points[0] : undefined,
          k = s ? s.r / assetOf(p.asset).span : 1;
        return {
          id: p.asset,
          body: bodies(p),
          x: one?.[0],
          z: one?.[1],
          crown: group(p.asset) === "tree" && one ? ((sizeOf(p.asset).crown ?? 0) * k) / 100 : 0,
        };
      });
  all.forEach((a, i) => {
    for (const b of all.slice(i + 1)) {
      if (rocky(a.id) && rocky(b.id)) continue;
      const hard = deep(a, b);
      if (hard > 0.34) out.push(`${a.id}×${b.id} 插进去 ${Math.round(hard * 100)} 厘米`);
      const [tree, house] = a.crown ? [a, b] : [b, a];
      if (tree.crown && group(house.id) === "build") {
        const in_ = poke(tree, house);
        if (in_ > tree.crown * 0.72)
          out.push(`${tree.id} 的树冠扎进 ${house.id} ${Math.round(in_ * 100)} 厘米`);
      }
    }
  });
  return out;
};
/**
 * 摆出来以后逐件看：
 *   穿：硬的碰硬的、树冠扎进屋里；出：小块上的跑出地块；堵：门前、路上站着东西；湿：该在水里的在岸上，该在岸上的泡在水里
 */
let audited = 0;
const audit = (doc, tag, bad) => {
  if (!(++audited % 24)) sweep();
  const list = placedIn(doc),
    asked = things(doc),
    wide = doc.area.size === "meadow";
  if (asked.some((s) => !assetOf(s.thing.id))) bad.gone.push(tag);
  if (list.length !== asked.length) bad.gone.push(`${tag} 少了 ${asked.length - list.length} 件`);
  for (const q of crossing(list, asked)) bad.cross.push(`${tag} ${q}`);
  if (mesh)
    for (const q of clashes(
      list.filter((p) => !/sky-lanterns/.test(p.asset)),
      group,
      { hard: 18, soft: 180 },
    ))
      if (!rocky(q.a.split("~")[0]) || !rocky(q.b.split("~")[0]))
        bad.cross.push(`${tag} 网格 ${q.a.split("~")[0]}×${q.b.split("~")[0]} ${q.hard}/${q.soft}`);
  if (!wide)
    for (const s of asked)
      if (s.points.length === 1 && (Math.abs(s.points[0][0]) > 2.5 || Math.abs(s.points[0][1]) > 1.72))
        bad.out.push(`${tag} ${s.thing.id}`);
  /* 门正前方：别的东西的硬身子不挡着。墙自己开的门、矮花草、铺地的不算 */
  const doors = list
    .filter((p) => group(p.asset) === "build")
    .flatMap((p) => p.laid.feet.flatMap((f) => (f.door ? [{ f, p }] : [])));
  for (const { f, p } of doors)
    for (const o of list) {
      if (
        o === p ||
        p.asset === "market-stall" ||
        o.asset === "sky-lanterns" ||
        ["path", "plant", "water"].includes(group(o.asset)) ||
        o.asset === p.asset
      )
        continue;
      for (const q of o.laid.blocks ?? []) {
        const [dx, dz] = [q.x - f.x, q.z - f.z],
          [nx, nz] = [Math.sin(f.yaw ?? 0), Math.cos(f.yaw ?? 0)],
          out = dx * nx + dz * nz,
          side = Math.abs(dx * nz - dz * nx),
          size = q.r ?? Math.min(q.rx, q.rz);
        if (!q.door && out > 0 && out < 0.26 && side + size * 0.4 < f.rx * 0.75)
          bad.door.push(`${tag} ${o.asset} 堵着 ${p.asset}`);
      }
    }
  /* 路当中不站东西 */
  const roads = asked.filter((s) => group(s.thing.id) === "path" && s.points.length > 1),
    closed = (s) =>
      s.points.length > 20 && Math.hypot(...[0, 1].map((k) => s.points[0][k] - s.points.at(-1)[k])) < 0.05,
    off = (s, x, z) => {
      let best = 9;
      for (let i = 1; i < s.points.length; i++) {
        const [a, b] = [s.points[i - 1], s.points[i]],
          [dx, dz] = [b[0] - a[0], b[1] - a[1]],
          t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
        best = Math.min(best, Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z));
      }
      return best;
    };
  for (const r of roads.filter((s) => !closed(s)))
    for (const s of asked) {
      if (s.points.length > 1 || ["build", "path"].includes(group(s.thing.id))) continue;
      const [x, z] = s.points[0];
      /* 石拱、拱门本来就跨在路上；喷泉、水井是路通过去的地方 */
      if (
        /arch|gate|bridge|ring|steps/.test(s.thing.id) ||
        stagingOf(s.thing.id)?.as.some((r) => r === "mid" || r === "hero")
      )
        continue;
      if (off(r, x, z) < r.r * 0.5) bad.road.push(`${tag} ${s.thing.id} 站在路中间`);
    }
  /* 篱笆的尾巴不停在路中间 */
  for (const f of asked.filter((s) => group(s.thing.id) === "fence" && s.points.length > 1 && !closed(s)))
    for (const [x, z] of [f.points[0], f.points.at(-1)])
      if (roads.some((r) => !closed(r) && off(r, x, z) < r.r + 0.08))
        bad.road.push(`${tag} ${f.thing.id} 的尾巴堵着路`);
  /* 水里的在水里，岸上的在岸上 */
  const lakes = asked.filter((s) => s.thing.id === "stream" && closed(s)),
    inside = (l, x, z) => {
      let n = false;
      l.points.forEach(([ax, az], i) => {
        const [bx, bz] = l.points[(i + 1) % l.points.length];
        if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) n = !n;
      });
      return n;
    },
    wet = (x, z) => lakes.some((l) => inside(l, x, z)),
    dry = ["build", "tree", "shrub", "lamp"];
  for (const s of asked) {
    if (s.points.length > 1) continue;
    const [x, z] = s.points[0];
    /* 湖是拿粗笔描的边：笔有多粗，水就往外多出多少 */
    const near = lakes.some((l) => off(l, x, z) < l.r * 0.9);
    if (
      lakes.length &&
      !asked.some((q) => q.thing.id === "pond") &&
      assetOf(s.thing.id).wet &&
      !wet(x, z) &&
      !near
    )
      bad.wet.push(`${tag} ${s.thing.id} 在岸上`);
    if (dry.includes(group(s.thing.id)) && s.thing.id !== "sky-lanterns" && wet(x, z))
      bad.wet.push(`${tag} ${s.thing.id} 泡在水里`);
  }
  /* 路要过水，就有桥；过不去的，得停在岸上 */
  /* 一处只该有几个的，不超 */
  const n = new Map();
  for (const s of asked) n.set(s.thing.id, (n.get(s.thing.id) ?? 0) + 1);
  for (const [id, k] of n)
    if (
      k >
        Math.max(stagingOf(id)?.most ?? 1, stagingOf(id)?.as.includes("pair") ? 2 : 1) +
          (id === "mushrooms" ? 9 : 0) &&
      !["path", "fence", "tree", "plant", "shrub", "stone", "water", "build"].includes(group(id)) &&
      assetOf(id).place === "point"
    )
      bad.many.push(`${tag} ${id}×${k}`);
  return asked.length;
};
const blank = () => ({ gone: [], cross: [], out: [], door: [], road: [], wet: [], many: [] }),
  tell = (what, bad) => {
    check(`${what}：东西都在`, !bad.gone.length, some(bad.gone));
    check(`${what}：没有两样长到一起`, !bad.cross.length, some(bad.cross));
    check(`${what}：小块上的都在地块里`, !bad.out.length, some(bad.out));
    check(`${what}：门前不堵`, !bad.door.length, some(bad.door));
    check(`${what}：路上不站东西`, !bad.road.length, some(bad.road));
    check(`${what}：水里岸上各在各的地方`, !bad.wet.length, some(bad.wet));
    check(`${what}：一处只该有一个的不重样`, !bad.many.length, some(bad.many));
  };

/** 名字里说好了的：换成什么样子都得在。摆件的文件删掉了的不算 */
const PROMISED = {
  longhouse: "long-house",
  playground: "seesaw",
  wisteria: "pergola",
  moongate: "moon-gate",
  "m-mill": "mill",
  sunflower: "sunflower",
  pumpkin: "pumpkins",
  balloons: "balloon",
  "m-lake": "dock",
  falls: "cascade",
  waterwheel: "waterwheel",
  lotus: "lotus",
  skylanterns: "sky-lanterns",
  "m-coast": "lighthouse",
  storm: "lighthouse hut",
  camp: "campfire",
  treehome: "treehouse",
  stargaze: "spyglass",
  carousel: "carousel",
  station: "station",
  concert: "little-stage",
  "m-castle": "city-wall",
  "m-circle": "stone-ring",
  temple: "temple",
  chapel: "chapel",
  shrine: "shrine",
  snow: "christmas-tree",
  igloo: "igloo",
};
/* 每处场景，几种样子 */
const strokesOf = (t) => t.doc.paint.strokes;
{
  const ids = SCENES.map((s) => s.id);
  check("场景够多", only || SCENES.length >= 45, SCENES.length);
  check(
    "编号不重",
    new Set(ids).size === ids.length && new Set(SCENES.map((s) => s.name)).size === ids.length,
  );
  check(
    "都归在一格里",
    SCENES.every((s) => SHELVES.includes(s.shelf)),
  );
}
for (const [i, s] of SCENES.entries()) {
  if (!wanted(s.id, i)) continue;
  const bad = blank(),
    takes = Array.from({ length: TAKES }, (_, n) => s.take(n)),
    few = Math.min(...takes.map((t, n) => audit(t.doc, `${n}`, bad)));
  /* 配方里点名摆好几个的（一排灯笼、六格菜地）是有意的 */
  bad.many = [];
  const wrong = Object.entries(bad).filter(([, l]) => l.length);
  check(
    `“${s.name}”几种样子都守规矩`,
    !wrong.length,
    wrong.map(([k, l]) => `${k}：${some(l, 6)}`).join("；"),
  );
  check(`“${s.name}”几种样子各不相同、都不空`, new Set(takes.map(strokesOf)).size === TAKES && few >= 9, few);
  const lost = (PROMISED[s.id] ?? "")
    .split(" ")
    .filter((id) => id && assetOf(id))
    .flatMap((id) =>
      takes.flatMap((t, n) =>
        things(t.doc).some((q) => q.thing.id === id) ? [] : [`${n} 没有${assetOf(id).name}`],
      ),
    );
  if (PROMISED[s.id]) check(`“${s.name}”换成什么样子，主角都在`, !lost.length, some(lost));
  if (strokesOf(s.take(1)) !== strokesOf(takes[1])) check(`“${s.name}”同一种样子摆出来一样`, false);
}
/* 随机生成 */
if (rolling) {
  const bad = blank(),
    names = new Map(),
    moods = new Set(),
    all = new Set(),
    sparse = [];
  let shared = 0;
  for (let seed = 1; seed <= ROLLS; seed++)
    for (const wide of [false, true]) {
      const c = compose(seed, wide),
        tag = (wide ? "宽" : "窄") + seed + c.layout,
        n = audit(c.doc, tag, bad);
      all.add(strokesOf(c));
      if (n < 9) sparse.push(`${tag} ${n}`);
      /* 成片的树和花：同一种不超过三副样子 */
      const looks = new Map();
      for (const s of things(c.doc))
        if (["tree", "shrub", "plant"].includes(group(s.thing.id)) && s.points.length === 1)
          looks.set(s.thing.id, (looks.get(s.thing.id) ?? 0) + 1);
      shared = Math.max(shared, ...looks.values());
    }
  for (let seed = 1; seed <= 400; seed++) {
    const { layout, mood } = compose(seed, seed % 2 > 0);
    moods.add(mood);
    names.set(layout, (names.get(layout) ?? 0) + 1);
  }
  tell("随机生成", bad);
  check("每次都不一样", all.size === ROLLS * 2, all.size);
  check("每种布局都会抽到", names.size >= 20, [...names].map(([k, n]) => k + n).join(" "));
  check("十二种气氛都会抽到", moods.size === 12, [...moods].join(" "));
  check("没有空荡荡的", !sparse.length, some(sparse));
  check("同一个种子摆出来一样", strokesOf(compose(7)) === strokesOf(compose(7)));
  /* 椰子树不和杉树、樱花站在一起 */
  const mixed = [];
  for (let seed = 1; seed <= ROLLS * 2; seed++) {
    const climes = new Set(
      decode(strokesOf(compose(seed, seed % 2 > 0))).flatMap((s) =>
        s.thing ? (stagingOf(s.thing.id)?.clime ?? []) : [],
      ),
    );
    if (climes.size > 1) mixed.push(seed);
  }
  check("一处只有一种气候", !mixed.length, mixed.join());
}
if (only || !rolling) {
  if (part)
    console.log(
      `场景第 ${+part + 1} 段：过了 ${passed} 项${failed.length ? `，${failed.length} 项没过` : ""}`,
    );
  process.exit(failed.length ? 1 : 0);
}
/* 有没有没量过大小的：加了摆件、改了摆件，要跑一遍 scripts/reach.mjs */
{
  const unknown = ASSETS.filter((a) => !REACH[a.id]).map((a) => a.id);
  check("每样摆件都量过大小（scripts/reach.mjs）", !unknown.length, some(unknown, 12));
}
/* 整套配色 */
{
  const base = kitDefaults(),
    sets = PALETTES.map(paletteOf);
  check(
    "配色只动颜色",
    sets.every(
      (s) =>
        Object.values(s).every((v) => /^#[0-9a-f]{6}$/.test(v)) &&
        Object.keys(s).every((k) => /^#/.test(base[k])),
    ),
  );
  check(
    "原味就是原来的颜色",
    Object.entries(sets[0]).every(([k, v]) => base[k] === v),
    Object.keys(sets[0]).length,
  );
  check(
    "换上哪套就认得是哪套",
    PALETTES.every((p, i) => paletteNow({ ...base, ...sets[i] }) === p.id),
  );
  check("自己又改过就不算", paletteNow({ ...base, "cottage:roof": "#123456" }) === undefined);
}
console.log(`场景：过了 ${passed} 项${failed.length ? "，没过：" + failed.join("、") : ""}`);
if (failed.length) process.exitCode = 1;
