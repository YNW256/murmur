import { air } from "./kit/air";
import { corners, posies, tree } from "./kit/parts";
import { recipe } from "./kit/recipe";

/** 水从石坎上落下来，汇成一条溪，石桥架在下游 */
export default recipe({
  id: "falls",
  name: "瀑布下的石桥",
  shelf: "水边",
  at: 3.5,
  wide: true,
  make(s) {
    s.mood = ["valley", "ruin"];
    s.view = [
      [-1.4, 2.9, 7.8],
      [0.1, 0.5, -0.9],
    ];
    air(s, {
      hours: [9.6, 7.2, 13, 16.8],
      mist: 0.6,
      woods: 0.7,
      trees: ["mixed", "pine", "autumn"],
      rocks: 0.5,
    });
    s.set("cascade", 60, -230, { k: 2.3, roam: 0, spin: 4, must: true, seed: 3 });
    s.taken.pop();
    s.draw(
      "stream",
      [
        [60, -160],
        [30, -60],
        [90, 60],
        [20, 190],
        [70, 330],
        [40, 620],
      ],
      { k: 1.4, roam: 8, ends: 0 },
    );
    s.draw(
      "flagstones",
      [
        [-420, 190],
        [-190, 110],
        [60, 70],
        [250, 40],
        [430, -80],
      ],
      { k: 1.05, roam: 8 },
    );
    for (const [x, z, k] of [
      [-80, -210, 1.6],
      [210, -220, 1.7],
      [-120, -130, 1.2],
      [190, -120, 1.1],
      [-70, 0, 0.8],
      [150, 150, 0.95],
      [-60, 200, 0.9],
    ])
      s.set("mossy-stone boulder", x, z, { k, roam: 10 });
    for (const [x, z] of [
      [-130, 40],
      [120, -40],
      [160, 210],
      [-40, 130],
    ])
      s.set("fern reeds hosta iris", x, z, { k: 1.1, roam: 14 });
    s.set("path-lamp stone-lantern", -170, 170, { k: 1.1 });
    s.set("bench log", -240, 40, { k: 1.05, turn: 40 });
    tree(s, "tiered-tree fir-tree", -250, -260, 20, 1.5);
    tree(s, "fir-tree cloud-pine", 330, -260, 20, 1.5);
    tree(s, "willow-tree round-tree", 380, 100, 20, 1.3);
    tree(s, "round-tree maple-tree", -370, -40, 20, 1.35);
    posies(s, "fern daisy iris", 3);
    corners(s, "mossy-stone", "fern hosta");
  },
});
