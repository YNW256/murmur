import { air } from "./kit/air";
import { corners, hem, posies, tree } from "./kit/parts";
import { recipe } from "./kit/recipe";

/** 秋千、跷跷板、小舞台，风筝挂在天上 */
export default recipe({
  id: "playground",
  name: "放学以后",
  shelf: "院子",
  at: 8,
  make(s) {
    s.mood = ["garden", "village"];
    s.view = [
      [1.5, 2.8, 6],
      [0, 0.38, -0.1],
    ];
    air(s, { hours: [16, 10, 14, 17.2], dress: ["", "mint", "sakura", "wheat"] });
    s.star("treehouse little-stage", -86, -56, { k: 0.8, turn: 16, roam: 6 });
    s.draw(
      "log-path stepping-stones brick-path",
      [
        [-70, -6],
        [-44, 46],
        [-4, 92],
        [-24, 168],
      ],
      { k: 0.8, roam: 10, ends: 0 },
    );
    s.set("slide swing", 54, -40, { k: 0.96, turn: -10, roam: 8 });
    s.set("seesaw", 44, 44, { k: 0.92, turn: 24, roam: 10 });
    s.set("kite balloon", 138, -4, { k: 0.96, turn: -14, tight: 1 });
    s.set("sandbox picnic parasol", -126, 40, { k: 0.72, turn: 20, tight: 0.3 });
    s.set("toy-blocks rocking-horse bicycle", 122, 76, { k: 0.84, turn: -30 });
    hem(s, "picket-fence stake-fence", { from: -176, front: 114, round: true });
    tree(s, "round-tree fruit-tree flower-tree", 74, -118, 16, 0.86);
    tree(s, "cherry-tree flower-tree sapling-tree", 20, -112, 12, 0.8);
    s.set("mushrooms stump", -10, 14, { k: 0.8 });
    posies(s, "tulip daisy dandelion poppy", 3);
    corners(s, "round-bush boulder", "daisy tulip");
  },
});
