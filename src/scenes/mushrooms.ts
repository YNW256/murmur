import { air } from "./kit/air";
import { glade } from "./kit/layouts";
import { recipe } from "./kit/recipe";

/** 夜里的林子深处，蘑菇围成一圈，当中一座蘑菇屋，萤火虫绕着飞 */
export default recipe({
  id: "mushrooms",
  name: "蘑菇圈",
  shelf: "林间",
  at: 4,
  best: 3,
  flip: true,
  make(s) {
    s.mood = ["wild"];
    air(s, { hours: [20.6, 19.4, 21.6, 6.8], flies: 1, mist: 0.6, shower: 0 });
    glade(s, {
      hero: "mushroom-house boot-house",
      trees: "fir-tree tiered-tree round-tree",
      circle: "mushrooms",
      count: 9,
      size: 0.82,
      path: "stepping-stones log-path",
      near: "stump log mossy-stone tea-stump",
      far: "mossy-stone blooming-stone stump",
      flowers: "fern clover lily-of-the-valley",
      lamp: "paper-lantern path-lamp",
    });
  },
});
