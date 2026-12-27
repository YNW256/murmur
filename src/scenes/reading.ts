import { air } from "./kit/air";
import { corners, posies, posy } from "./kit/parts";
import { recipe } from "./kit/recipe";

/** 一棵大树，树底下一把长椅、一盏油灯、几本书，旁边放着唱片 */
export default recipe({
  id: "reading",
  name: "树下的书角",
  shelf: "院子",
  at: 7,
  make(s) {
    s.mood = ["garden", "village"];
    s.view = [
      [1.4, 2.6, 6.4],
      [-0.05, 0.66, -0.12],
    ];
    air(s, { hours: [15.4, 9.2, 17.2, 11], cloud: false });
    s.set("oak-tree round-tree jacaranda-tree ginkgo-tree cherry-tree", -46, -44, {
      k: 1.26,
      roam: 8,
      must: true,
    });
    s.set("bench hanging-chair swing", 18, 26, { k: 0.88, turn: 12, roam: 8 });
    s.set("book-stack", -34, 44, { k: 1, turn: 10, roam: 6 });
    s.set("gramophone guitar easel", 92, 14, { k: 0.9, turn: -26 });
    s.set("tea-stump stone-table picnic", 74, 74, { k: 0.8, turn: -16 });
    /* 老树左边的枝子上挂着秋千，灯往外站 */
    s.set("hanging-lamp path-lamp", -152, 60, { k: 0.86, turn: 168 });
    s.set("mailbox book-crate birdcage", 150, -26, { k: 0.86, turn: -16 });
    s.draw(
      "stepping-stones lawn-slabs flagstones",
      [
        [20, 64],
        [-6, 100],
        [10, 134],
        [-14, 170],
      ],
      { k: 0.84, roam: 10 },
    );
    s.set("round-bush flower-bush", 128, -78, { k: 1, roam: 20 });
    s.set("column-tree sapling-tree plum-tree", 176, -84, { k: 0.8, roam: 14 });
    s.set("hydrangea rose-bush", -168, -24, { k: 0.95 });
    posy(s, "daisy tulip lily-of-the-valley", -120, 72, 3, 0.86);
    posies(s, "daisy clover lavender", 2);
    corners(s, "boulder mossy-stone low-bush", "fern daisy");
  },
});
