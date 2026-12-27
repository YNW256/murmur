import { air } from "./kit/air";
import { corners, posies, tree } from "./kit/parts";
import { recipe } from "./kit/recipe";

/** 竹子夹着一条石板路，越走越深，尽头一座小茶亭 */
export default recipe({
  id: "bamboo",
  name: "竹林深处",
  shelf: "林间",
  at: 5,
  wide: true,
  make(s) {
    s.mood = ["east"];
    s.view = [
      [0.9, 1.9, 7.6],
      [-0.05, 0.85, -1.4],
    ];
    air(s, {
      hours: [7.4, 9.4, 16.6, 20.4],
      mist: 0.8,
      woods: 0.6,
      trees: ["mixed", "pine"],
      rocks: 0.3,
      cloud: false,
    });
    const l = s.draw(
      "flagstones stepping-stones lawn-slabs",
      [
        [60, 420],
        [-10, 220],
        [34, 40],
        [-30, -140],
        [-10, -330],
      ],
      { k: 1, roam: 12 },
    );
    s.set("tea-house pavilion shrine", -8, -420, { k: 1.2, turn: 6, roam: 8, must: true });
    s.set("stone-lantern", 96, 110, { k: 1.05, turn: -10, roam: 10 });
    s.set("stone-lantern paper-lantern", -92, -60, { k: 1, turn: 10, roam: 10 });
    s.set("mossy-stone", -120, 180, { k: 0.95, roam: 16 });
    s.set("stele stone-table", 130, -20, { k: 1, turn: -20 });
    if (l)
      for (let i = 0; i < 8; i++)
        for (const q of [1, -1])
          for (const [off, k] of [
            [92, 1.15],
            [172, 1.4],
          ]) {
            /* 靠近镜头的那几丛往外让，中间才看得进去 */
            const t = 0.24 + i * 0.095 + (q > 0 ? 0.04 : 0),
              p = s.along(l, t, q * (off + (i < 2 ? 46 : 0) + s.of(-16, 16)));
            if (off > 100 && i % 2) continue;
            s.seek("bamboo-tree", p.x, p.z, 12, { k: k * s.of(0.86, 1.1), again: true });
          }
    s.set("fern hosta", 120, 170, { k: 1.1 });
    s.set("fern hosta", -86, 90, { k: 1.05 });
    tree(s, "maple-tree", 300, -330, 30, 1.3);
    posies(s, "fern hosta", 3);
    corners(s, "mossy-stone boulder", "fern hosta");
  },
});
