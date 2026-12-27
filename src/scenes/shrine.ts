import { air } from "./kit/air";
import { corners, posies, tree } from "./kit/parts";
import { recipe } from "./kit/recipe";

/** 红叶底下一座小神龛，石灯笼一路排过去 */
export default recipe({
  id: "shrine",
  name: "红叶小神龛",
  shelf: "古迹",
  at: 5,
  make(s) {
    s.mood = ["east", "ruin"];
    s.view = [
      [1.1, 2.4, 5.8],
      [0, 0.4, -0.12],
    ];
    air(s, { hours: [8.2, 16.8, 20.2, 7], autumn: 0.7, mist: 0.6 });
    s.star("shrine", 14, -62, { k: 1.72, turn: -4, roam: 4, over: 40 });
    s.draw(
      "stepping-stones flagstones",
      [
        [12, -22],
        [-14, 34],
        [22, 88],
        [-4, 168],
      ],
      { k: 0.92, roam: 8, ends: 0 },
    );
    /* 有鸟居就立在路口，石灯笼让到两旁 */
    const gate =
      s.knows("torii-gate") &&
      s.set("torii-gate", 2, 66, {
        k: 0.98,
        turn: 2,
        roam: 3,
        spin: 3,
        must: true,
        loose: true,
        own: { hue: "#d0705a", tall: 1.8, wide: 1.16 },
      });
    for (const [x, z, turn] of [
      [-62, -2, 8],
      [68, -10, -8],
      [gate ? -84 : -44, 80, 8],
      [gate ? 96 : 76, 78, -8],
    ])
      s.set("stone-lantern", x, z, { k: 0.86, turn, roam: 5, spin: 6 });
    tree(s, "maple-tree", 120, -74, 8, 1.12);
    tree(s, "maple-tree ginkgo-tree", -118, -80, 8, 1.04);
    tree(s, "bamboo-tree cloud-pine", -196, -20, 10, 0.8);
    tree(s, "ginkgo-tree cloud-pine", 208, -20, 10, 0.74);
    s.set("mossy-stone", -120, 42, { k: 0.8 });
    s.set("stacked-stone stele", 138, 40, { k: 0.8 });
    s.set("bench", -152, 92, { k: 0.74, turn: 34, skip: 0.3 });
    posies(s, "fern hosta", 4);
    corners(s, "mossy-stone", "fern hosta");
  },
});
