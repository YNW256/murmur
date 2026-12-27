/**
 * 首尾一碰，圈里铺满：不开浏览器。
 *   画成什么样算一圈（差一截、画过头、倒着画、8 字、太小的、收了圈又走开的）；
 *   没画成圈的，和从前逐个种子一样；
 *   铺满以后有没有豁口、挪了转了里面变不变、碰上路和水怎么让。
 */
import { bundle } from "./node.mjs";
const { ASSETS, lotOf, closeUp, wouldFill, tideOf, placeAll, decode, encode, kitDefaults } = await bundle(`
export { ASSETS, kitDefaults } from "ROOT/src/assets";
export { lotOf, closeUp, wouldFill, tideOf } from "ROOT/src/engine/things/lot";
export { placeAll } from "ROOT/src/engine/things/placing";
export { decode, encode } from "ROOT/src/engine/paint/strokes";`);

let passed = 0;
const failed = [];
const check = (name, ok, detail = "") => {
  if (ok) passed++;
  else failed.push(name);
  console.log(ok ? "  过  " : "没过  ", name, detail);
};
const FILLS = [
    "flagstones",
    "brick-path",
    "gravel",
    "board-path",
    "wheat-field",
    "rapeseed-field",
    "stream",
    "log-path",
    "mosaic-path",
    "lawn-slabs",
  ],
  of = (id) => ASSETS.find((a) => a.id === id),
  usual = (a) => Object.fromEntries(a.knobs.map((k) => [k.key, k.at])),
  flat = { height: () => 0, inside: () => true },
  cm = (v) => Math.round(v * 100) / 100,
  /** 绕着 (0, 0) 画：两个半径，从哪开始、转多少弧度 */
  arc = (rx, rz, sweep, from = 0.4, n = 80) =>
    Array.from({ length: n + 1 }, (_, i) => {
      const a = from + (sweep * i) / n;
      return [cm(Math.cos(a) * rx), cm(Math.sin(a) * rz)];
    }),
  R = 0.3,
  lot = (points, more = {}, world = flat) => lotOf({ points, r: R, seed: 1, yaw: 0, ...more }, world, 0.3);

/* ---------- 算不算一圈 ---------- */
const whole = lot(arc(1, 1, 6.283)),
  near = (a, b, k) => Math.abs(a - b) < k;
check(
  "画一圈，铺到带子的外沿",
  !!whole && near(whole.most, 1.3, 0.04) && near(whole.area, Math.PI * 1.3 ** 2, 0.16),
  whole && [whole.most.toFixed(2), whole.area.toFixed(2)].join(),
);
const alike = (l) => !!l && near(l.area, whole.area, 0.2) && l.rims(0.1, 0.05).length === 1;
check("倒着画也一样", alike(lot(arc(1, 1, -6.283))));
check("差三十厘米没碰到，也合得上", alike(lot(arc(1, 1, 5.98))));
check("画过头四分之一圈，尾巴去掉", alike(lot(arc(1, 1, 7.8))));
check("差得太远不算", !lot(arc(1, 1, 5.2)) && !lot(arc(1, 1, 3.4)));
check(
  "收了圈又走开一大截，是一条路",
  !lot([...arc(1, 1, 6.283), [1.5, 0.5], [2.2, 0.6], [3.2, 0.7]]) && !!lot([...arc(1, 1, 6.283), [1.2, 0.5]]),
);
check(
  "比笔还窄的圈照旧当线",
  !lot(arc(0.29, 0.29, 6.283)) &&
    !lot([
      [0, 0],
      [1, 0],
      [2, 0],
      [2.1, 0.15],
      [2, 0.3],
      [1, 0.3],
      [0, 0.3],
    ]),
);
const eight = Array.from({ length: 120 }, (_, i) => {
    const a = (i / 119) * 6.2 + 1.6;
    return [cm(1.5 * Math.sin(a)), cm(0.85 * Math.sin(2 * a))];
  }),
  two = lot(eight);
check(
  "8 字两个圈都铺，中间没有假的边",
  !!two &&
    two.deep(...two.into(0.8, 0)) > 0.5 &&
    two.deep(...two.into(-0.8, 0)) > 0.5 &&
    two.deep(...two.into(0, 0)) > 0.2,
);
check(
  "只点四个角也行",
  !!lot([
    [-0.8, -0.6],
    [0.8, -0.6],
    [0.8, 0.6],
    [-0.8, 0.6],
    [-0.8, -0.55],
  ]),
);
check("正画着的先不铺", !lot(arc(1, 1, 6.283), { open: true }));
{
  /* 接头的地方不能有豁口：沿着画的那一圈走，处处都在里面，而且离边都差不多远 */
  const l = lot(arc(1, 1, 5.98)),
    far = arc(1, 1, 6.283).map(([x, z]) => l.deep(...l.into(x, z)));
  check(
    "接头那里没有豁口",
    Math.min(...far) > R * 0.6 && Math.max(...far) < R * 1.35,
    Math.min(...far).toFixed(2),
  );
}
/* 光标亮起来说“会铺满”的，松手一定铺满 */
{
  let lies = 0,
    said = 0;
  for (let k = 0; k < 60; k++) {
    const pts = arc(0.25 + (k % 12) * 0.09, 0.3 + (k % 7) * 0.12, 4.6 + (k % 11) * 0.3, k);
    if (!wouldFill(pts, R)) continue;
    said++;
    if (!lot(pts)) lies++;
  }
  check("说了会铺满的都铺满了", said > 15 && !lies, `${said} 次里 ${lies} 次没有`);
}

/* ---------- 不成圈的，一点没变 ---------- */
const world = { height: (x, z) => 0.05 * Math.sin(x) + 0.03 * z, inside: () => true },
  lines = [
    Array.from({ length: 50 }, (_, i) => [cm(i * 0.05 - 1.2), cm(0.3 * Math.sin(i * 0.105))]),
    Array.from({ length: 60 }, (_, i) => [cm(Math.cos(i * 0.07) * 1.1), cm(Math.sin(i * 0.07) * 0.9)]),
    [[0, 0]],
    arc(0.2, 0.2, 6.2),
  ],
  /** 摆在哪、多大、什么深浅，揉成一个数 */
  digest = (l) => {
    let h = 2166136261;
    const mix = (v) => (h = Math.imul(h ^ Math.round(v * 500), 16777619) >>> 0);
    for (const p of l.puts) [p.piece, ...p.m.elements, ...[p.tint ?? 1].flat()].forEach(mix);
    for (const f of l.feet) [f.x, f.z, f.rx, f.rz, f.bare ?? 0, f.trim ?? 0].forEach(mix);
    for (const q of l.pools ?? []) for (const b of q.beads) [b.x, b.z, b.r].forEach(mix);
    return h.toString(36);
  },
  /* 加这项功能之前拍下的（七种路是 12-26 重做以后重拍的）。哪一样本来的样子真的改了，就用 node tests/ring.mjs --print 重拍 */
  BEFORE = {
    flagstones: "1duq528 1sp8ydy ea0l1k 1oscf6e 1f0710f 1ocwrk6 lenv1x 1sa42je vzik7 1kwgb35 10ek74r quawrd",
    "brick-path": "br8ivx 17vmewd 140ebuc hie89s ud6rwf esff7s 1dtkp20 114n9tv 1s1xjpe sj65fv 1woffvg 85e9dh",
    gravel: "1vbx0d8 17o2ywi y3c0gr cisyx6 rt2qdm lpp5jo rdetkn 3oizk7 r23oir sq0zq8 n5q1p3 js07q5",
    "board-path": "txgfg0 70fnd2 19stfs6 w9o4h9 14cxlne 1jnbnal uo2i3w 1l9mk xaxzuw 7l4l4l 1w81p0f 1smpxph",
    "wheat-field": "1lepokx t96ocq vkbe5p 406zs 11mfe2c 5k0a8e rkxvmi tdzl61 46hben xm54ug kwt183 1xuxz7y",
    "rapeseed-field":
      "b4bm66 14bv1tr 1nxfqiu 1hfo79e 1m7o4uh 1qxi9i0 p1zent 1bqf46u 1gpzrvk 7h3x3c wibgnj xdbx87",
    stream: "1ockrna 1dh5gxd 1hycuf9 143qpwe mt1l62 1mnudsy 1x2iywt 1chtjxn 1rbn7pq pg3trq 8vrbrf 1ib7p41",
    "log-path": "1x8eeun 1o5sope 1dq3nwx u27o8c qmyr5s 1likar0 1bekntl 1ela9h0 1rn5sgd vx0i80 wdv1va lwexf2",
    "mosaic-path": "1semht2 1rbuokr 3hqay2 j4vw1z bzepv 10133yt x2umox 1fhk7da cls5ql 6r6bud 31z0rw 1fczlzo",
    "lawn-slabs": "1t6gze4 3sunzv ximwro rkghd6 eu9d84 ph8c88 wjkv8r 1nw2y33 1xb8v3u olgmcv 1wvmsnv 16on0tf",
  },
  now = Object.fromEntries(
    FILLS.map((id) => [
      id,
      lines
        .flatMap((points) =>
          [1, 2, 3].map((seed) =>
            digest(of(id).lay({ points, r: of(id).span, yaw: 0.7, seed }, usual(of(id)), world)),
          ),
        )
        .join(" "),
    ]),
  );
if (process.argv.includes("--print")) console.log(JSON.stringify(now, null, 2));
for (const id of FILLS) check(`${of(id).name}：没画成圈的和从前一样`, now[id] === BEFORE[id]);
for (const id of FILLS) {
  const a = of(id),
    site = { points: arc(0.9, 0.8, 6.2), r: a.span, yaw: 0.7, seed: 2 };
  check(
    `${a.name}：关掉“铺满”，画成圈也还是一条带子`,
    digest(a.lay(site, { ...usual(a), whole: false }, world)) ===
      digest(a.lay({ ...site, open: true }, usual(a), world)),
  );
}

/* ---------- 铺得满不满 ---------- */
const spot = (q) => [q.m.elements[12], q.m.elements[14]];
for (const id of FILLS) {
  const a = of(id),
    r = a.span,
    site = { points: arc(1 - r, 1 - r, 6.1), r, yaw: 0, seed: 4 },
    l = a.lay(site, usual(a), flat),
    pieces = [...a.pieces(usual(a)), ...(l.own ?? [])];
  if (id !== "stream") {
    const faces = [0, 1, 2].map((d) =>
      l.puts.reduce((n, p) => {
        const m = (pieces[p.piece].made ??= {});
        m[d] ??= (({ solid, leafy }) => (solid.idx.length + leafy.idx.length) / 3)(pieces[p.piece].make(d));
        return n + m[d];
      }, 0),
    );
    check(
      `${a.name}：两米见方不超过三万面，远处省得下来`,
      /* 木桩的年轮隔几米还看得见，远处那一级也留着，省得少一点 */
      /* 近处本来就省的，远处剩一千来个面也够了，和 assets.mjs 一样 */
      faces[0] < 30000 && faces[2] < Math.max(1300, faces[0] * (id === "log-path" ? 0.44 : 0.3)),
      faces.join("/"),
    );
  }
  /* 地上随便扎一针，离哪一块都不远；草也都让开了 */
  let bare = 0,
    grass = 0;
  for (let i = 0; i < 900; i++) {
    const x = ((i % 30) / 29) * 2 - 1,
      z = (Math.floor(i / 30) / 29) * 2 - 1;
    if (l.lot.deep(...l.lot.into(x, z)) < 0.06) continue;
    if (id !== "stream" && !l.puts.some((p) => Math.hypot(spot(p)[0] - x, spot(p)[1] - z) < 0.36)) bare++;
    /* 草缝石板的缝里本来就该是草 */
    if (
      id !== "lawn-slabs" &&
      !l.feet.some((f) => f.clear !== 0 && Math.hypot(f.x - x, f.z - z) < f.rx + (f.bare ?? 0) + 0.012)
    )
      grass++;
  }
  check(`${a.name}：里面没有空着的地方，草都让开了`, !bare && !grass, [bare, grass].join());
  /* 挪走、转过去，里面的一块都不换样 */
  const moved = a.lay(
      { ...site, points: site.points.map(([x, z]) => [x + 1.37, z - 0.42]), turn: 35 },
      usual(a),
      flat,
    ),
    kinds = (q, own) => q.puts.map((p) => p.piece + ":" + (own[p.piece]?.key ?? "")).join("|");
  check(
    `${a.name}：挪走、转个方向，里面还是那些`,
    moved.puts.length === l.puts.length &&
      kinds(moved, [...a.pieces(usual(a)), ...(moved.own ?? [])]) === kinds(l, pieces) &&
      l.puts.every((p, i) => {
        const [u, v] = l.lot.into(...spot(p)),
          [s, t] = moved.lot.into(...spot(moved.puts[i]));
        return Math.hypot(u - s, v - t) < 1e-6;
      }),
  );
}
/* 几种排法、几种花样，铺满时个个都要成立 */
for (const [id, ways] of [
  ["lawn-slabs", ["grid", "brick", "checker"]],
  ["mosaic-path", ["diamond", "ring", "wave"]],
])
  for (const way of ways) {
    const a = of(id),
      v = { ...usual(a), way },
      bad = [];
    let most = 0;
    for (const [n, points] of [
      arc(0.64, 0.64, 6.1),
      arc(1, 0.6, 6.1),
      eight,
      arc(0.42, 0.42, 6.1),
    ].entries()) {
      const l = a.lay({ points, r: a.span, yaw: 0, seed: 7 + n }, v, flat),
        pieces = [...a.pieces(v), ...(l.own ?? [])],
        made = new Map();
      /* 每一颗都在圈里：照着网格的点来查，不看它的中心 */
      let out = 0,
        faces = 0;
      for (const p of l.puts) {
        const q = pieces[p.piece];
        if (!made.has(p.piece)) made.set(p.piece, q.make(0));
        const { solid, leafy } = made.get(p.piece),
          e = p.m.elements;
        faces += (solid.idx.length + leafy.idx.length) / 3;
        for (let i = 0; i < solid.pos.length; i += 3) {
          const [x, y, z] = solid.pos.slice(i, i + 3);
          if (
            l.lot.deep(
              ...l.lot.into(e[0] * x + e[4] * y + e[8] * z + e[12], e[2] * x + e[6] * y + e[10] * z + e[14]),
            ) < -0.03
          )
            out++;
        }
      }
      if (!n) most = faces;
      if (!l.lot || l.puts.length < 12 || out) bad.push([n, l.puts.length, out].join("/"));
    }
    check(
      `${a.name}（${way}）：圆的、扁的、8 字、小的都铺得下，不伸出去`,
      !bad.length && most < 30000,
      [...bad, most].join(),
    );
  }
{
  const l = whole,
    tide = tideOf(l),
    [a, b, c] = [1.2, 0.6, 0.05].map((x) => tide(...l.into(x, 0)));
  check("从边往中间铺", a < b && b < c && c < 1500, [a, b, c].map(Math.round).join());
}

/* ---------- 碰到别的 ---------- */
const kit = kitDefaults(),
  stroke = (id, points, r, more = {}) => ({
    tool: "thing",
    r,
    a: 1,
    thing: { id, yaw: 0, seed: 5, ...more },
    points,
  }),
  place = (...l) => placeAll(decode(encode(l)), kit, flat, "ring", true),
  got = (list, id) => list.find((p) => p.asset === id),
  ring = arc(0.8, 0.8, 6.2),
  road = Array.from({ length: 24 }, (_, i) => [cm(2.4 - i * 0.1), 0.1]),
  inRing = (x, z) => Math.hypot(x, z) < 1.1 - 0.02;
for (const [first, second] of [
  [stroke("brick-path", ring, 0.3), stroke("flagstones", road, 0.24)],
  [stroke("flagstones", road, 0.24), stroke("brick-path", ring, 0.3)],
]) {
  const l = place(first, second),
    path = got(l, "flagstones"),
    slabs = path.laid.puts.filter((q) => path.pieces[q.piece].key.startsWith("flag|")),
    /* 石板自己的角伸没伸进广场 */
    over = slabs.filter((q) => {
      const [x, z] = spot(q),
        o = path.pieces[q.piece].key
          .split("|")
          .at(-1)
          .split(" ")
          .map((s) => s.split(",").map(Number));
      return o.some(([a, b]) => Math.hypot(x + a, z + b) < 1.1 - 0.03);
    });
  check(
    `路通进广场（${first.thing.id === "flagstones" ? "先" : "后"}画的路）：停在边上，不叠两层`,
    slabs.length > 5 && !over.length && Math.min(...slabs.map((q) => Math.hypot(...spot(q)))) < 1.4,
    over.length,
  );
  check(
    "广场自己一块不少",
    got(l, "brick-path").laid.puts.length ===
      got(place(stroke("brick-path", ring, 0.3)), "brick-path").laid.puts.length,
  );
}
{
  const inner = [
      [-0.4, 0],
      [0, 0.05],
      [0.4, 0],
    ],
    l = place(stroke("gravel", ring, 0.3), stroke("flagstones", inner, 0.2)),
    path = got(l, "flagstones");
  check(
    "整条画在里面的路，压在上头",
    path.laid.puts.length > 4 && !got(l, "gravel").laid.puts.some((q) => Math.hypot(...spot(q)) < 0.12),
  );
}
{
  const tree = place(stroke("flagstones", ring, 0.3), stroke("boulder", [[0.3, 0.2]], 0.5)),
    alone = place(stroke("flagstones", ring, 0.3));
  check(
    "石头底下不铺",
    got(tree, "flagstones").laid.puts.length < got(alone, "flagstones").laid.puts.length &&
      !got(tree, "flagstones").laid.puts.some((q) => Math.hypot(spot(q)[0] - 0.3, spot(q)[1] - 0.2) < 0.1),
  );
  const brook = place(
      stroke(
        "stream",
        Array.from({ length: 40 }, (_, i) => [cm(i * 0.1 - 2), 0.2]),
        0.24,
      ),
      stroke("brick-path", ring, 0.3),
    ),
    wet = got(brook, "brick-path").laid.puts.filter((q) => Math.abs(spot(q)[1] - 0.2) < 0.22);
  check(
    "溪水穿过广场，水里没有砖",
    !wet.length && got(brook, "brick-path").laid.puts.length > 60,
    wet.length,
  );
  const wall = place(
    stroke("flagstones", ring, 0.3),
    stroke(
      "picket-fence",
      [
        [-1.6, 0],
        [0, 0],
        [1.6, 0],
      ],
      0.2,
    ),
  );
  check("篱笆立在广场上，不开门", !got(wall, "picket-fence").pieces.some((q) => q.key.startsWith("gate")));
  const field = place(
    stroke("wheat-field", ring, 0.3),
    stroke(
      "gravel",
      road.map(([x]) => [x - 1.2, 0]),
      0.18,
    ),
  );
  check(
    "田里画一条路，麦子让开",
    got(field, "wheat-field").laid.puts.length > 10 &&
      !got(field, "wheat-field").laid.puts.some((q) => Math.abs(spot(q)[1]) < 0.18),
  );
}
{
  const l = got(place(stroke("stream", ring, 0.3)), "stream"),
    [pool] = l.laid.pools;
  check("湖是静水，岸石都在岸边", !pool.flow && pool.shore.length === 1 && l.laid.puts.length > 5);
  const over = place(
    stroke("stream", ring, 0.3),
    stroke(
      "flagstones",
      Array.from({ length: 34 }, (_, i) => [0.1, cm(1.7 - i * 0.1)]),
      0.22,
    ),
  );
  check(
    "路穿过湖，一样架桥",
    got(over, "flagstones").pieces.some((q) => q.key.includes("bridge")),
  );
  const wiped = placeAll(
    [stroke("stream", ring, 0.3), { tool: "eraser", r: 0.5, a: 1, points: [[1, 0]] }],
    kit,
    flat,
    "ring",
    true,
  );
  check(
    "橡皮擦湖，擦到哪岸退到哪",
    got(wiped, "stream").laid.pools[0].wiped.length === 1 &&
      got(wiped, "stream").laid.pools[0].beads.every((b) => Math.hypot(b.x - 1, b.z) > 0.4),
  );
}
{
  /* 压着地块的边：整片收在里面，外沿的草帘不断 */
  const edge = (x, z) => Math.min(2.7 - Math.abs(x), 1.8 - Math.abs(z)),
    plot = { height: () => 0, inside: (x, z) => edge(x, z) > 0, edge, hang: 0.27 };
  for (const id of FILLS) {
    const a = of(id),
      l = a.lay(
        { points: arc(1, 1, 6.2).map(([x, z]) => [cm(x + 2), cm(z + 1)]), r: a.span, yaw: 0, seed: 3 },
        usual(a),
        plot,
      ),
      out = Math.min(...l.feet.filter((f) => !f.shy).map((f) => edge(f.x, f.z) - f.rx - (f.bare ?? 0)));
    check(`${a.name}：压着地块的边，收在里面`, !!l.lot && out > 0.02, out.toFixed(2));
  }
}
console.log(`画圈铺满：过了 ${passed} 项${failed.length ? "，没过：" + failed.join("、") : ""}`);
if (failed.length) process.exitCode = 1;
