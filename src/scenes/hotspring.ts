import { air } from "./kit/air";
import { corners, posies, tree } from "./kit/parts";
import { recipe } from "./kit/recipe";

/** 雪地里一池热水，石头围着，竹灯照着水汽 */
export default recipe({
  id: "hotspring",
  name: "雪里的温泉",
  shelf: "冬天",
  at: 3,
  make(s) {
    s.mood = ["winter", "east"];
    s.view = [
      [-1.2, 3, 6],
      [0.02, 0.3, -0.1],
    ];
    air(s, { hours: [7.6, 18.2, 16.4, 20.2], snow: 0.7, falling: 0.3, mist: 1 });
    /* 泉水是热的，不结冰 */
    s.doc.weather.ice = 0;
    s.star("onsen tea-house hut", 112, -80, { k: 0.74, turn: -18, roam: 5 });
    const p = s.fill("stream", -84, 36, 108, 68, { r: 20, wobble: 0.12, turn: 6, roam: 0, own: { ice: 0 } }),
      [dx, dz] = s.hero?.door ?? [900, 0];
    if (p)
      for (let i = 0; i < 13; i++) {
        const a = ((i / 13) * 360 + s.of(-8, 8)) * (Math.PI / 180),
          [x, z] = [p.x + Math.cos(a) * (p.rx + 10), p.z + Math.sin(a) * (p.rz + 9)];
        /* 前面留一个口子下水，屋门前也空着 */
        if (Math.sin(a) > 0.82 || Math.hypot(x - dx, z - dz) < 62) continue;
        s.set("mossy-stone boulder flat-stone", x, z, {
          k: s.of(0.42, 0.62),
          roam: 3,
          loose: true,
          must: true,
        });
      }
    s.draw("stepping-stones board-path", [s.hero?.door ?? [98, -30], [100, 26], [84, 92], [104, 168]], {
      k: 0.86,
      roam: 6,
      ends: 0,
    });
    s.set("paper-lantern stone-lantern", 140, 48, { k: 1, roam: 6, loose: true });
    s.set("paper-lantern stone-lantern", -206, -28, { k: 1, roam: 6, loose: true });
    s.set("stone-lantern", -30, -62, { k: 0.9, roam: 6 });
    s.set("barrel crate", 142, 0, { k: 0.72 });
    tree(s, "cloud-pine plum-tree", -140, -84, 10, 0.94);
    tree(s, "plum-tree cloud-pine", 196, -30, 10, 0.8);
    tree(s, "fir-tree bamboo-tree", 0, -118, 10, 0.84);
    posies(s, "holly-bush fern", 2);
    corners(s, "stacked-stone mossy-stone", "holly-bush fern");
  },
});
