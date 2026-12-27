import { air } from "./kit/air";
import { harbour } from "./kit/layouts";
import { recipe } from "./kit/recipe";

/** 渔村早市前：两条栈桥，几条小船，木箱木桶堆在岸上 */
export default recipe({
  id: "harbour",
  name: "渔村码头",
  shelf: "水边",
  at: 7,
  wide: true,
  best: 2,
  make(s) {
    s.mood = ["coast"];
    air(s, {
      hours: [8.4, 6.8, 16.8, 11],
      mist: 0.45,
      dress: ["slate", "", "brick", "mint"],
      woods: 0.3,
      rocks: 0.25,
    });
    harbour(s, {
      hero: "stilt-house hut cottage",
      second: "cottage hut thatched-cottage",
      trees: "round-tree cloud-pine palm-tree",
      path: "board-path gravel",
      near: "fish-rack net-rack barrel crate clothesline",
      far: "boulder flat-stone reeds",
      flowers: "daisy reed agave",
      lamp: "hanging-lamp",
    });
  },
});
