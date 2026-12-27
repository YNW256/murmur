import { air } from "./kit/air";
import { lane } from "./kit/layouts";
import { recipe } from "./kit/recipe";

/** 雨快停了，砖路还亮着水光，两边窗口一盏盏点起来 */
export default recipe({
  id: "alley",
  name: "雨后小巷",
  shelf: "小镇",
  at: 3,
  wide: true,
  best: 2,
  make(s) {
    /* 一条街上的路灯挂花篮、绕松枝，不挂圣诞的红白条 */
    s.doc.kit["street-lamp:hang"] = "basket";
    s.mood = ["town", "village"];
    air(s, {
      hours: [18.6, 9.6, 17.2, 20],
      rain: 0.22,
      woods: 0.4,
      dress: ["slate", "brick", "wisteria", ""],
      flies: 0,
    });
    s.doc.weather.wet = 1;
    lane(s, {
      sides: "timbered-house turret-house cottage bakery timbered-house",
      end: "chapel bell-tower",
      path: "brick-path",
      near: "bicycle crate barrel bench mailbox",
      trees: "round-tree column-tree ginkgo-tree",
      flowers: "tulip lavender rose-bush",
      fence: "hedge picket-fence stone-wall",
      lamp: "street-lamp iron-lamp",
      strings: 0,
    });
  },
});
