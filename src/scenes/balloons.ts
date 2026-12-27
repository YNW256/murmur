import { air } from "./kit/air";
import { corners, tree } from "./kit/parts";
import { recipe } from "./kit/recipe";

/** 一垄一垄的花，颜色一条换一条，热气球从田里升起来 */
export default recipe({
  id: "balloons",
  name: "花田热气球",
  shelf: "田园",
  at: 7,
  wide: true,
  make(s) {
    s.mood = ["garden", "festival"];
    s.view = [
      [2.4, 2.7, 8.4],
      [-0.1, 0.75, -1],
    ];
    air(s, { hours: [8.6, 10, 16.8, 17.6], woods: 0.25, trees: ["blossom", "mixed"], rocks: 0, shower: 0 });
    const rows = s.turn([
      ["lavender", "tulip", "rapeseed-field", "poppy", "lavender"],
      ["tulip", "lavender", "tulip", "rapeseed-field", "daisy"],
      ["poppy", "rapeseed-field", "lavender", "tulip", "poppy"],
    ]);
    /* 花垄顺着坡往里走，近大远小，像梳过一样 */
    rows.forEach((who, i) => {
      const x = [-250, -135, 90, 195, 300][i];
      /* 整垄的花田有就用它，省得一丛丛摆 */
      const strip = who.endsWith("-field") ? who : `${who}-field`;
      if (s.knows(strip))
        return s.draw(
          strip,
          [
            [x + 20, 210],
            [x, 20],
            [x - 26, -210],
          ],
          { k: 1.3, roam: 3 },
        );
      for (let j = 0; j < 8; j++)
        s.set(who, x + 20 - j * 6, 200 - j * 58, { k: 1.24, roam: 6, spin: 180, loose: true });
    });
    s.draw(
      "gravel board-path",
      [
        [40, 460],
        [10, 240],
        [-20, 30],
        [-46, -230],
      ],
      { k: 1, roam: 6 },
    );
    s.set("balloon", -210, -330, { k: 1.9, roam: 14, must: true });
    s.set("balloon", 150, -390, { k: 1.5, roam: 20 });
    s.set("signpost", 78, 250, { k: 1.05, turn: -14 });
    s.set("picnic parasol", -190, 270, { k: 1.05, turn: 20 });
    s.set("cart crate", -60, -290, { k: 1, turn: 40, skip: 0.3 });
    tree(s, "cherry-tree flower-tree round-tree", -420, -190, 30, 1.4);
    tree(s, "round-tree flower-tree", 450, -210, 30, 1.4);
    corners(s, "round-bush boulder", "daisy");
  },
});
