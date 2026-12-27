import { air } from "./kit/air";
import { recipe } from "./kit/recipe";

/** 灯塔立在岸上，沙滩、椰子树、遮阳伞，小船靠着码头 */
export default recipe({
  id: "m-coast",
  name: "灯塔和沙滩",
  shelf: "水边",
  at: 6,
  wide: true,
  plain: true,
  make(s) {
    s.mood = ["coast"];
    s.view = [
      [-3.4, 2.7, 7.6],
      [0.6, 0.7, -0.9],
    ];
    s.doc.kit["lighthouse:skin"] = "paint";
    air(s, {
      hours: [10.5, 8.6, 14.6, 17.4],
      woods: 0.18,
      rocks: 0.25,
      mist: 0.2,
      dress: ["", "", "slate", "sakura"],
    });
    /* 沙滩：先用泥土笔铺一圈，软边，慢慢没进草里 */
    s.paint("soil", 150, [
      [-230, 190],
      [-60, 130],
      [130, 40],
      [320, -10],
      [490, -70],
      [690, -110],
    ]);
    s.paint(
      "soil",
      150,
      [
        [-230, 300],
        [-80, 390],
        [140, 450],
      ],
      40,
    );
    s.pool(330, 180, { k: 5.4, turn: 10, seed: 6, rx: 290, rz: 186, roam: 8, spin: 8 });
    s.star("lighthouse", 240, -250, { k: 1.46, turn: -18, seed: 3 });
    s.set("boulder stone-columns", 360, -130, { k: 1.5, seed: 4, loose: true });
    s.set("stacked-stone boulder", 118, -186, { k: 1.1, seed: 2 });
    s.draw(
      "dock",
      [
        [-60, 70],
        [120, 120],
      ],
      { k: 1.1, seed: 4, roam: 0, ends: 8 },
    );
    s.set("rowboat raft", 90, 200, { k: 1.15, turn: 40, seed: 5, on: "water", spin: 40, must: true });
    s.set("palm-tree", -250, -40, { k: 1.35, turn: 20, seed: 2, spin: 160 });
    s.set("palm-tree", -170, -150, { k: 1.1, turn: 200, seed: 4, spin: 160 });
    s.set("palm-tree", 60, -240, { k: 1.2, turn: 90, seed: 6, spin: 160 });
    s.set("parasol hammock", -170, 80, { k: 1.15, turn: 24, seed: 3 });
    s.set("picnic", -120, 190, { k: 0.95, turn: 12, seed: 2 });
    s.set("sandcastle crate barrel", -40, 0, { k: 0.9, turn: 30, seed: 3 });
    s.set("agave", -300, 130, { k: 1.1, seed: 2 });
    s.set("agave", 90, -80, { k: 0.9, seed: 5 });
    s.draw(
      "board-path",
      [
        [-420, 60],
        [-330, 20],
        [-210, 10],
        [-90, 50],
      ],
      { seed: 3, roam: 10 },
    );
    s.set("kite spyglass", -330, -120, { k: 1.1, turn: 30, seed: 4 });
  },
});
