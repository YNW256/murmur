import { air } from "./kit/air";
import { around, corners, hem, posies, tree } from "./kit/parts";
import { recipe } from "./kit/recipe";

/** 秋夜，满地南瓜，稻草人站在当中，仓房门口亮着灯 */
export default recipe({
  id: "pumpkin",
  name: "南瓜地的夜",
  shelf: "田园",
  at: 5,
  make(s) {
    s.mood = ["farm"];
    s.view = [
      [-1.5, 2.7, 6.1],
      [0.02, 0.36, -0.1],
    ];
    air(s, { hours: [20.2, 19.2, 21.2, 18], autumn: 0.75, flies: 0.4, shower: 0 });
    s.star("pumpkin-house barn thatched-cottage", 72, -56, { k: 0.8, turn: -16, roam: 5 });
    s.draw("gravel board-path", [s.hero?.door ?? [60, -10], [38, 40], [58, 92], [34, 168]], {
      k: 0.8,
      roam: 8,
      ends: 0,
    });
    s.set("scarecrow", -72, 6, { k: 1, turn: 14, roam: 8 });
    /* 灯先占地方，南瓜再绕着它摆，不然夜里一盏都没有 */
    s.set("hanging-lamp", -4, 34, { k: 0.94, turn: 180, roam: 24 });
    for (const [x, z, k] of [
      [-128, -26, 0.9],
      [-142, 34, 1.06],
      [-46, 52, 0.84],
      [-84, 78, 1],
      [-28, -20, 0.76],
      [122, 14, 0.9],
    ])
      s.set("pumpkins", x, z, { k, roam: 12, spin: 90, turn: x, tight: 0.45 });
    s.set("cart", 132, 62, { k: 0.84, turn: -30, roam: 10 });
    s.set("paper-lantern stone-lantern", 0, 66, { k: 0.86, roam: 8 });
    /* 南瓜地整块圈起来，路口自己开一道门 */
    hem(s, "stake-fence rail-fence", { from: -176, front: 116, round: true });
    tree(s, "bare-tree autumn-tree", -156, -88, 10, 0.86);
    tree(s, "autumn-tree maple-tree", 186, -96, 12, 0.94);
    tree(s, "maple-tree autumn-tree", -26, -116, 10, 0.8);
    around(s, "woodpile barrel crate", 2);
    posies(s, "fern mushrooms", 2);
    corners(s, "stump mossy-stone", "fern mushrooms");
  },
});
