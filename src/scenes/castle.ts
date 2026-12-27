import { air } from "./kit/air";
import { recipe } from "./kit/recipe";

/** 灰石城墙围着山丘，尖塔从墙头露出来，石板路进城门 */
export default recipe({
  id: "m-castle",
  name: "山丘上的城堡",
  shelf: "古迹",
  at: 1,
  wide: true,
  plain: true,
  make(s) {
    s.mood = ["ruin", "town"];
    s.view = [
      [4.4, 3, 9.6],
      [-0.2, 0.9, -1.6],
    ];
    air(s, {
      hours: [10.4, 8.4, 14, 17.4],
      dress: ["slate", "", "wisteria", "forest"],
      woods: 0.45,
      rocks: 0.3,
    });
    s.draw(
      "city-wall",
      [
        [-430, -60],
        [-250, 60],
        [0, 90],
        [250, 60],
        [430, -60],
      ],
      { k: 1.1, seed: 4, roam: 0, ends: 14 },
    );
    s.draw(
      "flagstones gravel",
      [
        [60, 520],
        [20, 320],
        [0, 120],
        [-20, -40],
        [-60, -190],
      ],
      { k: 1.2, seed: 5, roam: 10 },
    );
    s.set("chapel bell-tower", -78, -305, { k: 1.4, turn: 8, seed: 5 });
    s.set("tower bell-tower", 210, -240, { k: 1.35, turn: -20, seed: 3 });
    s.set("timbered-house cottage", -305, -180, { k: 1.25, turn: 26, seed: 4 });
    s.set("fountain well", 70, -80, { k: 1.25, seed: 2 });
    s.set("column-tree", 320, -110, { k: 1.35, seed: 3 });
    s.set("column-tree", -410, -330, { k: 1.5, seed: 5 });
    s.set("round-tree flower-tree", -330, 200, { k: 1.4, seed: 5 });
    s.set("cherry-tree round-tree ginkgo-tree", 470, 170, { k: 1.35, seed: 2 });
    const bush = s.choose(["hydrangea", "rose-bush", "spire-bush"]);
    s.set(bush, -90, 190, { k: 1.1, seed: 4 });
    s.set(bush, 130, 200, { k: 1.1, seed: 7 });
    s.set("signpost cart", 160, 320, { turn: -20, seed: 2 });
    s.set("boulder broken-stone", -170, 300, { seed: 6 });
  },
});
