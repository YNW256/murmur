import { air } from "./kit/air";
import { corners, posies, tree } from "./kit/parts";
import { recipe } from "./kit/recipe";

/** 大雨的夜里，灯塔还亮着，小船拖上了岸 */
export default recipe({
  id: "storm",
  name: "风雨里的灯塔",
  shelf: "水边",
  at: 9,
  plain: true,
  make(s) {
    s.mood = ["coast"];
    s.view = [
      [-1.6, 2.6, 6.4],
      [0.04, 0.62, -0.12],
    ];
    s.doc.kit["lighthouse:skin"] = "paint";
    air(s, { hours: [20.6, 21.6, 19.2], rain: 0.95, flies: 0, dress: ["", "slate"] });
    s.star("lighthouse", 34, -58, { k: 0.86, turn: -10, roam: 5 });
    s.draw(
      "stone-steps stepping-stones flagstones",
      [s.hero?.door ?? [28, -20], [8, 26], [26, 84], [4, 168]],
      { k: 0.84, roam: 8, ends: 0 },
    );
    const p = s.fill("stream", -142, 40, 96, 76, { r: 22, wobble: 0.1, turn: 8, roam: 4 });
    if (p) {
      s.set("canoe rowboat", -46, 88, { k: 0.8, turn: 50, roam: 6 });
      s.draw(
        "dock",
        [
          [-34, 24],
          [-120, 34],
        ],
        { k: 0.84, roam: 0, ends: 3 },
      );
      for (const [x, z, k] of [
        [-206, -52, 0.8],
        [-132, -62, 0.66],
      ])
        s.set("boulder", x, z, { k, roam: 8, loose: true });
    }
    s.set("hut", 170, -52, { k: 0.6, turn: -24, roam: 9, spin: 6, tight: 0.5, must: true });
    s.set("hanging-lamp", 92, 24, { k: 0.92, turn: 180, roam: 6 });
    s.set("barrel crate", 128, 22, { k: 0.76, turn: 14 });
    s.set("crate barrel", 156, 44, { k: 0.72, turn: -20 });
    tree(s, "cloud-pine bare-tree", -76, -106, 10, 0.86);
    s.set("stacked-stone boulder", 188, 86, { k: 0.66 });
    posies(s, "reed fern", 2);
    corners(s, "boulder flat-stone", "reed fern");
  },
});
