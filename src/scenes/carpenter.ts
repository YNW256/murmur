import { air } from "./kit/air";
import { corners, hem, posies, tree } from "./kit/parts";
import { recipe } from "./kit/recipe";

/** 院子里全是木头：圆木、木料、没做完的梯子和板车 */
export default recipe({
  id: "carpenter",
  name: "木匠的院子",
  shelf: "小镇",
  at: 8,
  make(s) {
    s.mood = ["village", "farm"];
    s.view = [
      [1.5, 2.8, 6.1],
      [0, 0.36, -0.1],
    ];
    air(s, { hours: [9.6, 11.4, 16.6, 8], dress: ["", "forest", "brick"] });
    s.star("workshop barn hut", -64, -58, { k: 0.8, turn: 14, roam: 5 });
    s.draw("board-path log-path gravel", [s.hero?.door ?? [-50, -10], [-26, 40], [14, 90], [2, 168]], {
      k: 0.8,
      roam: 10,
      ends: 0,
    });
    s.set("woodpile", 48, -46, { k: 1, turn: 64, roam: 6 });
    s.set("woodpile log", 116, -30, { k: 0.86, turn: 46, roam: 8 });
    s.set("cart", 66, 32, { k: 0.92, turn: -34, roam: 10 });
    s.set("log", 126, 48, { k: 0.86, turn: 42, roam: 12 });
    s.set("stump", 100, 88, { k: 0.76, roam: 12 });
    s.set("crate barrel", -130, 22, { k: 0.8, turn: 16 });
    s.set("ladder", -152, -20, { k: 0.86, turn: 20 });
    const by = s.hero && s.porch(s.hero, -1, 62);
    if (by) s.set("hanging-lamp path-lamp", by.x, by.z + 14, { k: 0.86, turn: 180, roam: 14 });
    s.set("weathervane birdhouse", -170, 60, { k: 0.86, skip: 0.3 });
    hem(s, "stake-fence rail-fence");
    tree(s, "round-tree ginkgo-tree", 170, -96, 12, 1);
    tree(s, "fir-tree column-tree", -186, -104, 12, 0.88);
    tree(s, "round-tree fir-tree", 40, -122, 10, 0.8);
    posies(s, "daisy dandelion clover", 3);
    corners(s, "stump boulder", "fern daisy");
  },
});
