import { air } from "./kit/air";
import { orchard } from "./kit/layouts";
import { recipe } from "./kit/recipe";

/** 果子红了，梯子靠着树，一箱箱码在路边等着拉走 */
export default recipe({
  id: "orchard",
  name: "果园丰收",
  shelf: "田园",
  at: 4,
  wide: true,
  best: 2,
  make(s) {
    s.mood = ["farm"];
    air(s, { hours: [15.6, 9.4, 17.2, 11], autumn: 0.2, woods: 0.3, rocks: 0.1, trees: ["mixed", "autumn"] });
    orchard(s, {
      hero: "barn stable thatched-cottage",
      row: "fruit-tree persimmon-tree lemon-tree peach-tree",
      path: "gravel board-path",
      far: "pumpkins stump boulder",
      near: "woodpile barrel ladder",
      flowers: "daisy dandelion clover",
      fence: "rail-fence stake-fence",
    });
  },
});
