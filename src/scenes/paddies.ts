import type { Own } from "../engine/paint/strokes";
import { air } from "./kit/air";
import { corners, posies, tree } from "./kit/parts";
import { recipe } from "./kit/recipe";

/** 几块稻田映着天，田埂上走得过人，茅草屋在后面 */
export default recipe({
  id: "paddies",
  name: "稻田人家",
  shelf: "田园",
  at: 9,
  wide: true,
  make(s) {
    s.mood = ["farm", "valley"];
    s.view = [
      [-2.4, 3, 8.2],
      [0.15, 0.4, -0.9],
    ];
    air(s, { hours: [9.4, 17.2, 7.2, 15], mist: 0.45, woods: 0.45, rocks: 0.05 });
    s.star("thatched-cottage stilt-house barn", 200, -250, { k: 1.25, turn: -20, roam: 10 });
    s.draw(
      "gravel board-path",
      [
        [-40, 440],
        [0, 250],
        [6, 40],
        [90, -120],
        [156, -170],
      ],
      { k: 0.98, roam: 5, ends: 0 },
    );
    /* 熟了是金的，刚插的秧映着天，长大了连成一片绿 */
    const own = s.turn<Own>([
      { high: 0.46, ripe: 1 },
      { high: 0.3, dense: 0.7, ripe: 0.05, pitch: 1.35, wet: 0.1 },
      { high: 0.36, ripe: 0.3 },
    ]);
    for (const [x, z, rx, rz] of [
      [-196, 120, 158, 80],
      [-188, -68, 146, 74],
      [196, 92, 144, 84],
    ])
      s.fill("rice-field wheat-field", x, z, rx, rz, { r: 24, square: 1, turn: 3, roam: 0, own });
    s.set("scarecrow", -188, -70, { k: 1.1, turn: 10, roam: 24, on: "crop", loose: true });
    s.set("cart", 74, 226, { k: 1, turn: -46, roam: 8 });
    s.set("sacks crate barrel", 350, -140, { k: 1, turn: -30 });
    s.set("hanging-lamp", 34, -200, { k: 1.1, turn: 160, roam: 8 });
    tree(s, "willow-tree round-tree", -400, -200, 24, 1.45);
    tree(s, "banana bamboo-tree fruit-tree", 400, -260, 24, 1.3);
    tree(s, "round-tree tiered-tree", 10, -360, 24, 1.35);
    posies(s, "daisy iris", 2);
    corners(s, "mossy-stone boulder", "iris reeds");
  },
});
