import { air } from "./kit/air";
import { corners, posies, tree } from "./kit/parts";
import { recipe } from "./kit/recipe";

/** 一道院墙，当中开着圆圆的月洞门，望进去是竹子、奇石和小亭 */
export default recipe({
  id: "moongate",
  name: "月洞门",
  shelf: "院子",
  at: 10,
  wide: true,
  make(s) {
    s.mood = ["east"];
    s.view = [
      [1.1, 2.1, 7.4],
      [-0.05, 0.75, -0.9],
    ];
    air(s, {
      hours: [9.2, 16.8, 7.2, 20.4],
      mist: 0.5,
      woods: 0.55,
      trees: ["blossom", "mixed", "autumn"],
      rocks: 0.1,
    });
    const l = s.draw(
      "lawn-slabs flagstones stepping-stones",
      [
        [50, 420],
        [-16, 220],
        [0, 60],
        [0, -40],
        [-50, -190],
        [-90, -290],
      ],
      { k: 1.02, roam: 8 },
    );
    /* 门是墙的一段，两边的墙接着它的矮墙走 */
    const gate = s.set("moon-gate", 0, 0, {
        k: 1.75,
        turn: 0,
        roam: 0,
        spin: 0,
        must: true,
        loose: true,
      }),
      edge = gate?.id === "moon-gate" ? gate.hx - 4 : 78;
    for (const q of [-1, 1])
      s.draw(
        "brick-wall hedge",
        [
          [q * edge, 0],
          [q * 210, -2],
          [q * 330, -14],
          [q * 470, -60],
        ],
        { k: 1.35, roam: 3, ends: 0 },
      );
    s.set("octagon-pavilion pavilion tea-house", -150, -330, { k: 1.25, turn: 20, roam: 12, must: true });
    s.set("scholar-rock stacked-stone", 120, -110, { k: 1.35, turn: -10 });
    for (const [x, z] of [
      [170, -190],
      [236, -120],
      [-250, -110],
    ])
      s.set("bamboo-tree", x, z, { k: 1.35, roam: 18 });
    s.set("stone-lantern standing-lantern", -138, 72, { k: 1.1, turn: 8 });
    s.set("stone-lantern standing-lantern", 138, 72, { k: 1.1, turn: -8 });
    s.set("magnolia-tree cherry-tree plum-tree", 330, 90, { k: 1.3 });
    s.set("nandina hydrangea", -190, 70, { k: 1.15 });
    s.set("azalea hydrangea", 210, 74, { k: 1.1 });
    s.set("mossy-stone", -250, 120, { k: 1 });
    tree(s, "weeping-cherry cherry-tree", 90, -330, 24, 1.4);
    if (l) posies(s, "iris hosta fern", 3);
    corners(s, "mossy-stone boulder", "iris fern");
  },
});
