/** 水边一类：湖、溪、谷、码头、沙滩 */
import {
  around,
  backing,
  castOf,
  corners,
  lamp,
  posies,
  posy,
  scatter,
  tree,
  walk,
  type Cast,
} from "../parts";
import { assetOf } from "../../../assets";
import type { Plan } from "../plan";
import { shore, yard } from "./yards";

/** 溪水那个文件被删掉了，就没有水：改摆一处院子 */
const dry = () => !assetOf("stream");

/** 湖边：水在当中偏一侧，屋子站在后岸，码头伸进水里，船挨着码头，长椅朝着水 */
export const lakeside = (
  s: Plan,
  c: Cast & { dock?: number; boat?: string; inside?: string; /** 湖比平常大几成 */ big?: number } = {},
) => {
  if (dry()) return yard(s, c);
  const w = castOf(c),
    big = c.big ?? 1;
  s.spread();
  s.view = s.wide
    ? [
        [-1.8, 3.1 + (big - 1) * 2, 8.4],
        [0.2, 0.4 - (big - 1) * 0.3, -0.7 + (big - 1) * 0.8],
      ]
    : [
        [-1.3, 3.5, 6.1],
        [0.02, 0.24, -0.1],
      ];
  s.wet = true;
  s.star(w.hero, s.of(-128, -108), s.of(-74, -58), { turn: s.of(16, 30), roam: 0 });
  const p = s.fill(
    "stream",
    66 + (big - 1) * 60,
    22 + (big - 1) * 50,
    s.of(126, 140) * big,
    s.of(66, 76) * big,
    { r: 20, wobble: 0.1, turn: s.of(-4, 12), roam: 4 },
  );
  if (!p) return backing(s, w.trees);
  const h = s.hero;
  s.draw(w.path, [h?.door ?? [-120, -30], [-122, 34], [-104, 88], [-70, s.wide ? 236 : 168]], {
    k: 0.78,
    roam: 6,
  });
  if (s.odds(c.dock ?? 0.7)) {
    const l = s.draw(
      "dock",
      [
        [p.x - p.rx - 14, p.z + 26],
        [p.x - p.rx * 0.28, p.z + 6],
      ],
      { k: 0.84, roam: 0, ends: 4 },
    );
    if (l)
      s.set(c.boat ?? "rowboat raft", p.x - p.rx * 0.12, p.z + 38, {
        k: 0.8,
        turn: 66,
        roam: 8,
        on: "water",
      });
  } else
    s.set(c.boat ?? "rowboat raft", p.x + p.rx * 0.1, p.z + 10, { k: 0.8, turn: 70, roam: 14, on: "water" });
  shore(s, p, c.inside ?? "lily lotus", "reeds reeds mossy-stone boulder iris");
  tree(s, w.trees, 172, -84, 18, 1.04);
  tree(s, w.trees, 40, -112, 16, 0.86);
  if (s.odds(0.6)) tree(s, w.trees, -206, -108, 16, 0.86);
  if (s.wide) for (const x of [-250, 262]) tree(s, w.trees, x, s.of(-150, -90), 30, 1.05);
  s.seek("bench *near", -28, -66, 22, { k: 0.78, turn: 22 });
  lamp(s, w.lamp, 0.34);
  around(s, w.near, 2);
  corners(s, w.far, w.flowers);
  posies(s, w.flowers, 3);
};

/** 溪上：水横着过前半边，路从上面过去，自己架起一座桥；主角在对岸 */
export const brook = (s: Plan, c: Cast & { ford?: boolean } = {}) => {
  if (dry()) return yard(s, c);
  const w = castOf(c),
    tilt = s.of(12, 34),
    F = s.wide ? 400 : 246;
  s.spread();
  s.view = s.wide
    ? [
        [-1.7, 3.1, 8.5],
        [0, 0.5, -0.6],
      ]
    : [
        [-1.4, 3.15, 6.1],
        [0.02, 0.28, -0.1],
      ];
  s.wet = true;
  s.star(w.hero, s.of(-86, -62), s.of(-74, -62), { turn: s.of(8, 22), roam: 0 });
  const h = s.hero,
    z = Math.max((h?.door[1] ?? 0) + 34, 24);
  const l = s.draw(
    "stream",
    [
      [-F, z - tilt],
      [-96, z - tilt * 0.3 + s.of(-9, 9)],
      [70, z + tilt * 0.3 + s.of(-9, 9)],
      [F, z + tilt],
    ],
    { k: 0.98, roam: 6 },
  );
  walk(s, w.path, { bend: 46 });
  backing(s, w.trees);
  if (l)
    for (const [t, q] of [
      [0.3, 1],
      [0.68, -1],
      [0.78, 1],
      [0.22, -1],
    ]) {
      const p = s.along(l, t, q * 40);
      s.seek("reeds mossy-stone iris hosta reeds fern", p.x, p.z, 14, { k: s.of(0.62, 0.9), again: true });
    }
  lamp(s, w.lamp, 0.7);
  around(s, w.near, 2);
  scatter(s, w.far, w.flowers, 2);
  corners(s, w.far, w.flowers);
  posies(s, w.flowers, 3);
};

/** 溪谷：水从后面弯到前面，两岸石头和树一层层让开 */
export const valley = (s: Plan, c: Cast & { fall?: boolean } = {}) => {
  if (dry()) return yard(s, c);
  const w = castOf(c),
    [B, F] = s.wide ? [-300, 420] : [-150, 200];
  s.spread();
  s.view = s.wide
    ? [
        [0.7, 2.9, 8.5],
        [0.1, 0.5, -0.8],
      ]
    : [
        [0.5, 3.1, 6.2],
        [0.05, 0.3, -0.1],
      ];
  const l = s.draw(
    "stream",
    [
      [s.of(96, 124), B],
      [66, -66],
      [s.of(-6, 14), 12],
      [s.of(36, 58), 78],
      [s.of(-14, 14), F],
    ],
    { k: 1.08, roam: 8 },
  );
  s.wet = true;
  s.star(w.hero, s.of(-126, -104), s.of(-62, -46), { turn: s.of(14, 30), roam: 0 });
  const h = s.hero;
  if (h)
    s.draw(
      w.path,
      [
        h.door,
        [h.door[0] + h.out[0] * 40, h.door[1] + h.out[1] * 40],
        [s.of(-92, -76), 92],
        [-104, s.wide ? 236 : 168],
      ],
      { k: 0.74, roam: 6 },
    );
  if (l)
    for (const [t, q, k] of [
      [0.36, -1, 0.7],
      [0.44, 1, 0.6],
      [0.54, -1, 0.56],
      [0.6, 1, 0.66],
      [0.68, -1, 0.5],
      [0.74, 1, 0.5],
    ]) {
      const p = s.along(l, t, q * s.of(44, 56));
      s.seek("mossy-stone boulder fern reeds hosta stacked-stone iris", p.x, p.z, 12, { k, again: true });
    }
  tree(s, w.trees, 168, -84, 16, 1.06);
  tree(s, w.trees, -190, -104, 16, 0.96);
  tree(s, w.trees, 14, -118, 14, 0.8);
  tree(s, w.trees, 196, 8, 14, 0.76);
  if (s.wide) for (const x of [-270, -120, 60, 270]) tree(s, w.trees, x, s.of(-210, -170), 34, 1.05);
  lamp(s, w.lamp, 0.4);
  around(s, w.near, 2);
  s.seek(w.far, 128, 74, 26, { k: 0.7 });
  corners(s, w.far, w.flowers);
  posies(s, w.flowers, 4);
};

/** 码头：水占去右前方一大片，两条栈桥伸出去，船拴在当中，木箱木桶堆在岸上 */
export const harbour = (s: Plan, c: Cast & { second?: string } = {}) => {
  if (dry()) return yard(s, c);
  const w = castOf(c);
  s.spread(1.6, 1.24);
  s.view = [
    [-2.5, 3.1, 8.3],
    [0.35, 0.45, -0.8],
  ];
  s.wet = true;
  s.star(w.hero, -142, -74, { turn: s.of(26, 40), roam: 6 });
  s.set(c.second ?? w.hero, 24, -122, { k: 0.78, turn: s.of(4, 16), roam: 10 });
  const p = s.fill("stream", 116, 34, 176, 98, { r: 22, wobble: 0.08, turn: 6, roam: 4 });
  if (!p) return;
  for (const [z, l, k] of [
    [2, 96, 0.9],
    [70, 74, 0.82],
  ]) {
    const x = p.x - p.rx + (z > 40 ? 26 : 8);
    s.draw(
      "dock",
      [
        [x - 30, z + 12],
        [x + l, z],
      ],
      { k, roam: 0, ends: 4 },
    );
  }
  s.set("rowboat", p.x - p.rx + 88, 38, { k: 0.86, turn: 78, roam: 6, on: "water" });
  s.set("sailboat rowboat raft", p.x + 26, 62, { k: 0.86, turn: 24, roam: 16, on: "water" });
  s.set("canoe raft rowboat", p.x + 66, -14, { k: 0.8, turn: -30, roam: 14, on: "water", skip: 0.3 });
  s.draw(w.path, [s.hero?.door ?? [-130, -30], [-104, 26], [-116, 104], [-150, 236]], { k: 0.86, roam: 8 });
  for (const [x, z] of [
    [-76, -24],
    [-66, 40],
    [-54, -52],
  ])
    s.seek("crate barrel crate barrel *near:coast", x, z, 20, { k: 0.86, again: true });
  s.seek(w.lamp, -76, 92, 14, { k: 0.9 });
  tree(s, w.trees, -218, -140, 20, 1.02);
  tree(s, w.trees, 196, -110, 26, 1);
  if (s.odds(0.6)) tree(s, w.trees, -226, 20, 18, 0.86);
  shore(s, p, "lily", "reeds boulder boulder flat-stone", 0.6);
  around(s, w.near, 2);
  corners(s, w.far, w.flowers);
  posies(s, w.flowers, 3);
};

/** 沙滩：泥土笔刷出一片软边的沙，水在前面，椰子树、伞、布 */
export const beach = (s: Plan, c: Cast & { dock?: boolean } = {}) => {
  if (dry()) return yard(s, c);
  const w = castOf(c);
  s.spread(1.6, 1.22);
  s.view = [
    [-2.6, 2.9, 8.2],
    [0.3, 0.5, -0.8],
  ];
  /* 沙子一直铺到水底下，水边才没有一圈草 */
  for (const [r, l] of [
    [
      92,
      [
        [-170, 118],
        [-30, 50],
        [110, -8],
        [240, -40],
      ],
    ],
    [
      92,
      [
        [-150, 190],
        [-20, 130],
        [120, 90],
        [240, 40],
      ],
    ],
  ] as [number, [number, number][]][])
    s.paint("soil", r, l, 45);
  s.wet = true;
  s.star(w.hero, s.of(-96, -70), -104, { turn: s.of(8, 20), roam: 6 });
  const p = s.fill("stream", 132, 84, 162, 92, { r: 22, wobble: 0.07, turn: 14, roam: 4 });
  if (p) {
    s.set("rowboat raft", p.x - 40, p.z + 8, { k: 0.92, turn: 40, roam: 18, on: "water" });
    s.set("sailboat raft rowboat", p.x + 60, p.z - 24, {
      k: 0.8,
      turn: -20,
      roam: 18,
      on: "water",
      skip: 0.4,
    });
    if (c.dock ?? s.odds(0.5))
      s.draw(
        "dock",
        [
          [p.x - p.rx - 16, p.z - 40],
          [p.x - p.rx * 0.42, p.z - 28],
        ],
        { k: 0.84, roam: 0, ends: 4 },
      );
  }
  s.set("parasol", -112, 26, { k: 0.92, turn: 20, roam: 16 });
  s.set("picnic hammock", -64, 82, { k: 0.84, turn: 14, roam: 14 });
  s.draw("board-path stepping-stones", [s.hero?.door ?? [-80, -60], [-60, -14], [-22, 26]], {
    k: 0.78,
    roam: 6,
  });
  tree(s, w.trees, -208, 8, 18, 1);
  tree(s, w.trees, 88, -136, 18, 0.9);
  tree(s, w.trees, 34, -128, 18, 1.02);
  if (s.odds(0.6)) tree(s, w.trees, 150, -92, 18, 0.86);
  for (const [x, z, k] of [
    [96, -46, 0.94],
    [150, -34, 0.6],
    [-166, 126, 0.56],
  ])
    s.seek(w.far, x, z, 18, { k, again: true });
  s.seek(w.near, -140, 78, 26, { k: 0.8 });
  s.seek(w.near, -10, -58, 26, { k: 0.8 });
  posy(s, w.flowers, -186, 62, 2, 0.9);
  posy(s, w.flowers, 60, -66, 2, 0.8);
};
