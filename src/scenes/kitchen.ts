import { air } from "./kit/air";
import { plots } from "./kit/layouts";
import { recipe } from "./kit/recipe";

/** 清早的菜园：一格格菜地，玻璃温室蒙着水汽 */
export default recipe({
  id: "kitchen",
  name: "清晨的菜园",
  shelf: "田园",
  at: 6,
  best: 2,
  flip: true,
  make(s) {
    s.mood = ["farm"];
    air(s, { hours: [7.6, 10, 16.4, 12], mist: 0.55 });
    plots(s, {
      hero: "greenhouse coop hut",
      path: "brick-path gravel board-path",
      trees: "fruit-tree sapling-tree round-tree",
      near: "barrel cart beehive ladder crate",
      far: "stone-pile round-bush birdhouse",
      flowers: "daisy sunflower lavender poppy",
      fence: "picket-fence stake-fence",
      lamp: "path-lamp",
    });
  },
});
