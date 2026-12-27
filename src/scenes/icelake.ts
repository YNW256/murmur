import { air } from "./kit/air";
import { lakeside } from "./kit/layouts";
import { recipe } from "./kit/recipe";

/** 湖冻上了，码头停在冰里，雪橇在岸边等着 */
export default recipe({
  id: "icelake",
  name: "结冰的湖",
  shelf: "冬天",
  at: 5,
  wide: true,
  best: 3,
  make(s) {
    s.mood = ["winter"];
    air(s, {
      hours: [10.4, 16.8, 8, 13],
      snow: 0.82,
      woods: 0.6,
      trees: "pine",
      rocks: 0.3,
      dress: ["", "slate", "brick"],
    });
    s.doc.weather.ice = 0.9;
    s.doc.weather.crack = 0.75;
    lakeside(s, {
      hero: "hut cottage",
      trees: "fir-tree fir-tree bare-tree",
      big: 1.4,
      dock: 1,
      boat: "rowboat",
      inside: "reeds",
      path: "board-path stepping-stones",
      near: "sleigh woodpile bench barrel",
      far: "boulder mossy-stone stump",
      flowers: "holly-bush spire-bush",
      lamp: "street-lamp hanging-lamp",
    });
  },
});
