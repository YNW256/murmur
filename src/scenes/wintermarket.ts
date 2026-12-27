import { air } from "./kit/air";
import { market } from "./kit/layouts";
import { recipe } from "./kit/recipe";

/** 雪落在摊子的布棚上，当中一棵挂满灯的树 */
export default recipe({
  id: "wintermarket",
  name: "冬日集市",
  shelf: "冬天",
  at: 2,
  wide: true,
  best: 2,
  make(s) {
    s.mood = ["winter", "town"];
    air(s, { hours: [19.4, 18.2, 20.4], snow: 0.75, falling: 0.4, woods: 0.4, trees: "pine", rocks: 0.1 });
    market(s, {
      hero: "timbered-house chapel cottage",
      path: "flagstones brick-path",
      trees: "fir-tree",
      near: "tin-stove snowman gift-pile sleigh barrel",
      lamp: "street-lamp",
      flowers: "holly-bush spire-bush",
    });
    s.set("christmas-tree", 150, 128, { k: 0.8, roam: 10 });
    s.set("gift-pile", 112, 148, { k: 0.8, roam: 10 });
  },
});
