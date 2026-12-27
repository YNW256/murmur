import { air } from "./kit/air";
import { recipe } from "./kit/recipe";

/** 天刚暗，三个小摊夹着砖路，灯串从头顶拉过去 */
export default recipe({
  id: "m-fair",
  name: "傍晚的集市",
  shelf: "小镇",
  at: 1,
  wide: true,
  plain: true,
  make(s) {
    s.mood = ["festival", "town"];
    s.view = [
      [-3.2, 2.3, 7.4],
      [0.1, 0.7, -1],
    ];
    air(s, { hours: [19, 18.4, 20], woods: 0.35, rocks: 0, flies: 0.6, cloud: false, shower: 0 });
    s.draw(
      "brick-path flagstones",
      [
        [-30, 420],
        [-10, 230],
        [10, 60],
        [0, -90],
        [30, -260],
      ],
      { k: 1.5, seed: 3, roam: 8 },
    );
    s.set("market-stall", -150, 78, { k: 1.15, turn: 52, seed: 6, roam: 8 });
    s.set("market-stall", 150, 40, { k: 1.15, turn: -52, seed: 7, roam: 8 });
    s.set("market-stall little-stage", -158, -138, { k: 1.1, turn: 44, seed: 9, roam: 8 });
    s.set("timbered-house cottage", 190, -190, { k: 1.25, turn: -34, seed: 5, roam: 10 });
    /* 换样子时屋子往外让，不然小舞台正好堵在它门口 */
    s.set("thatched-cottage hut cottage", s.still ? -312 : -384, s.still ? -262 : -236, {
      k: 1.2,
      turn: 30,
      seed: 4,
    });
    s.set("fountain well", 10, -230, { k: 1.25, seed: 3, loose: true });
    s.draw(
      "string-lights",
      [
        [-150, 150],
        [0, 130],
        [160, 150],
      ],
      { k: 1.2, seed: 3, roam: 4 },
    );
    s.draw(
      "string-lights",
      [
        [-110, -30],
        [10, -50],
        [130, -40],
      ],
      { k: 1.2, seed: 5, roam: 4 },
    );
    s.set("round-tree ginkgo-tree", -350, -30, { k: 1.5, seed: 3 });
    s.set("flower-tree cherry-tree", 412, -84, { k: 1.45, seed: 4 });
    s.set("barrel pots", -66, 146, { k: 1.05, seed: 2, roam: 10 });
    s.set("crate barrel", 100, 140, { turn: 24, seed: 3, roam: 12 });
    s.set("cart balloon carousel", 210, 150, { k: 1.05, turn: -60, seed: 2 });
    s.set("bench", -190, 170, { k: 1.05, turn: 30, seed: 2 });
    s.set("flower-bed pumpkins", 270, 130, { k: 1.15, seed: 3 });
    s.set("pots pot", -264, 132, { k: 1.05, turn: 20, seed: 4 });
  },
});
