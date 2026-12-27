import { air } from "./kit/air";
import { recipe } from "./kit/recipe";

/** 天黑了，小木屋的窗亮着，门口和井边各一盏灯 */
export default recipe({
  id: "lamplight",
  name: "夜里的灯",
  shelf: "院子",
  at: 5,
  plain: true,
  make(s) {
    s.mood = ["village"];
    s.view = [
      [-1.55, 2.4, 5.95],
      [0.02, 0.44, -0.12],
    ];
    air(s, { hours: [20.4, 19.6, 21.4], shower: 0.15 });
    s.star("hut hut thatched-cottage mushroom-house", 24, -46, { k: 0.86, turn: -12, seed: 4, roam: 6 });
    s.draw(
      "stepping-stones flagstones log-path",
      [
        [18, 6],
        [2, 50],
        [-34, 86],
        [-46, 140],
      ],
      { k: 0.9, seed: 4, roam: 22, ends: 0 },
    );
    s.draw(
      "rail-fence stake-fence picket-fence",
      [
        [-170, 48],
        [-128, 78],
        [-96, 104],
      ],
      { seed: 2 },
    );
    s.set("well stone-table waterwheel", -120, 20, { k: 0.72, turn: 24, seed: 2 });
    s.set("fir-tree round-tree maple-tree", -128, -92, { k: 1, seed: 2, roam: 18 });
    s.set("column-tree fir-tree cloud-pine", 156, -90, { k: 0.86, seed: 3, roam: 10 });
    s.set("hanging-lamp street-lamp", 68, 42, { k: 0.95, turn: 180, seed: 2, roam: 24 });
    s.set("stone-lantern paper-lantern", -58, 92, { k: 0.72, turn: 10, seed: 3, roam: 10 });
    s.set("woodpile barrel crate", 118, -8, { k: 0.78, turn: -20, seed: 2 });
    s.set("stump log bench", 98, 60, { k: 0.72, seed: 3 });
    s.set("mushrooms", 128, 70, { k: 0.85, seed: 3, roam: 26 });
    s.set("round-bush flower-bush", 150, 24, { k: 0.8, seed: 2 });
    s.set("fern hosta", -20, 34, { k: 0.75, seed: 3 });
  },
});
