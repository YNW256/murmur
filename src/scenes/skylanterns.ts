import { air } from "./kit/air";
import { lakeside } from "./kit/layouts";
import { recipe } from "./kit/recipe";

/** 湖边放天灯，一盏盏升上去，水里也亮着 */
export default recipe({
  id: "skylanterns",
  name: "放天灯",
  shelf: "水边",
  at: 5.5,
  wide: true,
  best: 2,
  make(s) {
    s.mood = ["east", "festival"];
    air(s, {
      hours: [19.6, 20.8, 21.6],
      flies: 0.5,
      woods: 0.32,
      trees: ["blossom", "mixed"],
      cloud: false,
      shower: 0,
    });
    /* 天灯散在水面上头，高高低低 */
    for (const [x, z, k, low] of [
      [70, -20, 1.5, 0.7],
      [220, -90, 1.5, 1],
      [-60, -150, 1.5, 1.2],
    ])
      s.aloft("sky-lanterns", x, z, { k, own: { count: 4, low, high: low + 1.5, wide: 1.5, reach: 1 } });
    lakeside(s, {
      hero: "octagon-pavilion tea-house pavilion",
      trees: "willow-tree cherry-tree weeping-cherry",
      big: 1.15,
      dock: 1,
      boat: "rowboat",
      inside: "lotus lily",
      path: "lawn-slabs flagstones",
      near: "stone-table bench",
      far: "mossy-stone boulder",
      flowers: "iris hydrangea",
      lamp: "standing-lantern paper-lantern",
    });
    for (const [x, z] of [
      [-60, 104],
      [150, 120],
    ])
      s.seek("standing-lantern paper-lantern stone-lantern", x, z, 16, { k: 0.95, again: true });
  },
});
