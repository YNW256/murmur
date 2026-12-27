import { air } from "./kit/air";
import { recipe } from "./kit/recipe";

/** 火光从圈里往外照，石头朝里的一面是暖的；一条踩出来的土路穿过石拱走进去 */
export default recipe({
  id: "m-circle",
  name: "星空下的石圈",
  shelf: "古迹",
  at: 2,
  wide: true,
  plain: true,
  make(s) {
    s.mood = ["ruin"];
    s.view = [
      [-2.35, 3.15, 7.5],
      [0.16, 0.56, -0.7],
    ];
    const { kit } = s.doc;
    kit["stone-ring:count"] = 8;
    kit["campfire:reach"] = 2.6;
    kit["campfire:power"] = 2;
    air(s, {
      hours: [21.6, 20.6, 22.4],
      woods: 0.5,
      trees: "pine",
      rocks: 0.4,
      flies: 0.9,
      cloud: false,
      shower: 0,
    });
    s.set("stone-ring", 70, -80, { k: 1.55, turn: -24, seed: 4, roam: 8, must: true });
    s.set("campfire", 70, -80, { k: 1.15, seed: 4, roam: 0, must: true });
    s.set("log", 0, -110, { k: 0.95, turn: 70, seed: 2, roam: 0, must: true });
    s.set("stump", 138, -56, { k: 0.95, seed: 3, roam: 0, must: true });
    s.paint(
      "soil",
      34,
      [
        [-352, 520],
        [-296, 408],
        [-222, 300],
        [-128, 196],
        [-70, 96],
        [16, 6],
        [58, -50],
      ],
      38,
    );
    s.set("rock-arch", -222, 300, { k: 1.22, turn: -32, seed: 3, roam: 0, spin: 3, must: true });
    s.set("stone-columns", 330, -250, { k: 1.8, turn: -30, seed: 3, roam: 30 });
    s.set("stone-columns broken-stone", -250, -260, { k: 1.25, turn: 24, seed: 6, roam: 30 });
    s.set("cloud-pine fir-tree", -330, -90, { k: 1.4, seed: 3 });
    s.set("blooming-stone boulder", 250, 110, { k: 1.1, seed: 2 });
    s.set("mossy-stone", 60, 230, { k: 0.8, seed: 5, roam: 26 });
    s.set("stone-lantern shrine", -96, 236, { k: 0.95, seed: 2 });
    s.set("standing-stone", -300, 90, { k: 1.2, turn: 20, seed: 3 });
    s.set("fern", 120, 210, { k: 1.1, seed: 3 });
    s.set("fern hosta", -60, 256, { seed: 6 });
    s.set("mushrooms", 10, 260, { seed: 4 });
  },
});
