import { air } from "./kit/air";
import { beach } from "./kit/layouts";
import { recipe } from "./kit/recipe";

/** 午后的沙滩：椰子树底下一把伞、一张吊床，木筏漂在水上 */
export default recipe({
  id: "beach",
  name: "午后的沙滩",
  shelf: "水边",
  at: 8,
  wide: true,
  best: 2,
  flip: true,
  make(s) {
    s.mood = ["coast"];
    air(s, {
      hours: [14.6, 10, 17.4, 12],
      woods: 0.15,
      rocks: 0.2,
      dress: ["", "mint", "sakura"],
      shower: 0,
    });
    beach(s, {
      hero: "hut tent",
      trees: "palm-tree",
      near: "lifeguard-chair sandcastle hammock spyglass crate",
      far: "boulder flat-stone",
      flowers: "agave succulent",
    });
  },
});
