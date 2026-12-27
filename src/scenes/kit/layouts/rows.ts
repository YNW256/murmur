/** 成行成列一类：巷子、集市、果园、菜园、田、林荫道 */
import {
  around,
  backing,
  castOf,
  corners,
  lamp,
  lights,
  posies,
  posy,
  scatter,
  tree,
  twins,
  walk,
  type Cast,
} from "../parts";
import type { Pt } from "../draw";
import type { Plan, Spot } from "../plan";

/**
 * 巷子：两边房子错开着、脸朝着路，房子和房子之间用矮墙或篱笆接上，路灯站在墙根，门口摆花盆。
 * 路铺得宽，房子挨得近，走进去两边都是满的。只在草坡上摆得开
 */
export const lane = (s: Plan, c: Cast & { sides?: string; strings?: number; end?: string } = {}) => {
  const w = castOf(c),
    /* 巷子两边得是人住的房子，不能站一排塔 */
    sides = c.sides ?? "timbered-house cottage turret-house bakery thatched-cottage timbered-house hut";
  s.spread(1.6, 1.16);
  s.view = [
    [0.5, 2.5, 9.2],
    [-0.05, 0.95, -0.9],
  ];
  const l = s.draw(
    w.path,
    [
      [s.of(10, 24), 300],
      [s.of(-10, 4), 130],
      [s.of(2, 14), 10],
      [s.of(-10, 6), -110],
      [s.of(10, 24), -262],
    ],
    { k: 1.36, roam: 5 },
  );
  if (!l) return;
  s.star(c.end ?? w.hero, 8, -268, { k: 1, turn: 2, roam: 6, home: true, over: 140 });
  s.hero = undefined;
  const homes: Spot[] = [];
  for (const [q, z, k] of [
    [-1, 52, 0.88],
    [1, 6, 0.9],
    [-1, -106, 0.9],
    [1, -154, 0.9],
  ]) {
    const h = s.set(sides, q * 112, z, {
      k,
      turn: -q * 62,
      roam: 5,
      spin: 5,
      loose: true,
      home: true,
      over: 140,
      many: true,
      tight: 0.7,
    });
    if (h) homes.push(h);
  }
  /* 门口两边：花盆、木桶，贴着墙根 */
  for (const h of homes) {
    const [a, b] = [s.porch(h, 1), s.porch(h, -1, 54)];
    s.seek("pot pots flower-bed barrel", a.x, a.z, 8, { k: 0.76, turn: a.turn, again: true });
    if (s.odds(0.8)) s.seek(w.near, b.x, b.z, 10, { k: 0.74, turn: b.turn });
  }
  /*
   * 靠前那座的门前用矮墙围出一小块院子，墙拐个弯朝着人；墙里一棵树，墙外一溜花。
   * 两座房子的夹缝里只放一盏灯、几朵花：那里砌墙从外头看不见，白画
   */
  const strip = s.cast(w.fence, { line: true, again: true });
  for (const q of [-1, 1]) {
    const [near, far] = homes.filter((h) => h.x * q > 0).sort((a, b) => b.z - a.z);
    if (!near) continue;
    const from = near.z + near.hx + 8,
      z = from + 21,
      x = q * 84,
      /* 灯站在路沿和篱笆正中间：绿篱厚，照着固定的地方放就挤没了 */
      light = (z: number) => {
        const road = s.along(l, 0.5).x,
          edge = s.lanes.find((r) => r.p === l)?.r ?? 34,
          at = (road + q * edge + x - q * 10) / 2;
        return (
          s.seek(w.lamp, at, z, 5, { k: 0.84, turn: 0, again: true, loose: true }) ??
          s.seek(w.lamp, at, z + 26, 14, { k: 0.8, turn: 0, again: true, loose: true })
        );
      };
    if (strip)
      s.draw(
        strip,
        [
          [x + s.of(-3, 3), from],
          [x, from + 42],
          [q * 96, from + 54],
          [q * 150, from + 56],
          [q * 214, from + 40],
        ],
        { k: 0.86, roam: 0 },
      );
    light(z + 8);
    s.seek(w.near, x - q * 20, z - 20, 12, { k: 0.76, turn: -q * 70 });
    tree(s, w.trees, q * 176, z - 8, 16, 0.86);
    posy(s, w.flowers, q * 126, z + 56, 3, 0.86);
    if (!far) continue;
    const v = (near.z - near.hx + far.z + far.hx) / 2;
    light(v);
    posy(s, w.flowers, x - q * 18, v + 20, 2, 0.76);
  }
  const n = s.odds(c.strings ?? 0.6) ? 2 : 0;
  for (let i = 0; i < n; i++) lights(s, 0.42 + i * 0.2, 56);
  for (const [x, z, k] of [
    [-196, -210, 1.1],
    [196, -226, 1.1],
  ])
    tree(s, w.trees, x, z, 18, k);
};

/** 集市：小摊两边排开，脸朝着中间的路，尽头一座房子 */
export const market = (s: Plan, c: Cast & { stall?: string } = {}) => {
  const w = castOf(c);
  s.spread(1.55, 1.22);
  s.view = [
    [-1.7, 2.6, 8.4],
    [0.05, 0.7, -0.8],
  ];
  const l = s.draw(
    w.path,
    [
      [s.of(-34, -14), 268],
      [s.of(-10, 4), 130],
      [6, 26],
      [s.of(-6, 6), -70],
      [s.of(8, 24), -170],
    ],
    { k: 1.16, roam: 5 },
  );
  if (!l) return;
  s.star(w.hero, s.of(-10, 34), -186, { k: 1, turn: -4, roam: 6, home: true, over: 140 });
  /* 两排摊子不挡着看路 */
  s.hero = undefined;
  for (const [q, z] of [
    [-1, 54],
    [1, 20],
    [-1, -70],
    [1, -106],
  ])
    s.set(c.stall ?? "market-stall market-stall market-stall *near:festival", q * 100, z, {
      k: 0.82,
      turn: -q * 54,
      roam: 6,
      spin: 7,
    });
  for (const t of [0.4, 0.62]) lights(s, t, 50);
  for (const [x, z] of [
    [-52, 92],
    [60, 74],
    [-56, -10],
    [58, -36],
  ])
    s.seek("barrel crate pots cart *near", x, z, 16, { k: 0.82, again: true });
  s.seek("bench", -134, 104, 18, { k: 0.84, turn: 30 });
  s.seek(w.lamp, 62, 108, 16, { k: 0.9 });
  s.seek(w.near, 152, 78, 24, { k: 0.86 });
  for (const [x, z, k] of [
    [-216, -26, 1.1],
    [226, -40, 1.05],
    [-160, -178, 1.1],
    [176, -186, 1.1],
  ])
    tree(s, w.trees, x, z, 20, k);
  s.seek("flower-bed *flower", 168, 116, 20, { k: 0.9 });
  posies(s, w.flowers, 2);
};

/** 果园：树排成行，中间一条走车的路，梯子靠着树，箱子堆在脚下 */
export const orchard = (s: Plan, c: Cast & { row?: string } = {}) => {
  const w = castOf(c),
    row = s.cast(c.row ?? "fruit-tree plum-tree flower-tree", { again: true });
  s.spread(1.6, 1.24);
  s.view = [
    [1.5, 2.6, 8.6],
    [-0.15, 0.62, -0.9],
  ];
  walkThrough(s, w.path);
  s.star(w.hero, s.of(-26, 4), -176, { k: 0.92, turn: 6, roam: 8 });
  s.hero = undefined;
  if (row)
    for (const [i, x] of [-196, -92, 88, 192].entries())
      for (const [j, z] of [-100, -14, 78].entries()) {
        /* 最前面靠里的两棵不种，好让人看进去 */
        if (j === 2 && (i === 1 || i === 2)) continue;
        s.seek(row, x + s.of(-7, 7), z + (i % 2) * 14 + s.of(-6, 6), 5, {
          k: s.of(0.72, 0.82),
          again: true,
          loose: true,
        });
      }
  s.seek("ladder", -92, 34, 18, { k: 0.92, turn: 24 });
  s.seek("cart", 34, 44, 18, { k: 0.92, turn: -40 });
  for (const [x, z] of [
    [-62, 66],
    [-80, 92],
    [74, 64],
    [-128, 40],
  ])
    s.seek("crate barrel crate *near:farm", x, z, 16, { k: 0.84, again: true });
  s.seek("beehive", 140, 30, 20, { k: 0.86 });
  hemFar(s, w.fence);
  posies(s, w.flowers, 4);
  corners(s, w.far, w.flowers);
};
const walkThrough = (s: Plan, who: string) =>
  s.draw(
    who,
    [
      [s.of(26, 50), 272],
      [s.of(0, 14), 130],
      [s.of(-14, 0), 0],
      [s.of(-4, 12), -140],
    ],
    { k: 0.98, roam: 6 },
  );
/** 两边各一道矮篱笆，把一片地收住 */
const hemFar = (s: Plan, who: string) => {
  const id = s.cast(who, { line: true, again: true });
  if (id)
    for (const q of [-1, 1])
      s.draw(
        id,
        [
          [q * 292, 30],
          [q * 268, -120],
          [q * 130, -186],
        ],
        { k: 1, roam: 8 },
      );
};

/** 菜园：一格一格的菜地，中间留走道，棚子在后面，矮篱笆围着 */
export const plots = (s: Plan, c: Cast & { beds?: string } = {}) => {
  const w = castOf(c);
  s.spread();
  s.view = s.wide
    ? [
        [-1.5, 3.3, 8.1],
        [0.1, 0.4, -0.5],
      ]
    : [
        [-1.2, 3.5, 5.9],
        [0.04, 0.26, -0.06],
      ];
  s.star(w.hero, s.of(-112, -96), -64, { turn: s.of(12, 24), roam: 0 });
  const h = s.hero;
  s.draw(w.path, [h?.door ?? [-100, -20], [-52, 26], [-30, 80], [-44, s.wide ? 236 : 168]], {
    k: 0.78,
    roam: 5,
  });
  for (const [x, z] of [
    [34, -40],
    [112, -44],
    [40, 24],
    [120, 22],
    [46, 88],
    [128, 86],
  ])
    s.set(c.beds ?? "veg-plot", x, z, { k: 0.62, turn: 4, roam: 5, spin: 5, skip: 0.12 });
  s.seek("scarecrow", 82, -8, 16, { k: 0.86, turn: -10, loose: true });
  hem(s, w.fence);
  tree(s, w.trees, 176, -100, 16, 0.96);
  tree(s, w.trees, -204, -108, 14, 0.8);
  if (s.wide) for (const x of [-60, 60, 270]) tree(s, w.trees, x, -178, 34, 1.05);
  around(s, w.near, 3);
  s.seek("barrel *near:farm", 186, 34, 18, { k: 0.76 });
  lamp(s, w.lamp, 0.3);
  posies(s, w.flowers, 4);
  corners(s, w.far, w.flowers);
};
const hem = (s: Plan, who: string) =>
  s.draw(
    who,
    [
      [204, -96],
      [214, 20],
      [204, 124],
      [96, 130],
      [2, 128],
    ],
    { k: 0.9, roam: 4, skip: 0.2 },
  );

/** 田：几大块庄稼、花，路从当中走过去，主角在尽头。只在草坡上摆得开 */
export const fields = (s: Plan, c: Cast & { crops?: string[]; loose?: boolean } = {}) => {
  const w = castOf(c),
    crops = c.crops ?? ["wheat-field", "rapeseed-field", "wheat-field"];
  s.spread(1.6, 1.26);
  s.view = [
    [2.2, 2.7, 8.6],
    [-0.2, 0.6, -1],
  ];
  const road: Pt[] = [
    [s.of(18, 40), 270],
    [s.of(-10, 6), 130],
    [s.of(-24, -8), 10],
    [s.of(6, 20), -96],
    [-20, -170],
  ];
  s.star(w.hero, s.of(-104, -78), -158, { k: 0.98, turn: 18, roam: 8 });
  s.hero = undefined;
  s.draw(w.path, road, { k: 0.98, roam: 5 });
  for (const [i, [x, z, rx, rz]] of (
    [
      [-128, 14, 84, 76],
      [116, 26, 86, 62],
      [116, -92, 78, 38],
    ] as const
  ).entries())
    s.fill(crops[i % crops.length], x, z, rx, rz, { r: 24, square: 0.8, turn: s.of(-6, 6), roam: 4 });
  s.set("scarecrow", 118, 24, { k: 0.98, turn: -14, roam: 16, on: "crop", loose: true });
  for (const [x, z] of [
    [44, 74],
    [-32, 104],
    [38, -30],
    [-24, -66],
  ])
    posy(s, w.flowers, x, z, 2, 0.86);
  s.seek("cart", 52, 108, 16, { k: 0.86, turn: -40 });
  s.seek("signpost", 62, 146, 14, { k: 0.86, turn: -10 });
  s.seek("crate *near:farm", -44, 128, 16, { k: 0.86 });
  tree(s, w.trees, -236, -70, 18, 1.1);
  tree(s, w.trees, 226, -60, 18, 1.04);
  tree(s, w.trees, 90, -190, 24, 1);
  corners(s, w.far, w.flowers);
};

/** 林荫道：一条路往里走，两边成对的树或者花，尽头站着主角 */
export const avenue = (
  s: Plan,
  c: Cast & { rows?: string; low?: boolean; count?: number; size?: number; gap?: number } = {},
) => {
  const w = castOf(c),
    [F, B] = s.wide ? [280, -190] : [168, -84];
  s.spread(1.55, 1.24);
  s.view = s.wide
    ? [
        [0.55, 2.2, 8.9],
        [0, 0.75, -1],
      ]
    : [
        [0.5, 2.6, 6.4],
        [0, 0.38, -0.12],
      ];
  const l = s.draw(
    w.path,
    [
      [s.of(12, 34), F],
      [s.of(-20, -6), F * 0.45],
      [s.of(2, 16), -10],
      [0, B + 34],
    ],
    { k: 0.9, roam: 5 },
  );
  s.star(w.hero, 0, B - (s.wide ? 26 : 8), { k: 0.94, turn: 0, roam: 4, over: 96 });
  s.hero = undefined;
  const row = s.cast(c.rows ?? w.trees, { again: true });
  if (l && row) {
    const n = c.count ?? 5,
      size = c.size ?? 0.82,
      off = c.gap ?? (c.low ? 40 : 82);
    for (let i = 0; i < n; i++)
      for (const q of [1, -1]) {
        const p = s.along(
          l,
          (c.low ? 0.12 : 0.24) + (i / n) * 0.72 + (q > 0 ? 0.04 : 0),
          q * (off + s.of(-5, 5)),
        );
        s.seek(row, p.x, p.z, c.low ? 5 : 8, {
          k: size * s.of(0.92, 1.08),
          again: true,
          turn: s.of(-40, 40),
        });
      }
  }
  if (s.odds(0.6)) twins(s, w.pair, 0.8, 0.72);
  lamp(s, w.lamp, 0.46);
  s.seek("bench *near", 66, 40, 18, { k: 0.8, turn: -50 });
  backing(s, w.trees, 0.7);
  scatter(s, w.far, w.flowers, 3);
  corners(s, w.far, w.flowers);
  if (!c.low) posies(s, w.flowers, 4);
};

/** 给“随机生成”用：主角站好以后，手边再添几样 */
export const homestead = (s: Plan, c: Cast = {}) => {
  const w = castOf(c);
  s.spread();
  s.star(w.hero, s.of(-60, -30), -52, { turn: 12, roam: 0 });
  walk(s, w.path);
  s.fill("wheat-field rapeseed-field *flower", 122, 22, s.of(62, 76), s.of(38, 48), {
    r: 22,
    square: 0.8,
    turn: -8,
  });
  s.set("scarecrow", 122, 20, { k: 0.9, turn: -14, roam: 12, on: "crop", loose: true });
  backing(s, w.trees);
  around(s, w.near, 3);
  lamp(s, w.lamp, 0.3);
  scatter(s, w.far, w.flowers, 2);
  corners(s, w.far, w.flowers);
  posies(s, w.flowers, 3);
};
