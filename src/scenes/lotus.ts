import { air } from "./kit/air";
import { lakeside } from "./kit/layouts";
import { recipe } from "./kit/recipe";

/** 月亮底下的荷塘，亭子里点着纸灯笼 */
export default recipe({
  id: "lotus",
  name: "荷塘月色",
  shelf: "水边",
  at: 5,
  best: 3,
  make(s) {
    s.mood = ["east", "valley"];
    air(s, { hours: [19.5, 20.8, 6.8, 21.6], flies: 0.9, mist: 0.5, shower: 0 });
    lakeside(s, {
      hero: "tea-house pavilion",
      big: 1.22,
      trees: "willow-tree willow-tree cloud-pine bamboo-tree",
      inside: "lotus lotus lily",
      boat: "rowboat",
      dock: 0.5,
      path: "stepping-stones flagstones",
      near: "stone-table stele bench",
      far: "mossy-stone boulder stacked-stone",
      flowers: "iris hosta hydrangea",
      lamp: "paper-lantern stone-lantern",
    });
    /* 荷花得多，才叫荷塘：一丛挨一丛，留出船走的那一道 */
    const p = s.pads[0];
    if (p)
      for (const [u, v, k] of [
        [0.5, -0.16, 1],
        [0.22, 0.46, 0.92],
        [0.6, 0.34, 0.8],
        [0.12, -0.5, 0.9],
        [-0.42, -0.46, 0.8],
        [0.78, -0.08, 0.72],
        [-0.12, 0.62, 0.7],
      ])
        s.set("lotus", p.x + u * p.rx, p.z + v * p.rz, {
          k,
          roam: 7,
          on: "water",
          loose: true,
          must: true,
        });
  },
});
