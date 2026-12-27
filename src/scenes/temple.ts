import { air } from "./kit/air";
import { corners, posies, scatter, tree } from "./kit/parts";
import { recipe } from "./kit/recipe";

/** 两排石柱夹着台阶，尽头的石拱还立着，藤和蕨爬上来了 */
export default recipe({
  id: "temple",
  name: "古神殿",
  shelf: "古迹",
  at: 3,
  wide: true,
  make(s) {
    s.mood = ["ruin"];
    s.view = [
      [-1.9, 2.6, 8.4],
      [0.05, 0.8, -1.1],
    ];
    air(s, {
      hours: [7.2, 17.4, 10, 21],
      mist: 0.5,
      woods: 0.6,
      trees: ["pine", "mixed", "autumn"],
      rocks: 0.45,
      shower: 0.15,
    });
    s.fill("flagstones", 0, -190, 190, 150, { r: 34, square: 0.95, roam: 0 });
    s.draw(
      "flagstones stepping-stones",
      [
        [-90, 440],
        [-34, 260],
        [6, 90],
        [0, -60],
      ],
      { k: 1.25, roam: 10 },
    );
    s.set("temple", 0, -290, {
      k: s.knows("temple") ? 1.35 : 1.9,
      roam: 4,
      spin: 4,
      on: "paved",
      must: true,
    });
    /* 神殿自己有柱子，外头只留路口一对 */
    for (const [i, z] of (s.knows("temple") ? [-6] : [-60, -150, -240]).entries())
      for (const q of [-1, 1]) {
        /* 有一根断了 */
        const broken = i === 1 && q > 0;
        s.set(broken ? "broken-stone" : "pillar", q * 134, z, {
          k: broken ? 1 : 1.75 - i * 0.05,
          roam: 4,
          on: "paved",
          must: !broken,
        });
      }
    /* 台阶两边各一只石火盆：天黑以后，最亮的该是神殿 */
    for (const q of [-1, 1])
      s.set("torch", q * 96, -172, {
        k: 1.3,
        roam: 3,
        on: "paved",
        must: true,
        own: { form: "bowl", reach: 2.6, power: 1 },
      });
    s.set("stele sundial", -196, -96, { k: 1.15, turn: 24, roam: 14 });
    s.set("stone-lantern", -84, 60, { k: 1.15, roam: 6, turn: 6 });
    s.set("stone-lantern", 92, 50, { k: 1.15, roam: 6, turn: -6 });
    s.set("broken-stone", 230, 20, { k: 1.15, turn: 30 });
    s.set("mossy-stone", -230, 30, { k: 1.15, turn: 10 });
    s.set("stone-columns standing-stone", -330, -190, { k: 1.4 });
    tree(s, "cloud-pine fir-tree", -330, -330, 26, 1.5);
    tree(s, "tiered-tree round-tree", 310, -290, 26, 1.5);
    tree(s, "cloud-pine maple-tree", 380, -50, 26, 1.25);
    scatter(s, "mossy-stone broken-stone fern", "fern hosta", 3);
    posies(s, "fern hosta daisy", 4);
    corners(s, "mossy-stone boulder", "fern");
  },
});
