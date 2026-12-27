import { air } from "./kit/air";
import { hilltop } from "./kit/layouts";
import { recipe } from "./kit/recipe";

/** 坡顶一座石塔，望远镜对着天，野餐布还铺着 */
export default recipe({
  id: "stargaze",
  name: "看星星的山坡",
  shelf: "林间",
  at: 6,
  wide: true,
  best: 2,
  make(s) {
    s.mood = ["camp", "wild"];
    air(s, {
      hours: [22, 20.8, 23],
      flies: 0.7,
      woods: 0.3,
      trees: ["pine", "mixed"],
      rocks: 0.08,
      cloud: false,
      shower: 0,
    });
    hilltop(s, {
      hero: "observatory tower watchtower",
      grand: s.knows("observatory") ? 1.3 : 1,
      lone: "round-tree cloud-pine",
      trees: "fir-tree cloud-pine",
      path: "stepping-stones flagstones",
      near: "spyglass",
      far: "standing-stone boulder stump",
      flowers: "daisy clover dandelion",
      lamp: "hanging-lamp path-lamp",
      fence: "stake-fence",
    });
    s.seek("picnic", 78, 18, 20, { k: 0.86, turn: -16 });
    s.seek("campfire", -96, -20, 20, { k: 0.8 });
  },
});
