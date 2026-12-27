import { air } from "./kit/air";
import { recipe } from "./kit/recipe";

/** 画一圈的湖，路从正中过去，自己架起一座拱桥；茶亭、樱花、长椅围着水 */
export default recipe({
  id: "m-bridge",
  name: "湖心的桥",
  shelf: "水边",
  at: 3,
  wide: true,
  plain: true,
  make(s) {
    s.mood = ["east", "valley"];
    s.view = [
      [-3.3, 3.2, 8],
      [0.05, 0.45, -0.9],
    ];
    air(s, {
      hours: [16.8, 7.2, 10, 17.8],
      woods: 0.45,
      trees: ["blossom", "blossom", "autumn"],
      rocks: 0.15,
    });
    const fall = s.doc.area.trees === "autumn",
      trees = fall ? "maple-tree ginkgo-tree" : "cherry-tree weeping-cherry magnolia-tree plum-tree";
    if (fall) s.doc.look.autumn = 0.5;
    s.fill("stream", 0, -40, 330, 176, { r: 30, seed: 5, wobble: 0.1, turn: 6, roam: 0 });
    s.draw(
      "gravel flagstones",
      [
        [-150, 430],
        [-90, 260],
        [-30, 40],
        [0, -120],
        [90, -330],
      ],
      { k: 1.05, seed: 3, roam: 8 },
    );
    s.set("tea-house pavilion", -310, -250, { k: 1.3, turn: 46, seed: 3 });
    s.set(trees, 250, -270, { k: 1.55, seed: 3 });
    s.set(trees, -70, -345, { k: 1.35, seed: 4 });
    s.set(trees, 400, 60, { k: 1.3, seed: 2 });
    s.set("willow-tree", -500, -170, { k: 1.45, seed: 3 });
    s.set("rowboat canoe raft", 170, 10, { k: 1.05, turn: 70, seed: 2, on: "water", spin: 40 });
    s.set("lotus lily", -180, -20, { k: 1.2, seed: 2, on: "water" });
    s.set("lotus", 120, -120, { k: 1.05, seed: 5, on: "water" });
    s.set("lily", -120, 50, { k: 1.1, seed: 3, on: "water" });
    s.set("reeds", 300, -40, { k: 1.15, seed: 5, on: "water" });
    s.set("reeds", -290, 60, { k: 1.1, seed: 2, on: "water" });
    s.set("stone-lantern", -150, 196, { k: 1.05, seed: 3 });
    s.set("bench stone-table", 190, 190, { k: 1.05, turn: 172, seed: 2 });
    s.set("iris hydrangea", 90, 180, { k: 1.1, seed: 2 });
    s.set("iris", 120, 200, { seed: 5 });
    s.set("mossy-stone boulder", -270, 170, { k: 0.9, seed: 4 });
    s.set("hosta fern", -220, 200, { k: 1.1, seed: 3 });
  },
});
