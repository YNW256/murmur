import { air } from "./kit/air";
import { around, corners, lamp, posies, scatter, tree } from "./kit/parts";
import { recipe } from "./kit/recipe";

/** 水车架在溪边咕噜噜地转，磨坊在坎上，路过一座桥 */
export default recipe({
  id: "waterwheel",
  name: "磨坊河边",
  shelf: "水边",
  at: 4,
  make(s) {
    s.mood = ["valley", "farm"];
    s.view = [
      [-1.5, 3, 6.1],
      [0.04, 0.34, -0.1],
    ];
    air(s, { hours: [10.4, 8, 16.6, 14] });
    s.star("hut thatched-cottage cottage", 84, -64, { k: 0.84, turn: -16, roam: 5 });
    s.draw(
      "stream",
      [
        [-246, -44],
        [-120, -14],
        [-10, 34],
        [110, 42],
        [246, 74],
      ],
      { k: 1.2, roam: 5 },
    );
    s.set("waterwheel", -76, 2, { k: 1.16, turn: 14, roam: 3, spin: 3, must: true, own: { dip: -0.08 } });
    s.draw("flagstones gravel stepping-stones", [s.hero?.door ?? [70, -14], [52, 20], [30, 88], [54, 168]], {
      k: 0.8,
      roam: 6,
      ends: 0,
    });
    tree(s, "willow-tree round-tree", -164, -86, 12, 1.02);
    tree(s, "fir-tree round-tree tiered-tree", 184, -100, 12, 0.94);
    tree(s, "round-tree fruit-tree", -20, -116, 12, 0.8);
    for (const [x, z, k] of [
      [-168, 34, 0.8],
      [-20, 82, 0.8],
      [150, 104, 0.7],
      [-120, 44, 0.6],
    ])
      s.seek("reeds mossy-stone hosta reeds iris", x, z, 14, { k, again: true });
    around(s, "barrel crate woodpile cart", 2);
    lamp(s, "path-lamp hanging-lamp", 0.62);
    scatter(s, "boulder mossy-stone", "fern hosta daisy", 2);
    posies(s, "daisy hydrangea iris", 3);
    corners(s, "boulder log", "fern daisy");
  },
});
