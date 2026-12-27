import { air } from "./kit/air";
import { avenue } from "./kit/layouts";
import { recipe } from "./kit/recipe";

/** 两排樱花把路盖住了，花瓣一直在落 */
export default recipe({
  id: "cherry",
  name: "樱花道",
  shelf: "林间",
  at: 7,
  wide: true,
  best: 4,
  make(s) {
    s.mood = ["garden", "east"];
    air(s, {
      hours: [10.4, 17.2, 8, 14],
      woods: 0.5,
      trees: "blossom",
      rocks: 0.1,
      dress: ["sakura", "", "slate"],
    });
    s.doc.life.fall = 0.9;
    avenue(s, {
      hero: "pavilion arcade tea-house",
      rows: "cherry-tree weeping-cherry",
      trees: "cherry-tree plum-tree",
      count: 4,
      size: 0.96,
      gap: 92,
      path: "flagstones brick-path",
      near: "bench bicycle",
      far: "boulder round-bush",
      flowers: "tulip daisy",
      lamp: "stone-lantern path-lamp",
      pair: "stone-lantern spire-bush",
    });
  },
});
