import { air } from "./kit/air";
import { recipe } from "./kit/recipe";

/** 清早的秋林，雾还没散，石板路往里走 */
export default recipe({
  id: "m-autumn",
  name: "林子里的秋天",
  shelf: "林间",
  at: 1,
  wide: true,
  plain: true,
  make(s) {
    s.mood = ["wild"];
    s.view = [
      [-2.6, 1.7, 6.6],
      [0.4, 0.75, -1.8],
    ];
    air(s, { hours: [7.4, 8.4, 16.6], woods: 0.85, trees: "autumn", rocks: 0.4, mist: 0.7, cloud: false });
    s.draw(
      "flagstones stepping-stones log-path",
      [
        [-120, 380],
        [-20, 200],
        [70, 40],
        [40, -140],
        [130, -300],
      ],
      { seed: 5, roam: 26 },
    );
    const trees = "autumn-tree autumn-tree maple-tree ginkgo-tree";
    s.set(trees, -190, -60, { k: 1.4, seed: 2 });
    s.set(trees, 230, 30, { k: 1.25, seed: 5 });
    s.set(trees, -90, -310, { k: 1.5, seed: 8 });
    s.set(trees, 290, -270, { k: 1.45, seed: 3 });
    s.set("fir-tree tiered-tree", -330, -230, { k: 1.5, seed: 4 });
    s.set("log bench", -120, 90, { k: 1.1, turn: 30, seed: 2 });
    s.set("mushrooms", -160, 50, { k: 1.1, seed: 3, roam: 30 });
    s.set("mushrooms pumpkins", 182, 102, { seed: 7 });
    s.set("stump standing-stone stacked-stone", 150, 150, { k: 0.95, seed: 2 });
    s.set("mossy-stone broken-stone", -60, -110, { k: 0.9, seed: 5 });
    s.set("fern", -190, 110, { k: 1.1, seed: 3 });
    s.set("fern hosta", 110, -80, { k: 1.1, seed: 5 });
    s.set("fern", 200, 70, { seed: 8 });
    s.set("path-lamp stone-lantern", -44, 118, { k: 1.1, turn: 40, seed: 2 });
  },
});
