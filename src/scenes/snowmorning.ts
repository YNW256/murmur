import { air } from "./kit/air";
import { yard } from "./kit/layouts";
import { recipe } from "./kit/recipe";

/** 雪停了，太阳刚出来，木架小楼的屋顶一片白 */
export default recipe({
  id: "snowmorning",
  name: "雪后的早晨",
  shelf: "冬天",
  at: 6,
  best: 4,
  flip: true,
  make(s) {
    s.mood = ["winter"];
    air(s, { hours: [8.4, 11, 16.8, 7.4], snow: 0.86, dress: ["brick", "", "slate", "forest"] });
    yard(s, {
      hero: "timbered-house chapel thatched-cottage",
      trees: "fir-tree bare-tree plum-tree",
      path: "flagstones stepping-stones",
      near: "snowman sleigh ski-rack woodpile bench",
      far: "holly-bush stacked-stone boulder",
      flowers: "holly-bush spire-bush",
      fence: "picket-fence rail-fence",
      lamp: "street-lamp",
      pair: "spire-bush stone-lantern",
      fenced: 1,
      aside: false,
    });
  },
});
