import { air } from "./kit/air";
import { hilltop } from "./kit/layouts";
import { recipe } from "./kit/recipe";

/** 小教堂一个站在坡顶，花一路开到门前 */
export default recipe({
  id: "chapel",
  name: "山顶的小教堂",
  shelf: "古迹",
  at: 4,
  wide: true,
  best: 2,
  flip: true,
  make(s) {
    s.mood = ["village", "ruin"];
    air(s, {
      hours: [16.6, 9, 17.8, 11.4],
      woods: 0.22,
      rocks: 0.15,
      dress: ["slate", "", "sakura"],
      trees: ["mixed", "blossom"],
      shower: 0.05,
    });
    hilltop(s, {
      hero: "chapel",
      lone: "round-tree cherry-tree column-tree",
      trees: "column-tree round-tree",
      path: "gravel flagstones",
      near: "bench",
      far: "boulder round-bush stele",
      flowers: "lavender poppy daisy",
      lamp: "stone-lantern path-lamp",
      fence: "stone-wall picket-fence",
    });
  },
});
