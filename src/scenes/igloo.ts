import { air } from "./kit/air";
import { camp } from "./kit/layouts";
import { recipe } from "./kit/recipe";

/** 雪原上一座雪屋，火烧得正旺，满天都是星星 */
export default recipe({
  id: "igloo",
  name: "雪屋的夜",
  shelf: "冬天",
  at: 4,
  wide: true,
  best: 2,
  make(s) {
    s.mood = ["winter", "camp"];
    air(s, { hours: [21.4, 19.4, 7.4], snow: 0.9, woods: 0.3, trees: "pine", rocks: 0.3, cloud: false });
    s.doc.day.stars = 1;
    camp(s, {
      hero: s.knows("igloo") ? "igloo" : "yurt",
      tents: "yurt igloo tent",
      trees: "fir-tree cedar-tree fir-tree bare-tree",
      path: "stepping-stones board-path",
      near: "snowman sleigh woodpile ski-rack barrel",
      far: "boulder mossy-stone stump",
      flowers: "holly-bush fern",
      lamp: "hanging-lamp torch",
    });
  },
});
