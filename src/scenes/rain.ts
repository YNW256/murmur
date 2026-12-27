import { air } from "./kit/air";
import { recipe } from "./kit/recipe";

/** 屋子张开手臂抱着院子；窗里的光落在湿漉漉的石头和水面上，一棵红枫站在灯底下 */
export default recipe({
  id: "rain",
  name: "秋夜听雨",
  shelf: "院子",
  at: 6,
  plain: true,
  make(s) {
    s.mood = ["village", "east"];
    s.view = [
      [-0.75, 2.35, 5.75],
      [0.06, 0.5, -0.1],
    ];
    air(s, { hours: [21, 20.2, 19.2], flies: 0.25, autumn: 0.8, rain: 0.8 });
    s.draw(
      "long-house",
      [
        [-214, -84],
        [-174, -62],
        [-128, -40],
        [-80, -24],
        [-30, -18],
        [20, -24],
        [70, -42],
        [116, -68],
      ],
      { k: 0.98, seed: 12, roam: 0, ends: 0, own: s.still ? undefined : { floors: "1" } },
    );
    s.draw(
      "stepping-stones flagstones",
      [
        [2, 42],
        [24, 78],
        [2, 114],
        [20, 170],
      ],
      { k: 0.88, seed: 5, roam: 10, ends: 0 },
    );
    const lake = s.fill("stream", -124, 90, 78, 46, { r: 20, seed: 4, wobble: 0.1, turn: -8, roam: 5 });
    if (lake) {
      s.set("lotus lily", lake.x - 14, lake.z - 6, { k: 0.66, seed: 2, roam: 6, on: "water" });
      s.set("lily", lake.x + 32, lake.z + 10, { k: 0.6, seed: 5, roam: 6, on: "water" });
    }
    s.set("reeds iris", -196, 66, { k: 0.86, seed: 3, loose: true });
    s.set("maple-tree", 232, -80, { k: 0.9, seed: 4, roam: 6, tight: 0.5 });
    s.set("ginkgo-tree autumn-tree", -60, -156, { k: 0.86, seed: 2, roam: 4, tight: 0.5 });
    s.set("stone-lantern", -56, 88, { k: 0.84, seed: 3, roam: 6 });
    s.set("bench stone-table", -92, 28, { k: 0.76, turn: 14, seed: 3, roam: 6 });
    s.set("hanging-lamp paper-lantern", 124, 46, { k: 0.95, turn: 180, seed: 2, roam: 10 });
    s.set("barrel pots", 86, 40, { k: 0.7, turn: 20, seed: 4 });
    s.set("pumpkins crate cart", 168, 66, { k: 0.86, turn: -20, seed: 3 });
    s.set("woodpile ladder", 176, 4, { k: 0.76, turn: -36, seed: 2 });
    s.set("fern hosta", 86, 100, { k: 0.86, seed: 3 });
    s.set("mossy-stone", 214, 104, { k: 0.5, seed: 4 });
    s.set("mushrooms", 122, 116, { k: 0.8, seed: 3 });
    s.set("hosta fern", -204, 124, { k: 0.8, seed: 2 });
  },
});
