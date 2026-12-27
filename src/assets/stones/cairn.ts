import * as T from "three";
import { dice, lump, place } from "../../engine/kit/clay";
import { stoneBlock } from "../../engine/kit/stone";
import { num, str, type Asset, type Piece, type Put, type Values } from "../../engine/things/types";
import { stand } from "../scenes/common";
import { hew, PEBBLE_TINTS, rockInkOf, rockInks, rockLook } from "./rock";
import { growKnob, growOn } from "./traits";

const KINDS = 9;
/** 一颗扁扁的河滩石：做成半长一分米，厚半分米多一点，摆的时候再缩。上下都是缓缓的鼓面 */
const cobble = (i: number, v: Values): Piece => ({
  key: `cairn|${i}|${JSON.stringify([rockInkOf(v), v.round])}`,
  crowd: true,
  make(detail) {
    const l = lump(),
      r = dice(i * 127 + 31);
    hew(
      stoneBlock({
        size: [0.104 * r.of(0.95, 1.1), 0.075, 0.09 * r.of(0.92, 1.1)],
        cuts: detail === 2 ? 11 : num(v, "round"),
        uneven: 0.14,
        seed: i * 47 + 13,
        sunk: 0.12,
        flatTop: 0.12,
      }),
      {
        ...rockLook(rockInkOf(v), { height: 0.09, seed: i, round: 0.5 }),
        hideBelow: undefined,
        open: () => 1,
      },
      l.solid,
    );
    return l;
  },
});
/** 塔尖上长出来的一点绿 */
const green = (kind: string, i: number): Piece => ({
  key: `cairn-green|${i}|${kind}`,
  make(detail) {
    const l = lump(),
      b = stoneBlock({ size: [0.05, 0.02, 0.05], cuts: 8, uneven: 0, seed: 3 });
    growOn(l, kind, b, { seed: i, detail, k: 0.6, off: 0.02 });
    return l;
  },
});
/** 石子塔：过路人一颗颗摞起来的扁石头。有高高的一摞，有大小两三摞，也有堆成一座小塔的 */
export const cairn: Asset = {
  id: "cairn",
  name: "石子塔",
  group: "stone",
  place: "point",
  span: 0.3,
  knobs: [
    {
      t: "sel",
      key: "kind",
      name: "怎么堆",
      at: "stack",
      options: [
        ["stack", "一摞"],
        ["family", "几摞"],
        ["tower", "一座小塔"],
      ],
      roam: ["stack", "family", "stack", "tower"],
    },
    { t: "num", key: "count", name: "叠几块", min: 3, max: 12, step: 1, at: 7, d: 0, roam: [5, 9.4] },
    {
      t: "num",
      key: "size",
      name: "多大",
      min: 0.5,
      max: 1.8,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.85, 1.25],
    },
    {
      t: "num",
      key: "top",
      name: "越往上越小",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0.6,
      d: 2,
      roam: [0.35, 0.8],
    },
    { t: "num", key: "off", name: "叠得多歪", min: 0, max: 1, step: 0.05, at: 0.4, d: 2, roam: [0.15, 0.8] },
    { t: "num", key: "round", name: "多圆", min: 10, max: 30, step: 1, at: 19, d: 0 },
    { t: "num", key: "hue", name: "颜色差多少", min: 0, max: 1.6, step: 0.05, at: 1, d: 2, roam: [0.4, 1.6] },
    growKnob(["none", "sprout", "bloom", "tuft"], ["none", "none", "none", "sprout", "bloom"]),
    ...rockInks(),
  ],
  rock: { mud: 0.5 },
  sown: { many: 1.2, tall: 0.9 },
  staging: {
    as: ["near", "far"],
    mood: ["valley", "coast", "east", "wild", "camp", "winter"],
    wide: 0.3,
    most: 2,
  },
  pieces: (v) => [
    ...Array.from({ length: KINDS }, (_, i) => cobble(i, v)),
    ...[0, 1].map((i) => green(str(v, "grow"), i)),
  ],
  lay(site, v) {
    const r = dice(site.seed * 67 + 21),
      kind = str(v, "kind"),
      K = num(v, "size"),
      hue = num(v, "hue"),
      puts: Put[] = [],
      feet: { x: number; z: number; rx: number; rz: number }[] = [],
      /** 一颗：半长、厚，摆在多高 */
      drop = (x: number, y: number, z: number, size: number, flat: number, tip: number) => {
        const t = r.pick(PEBBLE_TINTS);
        puts.push({
          piece: Math.floor(r() * KINDS),
          m: place(
            [x, y, z],
            r() * 6.283,
            [size * 10, flat * 10, size * 10],
            r.of(-tip, tip),
            r.of(-tip, tip),
          ),
          tint: t.map((c) => (1 + (c - 1) * hue) * r.of(0.96, 1.05)) as [number, number, number],
          part: puts.length ? true : undefined,
        });
      },
      /** 摞一摞，返回有多高 */
      pileUp = (x0: number, z0: number, wide: number, count: number) => {
        let y = -0.012 * K,
          x = x0,
          z = z0,
          w = wide;
        feet.push({ x: x0, z: z0, rx: wide * 0.98, rz: wide * 0.9 });
        for (let k = 0; k < count; k++) {
          const thick = w * r.of(0.5, 0.72) + 0.008 * K,
            /* 做成的石头高 0.075 */ flat = thick / 0.75;
          drop(x, y, z, w, flat * 0.1 * 10, k ? 0.09 : 0.03);
          y += thick * 0.93;
          const a = r() * 6.283,
            far = w * 0.3 * num(v, "off");
          x = x * 0.75 + x0 * 0.25 + Math.cos(a) * far;
          z = z * 0.75 + z0 * 0.25 + Math.sin(a) * far;
          w = Math.max(wide * 0.2, w * (1 - (0.36 * num(v, "top") * r.of(0.5, 1.5)) / (count > 8 ? 1.4 : 1)));
        }
        return { x, y, z };
      };
    let peak: { x: number; y: number; z: number };
    const count = num(v, "count");
    if (kind === "tower") {
      /* 一圈圈往上收的小塔，里头是实心的，看不见的不摆 */
      const rows = Math.max(3, Math.round(count * 0.8)),
        R = 0.2 * K;
      let y = 0;
      feet.push({ x: 0, z: 0, rx: R * 1.16, rz: R * 1.16 });
      for (let k = 0; k < rows; k++) {
        const far = R * (1 - (k / rows) ** 1.15),
          size = 0.074 * K * (1 - 0.35 * (k / rows)),
          n = far < size * 0.9 ? 1 : Math.max(3, Math.round((6.283 * far) / (size * 1.72))),
          thick = size * 0.9;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * 6.283 + k * 0.7 + r.of(-0.12, 0.12),
            d = n === 1 ? 0 : far * r.of(0.94, 1.06);
          drop(
            Math.cos(a) * d,
            y + r.of(-0.006, 0.006) * K,
            Math.sin(a) * d,
            size * r.of(0.88, 1.15),
            thick * 1.33,
            0.12,
          );
        }
        /* 芯子：大一块垫在中间，缝里才不透光 */
        if (n > 4) drop(0, y - 0.004, 0, far * 0.92, thick * 1.36, 0.02);
        y += thick * 0.86;
      }
      peak = pileUp(0, 0, 0.055 * K, 2);
      /* 顶上那两颗挪到塔尖去 */
      feet.pop();
      for (const p of puts.slice(-2)) p.m.premultiply(new T.Matrix4().makeTranslation(0, y, 0));
      peak.y += y;
    } else {
      peak = pileUp(0, 0, 0.145 * K, count);
      if (kind === "family")
        for (let k = 0; k < 2; k++) {
          const a = r.of(0.2, 1.1) + k * r.of(1.7, 2.4);
          pileUp(
            Math.cos(a) * 0.27 * K,
            Math.sin(a) * 0.24 * K,
            0.085 * K * r.of(0.85, 1.15),
            Math.max(2, Math.round(count * r.of(0.35, 0.65))),
          );
        }
    }
    if (str(v, "grow") !== "none")
      puts.push({
        piece: KINDS + (site.seed % 2),
        m: place([peak.x, peak.y - 0.012, peak.z], r() * 6, K),
        part: true,
      });
    return stand(site, 0.3, {
      puts,
      feet: feet.map((f) => ({ ...f, bare: 0.075, trim: 0.5, dark: 0.45 })),
      blocks: [{ t: "post", x: 0, z: 0, r: kind === "tower" ? 0.2 * K : 0.13 * K, top: peak.y * 0.9 }],
    });
  },
};

export default cairn;
