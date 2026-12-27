import { air } from "./kit/air";
import { recipe } from "./kit/recipe";

/** 左边麦子右边油菜花，碎石路从当中走到风车底下 */
export default recipe({
  id: "m-field",
  name: "麦子熟了",
  shelf: "田园",
  at: 2,
  wide: true,
  plain: true,
  make(s) {
    s.mood = ["farm"];
    s.view = [
      [3.3, 2.5, 8],
      [-0.4, 0.6, -1.4],
    ];
    air(s, { hours: [16.4, 9, 12, 17.6], autumn: 0.25, woods: 0.4, rocks: 0.15 });
    s.draw(
      "gravel board-path",
      [
        [40, 460],
        [-10, 260],
        [-40, 80],
        [30, -90],
        [10, -280],
      ],
      { k: 1.15, seed: 4, roam: 10 },
    );
    const [left, right] = s.choose([
      ["wheat-field", "rapeseed-field"],
      ["rapeseed-field", "wheat-field"],
      ["wheat-field", "wheat-field"],
    ]);
    [-90, -160, -230, -300].forEach((x, i) =>
      s.draw(
        left,
        [
          [x, 210 - i * 14],
          [x - 6, 40],
          [x + 14, -130],
        ],
        { k: 1.1, seed: 3 + i, roam: 3 },
      ),
    );
    [90, 160, 230].forEach((x, i) =>
      s.draw(
        right,
        [
          [x, 190 - i * 18],
          [x + 14, 20],
          [x + 4, -110],
        ],
        { k: 1.1, seed: 12 + i, roam: 3 },
      ),
    );
    s.set("mill barn", -170, -270, { k: 1.35, turn: 20, seed: 3 });
    s.set("thatched-cottage barn cottage", 170, -270, { k: 1.25, turn: -24, seed: 6 });
    s.set("scarecrow", 125, 60, { k: 1.15, turn: -14, seed: 2, loose: true });
    s.set("cart hay-bale crate", 60, 170, { k: 1.05, turn: -40, seed: 5, loose: true });
    s.set("round-tree fruit-tree", -390, -120, { k: 1.5, seed: 4 });
    s.set("ginkgo-tree round-tree", 380, -110, { k: 1.4, seed: 3 });
    s.set("poppy daisy", 40, 60, { k: 1.1, seed: 2, loose: true, roam: 8 });
    s.set("poppy", 30, 110, { seed: 5, loose: true, roam: 8 });
    s.set("poppy daisy", -70, 230, { k: 1.1, seed: 8 });
    s.set("signpost", 90, 270, { k: 1.05, turn: -10, seed: 3 });
  },
});
