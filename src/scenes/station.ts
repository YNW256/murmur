import { air } from "./kit/air";
import { corners, posies, tree } from "./kit/parts";
import { recipe } from "./kit/recipe";

/** 傍晚，长长的木站台，雨棚底下一张长椅，路牌指着远处 */
export default recipe({
  id: "station",
  name: "等车的小站",
  shelf: "小镇",
  at: 5,
  wide: true,
  make(s) {
    s.mood = ["town", "farm"];
    s.view = [
      [2.9, 2.2, 7.6],
      [-0.1, 0.65, -0.8],
    ];
    air(s, {
      hours: [17.8, 8, 18.6, 11],
      woods: 0.4,
      rocks: 0.1,
      trees: ["autumn", "mixed", "blossom"],
      shower: 0.2,
    });
    /* 路从站台跟前横过去 */
    s.draw(
      s.knows("rail-track") ? "rail-track" : "gravel",
      [
        [-620, 150],
        [-260, 118],
        [60, 120],
        [360, 96],
        [680, 20],
      ],
      { k: 1.5, roam: 5 },
    );
    s.fill("board-path", 0, -40, 250, 74, { r: 26, square: 0.95, turn: 2, roam: 0 });
    /* 有小车站就用它，没有就搭一条长廊当雨棚 */
    if (s.knows("station"))
      s.star("station", -10, -76, { k: 1.3, turn: 0, roam: 3, spin: 2, own: { lamp: true } });
    else
      s.draw(
        "arcade",
        [
          [-190, -72],
          [-60, -78],
          [70, -76],
          [190, -66],
        ],
        { k: 1.02, roam: 0, ends: 0 },
      );
    if (!s.knows("station"))
      s.set("bench", -70, -8, { k: 1.02, turn: 4, roam: 12, spin: 4, on: "paved", loose: true });
    s.set("crate cart barrel", s.knows("station") ? 176 : 96, -30, {
      k: 0.98,
      turn: -14,
      roam: 12,
      on: "paved",
      loose: true,
    });
    s.set("street-lamp hanging-lamp", -226, 6, { k: 1.05, roam: 4, on: "paved", must: true });
    s.set("street-lamp hanging-lamp", 230, 4, { k: 1.05, roam: 4, on: "paved", must: true });
    s.set("signpost", 170, 46, { k: 1.1, turn: -16, roam: 8 });
    s.set("mailbox", -150, 48, { k: 1, turn: 10, roam: 8 });
    s.set("bell-tower cottage timbered-house", -360, -360, { k: 1.1, turn: 20, roam: 16 });
    s.set("bicycle", 320, -60, { k: 1.05, turn: -30 });
    tree(s, "maple-tree ginkgo-tree round-tree", 400, -200, 24, 1.45);
    tree(s, "ginkgo-tree autumn-tree flower-tree", 90, -300, 24, 1.4);
    tree(s, "round-tree autumn-tree", -540, -70, 24, 1.4);
    s.set("flower-bed", -300, 20, { k: 1.05 });
    s.set("tulip lavender daisy", 290, 20, { k: 1.1 });
    s.set("tulip lavender daisy", 250, 200, { k: 1.1 });
    posies(s, "daisy dandelion", 2);
    corners(s, "boulder low-bush", "daisy");
  },
});
