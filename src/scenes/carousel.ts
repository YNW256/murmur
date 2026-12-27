import { air } from "./kit/air";
import { corners, posies, tree, twins } from "./kit/parts";
import { recipe } from "./kit/recipe";

/** 天黑了，旋转木马亮着灯慢慢地转，气球和糖果摊在两边 */
export default recipe({
  id: "carousel",
  name: "夜里的游园会",
  shelf: "小镇",
  at: 1.5,
  wide: true,
  make(s) {
    s.mood = ["festival"];
    s.view = [
      [2.1, 2.6, 8],
      [0, 0.75, -0.8],
    ];
    air(s, {
      hours: [19.8, 18.6, 21, 16.8],
      flies: 0.5,
      woods: 0.35,
      dress: ["", "sakura", "mint"],
      cloud: false,
      shower: 0,
    });
    s.fill("mosaic-path brick-path", 0, -10, 190, 140, { r: 30, roam: 0 });
    s.draw(
      "mosaic-path brick-path",
      [
        [70, 440],
        [30, 280],
        [6, 118],
      ],
      { k: 1.1, roam: 8 },
    );
    s.set("carousel", 0, -30, { k: 1.7, roam: 4, on: "paved", must: true });
    s.set("market-stall cafe", -306, 40, { k: 1.05, turn: 56, roam: 8, spin: 6 });
    s.set("cafe market-stall", 318, 8, { k: 1, turn: -56, roam: 8, spin: 6 });
    s.set("balloon", -270, -210, { k: 1.6 });
    s.set("little-stage slide", 250, -240, { k: 1.15, turn: -30 });
    /* 灯串沿着两边拉，正面敞着 */
    for (const q of [-1, 1])
      s.draw(
        "string-lights",
        [
          [q * 176, 96],
          [q * 186, -40],
          [q * 150, -184],
        ],
        { k: 1.2, roam: 4 },
      );
    for (const [x, z] of [
      [-112, 150],
      [140, 146],
    ])
      s.set("iron-lamp street-lamp", x, z, { k: 1.1, roam: 6, turn: 0, loose: true });
    s.set("bench", -120, 92, { k: 1, turn: 150, on: "paved", roam: 6, spin: 6 });
    s.set("bench", 96, 92, { k: 1, turn: -146, on: "paved", roam: 6, spin: 6 });
    s.set("barrel crate gift-pile", -210, 170, { k: 0.95 });
    tree(s, "round-tree flower-tree", -400, -110, 24, 1.45);
    tree(s, "flower-tree cherry-tree", 400, -130, 24, 1.4);
    tree(s, "round-tree cherry-tree", 0, -330, 24, 1.4);
    twins(s, "topiary spire-bush pot", 0.5, 0.9);
    posies(s, "tulip rose-bush", 3);
    corners(s, "round-bush flower-bush", "tulip daisy");
  },
});
