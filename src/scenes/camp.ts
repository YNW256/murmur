import { air } from "./kit/air";
import { recipe } from "./kit/recipe";

/** 帐篷对着篝火，三棵树围在背后，望远镜架在一边 */
export default recipe({
  id: "camp",
  name: "林间营地",
  shelf: "林间",
  at: 2,
  plain: true,
  make(s) {
    s.mood = ["camp"];
    s.view = [
      [1.7, 2.4, 5.9],
      [0, 0.4, -0.12],
    ];
    air(s, { hours: [20.8, 19.4, 21.6], flies: 0.9 });
    s.star("tent tent yurt", -46, -40, { turn: 22, seed: 3, roam: 6 });
    s.set("campfire", 60, 34, { k: 0.92, seed: 4, roam: 8, must: true });
    s.draw(
      "stepping-stones log-path",
      [
        [-24, 0],
        [-14, 44],
        [4, 84],
        [-4, 140],
      ],
      { k: 0.8, seed: 3, roam: 12, ends: 0 },
    );
    s.set("fir-tree cloud-pine", -132, -84, { k: 1.02, seed: 2, roam: 16 });
    s.set("fir-tree", 128, -86, { k: 0.95, seed: 5, roam: 16 });
    s.set("round-tree fir-tree", 52, -96, { k: 0.86, seed: 3, roam: 14 });
    s.set("spyglass tarp hammock", 128, -8, { k: 0.95, turn: -30, seed: 2 });
    s.set("woodpile barrel", -122, -6, { k: 0.8, turn: 70, seed: 3 });
    s.set("crate book-stack", -92, 34, { k: 0.76, turn: 18, seed: 2 });
    s.set("log stump picnic", 110, 58, { k: 0.8, turn: -26, seed: 3 });
    s.set("mushrooms", -138, 66, { k: 0.8, seed: 4 });
    s.set("fern", -116, 74, { k: 0.8, seed: 3 });
    s.set("boulder mossy-stone", 146, 86, { k: 0.5, seed: 4 });
    s.set("signpost hanging-lamp", -72, 98, { k: 0.8, turn: 24, seed: 2 });
  },
});
