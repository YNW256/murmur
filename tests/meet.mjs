/** 东西碰到一起：不开浏览器，直接把几笔摆出来看结果 */
import { bundle } from "./node.mjs";
const { placeAll, decode, kitDefaults, homeOf, offHomes, ASSETS } = await bundle(`
export { placeAll } from "ROOT/src/engine/things/placing";
export { homeOf, offHomes } from "ROOT/src/engine/things/beside";
export { decode } from "ROOT/src/engine/paint/strokes";
export { kitDefaults, ASSETS } from "ROOT/src/assets";`);

const world = { height: () => 0, inside: () => true },
  kit = kitDefaults();
let passed = 0;
const failed = [];
const check = (name, ok, detail = "") => {
  if (ok) passed++;
  else failed.push(name);
  console.log(ok ? "  过  " : "没过  ", name, detail);
};
/** 每一笔写成 [id, 半径, [x, z]…]，厘米，绝对位置 */
const text = (...l) =>
    l
      .map(
        ([id, r, ...p]) =>
          `@${id}~0~5~${r} ` +
          p.map(([x, z], i) => (i ? [x - p[i - 1][0], z - p[i - 1][1]] : [x, z]).join()).join(" "),
      )
      .join(";"),
  place = (s, meet = true) => placeAll(decode(s), kit, world, "t" + meet, meet),
  of = (list, id) => list.find((p) => p.id.startsWith(id)),
  uses = (p, what) => p.laid.puts.some((q) => p.pieces[q.piece].key.startsWith(what)),
  /** (x, z) 方圆 r 米里有几块 */
  near = (p, x, z, r, what = "") =>
    p.laid.puts.filter(
      (q) =>
        p.pieces[q.piece].key.startsWith(what) && Math.hypot(q.m.elements[12] - x, q.m.elements[14] - z) < r,
    ).length;

const wall = ["stone-wall", 20, [-150, 0], [150, 0]],
  road = ["flagstones", 22, [0, 120], [0, -120]],
  far = ["flagstones", 22, [-140, 100], [140, 100]];
for (const [id, door] of [
  ["stone-wall", "stone-arch"],
  ["brick-wall", "stone-arch"],
  ["picket-fence", "gate"],
  ["rail-fence", "gate"],
  ["stake-fence", "gate"],
  ["hedge", "flower-arch"],
  ["city-wall", "city-gate"],
]) {
  const p = of(place(text([id, id === "city-wall" ? 32 : 20, [-250, 0], [250, 0]], road)), id);
  check(`${id} 上开出 ${door}`, uses(p, door === "flower-arch" ? "trellis" : door) || uses(p, door));
}
const crossed = of(place(text(wall, road)), "stone-wall");
check("门洞里没有墙石", near(crossed, 0, 0, 0.16, "stone-wall") === 0);
check("路在前、墙在后，一样会开门", uses(of(place(text(road, wall)), "stone-wall"), "stone-arch"));
check("路离得远，墙不动", !uses(of(place(text(wall, far)), "stone-wall"), "stone-arch"));
check("关掉以后不互相让", !uses(of(place(text(wall, road), false), "stone-wall"), "stone-arch"));
check(
  "并排走的路不算穿过去",
  !uses(of(place(text(wall, ["flagstones", 22, [-150, 5], [150, 5]])), "stone-wall"), "stone-arch"),
);

const stream = ["stream", 26, [-160, 0], [160, 0]];
check("石板路过水，架石桥", uses(of(place(text(stream, road)), "flagstones"), "stone-bridge"));
check(
  "木板路过水，架木桥",
  uses(of(place(text(stream, ["board-path", 20, [0, 120], [0, -120]])), "board-path"), "plank-bridge"),
);
check(
  "已经摆了桥，就不再架一座",
  !uses(of(place(text(stream, ["arch-bridge", 30, [0, 45], [0, -45]], road)), "flagstones"), "stone-bridge"),
);
const two = place(text(["brick-path", 22, [-150, 0], [150, 0]], road));
check(
  "交叉的地方，先画的让开",
  near(of(two, "brick-path"), 0, 0, 0.14) === 0 && near(of(two, "flagstones"), 0, 0, 0.3) > 0,
);
const rock = place(text(road, ["boulder", 60, [0, 0]]));
check("石头底下不铺路", near(of(rock, "flagstones"), 0, 0, 0.2) === 0);
const arch = place(text(road, ["rock-arch", 72, [0, 0]]));
check(
  "路从石拱底下穿过去，只让开两条腿",
  near(of(arch, "flagstones"), 0, 0, 0.2) > 0 && !uses(of(arch, "flagstones"), "stone-bridge"),
);
check(
  "木桩路过水，架木桥",
  uses(of(place(text(stream, ["log-path", 22, [0, 120], [0, -120]])), "log-path"), "plank-bridge"),
);
for (const id of ["mosaic-path", "lawn-slabs"])
  check(
    `${id} 过水，架石桥`,
    uses(of(place(text(stream, [id, 22, [0, 120], [0, -120]])), id), "stone-bridge"),
  );
const again = place(text(wall, road));
check(
  "没变就还是同一份，不会重新长一遍",
  again.every((p, i) => p.laid === place(text(wall, road))[i].laid),
);
/* 水：会让位的石头不压着睡莲，也不挡水帘；水塘压着地块的边就往里推 */
const cobbles = (p) =>
    p.laid.puts
      .filter((q) => /cobble/.test(p.pieces[q.piece].key))
      .map((q) => ({
        x: q.m.elements[12],
        z: q.m.elements[14],
        r: Math.hypot(...q.m.elements.slice(0, 3)) * 0.3,
      })),
  lilies = place("@stream~0~5~34 -280,-60 130,20 110,60 100,0 100,50 130,10;@lily~0~5~26 120,55"),
  pads = of(lilies, "lily").laid.puts.filter((q) => q.room);
check(
  "河心石不压在睡莲叶子上",
  pads.length > 3 &&
    cobbles(of(lilies, "stream")).every((c) =>
      pads.every((q) => Math.hypot(q.m.elements[12] - c.x, q.m.elements[14] - c.z) > q.room + c.r * 0.7),
    ),
);
const under = place("@pond~0~5~85 0,40;@cascade~0~5~55 0,-50"),
  [fall] = of(under, "cascade").laid.falls;
check(
  "岸石不挡在水帘正前面",
  cobbles(of(under, "pond")).every(
    (c) => Math.abs(c.x - fall.x) > fall.half || c.z < fall.z || c.z > fall.z + fall.reach + 0.3,
  ),
);
const edge = (x, z) => {
    const [a, b] = [Math.abs(x) - 2.3, Math.abs(z) - 1.4];
    return 0.4 - Math.hypot(Math.max(a, 0), Math.max(b, 0)) - Math.min(Math.max(a, b), 0);
  },
  plot = { ...world, edge, hang: 0.27, inside: (x, z) => edge(x, z) > 0 };
for (const [id, x, z, r] of [
  ["pond", -120, 150, 70],
  ["pond", 260, -170, 80],
  ["pond", 0, 0, 200],
  ["cascade", 200, 170, 60],
]) {
  const [p] = placeAll(decode(`@${id}~0~5~${r} ${x},${z}`), kit, plot, "plot", true);
  check(
    `${id} 压着边（${x}, ${z}），整个推进来`,
    p.laid.pools.every((q) => q.beads.every((b) => edge(b.x, b.z) - b.r > 0.3)),
  );
}
{
  /* 路刚过河心就松手，差一点上岸：桥也架得起来 */
  const l = place(
      text(["stream", 34, [-150, 0], [0, 4], [150, 0]], ["flagstones", 22, [0, 130], [0, 60], [0, -12]]),
    ),
    path = l.find((p) => p.asset === "flagstones");
  check(
    "路画到对岸水边就松手，也会架桥",
    path.pieces.some((p) => p.key.includes("bridge")),
    path.pieces.length,
  );
}

/* 铺成草坡：碰到地块边的溪水接着往外流，没碰到的照旧 */
const rect = (x, z) => Math.min(2.7 - Math.abs(x), 1.8 - Math.abs(z)),
  wide = { ...world, edge: (x, z) => 34 - Math.hypot(x, z), hang: 0, plot: { ...plot, edge: rect } },
  lay = (s, w = wide, held) => placeAll(decode(s), kit, w, w === wide ? "wide" : "rect", true, held),
  across = "@stream~0~5~34 -280,-60 180,40 180,40 210,40",
  out = of(lay(across), "stream").laid,
  home = of(lay(across, wide.plot), "stream").laid,
  arms = out.pools.filter((p) => p.past);
check(
  "溪水两头都接出去，十米开外才收细",
  arms.length === 2 &&
    arms.every((p) => {
      const l = p.back ? [...p.beads].reverse() : p.beads,
        end = l[l.length - 1];
      return rect(end.x, end.z) < -9 && end.r < l[0].r * 0.5;
    }),
);
const spots = (l) => l.puts.map((q) => q.m.elements.map((v) => v.toFixed(3)).join());
check(
  "地块上的石头还是原来那些",
  spots(home).every((k) => spots(out).includes(k)),
);
check(
  "没碰到边的溪水照旧",
  of(lay("@stream~0~5~34 -150,0 100,20 100,0 80,20"), "stream").laid.pools.every((p) => !p.past),
);
check(
  "正拖着的溪水先不接",
  of(lay(across, wide, 0), "stream").laid.pools.every((p) => !p.past),
);
check(
  "路在地块外面过水，一样架桥",
  uses(of(lay(across + ";@gravel~0~5~30 600,-250 20,150 0,160 -20,270"), "gravel"), "arch"),
);
const house = "@cottage~0~5~90 620,60",
  round = of(lay(across + ";" + house), "stream").laid.pools.filter((p) => p.past);
check(
  "接出去的溪水绕开外面的房子",
  round.every((p) => p.beads.every((b) => Math.hypot(b.x - 6.2, b.z - 0.6) > b.r + 0.7)),
);
/* 岸边的石头不压着已经摆好的小东西 */
const lamp = lay(
    "@path-lamp~8~7010~30 35,75;@stream~0~151~34 -150,112 60,3 60,2 60,-2 60,-3 60,3",
    wide.plot,
  ),
  post = of(lamp, "path-lamp").laid.feet[0];
check(
  "岸石不压着路灯",
  cobbles(of(lamp, "stream")).every(
    (c) => Math.hypot(c.x - post.x, c.z - post.z) > c.r * 0.8 + post.rx * 0.8,
  ),
);

/* ---------- 挨着房子 ---------- */
/** 摆一笔：点是米，yaw 是度 */
const stroke = (id, points, r, { seed = 5, yaw = 0 } = {}) => ({
    tool: "thing",
    r,
    a: 1,
    thing: { id, yaw: (yaw * Math.PI) / 180, seed },
    points,
  }),
  put = (...l) => placeAll(l, kit, plot, "house", true),
  /** 画着的时候一步五厘米 */
  walk = (...l) =>
    l.flatMap(([x, z], i) => {
      if (!i) return [[x, z]];
      const [a, b] = l[i - 1],
        n = Math.max(1, Math.round(Math.hypot(x - a, z - b) / 0.05));
      return Array.from({ length: n }, (_, k) =>
        [a + ((x - a) * (k + 1)) / n, b + ((z - b) * (k + 1)) / n].map((v) => Math.round(v * 100) / 100),
      );
    }),
  at = (q) => [q.m.elements[12], q.m.elements[14]],
  own = (p, what) => p.laid.puts.filter((q) => p.pieces[q.piece].key.startsWith(what)),
  WALLS = {
    "stone-wall": "stone-wall",
    "brick-wall": "brick-wall",
    "picket-fence": "pickets",
    "rail-fence": "rails|post",
    "stake-fence": "stakes",
  },
  HOUSES =
    "cottage hut timbered-house thatched-cottage mushroom-house barn mill tower lighthouse greenhouse chapel bell-tower castle yurt tent".split(
      " ",
    );
for (const [wall, part] of Object.entries(WALLS)) {
  let blocked = [],
    pasted = [],
    n = 0;
  for (const id of HOUSES)
    for (const yaw of [0, 40, 90, 180, 290])
      for (const z of [-0.1, 0.2, 0.45, 0.7]) {
        const r = id === "tent" ? 0.9 : 0.8,
          [house, fence] = put(
            stroke(id, [[0, -0.2]], r, { yaw }),
            stroke(wall, walk([-2.2, z], [2.2, z + 0.1]), 0.2),
          ),
          home = homeOf(house.laid.feet);
        n++;
        for (const q of fence ? own(fence, part) : []) {
          const [x, y] = at(q);
          /* 门前：门槛正前方四十厘米、门那么宽，一块都没有 */
          for (const p of home.porches) {
            const [dx, dz] = [x - p.x, y - p.z];
            if (
              Math.abs(dx * p.nz - dz * p.nx) < p.rx * 0.7 &&
              Math.abs(dx * p.nx + dz * p.nz) < p.rx &&
              /* 藏在墙里头的不算 */ offHomes([home], x, y) > 0
            )
              blocked.push(`${id}/${yaw}/${z}`);
          }
        }
        /* 门脸：正着摆的，门脸前面半个墙厚以内，除了两头的墙角什么也没有 */
        if (yaw || !fence || home.hulls[0].round || home.hulls.length > 1) continue;
        const [h] = home.hulls;
        for (const q of own(fence, part)) {
          const [x, y] = at(q);
          if (Math.abs(x - h.x) < h.a - 0.12 && y > h.z + h.b - 0.04 && y < h.z + h.b + 0.2)
            pasted.push(`${id}/${z}`);
        }
      }
  check(`${wall} 不堵门`, !blocked.length, `${n} 种摆法 ${[...new Set(blocked)].slice(0, 5)}`);
  check(`${wall} 不糊在门脸上`, !pasted.length, [...new Set(pasted)].slice(0, 5).join(" "));
}
{
  /* 从正中间穿过去的：外面的石头一块不动，两头还顶在墙上 */
  const line = stroke("stone-wall", walk([-2.2, -0.2], [2.2, -0.2]), 0.2),
    alone = put(line)[0],
    [house, wall] = put(stroke("cottage", [[0, -0.2]], 0.8), line),
    home = homeOf(house.laid.feet),
    key = (q) => q.m.elements.map((v) => v.toFixed(3)).join(),
    left = new Set(wall.laid.puts.map(key));
  check(
    "从房子正中间穿过去的墙，一块没动",
    alone.laid.puts.every((q) => left.has(key(q))),
  );
  /* 路再从房子跟前过：只空着，不砌拱门 */
  const path = stroke("flagstones", walk([0.5, 1.6], [0.5, 0.5], [0.2, 0.4]), 0.27),
    near = put(
      stroke("cottage", [[0, -0.2]], 0.8),
      stroke("stone-wall", walk([-2.2, 0.75], [2.2, 0.75]), 0.2),
      path,
    ),
    away = put(
      stroke("cottage", [[0, -0.9]], 0.8),
      stroke("stone-wall", walk([-2.2, 0.75], [2.2, 0.75]), 0.2),
      path,
    );
  check("离房子太近的门洞不砌拱门", !uses(near[1], "stone-arch") && uses(away[1], "stone-arch"));
  check("房子量得出大小和门", home.hulls.length === 1 && home.porches.length === 1);
}
/* ---------- 墙从水上过 ---------- */
const water = stroke("stream", walk([-0.1, -1.6], [0, 0], [-0.1, 1.6]), 0.3, { seed: 3 });
for (const [wall, r] of [
  ["stone-wall", 0.2],
  ["brick-wall", 0.2],
  ["city-wall", 0.32],
]) {
  const line = stroke(wall, walk([-2.3, 0], [2.3, 0.05]), r),
    alone = put(line)[0],
    p = put(water, line)[1],
    low = p.laid.puts.filter((q) => {
      const [x] = at(q),
        k = p.pieces[q.piece].key;
      return Math.abs(x) < 0.2 && k.startsWith(wall + "|") && q.m.elements[13] < 0.12;
    }),
    key = (q) => q.m.elements.map((v) => v.toFixed(3)).join(),
    left = new Set(p.laid.puts.map(key));
  check(`${wall} 过水，底下有个水洞`, uses(p, "vault") && !low.length, low.length);
  if (wall !== "city-wall")
    check(
      `${wall} 离水远的地方一块没动`,
      alone.laid.puts.filter((q) => Math.abs(at(q)[0]) > 0.75).every((q) => left.has(key(q))),
    );
  check(
    `${wall} 不沉到河床上`,
    p.laid.puts.every((q) => Math.abs(at(q)[0]) > 0.3 || q.wet === "span"),
  );
}
{
  /* 水洞自己的网格：远近三级、宽窄高矮都没有坏点，也没有哪块石头飞出去 */
  let bad = 0,
    most = 0,
    n = 0;
  for (const wall of ["stone-wall", "brick-wall", "city-wall"])
    for (const tall of [0.24, 0.5, 0.95])
      for (const r of [0.12, 0.3, 0.7]) {
        const s = stroke(wall, walk([-2.3, 0], [2.3, 0.05]), wall === "city-wall" ? 0.32 : 0.2);
        s.thing.own = { tall };
        const p = put(stroke("stream", walk([-0.1, -1.6], [0, 0], [-0.1, 1.6]), r), s)[1],
          arch = p?.pieces.find((q) => q.key.startsWith("vault"));
        if (!arch) bad++;
        for (const d of [0, 1, 2]) {
          const { solid } = arch.make(d);
          n++;
          if (!d) most = Math.max(most, solid.idx.length / 3);
          if (solid.pos.some((v) => !Number.isFinite(v) || Math.abs(v) > r + 0.9)) bad++;
        }
      }
  check("水洞的网格没有坏的", !bad, `${n} 种，最多 ${most} 面`);
}
for (const [wall, post] of [
  ["rail-fence", "rails|post"],
  ["stake-fence", "stakes"],
  ["picket-fence", "pickets|post"],
]) {
  const p = put(water, stroke(wall, walk([-2.3, 0], [2.3, 0.05]), 0.2))[1];
  check(
    `${wall} 过水，水里没有柱子`,
    own(p, post).every((q) => Math.abs(at(q)[0] + 0.02) > 0.24),
  );
  if (wall !== "stake-fence")
    check(`${wall} 从水上搭过去`, near(p, 0, 0.03, 0.2, wall === "rail-fence" ? "rails|bar" : "pickets") > 0);
}
/* 路正好通到小塔楼跟前：塔楼背后那间开门，塔楼让到隔壁 */
{
  let shut = 0,
    tried = 0;
  const turret = (p) => p.laid.puts.find((q) => p.pieces[q.piece].key.startsWith("long-turret|"))?.m.elements;
  for (let seed = 1; seed <= 24; seed++) {
    const line = (a, b, n) =>
        Array.from({ length: n }, (_, i) => a.map((v, k) => v + ((b[k] - v) * i) / (n - 1))),
      stroke = (id, r, points) => ({ tool: "thing", r, a: 1, thing: { id, yaw: 0, seed }, points }),
      home = stroke("long-house", 0.425, line([-1.6, 0], [2.2, 0], 60)),
      at = turret(placeAll([home], kit, world, "turret", true)[0]);
    if (!at) continue;
    tried++;
    const [x, z] = [at[12], at[14]],
      way = stroke("flagstones", 0.2, line([x, z + Math.sign(z) * 1.6], [x, z + Math.sign(z) * 0.1], 30)),
      p = of(placeAll([home, way], kit, world, "turret", true), "long-house");
    if (!p.laid.feet.some((f) => f.door && Math.abs(f.x - x) < 0.36 && Math.sign(f.z) === Math.sign(z)))
      shut++;
  }
  check("路通到小塔楼，那一间也开门", tried > 5 && !shut, `${shut}/${tried}`);
}
/* ---------- 长屋 ---------- */
const LINE = walk([-1.4, -0.5], [-0.7, -0.3], [0, -0.25], [0.7, -0.35], [1.4, -0.6]),
  doorsOf = (p) => p.laid.feet.filter((f) => f.door);
{
  let far = 0,
    more = 0,
    short = 0,
    n = 0;
  for (const seed of [2, 5, 8, 12, 21])
    for (const x of [-1, -0.5, 0.1, 0.6, 1]) {
      const house = stroke("long-house", LINE, 0.48, { seed }),
        plain = doorsOf(put(house)[0]),
        [home, path] = put(house, stroke("flagstones", walk([x + 0.4, 1.6], [x, 0.3]), 0.27)),
        doors = doorsOf(home),
        best = Math.min(...doors.map((d) => Math.abs(d.x - x)));
      n++;
      if (best > 0.36) far++;
      if (doors.length > plain.length) more++;
      /* 门口接上了路：最近的一块石板离门槛不远 */
      const d = doors.find((d) => Math.abs(d.x - x) === best);
      if (!own(path, "flag").some((q) => Math.hypot(at(q)[0] - d.x, at(q)[1] - d.z) < 0.42)) short++;
    }
  check("路画到长屋，最近的那一间开门", far === 0, `${far}/${n}`);
  check("门是挪过来的，不是多开一扇", more === 0, more);
  check("路接到门口", short === 0, short);
  const through = put(
    stroke("long-house", LINE, 0.48, { seed: 5 }),
    stroke("flagstones", walk([0.6, 1.6], [0.5, -1.6]), 0.27),
  )[0];
  check(
    "路从长屋底下穿过去，前后都有门",
    [1, -1].every((k) =>
      doorsOf(through).some((f) => Math.abs(f.x - 0.55) < 0.45 && Math.sign(Math.cos(f.yaw)) === k),
    ),
  );
  check(
    "路没碰到长屋，门还在老地方",
    JSON.stringify(
      doorsOf(
        put(stroke("long-house", LINE, 0.48), stroke("flagstones", walk([-2, 1.2], [2, 1.2]), 0.27))[0],
      ),
    ) === JSON.stringify(doorsOf(put(stroke("long-house", LINE, 0.48))[0])),
  );
}
/* ---------- 溪水 ---------- */
{
  let wet = [];
  for (const [id, points, r] of [
    ["long-house", LINE, 0.48],
    ["cottage", [[0, -0.3]], 0.8],
    ["mill", [[0.2, 0]], 0.8],
  ])
    for (const [name, line] of Object.entries({
      贴着门脸: walk([-2.2, 0.4], [-1, 0.15], [1, 0.1], [2.2, 0.3]),
      正中穿过: walk([-2.2, -0.1], [0, -0.3], [2.2, -0.1]),
      停在门口: walk([-0.2, 1.6], [-0.3, 0.9], [-0.4, 0.1]),
      横着穿过: walk([0.2, 1.6], [0.1, -1.6]),
    })) {
      const [house, brook] = put(stroke(id, points, r), stroke("stream", line, 0.26)),
        home = homeOf(house.laid.feet),
        dry = Math.min(
          ...brook.laid.pools.flatMap((p) => p.beads.map((b) => offHomes([home], b.x, b.z) - b.r)),
        );
      if (dry < 0.1) wet.push(`${id} ${name} ${dry.toFixed(2)}`);
    }
  check("溪水和房子之间隔着草", !wet.length, wet.join("；"));
  const line = walk([-2.3, 0.45], [2.3, 0.45]),
    alone = put(stroke("stream", line, 0.26))[0].laid.pools[0].beads,
    bent = put(stroke("hut", [[-0.6, -0.4]], 0.7), stroke("stream", line, 0.26))[1].laid.pools[0].beads;
  check(
    "绕过房子以后，后面的水还在原处",
    alone.length === bent.length &&
      alone.every((b, i) => b.x < 1.4 || Math.hypot(b.x - bent[i].x, b.z - bent[i].z) < 1e-6) &&
      alone.some((b, i) => Math.hypot(b.x - bent[i].x, b.z - bent[i].z) > 0.1),
  );
  const ring = Array.from({ length: 60 }, (_, i) => {
      const a = (i / 59) * 6.283;
      return [Math.round(Math.cos(a) * 130) / 100, Math.round(60 + Math.sin(a) * 60) / 100];
    }),
    lake = put(stroke("cottage", [[0, -0.1]], 0.8), stroke("stream", ring, 0.2))[1];
  check(
    "湖也让开房子",
    lake.laid.pools[0].wiped?.length > 0 &&
      lake.laid.feet.filter((f) => f.firm).every((f) => Math.hypot(f.x, f.z + 0.1) > 0.8),
  );
}
/* ---------- 单独摆着的，和不让的时候一模一样 ---------- */
{
  const text = (l) =>
      JSON.stringify(l.map((p) => [p.laid.puts.map((q) => [q.piece, q.m.elements, q.tint]), p.laid.feet])),
    odd = ASSETS.filter((a) => {
      const s = stroke(
        a.id,
        a.place === "line" ? walk([-1.5, 0.1], [0, -0.1], [1.5, 0.2]) : [[0.1, 0.2]],
        a.span,
      );
      return text(placeAll([s], kit, plot, "a", true)) !== text(placeAll([s], kit, plot, "b", false));
    });
  check("单独摆着的一点没变", !odd.length, odd.map((a) => a.id).join());
}
/* ---------- 边画边变：早先摆好的不来回跳，每一步都快 ---------- */
{
  const sigs = (p) =>
      new Map(
        p.laid.puts.map((q) => [
          p.pieces[q.piece].key + Array.from(q.m.elements, (e) => Math.round(e * 500)).join(),
          at(q)[0],
        ]),
      ),
    hut = stroke("cottage", [[-0.7, -0.3]], 0.8),
    times = [];
  for (const [id, r, tail] of [
    ["stone-wall", 0.2, 1],
    ["brick-wall", 0.2, 1.4],
    ["city-wall", 0.3, 2.8],
    ["picket-fence", 0.2, 1.1],
    ["rail-fence", 0.2, 1.4],
    ["stream", 0.26, 1.8],
  ]) {
    const line = walk([-2.3, 0.38], [2.4, 0.38]),
      base = id === "stream" ? [hut] : [hut, water];
    let was,
      early = 0,
      /** 断口刚刚成形的那一步，允许变一次 */ worst = 0;
    for (let n = 24; n <= line.length; n++) {
      const t = performance.now(),
        got = placeAll([...base, stroke(id, line.slice(0, n), r)], kit, plot, "drag", true, -1, base.length)[
          base.length
        ];
      times.push(performance.now() - t);
      const now = got ? sigs(got) : new Map(),
        tip = line[n - 1][0];
      if (was) {
        const lost = [...was].filter(([k, x]) => !now.has(k) && x < tip - tail).length;
        if (lost) early++;
        worst = Math.max(worst, lost);
      }
      was = now;
    }
    check(`画 ${id} 路过房子和水，后面的不动`, early <= 2, `${early} 步，最多 ${worst} 件`);
  }
  /* 路的笔尖顺着长屋的墙根走：门一间一间换，不是每一步都换 */
  const house = stroke("long-house", LINE, 0.48),
    path = walk([-1.2, 1.6], [-1.1, 0.35], [1.1, 0.35]);
  let was,
    turns = 0;
  for (let n = 4; n <= path.length; n++) {
    const t = performance.now(),
      got = placeAll(
        [house, stroke("flagstones", path.slice(0, n), 0.27)],
        kit,
        plot,
        "drag",
        true,
        -1,
        1,
      )[0];
    times.push(performance.now() - t);
    if (was && was !== got) turns++;
    was = got;
  }
  check("路在长屋跟前拖来拖去，门不乱跳", turns <= 6, turns);
  times.sort((a, b) => a - b);
  check(
    "每一步不超过八毫秒",
    times[Math.floor(times.length * 0.9)] < 8,
    `一半 ${times[times.length >> 1].toFixed(1)}，九成 ${times[Math.floor(times.length * 0.9)].toFixed(1)}`,
  );
}
console.log(`碰到一起：过了 ${passed} 项${failed.length ? "，没过：" + failed.join("、") : ""}`);
if (failed.length) process.exitCode = 1;
