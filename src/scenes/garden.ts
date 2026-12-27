import { air } from "./kit/air";
import { recipe } from "./kit/recipe";

/** 砖路穿过花藤拱门，绿篱围着，一边长椅一边野餐布 */
export default recipe({
  id: "garden",
  name: "花藤拱门",
  shelf: "院子",
  at: 3,
  plain: true,
  make(s) {
    s.mood = ["garden"];
    s.view = [
      [1.2, 2.7, 5.95],
      [0, 0.34, -0.12],
    ];
    air(s, { hours: [14.2, 9, 11, 17] });
    s.draw(
      "brick-path flagstones mosaic-path",
      [
        [28, 140],
        [6, 70],
        [2, 0],
        [-10, -60],
        [-44, -116],
      ],
      { k: 0.8, seed: 2, roam: 7 },
    );
    s.draw(
      "hedge hedge brick-wall",
      [
        [-166, -28],
        [-80, -20],
        [0, -22],
        [84, -20],
        [170, -30],
      ],
      { k: 0.92, seed: 4, roam: 5 },
    );
    s.set("fruit-tree round-tree ginkgo-tree", 116, -82, { k: 0.9, seed: 3, roam: 16 });
    s.set("cherry-tree flower-tree plum-tree", -120, -86, { k: 0.95, seed: 2, roam: 16 });
    s.set("bench swing", -78, 30, { k: 0.82, turn: 22, seed: 3, roam: 12 });
    s.set("pots pot sundial birdbath", 58, 20, { k: 0.86, turn: -10, seed: 2 });
    s.set("birdhouse beehive", 132, 12, { k: 0.9, turn: -18, seed: 3 });
    s.set("picnic parasol tea-stump easel", 98, 78, { k: 0.86, turn: 24, seed: 2, roam: 20 });
    s.set("hydrangea rose-bush", -132, 26, { k: 0.95, seed: 2 });
    const low = s.choose(["lavender", "tulip", "lavender", "daisy"]);
    s.set(low, -42, 18, { k: 0.9, seed: 3 });
    s.set(low, -30, 48, { k: 0.8, seed: 5 });
    s.set("sunflower rose-bush", 152, 34, { k: 0.8, seed: 2 });
    s.set("daisy tulip", -104, 76, { seed: 3, roam: 26 });
    s.set("cart flower-bed gramophone", -134, 78, { k: 0.8, turn: 40, seed: 2 });
  },
});
