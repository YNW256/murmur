import { air } from "./kit/air";
import { corners, posies, tree } from "./kit/parts";
import { recipe } from "./kit/recipe";

/** 路两边全是向日葵，一直开到屋子跟前 */
export default recipe({
  id: "sunflower",
  name: "向日葵小路",
  shelf: "田园",
  at: 3,
  wide: true,
  make(s) {
    s.mood = ["farm"];
    s.view = [
      [1.3, 2, 7.8],
      [-0.05, 0.7, -1.2],
    ];
    air(s, { hours: [11, 9, 16.4, 17.4], woods: 0.36, rocks: 0.1 });
    s.star("thatched-cottage cottage barn", -30, -300, { k: 1.25, turn: 6, roam: 8 });
    const l = s.draw(
      "gravel board-path",
      [s.hero?.door ?? [-20, -200], [30, -100], [-30, 60], [40, 230], [20, 420]],
      { k: 1.05, roam: 12, ends: 0 },
    );
    if (l)
      /* 两边各两排，里排矮一点，前后错开 */
      for (const q of [1, -1])
        for (const [off, k, n] of [
          [58, 1.04, 8],
          [104, 1.2, 7],
        ])
          for (let i = 0; i < n; i++) {
            const p = s.along(l, 0.14 + ((i + (off > 60 ? 0.5 : 0)) / n) * 0.62, q * off);
            s.set("sunflower", p.x, p.z, { k: k * s.of(0.92, 1.08), roam: 7, spin: 40, tight: 0.5 });
          }
    s.set("hanging-lamp", 112, -176, { k: 1.1, turn: 170, roam: 8 });
    s.set("bicycle cart", 160, 190, { k: 1.05, turn: -34 });
    s.set("crate bench", -150, 210, { k: 1, turn: 24 });
    s.set("hay-bale beehive birdhouse", 230, -60, { k: 1.05, turn: -20 });
    tree(s, "round-tree fruit-tree", -290, -230, 24, 1.45);
    tree(s, "fruit-tree round-tree", 260, -290, 24, 1.4);
    posies(s, "poppy daisy", 3);
    corners(s, "round-bush boulder", "poppy daisy");
  },
});
