import { air } from "./kit/air";
import { corners, posies, tree } from "./kit/parts";
import { recipe } from "./kit/recipe";

/** 一行行修圆的茶树顺着坡弯，茶亭在上头，早雾还没散 */
export default recipe({
  id: "tea",
  name: "茶园的早雾",
  shelf: "田园",
  at: 8,
  wide: true,
  make(s) {
    s.mood = ["east"];
    s.view = [
      [2.2, 3.7, 8],
      [-0.15, 0.4, -0.9],
    ];
    air(s, {
      hours: [7.2, 8.6, 16.6, 11],
      mist: 0.75,
      woods: 0.5,
      trees: ["mixed", "pine"],
      rocks: 0.15,
      cloud: false,
    });
    s.star("tea-house pavilion hut", -190, -250, { k: 1.2, turn: 24, roam: 10 });
    s.draw(
      "stepping-stones stone-steps flagstones",
      [
        [20, 420],
        [-20, 240],
        [-40, 60],
        [-110, -90],
        [-160, -170],
      ],
      { k: 1.05, roam: 8, ends: 0 },
    );
    /* 有茶田就用茶田；没有，绿篱压矮压圆，也是一垄茶。顺着坡弯，中间走得过人 */
    const tea = s.knows("tea-field") ? "tea-field" : "hedge";
    const own = { high: 0.34, wide: 1, round: 1, sprout: 0.7, leaf: 0.85 };
    for (let i = 0; i < 5; i++) {
      const z = 170 - i * 88,
        bow = 34 - i * 4;
      s.draw(
        tea,
        [
          [24 - i * 16, z - 4],
          [130, z - bow],
          [250, z - bow * 0.9],
          [400 - i * 14, z + 24],
        ],
        { k: tea === "hedge" ? 1.1 : 0.84, roam: 3, own: tea === "hedge" ? own : { high: 0.42 } },
      );
      if (i < 4)
        s.draw(
          tea,
          [
            [-108 - i * 14, z],
            [-220, z - bow * 0.8],
            [-380 + i * 14, z + 24],
          ],
          { k: tea === "hedge" ? 1.1 : 0.84, roam: 3, own: tea === "hedge" ? own : { high: 0.42 } },
        );
    }
    s.set("crate barrel", -70, 236, { k: 0.95, turn: 20, loose: true });
    s.set("stone-lantern stele", 66, 246, { k: 1, turn: -10 });
    tree(s, "tiered-tree bamboo-tree cloud-pine", -420, -200, 24, 1.4);
    tree(s, "round-tree cherry-tree", 330, -300, 24, 1.4);
    tree(s, "cloud-pine tiered-tree", 10, -350, 24, 1.3);
    corners(s, "mossy-stone boulder", "iris fern");
    posies(s, "daisy iris", 1);
  },
});
