import { air } from "./kit/air";
import { recipe } from "./kit/recipe";

/** 太阳落下去，院墙、水井、花树都是暖的；路穿过墙，自己开了一道拱门 */
export default recipe({
  id: "m-dusk",
  name: "黄昏的院子",
  shelf: "院子",
  at: 2,
  wide: true,
  plain: true,
  make(s) {
    s.mood = ["village"];
    s.view = [
      [-3.4, 2, 7],
      [0.3, 0.7, -1.2],
    ];
    air(s, {
      hours: [18.2, 17.6, 18.6],
      flies: 0.8,
      woods: 0.5,
      trees: ["blossom", "blossom", "autumn"],
      rocks: 0.2,
      shower: 0,
    });
    s.star("cottage thatched-cottage timbered-house", 20, -110, { k: 1.2, turn: 0, seed: 6, roam: 8 });
    s.draw(
      "flagstones brick-path",
      [
        [-60, 380],
        [-20, 230],
        [40, 110],
        [30, -10],
      ],
      { seed: 4, roam: 20, ends: 0 },
    );
    s.draw(
      "stone-wall stone-wall wattle-fence picket-fence",
      [
        [-330, 170],
        [-180, 190],
        [-10, 180],
        [170, 190],
        [320, 150],
      ],
      { k: 1.15, seed: 6, roam: 8 },
    );
    s.set("well stone-table swing", -210, 0, { k: 1.05, turn: 30, seed: 3 });
    s.set("cherry-tree flower-tree fruit-tree", 312, -130, { k: 1.4, seed: 3 });
    s.set("round-tree ginkgo-tree", -290, -190, { k: 1.55, seed: 5 });
    s.set("stone-lantern path-lamp", 110, 90, { turn: 10, seed: 2 });
    s.set("hanging-lamp paper-lantern", -90, 90, { k: 1.1, turn: 0, seed: 3 });
    s.set("bench tea-stump", 200, 40, { k: 1.05, turn: -30, seed: 2 });
    s.set("pots pot barrel", 118, 8, { turn: -20, seed: 3 });
    s.set("woodpile cart ladder", -114, -80, { turn: 80, seed: 2 });
    s.set("hydrangea rose-bush", 180, 130, { k: 1.1, seed: 3 });
    const low = s.choose(["tulip", "lavender", "poppy"]);
    s.set(low, -120, 140, { k: 1.1, seed: 4 });
    s.set(low, -160, 120, { k: 1.1, seed: 8 });
  },
});
