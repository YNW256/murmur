import { air } from "./kit/air";
import { corners, lamp, posies, scatter, tree } from "./kit/parts";
import type { Pt } from "./kit/draw";
import { recipe } from "./kit/recipe";

/** 花架搭成一道长廊，紫藤一串串垂下来，石板从底下穿过去 */
export default recipe({
  id: "wisteria",
  name: "紫藤长廊",
  shelf: "院子",
  at: 9,
  wide: true,
  make(s) {
    s.mood = ["garden"];
    s.view = [
      [2, 2.1, 7.3],
      [-0.1, 0.74, -0.8],
    ];
    air(s, {
      hours: [9.4, 15.6, 17.2, 7.2],
      dress: ["wisteria", "", "sakura"],
      trees: "blossom",
      woods: 0.4,
      mist: 0.4,
    });
    const bloom = s.turn(["wisteria", "wisteria", "rose"]);
    /* 长廊横在眼前，微微一弯，看得见一串串垂下来 */
    const l: Pt[] = [
      [-330, 50],
      [-190, -30],
      [-20, -66],
      [150, -60],
      [300, -10],
    ];
    s.draw("pergola", l, { k: 1.3, roam: 0, ends: 0, own: { bloom, hang: 2, vine: 1.4 } });
    s.draw("flagstones lawn-slabs brick-path", [[-440, 130], ...l, [430, 60]], { k: 1, roam: 0, ends: 0 });
    s.set("bench", -60, 40, { k: 1.05, turn: 8, roam: 10, spin: 8 });
    s.set("fountain stone-table sundial", 130, 100, { k: 1.05, turn: 20, roam: 14 });
    s.set("birdbath gramophone", -250, 170, { k: 1.05, turn: 20, skip: 0.3 });
    tree(s, "cherry-tree flower-tree plum-tree", 330, -210, 30, 1.45);
    tree(s, "cherry-tree flower-tree plum-tree", -330, -190, 30, 1.45);
    tree(s, "column-tree round-tree", 60, -270, 30, 1.3);
    const purple = bloom === "rose" ? "rose-bush tulip" : "lavender lavender iris hydrangea";
    for (const [x, z] of [
      [-150, 70],
      [-190, 100],
      [-120, 110],
      [30, 40],
      [230, 60],
      [270, 90],
    ])
      s.set(purple, x, z, { k: 1.15, roam: 12 });
    s.road = undefined;
    lamp(s, "stone-lantern path-lamp", 0.3, 1);
    scatter(s, "flower-bush round-bush boulder", purple, 2);
    posies(s, purple, 2);
    corners(s, "boulder mossy-stone", purple);
  },
});
