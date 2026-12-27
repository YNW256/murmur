import { air } from "./kit/air";
import { recipe } from "./kit/recipe";

/** 一圈围屋，当中是井、果树和菜地；石板路从大门出来 */
export default recipe({
  id: "m-ring",
  name: "围屋",
  shelf: "小镇",
  at: 6,
  wide: true,
  plain: true,
  make(s) {
    s.mood = ["village", "east"];
    s.view = [
      [2.6, 5.4, 7.4],
      [-0.1, 0.3, -1.3],
    ];
    air(s, {
      hours: [9.6, 7.8, 12, 17.2],
      dress: ["slate", "", "forest", "wheat"],
      woods: 0.6,
      rocks: 0.2,
      trees: ["autumn", "blossom", "mixed"],
      mist: 0.35,
    });
    s.draw(
      "long-house",
      [
        [-88, 77],
        [-16, 92],
        [57, 81],
        [122, 46],
        [171, -9],
        [198, -77],
        [200, -151],
        [176, -221],
        [131, -279],
        [68, -317],
        [-4, -332],
        [-77, -321],
        [-142, -286],
        [-191, -231],
        [-218, -163],
        [-220, -89],
        [-196, -19],
        [-151, 39],
        [-88, 77],
      ],
      {
        k: 1.1,
        seed: 21,
        roam: 0,
        ends: 0,
        /* 看点是中间的院子：换料、换颜色、换塔，但永远一层、屋顶不陡、里圈够大，从高处看得进去 */
        own: s.still ? undefined : { floors: "1", tall: 0.68, pitch: 38, wide: 0.88 },
      },
    );
    s.set("well stone-table fountain", -30, -112, { k: 0.86, turn: 20, seed: 3, roam: 14, must: true });
    s.set("fruit-tree plum-tree round-tree", 58, -172, {
      k: s.still ? 0.64 : 0.58,
      seed: 2,
      roam: 10,
      tight: 0.6,
    });
    s.set("veg-plot flower-bed", -88, -160, { k: 0.7, turn: 30, seed: 2, roam: 10, tight: 0.6 });
    s.set("pots pot bench", 40, -56, { k: 0.72, seed: 3, roam: 10, tight: 0.6 });
    s.draw(
      "flagstones gravel",
      [
        [4, 116],
        [18, 190],
        [62, 270],
        [150, 420],
      ],
      { k: 1.05, seed: 6, roam: 18, ends: 0 },
    );
    s.set("ginkgo-tree cherry-tree", -330, 60, { k: 1.4, seed: 2 });
    s.set("maple-tree round-tree", 346, -290, { k: 1.3, seed: 4 });
    s.set("cloud-pine bamboo-tree", 310, 60, { k: 1.2, seed: 3, tight: 1.2 });
    s.set("stone-lantern", -60, 186, { seed: 2, roam: 0, spin: 0 });
    s.set("stone-lantern", 88, 178, { seed: 5, roam: 0, spin: 0 });
    s.set("hydrangea iris", 176, 176, { seed: 3 });
    s.set("mossy-stone boulder", -250, 210, { seed: 3 });
  },
});
