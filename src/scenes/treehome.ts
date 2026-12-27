import { air } from "./kit/air";
import { glade } from "./kit/layouts";
import { recipe } from "./kit/recipe";

/** 林子里一棵大树，树上有间屋，梯子垂下来 */
export default recipe({
  id: "treehome",
  name: "树上的家",
  shelf: "林间",
  at: 3,
  best: 2,
  make(s) {
    s.mood = ["wild", "camp"];
    air(s, { hours: [10, 16.8, 7.4, 13] });
    glade(s, {
      hero: "treehouse",
      trees: "round-tree fir-tree tiered-tree",
      circle: "fern daisy mushrooms",
      count: 5,
      path: "log-path stepping-stones",
      near: "hammock swing log crate picnic",
      far: "stump mossy-stone low-bush",
      flowers: "fern daisy clover",
      lamp: "hanging-lamp path-lamp",
    });
  },
});
