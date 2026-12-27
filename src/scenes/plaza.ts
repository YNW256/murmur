import { air } from "./kit/air";
import { recipe } from "./kit/recipe";

/** 一片石板广场，喷泉在正中；房子、长廊、小摊围着它站一圈，正前方敞着 */
export default recipe({
  id: "m-plaza",
  name: "广场的早晨",
  shelf: "小镇",
  at: 2,
  wide: true,
  plain: true,
  make(s) {
    s.mood = ["town"];
    s.view = [
      [-3, 3.7, 8.2],
      [0.05, 0.5, -0.5],
    ];
    air(s, {
      hours: [9, 8, 12, 17.4],
      dress: ["wisteria", "", "slate", "brick", "mint"],
      woods: 0.4,
      rocks: 0.1,
    });
    s.fill("flagstones brick-path", 0, 30, 262, 190, { r: 36, seed: 3, square: 0.3, roam: 0 });
    s.set("fountain", 0, 20, { k: 1.55, seed: 3, on: "paved", roam: 6, must: true });
    s.set("bell-tower chapel", 20, -290, { k: 1.35, turn: -4, seed: 3, roam: 10 });
    s.set("timbered-house cottage", -250, -220, { k: 1.25, turn: 40, seed: 5, roam: 10 });
    s.draw(
      "arcade pergola",
      [
        [210, -240],
        [290, -170],
        [335, -70],
        [330, 40],
      ],
      { k: 1.05, seed: 4, roam: 0, ends: 0 },
    );
    s.set("market-stall little-stage", -335, 40, { k: 1.1, turn: 80, seed: 7, spin: 6 });
    s.set("bench", -140, 118, { k: 1.05, turn: 128, seed: 2, on: "paved", roam: 8, spin: 6 });
    s.set("bench", 148, 112, { k: 1.05, turn: -128, seed: 3, on: "paved", roam: 8, spin: 6 });
    s.set("stone-table parasol", 168, -60, { k: 0.95, turn: 10, seed: 2, on: "paved", roam: 10 });
    s.set("pots pot", -120, -100, { turn: 20, seed: 3, on: "paved" });
    s.set("bicycle cart", -230, 150, { turn: 60, seed: 2, on: "paved" });
    s.draw(
      "flagstones brick-path",
      [
        [120, 480],
        [70, 360],
        [20, 214],
      ],
      { seed: 6 },
    );
    const twin = s.choose(["spire-bush", "stone-lantern", "round-bush"]);
    s.set(twin, -46, 252, { k: 1.05, seed: 3, roam: 0 });
    s.set(twin, 88, 246, { k: 1.05, seed: 3, roam: 0, loose: true });
    s.set("flower-bed", -160, 256, { k: 1.1, seed: 2 });
    s.set("flower-tree cherry-tree ginkgo-tree", 350, 262, { k: 1.35, seed: 4 });
    s.set("round-tree column-tree", -480, -330, { k: 1.45, seed: 5 });
    s.set("lavender tulip", 186, 236, { k: 1.1, seed: 3 });
    s.set("tulip rose-bush", 146, 262, { k: 1.1, seed: 5 });
  },
});
