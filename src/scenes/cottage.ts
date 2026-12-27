import { air } from "./kit/air";
import { recipe } from "./kit/recipe";

/** 小屋靠在林子边上，石板路从门口弯出来，早上的光斜着照 */
export default recipe({
  id: "cottage",
  name: "林边小屋",
  shelf: "院子",
  at: 1,
  plain: true,
  make(s) {
    s.mood = ["village"];
    s.view = [
      [1.9, 2.7, 6],
      [-0.02, 0.36, -0.12],
    ];
    air(s, { hours: [9.4, 8, 11, 16.8] });
    s.star("cottage cottage thatched-cottage", -34, -44, { k: 0.86, turn: 14, seed: 5, roam: 6 });
    s.draw(
      "flagstones stepping-stones brick-path",
      [
        [-22, 4],
        [-14, 48],
        [24, 84],
        [38, 150],
      ],
      { k: 0.8, seed: 3, roam: 22, ends: 0 },
    );
    s.draw(
      "picket-fence stake-fence stone-wall",
      [
        [-168, 34],
        [-150, 72],
        [-84, 86],
      ],
      { seed: 4 },
    );
    s.set("round-tree fruit-tree flower-tree ginkgo-tree", 92, -74, { k: 1.05, seed: 4 });
    s.set("tall-bush column-tree", 46, -88, { seed: 2, skip: 0.4 });
    s.set("round-tree sapling-tree", -178, -86, { k: 0.8, extra: true, skip: 0.4 });
    s.set("flower-bush round-bush rose-bush", -124, -40, { k: 0.9, seed: 3 });
    s.set("stone-lantern path-lamp hanging-lamp", 54, 46, { k: 0.84, turn: 20, seed: 3, roam: 9 });
    s.set("pot pots barrel", -64, 42, { k: 0.8, seed: 2 });
    s.set("barrel woodpile crate", 78, -10, { k: 0.8, turn: 30, seed: 3 });
    s.set("bench tea-stump bicycle", 112, 14, { k: 0.8, turn: -38, seed: 2 });
    s.set("mushrooms stump birdhouse", 134, -34, { k: 0.8, seed: 6 });
    s.set("boulder mossy-stone", 138, 74, { k: 0.62, seed: 8, roam: 34 });
    const flower = s.choose(["tulip", "daisy", "poppy", "lavender"]);
    s.set(flower, -98, 46, { seed: 3 });
    s.set(flower, -122, 30, { k: 0.85, seed: 7 });
    s.set("fern hosta daisy", 122, 52, { k: 0.8, seed: 4, roam: 26 });
  },
});
