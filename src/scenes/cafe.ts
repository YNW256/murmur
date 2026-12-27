import { air } from "./kit/air";
import { corners, posies, tree, twins } from "./kit/parts";
import { recipe } from "./kit/recipe";

/** 伞底下是喝咖啡的小圆桌，不是沙滩上的躺椅 */
const SEATED = { under: "table" };

/** 砖台上摆着三把伞、几张桌子，摊子里飘出香味 */
export default recipe({
  id: "cafe",
  name: "午后咖啡",
  shelf: "小镇",
  at: 4,
  make(s) {
    s.mood = ["town", "garden"];
    s.view = [
      [-1.4, 2.9, 6],
      [0.02, 0.36, -0.1],
    ];
    air(s, { hours: [14.8, 10, 17, 19.6], dress: ["", "mint", "brick", "sakura"], cloud: false });
    s.star("cottage bakery timbered-house", 74, -66, { k: 0.8, turn: -14, roam: 5 });
    s.fill("brick-path flagstones mosaic-path", 0, 34, 148, 64, { r: 22, square: 0.9, roam: 0 });
    s.draw(
      "brick-path flagstones",
      [
        [-10, 88],
        [-22, 124],
        [0, 170],
      ],
      { k: 0.8, roam: 6 },
    );
    s.set("cafe market-stall", -104, -42, { k: 0.74, turn: 24, roam: 5, spin: 5 });
    s.set("parasol", -84, 64, { k: 0.86, turn: 16, roam: 7, on: "paved", must: true, own: SEATED });
    s.set("parasol", 96, 66, { k: 0.86, turn: -24, roam: 7, on: "paved", must: true, own: SEATED });
    s.set("stone-table", 6, 64, { k: 0.72, turn: 8, roam: 8, on: "paved", must: true });
    s.set("bicycle gramophone", 156, -2, { k: 0.86, turn: -40 });
    s.set("pots pot", -22, -12, { k: 0.72, turn: -8, on: "paved", roam: 6 });
    s.set("mailbox birdhouse signpost", -148, 88, { k: 0.8, turn: 20 });
    s.draw(
      "string-lights",
      [
        [-140, 6],
        [-20, -14],
      ],
      { k: 0.86, roam: 3 },
    );
    tree(s, "round-tree ginkgo-tree flower-tree", -188, -88, 12, 0.96);
    tree(s, "column-tree round-tree", 184, -96, 12, 0.9);
    tree(s, "cherry-tree flower-tree", -14, -118, 12, 0.8);
    twins(s, "pot spire-bush round-bush", 0.34, 0.7);
    posies(s, "tulip lavender rose-bush", 3);
    corners(s, "round-bush flower-bed", "tulip lavender");
  },
});
