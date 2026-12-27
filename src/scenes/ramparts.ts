import { air } from "./kit/air";
import { corners, posies } from "./kit/parts";
import { recipe } from "./kit/recipe";

/** 城门开着，城墙底下摆起了摊 */
export default recipe({
  id: "ramparts",
  name: "城墙下的集市",
  shelf: "小镇",
  at: 7,
  wide: true,
  make(s) {
    s.mood = ["festival", "town"];
    s.view = [
      [3.2, 2.7, 8.4],
      [-0.1, 0.75, -1],
    ];
    air(s, { hours: [11, 9, 16.8, 18.6], woods: 0.3, rocks: 0.15, dress: ["wheat", "", "forest", "slate"] });
    s.draw(
      "city-wall",
      [
        [-620, -190],
        [-340, -240],
        [-20, -260],
        [310, -240],
        [600, -180],
      ],
      { k: 1.15, roam: 0, ends: 10 },
    );
    s.draw(
      "flagstones brick-path",
      [
        [90, 470],
        [40, 250],
        [-10, 40],
        [-20, -260],
        [10, -480],
      ],
      { k: 1.35, roam: 8 },
    );
    for (const [x, z, turn] of [
      [-190, 92, 50],
      [196, 66, -48],
      [-220, -112, 40],
      [214, -152, -40],
    ])
      s.set("market-stall market-stall market-stall cafe", x, z, { k: 1.05, turn, roam: 8, spin: 6 });
    s.set("tower bell-tower", 230, -430, { k: 1.4, turn: -10 });
    s.set("timbered-house cottage", -260, -450, { k: 1.35, turn: 16 });
    s.set("cart", 96, 190, { k: 1.08, turn: -50 });
    s.set("barrel crate", -88, 176, { k: 1.05 });
    s.set("crate pumpkins", -140, 210, { k: 0.95, turn: 20 });
    s.set("little-stage well", 370, 60, { k: 1.05, turn: -50, skip: 0.2 });
    s.set("stone-lantern hanging-lamp", 92, -34, { k: 1.05, turn: 180 });
    s.set("round-tree ginkgo-tree", -430, 60, { k: 1.45 });
    s.set("column-tree round-tree", 440, -60, { k: 1.4 });
    s.set("flower-bed", 220, 180, { k: 1.1 });
    posies(s, "tulip poppy daisy", 3);
    corners(s, "boulder round-bush", "daisy tulip");
  },
});
