import { air } from "./kit/air";
import { recipe } from "./kit/recipe";

/** 长屋像张开的手臂，院子里一小塘水、一条长椅、晾着的衣服 */
export default recipe({
  id: "longhouse",
  name: "弯弯的长屋",
  shelf: "院子",
  at: 4,
  plain: true,
  make(s) {
    s.mood = ["village"];
    s.view = [
      [0.7, 3.3, 6.1],
      [0, 0.34, -0.1],
    ];
    air(s, { hours: [16.2, 9, 12, 17.4], dress: ["", "", "slate", "wheat"] });
    s.draw(
      "long-house",
      [
        [-186, -46],
        [-145, -21],
        [-103, 1],
        [-62, 14],
        [-21, 15],
        [21, 3],
        [62, -19],
        [103, -43],
        [145, -64],
        [186, -75],
      ],
      { k: 0.96, seed: 12, roam: 0, ends: 0, own: s.still ? undefined : { floors: "1" } },
    );
    s.draw(
      "stepping-stones flagstones",
      [
        [-118, 52],
        [-96, 92],
        [-44, 118],
        [18, 168],
      ],
      { k: 0.84, seed: 5, roam: 10, ends: 0 },
    );
    s.pool(92, 88, { k: 0.72, seed: 4, rx: 60, rz: 48, roam: 10 });
    s.set("lotus lily", s.pads[0]?.x - 8, s.pads[0]?.z - 4, { k: 0.6, seed: 2, roam: 6, on: "water" });
    s.set("round-tree fruit-tree", -212, -122, { k: 0.98, seed: 3, roam: 10, tight: 0.7 });
    s.set("cherry-tree flower-tree round-tree", 62, -150, { k: 0.96, seed: 3, roam: 12, tight: 0.7 });
    s.set("bench stone-table", 2, 58, { k: 0.86, turn: 8, seed: 3 });
    s.set("clothesline bicycle", -196, 84, { k: 0.8, turn: 62, seed: 2 });
    s.set("stone-lantern path-lamp", 40, 80, { k: 0.72, seed: 3, roam: 8 });
    s.set("flower-bed barrel cart", 196, 62, { k: 0.9, seed: 2 });
    s.set("lavender daisy tulip", -52, 56, { k: 0.8, seed: 3 });
    s.set("tulip rose-bush", 176, 118, { k: 0.8, seed: 5 });
    s.set("round-bush flower-bush", 214, -34, { k: 0.76, seed: 3 });
    s.set("boulder mossy-stone", -150, 130, { k: 0.62, seed: 5 });
    s.set("daisy", -126, 148, { k: 0.72, seed: 2 });
  },
});
