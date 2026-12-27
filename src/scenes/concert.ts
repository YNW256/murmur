import { air } from "./kit/air";
import { corners, posies, tree } from "./kit/parts";
import { recipe } from "./kit/recipe";

/** 小舞台拉着幕，灯串绕着草地，长椅一排排坐满了风 */
export default recipe({
  id: "concert",
  name: "草地音乐会",
  shelf: "小镇",
  at: 9,
  make(s) {
    s.mood = ["festival", "garden"];
    s.view = [
      [-0.9, 2.8, 6.2],
      [0, 0.42, -0.12],
    ];
    air(s, { hours: [19.6, 18.4, 20.6, 17.4], flies: 0.8, shower: 0, dress: ["", "wisteria", "wheat"] });
    s.star("little-stage", 0, -62, { k: 1.16, turn: 0, roam: 4, spin: 4 });
    s.set("gramophone guitar", 112, -36, { k: 0.96, turn: -24, roam: 8 });
    for (const [x, z, turn] of [
      [-72, 34, 158],
      [58, 36, -160],
      [-96, 92, 156],
      [84, 94, -156],
    ])
      s.set("bench log", x, z, { k: 0.76, turn, roam: 5, spin: 6 });
    s.draw(
      "mosaic-path flagstones",
      [
        [0, -14],
        [-6, 40],
        [2, 96],
        [-8, 168],
      ],
      { k: 0.82, roam: 4, ends: 0 },
    );
    for (const l of [
      [
        [-176, -46],
        [-168, 60],
      ],
      [
        [172, -20],
        [170, 84],
      ],
    ] as [number, number][][])
      s.draw("string-lights", l, { k: 0.92, roam: 4 });
    s.set("paper-lantern stone-lantern", -30, 126, { k: 0.86, roam: 6 });
    s.set("paper-lantern stone-lantern", 34, 124, { k: 0.86, roam: 6 });
    s.set("picnic", 146, 118, { k: 0.7, turn: -14, skip: 0.3 });
    tree(s, "round-tree flower-tree", -130, -106, 10, 0.96);
    tree(s, "cherry-tree flower-tree", 140, -108, 10, 0.94);
    posies(s, "tulip rose-bush lavender", 3);
    corners(s, "round-bush flower-bush", "tulip daisy");
  },
});
