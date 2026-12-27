import { air } from "./kit/air";
import { yard } from "./kit/layouts";
import { recipe } from "./kit/recipe";

/** 松林里的木屋，柴堆得高高的，雨下个不停，烟囱冒着烟 */
export default recipe({
  id: "ranger",
  name: "雨天的木屋",
  shelf: "林间",
  at: 8,
  wide: true,
  best: 2,
  make(s) {
    s.mood = ["camp", "wild"];
    air(s, {
      hours: [16.4, 9, 19.2],
      rain: 0.7,
      mist: 0.75,
      woods: 0.8,
      trees: "pine",
      rocks: 0.35,
      flies: 0,
    });
    yard(s, {
      hero: "hut",
      trees: "fir-tree fir-tree cloud-pine",
      path: "log-path stepping-stones",
      near: "woodpile barrel log crate cart",
      far: "mossy-stone stump boulder",
      flowers: "fern hosta mushrooms",
      fence: "stake-fence rail-fence",
      lamp: "hanging-lamp",
      pair: "stump",
      fenced: 0,
      aside: false,
    });
  },
});
