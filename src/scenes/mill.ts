import { air } from "./kit/air";
import { recipe } from "./kit/recipe";

/** 风车和仓房一左一右，篱笆横过去，碎石路从当中上坡 */
export default recipe({
  id: "m-mill",
  name: "山坡上的风车",
  shelf: "田园",
  at: 1,
  wide: true,
  plain: true,
  make(s) {
    s.mood = ["farm"];
    s.view = [
      [3.6, 2.1, 7.4],
      [-0.7, 0.75, -1.6],
    ];
    air(s, { hours: [12, 9, 15.6, 17.2], woods: 0.42, rocks: 0.25, trees: ["mixed", "blossom", "autumn"] });
    s.draw(
      "gravel board-path flagstones",
      [
        [150, 420],
        [60, 250],
        [-30, 120],
        [-60, -60],
        [-190, -190],
      ],
      { k: 1.1, seed: 3, roam: 18 },
    );
    s.star("mill", -250, -260, { k: 1.35, turn: 32, seed: 4 });
    s.set("barn thatched-cottage hut", 190, -230, { k: 1.25, turn: -30, seed: 3 });
    s.draw(
      "rail-fence stake-fence",
      [
        [-190, 230],
        [-120, 130],
        [40, 60],
        [230, 50],
        [430, 110],
      ],
      { k: 1.1, seed: 5, roam: 16 },
    );
    s.set("round-tree fruit-tree ginkgo-tree", -420, -80, { k: 1.5, seed: 4 });
    s.set("fruit-tree flower-tree round-tree", 400, -120, { k: 1.4, seed: 2 });
    s.set("cart woodpile bicycle", 150, 0, { k: 1.05, turn: 60, seed: 2 });
    const tall = s.choose(["sunflower", "poppy", "sunflower"]);
    s.set(tall, 260, -20, { seed: 3 });
    s.set(tall, 300, 10, { k: 1.1, seed: 6 });
    s.set(tall, 330, -30, { seed: 9 });
    s.set("boulder stone-pile", -220, 90, { k: 0.95, seed: 5, roam: 40 });
    const low = s.choose(["lavender", "daisy", "tulip", "dandelion"]);
    s.set(low, -130, 210, { k: 1.1, seed: 2 });
    s.set(low, -170, 180, { k: 1.2, seed: 4 });
    s.set(low, -105, 250, { seed: 7 });
    s.set("signpost weathervane", 110, 190, { turn: 20, seed: 2 });
    s.set("pumpkins beehive crate", 60, -60, { extra: true, skip: 0.4, roam: 30 });
  },
});
