import { air } from "./kit/air";
import { recipe } from "./kit/recipe";

/** 雪夜，圣诞树和礼物堆在门前，雪橇停在旁边 */
export default recipe({
  id: "snow",
  name: "平安夜",
  shelf: "冬天",
  at: 1,
  plain: true,
  make(s) {
    s.mood = ["winter"];
    s.view = [
      [-1.6, 2.5, 6],
      [0.02, 0.46, -0.12],
    ];
    air(s, { hours: [19.6, 20.4, 18.4], snow: 0.78, falling: 0.42 });
    s.star("cottage timbered-house hut", 52, -46, { k: 0.92, turn: -14, seed: 5, roam: 6 });
    s.draw(
      "flagstones stepping-stones",
      [
        [44, 4],
        [30, 52],
        [-8, 92],
        [-22, 168],
      ],
      { k: 0.84, seed: 4, roam: 16, ends: 0 },
    );
    s.set("christmas-tree", -118, 8, { k: 0.95, seed: 3, roam: 8, must: true });
    s.set("gift-pile", -58, 48, { k: 0.95, turn: 10, seed: 4 });
    s.set("gift-pile barrel", -118, 76, { k: 0.66, turn: 40, seed: 7 });
    s.set("street-lamp hanging-lamp", 78, 52, { k: 0.95, turn: -10, seed: 2, roam: 26 });
    s.set("sleigh cart bench", -196, 62, { k: 0.95, turn: 34, seed: 3 });
    s.set("fir-tree", -178, -84, { k: 1.06, seed: 2, roam: 16 });
    s.set("fir-tree cloud-pine", 208, -108, { k: 1.12, seed: 8, roam: 14 });
    s.set("fir-tree bare-tree", 214, -20, { k: 0.8, seed: 7, roam: 10 });
    s.set("woodpile barrel crate", 146, 4, { k: 0.84, turn: -30, seed: 3 });
    s.draw(
      "picket-fence rail-fence stone-wall",
      [
        [96, 118],
        [160, 112],
        [214, 76],
      ],
      { seed: 4 },
    );
    s.set("snowman mossy-stone holly-bush", -204, 6, { k: 0.6, seed: 3 });
  },
});
