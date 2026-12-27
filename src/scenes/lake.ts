import { air } from "./kit/air";
import { recipe } from "./kit/recipe";

/** 晨雾里的湖，码头伸进水里，小船系在旁边，柳树垂在后岸 */
export default recipe({
  id: "m-lake",
  name: "湖边的小船",
  shelf: "水边",
  at: 2,
  wide: true,
  plain: true,
  make(s) {
    s.mood = ["valley"];
    s.view = [
      [-3, 2.6, 7.6],
      [0.5, 0.4, -1.1],
    ];
    air(s, {
      hours: [7.6, 6.8, 9.4, 17],
      dress: ["mint", "", "forest"],
      woods: 0.55,
      rocks: 0.2,
      mist: 0.65,
      cloud: false,
    });
    s.pool(120, -10, { k: 4.4, turn: 8, seed: 4, rx: 236, rz: 150, roam: 12, spin: 10 });
    s.draw(
      "dock",
      [
        [-170, 130],
        [20, 40],
      ],
      { k: 1.1, seed: 3, roam: 0, ends: 10 },
    );
    s.set("rowboat canoe raft", 120, 60, { k: 1.15, turn: 62, seed: 2, roam: 26, spin: 40, on: "water" });
    s.set("lily lotus", 210, -40, { k: 1.4, seed: 3, on: "water", roam: 24 });
    s.set("lily", 40, -70, { k: 1.2, seed: 6, on: "water", roam: 20 });
    s.set("reeds", -60, -70, { k: 1.25, seed: 2, loose: true, on: "water" });
    s.set("reeds", 250, 90, { k: 1.2, seed: 5, loose: true, on: "water" });
    s.set("willow-tree round-tree", -170, -200, { k: 1.5, seed: 3 });
    s.set("willow-tree cherry-tree tiered-tree", 360, -200, { k: 1.5, seed: 6 });
    s.set("hut tea-house tent", -330, -60, { k: 1.1, turn: 58, seed: 6, spin: 6 });
    s.set("hanging-lamp path-lamp", -170, 170, { k: 1.1, turn: 120, seed: 2, roam: 8 });
    s.set("bench", -150, 240, { k: 1.05, turn: 140, seed: 2 });
    s.set("mossy-stone boulder", 60, 180, { k: 0.95, seed: 4 });
    s.set("hosta fern", 0, 200, { k: 1.1, seed: 3 });
    s.set("hydrangea iris", -130, 210, { k: 1.1, seed: 2 });
    s.set("daisy iris", 120, 210, { k: 1.1, seed: 5 });
  },
});
