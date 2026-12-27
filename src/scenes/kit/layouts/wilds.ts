/** 野外一类：空地、坡顶、废墟、营地、路口 */
import { backing, castOf, corners, lamp, posies, posy, scatter, tree, type Cast } from "../parts";
import type { Plan } from "../plan";

/** 林间空地：树在后面和两旁围成半圈，当中一样东西，脚边一圈小的 */
export const glade = (s: Plan, c: Cast & { circle?: string; count?: number; size?: number } = {}) => {
  const w = castOf(c);
  s.spread();
  s.view = s.wide
    ? [
        [0.9, 2.5, 8.2],
        [0, 0.55, -0.7],
      ]
    : [
        [0.9, 2.7, 6.2],
        [0, 0.34, -0.1],
      ];
  s.star(w.hero, s.of(-14, 10), -34, { turn: s.of(-8, 10), roam: 0, over: 76 });
  const h = s.hero;
  s.draw(
    w.path,
    [h ? h.door : [0, 0], [s.of(14, 30), 54], [s.of(-24, -8), 104], [s.of(8, 40), s.wide ? 236 : 168]],
    { k: 0.76, roam: 6 },
  );
  /* 半圈树：两旁近一些、矮一些 */
  for (const [a, r, k] of [
    [198, 196, 0.86],
    [228, 176, 1.02],
    [262, 134, 0.94],
    [292, 142, 1],
    [322, 186, 1.04],
    [346, 200, 0.82],
  ]) {
    const t = (a * Math.PI) / 180;
    tree(s, w.trees, Math.cos(t) * r, Math.sin(t) * r * 0.72 + 8, 12, k);
  }
  if (s.wide) for (const x of [-240, -80, 90, 250]) tree(s, w.trees, x, s.of(-200, -160), 30, 1.1);
  /* 脚边一圈小的：蘑菇、花、石头 */
  const ringed = s.cast(c.circle ?? "mushrooms *flower", { again: true });
  if (ringed && h) {
    const n = c.count ?? 7;
    for (let i = 0; i < n; i++) {
      const t = ((i / n) * 300 + 120 + s.of(-8, 8)) * (Math.PI / 180);
      s.seek(ringed, h.x + Math.cos(t) * (h.r + 40), h.z + 16 + Math.sin(t) * (h.r + 26) * 0.8, 6, {
        k: (c.size ?? 0.72) * s.of(0.7, 1.1),
        again: true,
      });
    }
  }
  s.seek(w.near, -104, 34, 24, { k: 0.82 });
  s.seek(w.near, 108, 30, 24, { k: 0.8 });
  lamp(s, w.lamp, 0.5);
  scatter(s, w.far, w.flowers, 3);
  corners(s, w.far, w.flowers);
  posies(s, w.flowers, 3);
};

/** 坡顶：主角一个人站在高处当中，长长的路弯上去，树少，天多 */
export const hilltop = (s: Plan, c: Cast & { lone?: string } = {}) => {
  const w = castOf(c);
  s.spread(1.6, 1.34);
  s.view = [
    [1.9, 1.7, 9],
    [-0.1, 1.1, -0.9],
  ];
  s.star(w.hero, s.of(-34, -14), s.of(-104, -86), {
    k: 1.06 * w.grand,
    turn: s.of(4, 14),
    roam: 0,
  });
  const h = s.hero;
  s.draw(
    w.path,
    [h?.door ?? [0, -50], [s.of(4, 22), 4], [s.of(-52, -28), 66], [s.of(18, 44), 132], [s.of(-20, 4), 280]],
    { k: 0.94, roam: 8 },
  );
  tree(s, c.lone ?? w.trees, s.of(104, 132), -98, 12, 1.14);
  if (s.odds(0.6)) tree(s, w.trees, -186, -132, 24, 1);
  if (s.odds(0.5))
    s.draw(
      w.fence,
      [
        [-250, 10],
        [-150, -24],
        [-92, -40],
      ],
      { k: 1, roam: 8 },
    );
  /* 点了名的（看星星的望远镜）一定要有，头一个地方放不下就换一边 */
  const near = c.near ?? "bench *near";
  s.seek(near, 74, -44, 20, { k: 0.9, turn: -30 }) ??
    s.seek(near, 104, 6, 34, { k: 0.9, turn: -30 }) ??
    s.seek(near, -112, 0, 40, { k: 0.9, turn: 30 });
  lamp(s, w.lamp, 0.22);
  scatter(s, w.far, w.flowers, 3);
  corners(s, w.far, w.flowers);
  posies(s, w.flowers, 7);
};

/** 废墟：石头主角在当中，柱子围成断断续续的一圈，倒了几根，草和蕨长在脚下 */
export const ruin = (s: Plan, c: Cast & { posts?: string; count?: number } = {}) => {
  const w = castOf(c);
  s.spread(1.55, 1.3);
  s.view = s.wide
    ? [
        [-1.9, 2.9, 8.2],
        [0.05, 0.6, -0.7],
      ]
    : [
        [-1.4, 3, 6.1],
        [0.02, 0.4, -0.12],
      ];
  s.star(w.hero, s.of(0, 26), -58, { turn: s.of(-16, -4), roam: 0, over: 76 });
  const h = s.hero;
  s.draw(
    w.path,
    [h?.door ?? [10, -20], [s.of(2, 16), 30], [s.of(-44, -26), 92], [s.of(-86, -52), s.wide ? 236 : 168]],
    { k: 0.82, roam: 6 },
  );
  const post = s.cast(c.posts ?? "pillar broken-stone standing-stone", { again: true }),
    n = c.count ?? 8;
  for (let i = 0; i < n; i++) {
    const a = ((200 + (i / (n - 1)) * 230) * Math.PI) / 180,
      x = 12 + Math.cos(a) * 150,
      z = -14 + Math.sin(a) * 82;
    /* 缺了几根，换成倒在地上的一块 */
    const who = s.odds(0.68) && post ? post : "broken-stone mossy-stone stone-pile";
    s.seek(who, x, z, 7, { k: s.of(0.78, 1.04), again: true, turn: s.of(-24, 24) });
  }
  tree(s, w.trees, -190, -100, 16, 1);
  tree(s, w.trees, 192, -98, 16, 0.98);
  if (s.odds(0.55)) tree(s, w.trees, 206, 22, 14, 0.74);
  if (s.wide) for (const x of [-200, 0, 220]) tree(s, w.trees, x, -190, 34, 1.08);
  s.seek(w.near, -82, 30, 24, { k: 0.84 });
  s.seek(w.near, 92, 26, 24, { k: 0.8 });
  lamp(s, w.lamp, 0.4);
  scatter(s, w.far, w.flowers, 3);
  corners(s, w.far, w.flowers);
  posies(s, w.flowers, 3);
};

/** 营地：火在当中，帐篷、圆木、树桩绕着它，脸都朝着火 */
export const camp = (s: Plan, c: Cast & { tents?: string; fire?: string } = {}) => {
  const w = castOf(c),
    [fx, fz] = [42, 28];
  s.spread();
  s.view = s.wide
    ? [
        [1.7, 2.5, 8],
        [0, 0.5, -0.6],
      ]
    : [
        [1.6, 2.5, 6],
        [0, 0.4, -0.12],
      ];
  s.set(c.fire ?? "campfire", fx, fz, { k: 0.92, roam: 5, must: true });
  s.keep(fx, fz + 40, 14);
  s.star(w.hero, s.of(-90, -76), -50, { turn: 34, roam: 0 });
  s.set(c.tents ?? "tent *hero:camp", 118, -48, { k: 0.86, turn: -38, roam: 8, spin: 6, skip: 0.35 });
  s.draw(
    w.path,
    [
      [-34, 24],
      [-46, 70],
      [-30, 110],
      [-52, s.wide ? 236 : 168],
    ],
    { k: 0.76, roam: 6 },
  );
  for (const [a, who] of [
    [28, "log stump"],
    [150, "stump log"],
    [100, "log stump picnic"],
  ] as [number, string][]) {
    const t = ((a + s.of(-10, 10)) * Math.PI) / 180;
    s.seek(who, fx + Math.cos(t) * 82, fz + Math.sin(t) * 62, 9, { k: 0.8, turn: 90 - a, again: true });
  }
  backing(s, w.trees);
  tree(s, w.trees, 40, -116, 14, 0.9);
  for (const [x, z] of [
    [-136, 14],
    [150, 18],
    [-120, 56],
    [90, -78],
  ])
    s.seek(w.near, x, z, 18, { k: 0.8 });
  lamp(s, w.lamp, 0.2);
  scatter(s, w.far, w.flowers, 2);
  corners(s, w.far, w.flowers);
  posies(s, w.flowers, 2);
};

/** 路口：两条路交叉，路牌站在当中的角上，屋子在后面，对角一条长椅 */
export const crossing = (s: Plan, c: Cast & { sign?: string } = {}) => {
  const w = castOf(c),
    [F, X] = s.wide ? [240, 400] : [168, 240];
  s.spread();
  s.view = s.wide
    ? [
        [1.5, 3, 8.3],
        [0, 0.5, -0.6],
      ]
    : [
        [1.4, 3.1, 6.1],
        [0, 0.32, -0.1],
      ];
  s.star(w.hero, s.of(-122, -104), -66, { turn: s.of(18, 32), roam: 0 });
  s.draw(
    w.path,
    [
      [s.of(-40, -10), F],
      [s.of(0, 16), 82],
      [28, 20],
      [s.of(56, 76), -48],
      [s.of(86, 120), s.wide ? -260 : -136],
    ],
    { k: 0.8, roam: 6 },
  );
  s.draw(
    w.path,
    [
      [-X, s.of(24, 44)],
      [-70, s.of(26, 40)],
      [30, 24],
      [110, s.of(30, 52)],
      [X, s.of(20, 66)],
    ],
    { k: 0.74, roam: 6 },
  );
  s.set(c.sign ?? "signpost weathervane", 76, -4, { k: 0.86, turn: -12, roam: 5, spin: 8 });
  s.set(w.mid, -26, -14, { k: 0.74, roam: 10, skip: 0.4 });
  tree(s, w.trees, 156, -78, 16, 1.06);
  tree(s, w.trees, -204, -112, 14, 0.86);
  if (s.odds(0.5)) tree(s, w.trees, 6, -118, 14, 0.78);
  if (s.wide) for (const x of [-120, 40, 230]) tree(s, w.trees, x, -190, 34, 1.06);
  s.seek("bench *near", 116, 86, 18, { k: 0.8, turn: -24 });
  lamp(s, w.lamp, 0.34);
  s.seek(w.near, -112, 0, 26, { k: 0.8 });
  scatter(s, w.far, w.flowers, 3);
  corners(s, w.far, w.flowers);
  posies(s, w.flowers, 3);
  posy(s, w.flowers, 66, 60, 3, 0.8);
};
