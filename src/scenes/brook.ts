import { air } from "./kit/air";
import { recipe } from "./kit/recipe";

/** 小路过溪，自己架起一座桥；柳树在这岸，杉树在那岸 */
export default recipe({
  id: "brook",
  name: "过溪的小路",
  shelf: "水边",
  at: 1,
  plain: true,
  make(s) {
    s.mood = ["valley"];
    s.view = [
      [-1.65, 3.35, 5.9],
      [0.02, 0.24, -0.1],
    ];
    air(s, { hours: [10.6, 7.4, 13, 16.8] });
    s.draw(
      "stream",
      [
        [-190, -38],
        [-92, -30],
        [-16, 6],
        [74, 4],
        [194, 46],
      ],
      { k: 1.02, seed: 4, roam: 12, ends: 0 },
    );
    s.draw(
      "flagstones gravel stepping-stones",
      [
        [-64, 132],
        [-38, 72],
        [2, 34],
        [14, -30],
        [56, -112],
      ],
      { k: 0.74, seed: 6, roam: 12 },
    );
    s.set("willow-tree cherry-tree round-tree", -112, -84, { k: 1.02, seed: 2, roam: 20 });
    s.set("fir-tree tiered-tree cloud-pine bamboo-tree", 118, -78, { k: 0.92, seed: 3, roam: 20 });
    s.set("reeds iris", -76, 2, { k: 0.95, seed: 2, loose: true });
    s.set("reeds", 128, 2, { k: 0.8, seed: 5, loose: true });
    s.set("mossy-stone blooming-stone", 78, 52, { k: 0.72, seed: 4 });
    s.set("boulder", -140, 22, { k: 0.55, seed: 3, roam: 30 });
    s.set("stacked-stone boulder stele", 82, -48, { k: 0.6, seed: 2 });
    s.set("log stump bench", 118, 88, { k: 0.8, turn: 24, seed: 3 });
    s.set("fern hosta", -104, 40, { k: 0.9, seed: 2 });
    s.set("hosta hydrangea", 46, 66, { k: 0.8, seed: 3 });
    if (s.still) s.set("lily", 104, 24, { k: 0.7, seed: 2 });
    s.set("path-lamp paper-lantern stone-lantern", 6, 92, { k: 0.85, turn: 30, seed: 3 });
    s.set("daisy iris hosta", 34, 112, { seed: 2 });
    s.set("*near:valley", -150, 78, { k: 0.8, extra: true, skip: 0.4, roam: 24 });
  },
});
