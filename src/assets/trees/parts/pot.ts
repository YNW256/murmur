import { blend, dice, ink, type Solid } from "../../../engine/kit/clay";
import type { Detail } from "../../../engine/things/types";

/** 陶盆：底小口大，口上厚厚一圈沿，里面是土。站在原点，返回土面多高 */
export const pot = (
  into: Solid,
  o: {
    /** 口的半径、多高，米 */ R: number;
    tall: number;
    colour: string;
    /** 腰上一道浅色的箍 */ band?: string;
    detail: Detail;
    seed: number;
  },
) => {
  const { R, tall: H, detail } = o,
    r = dice(o.seed * 7 + 1),
    n = [20, 12, 8][detail],
    clay = ink(o.colour),
    light = blend(clay, ink("#ffe6c8"), 0.42),
    dark = blend(clay, ink("#6f4a48"), 0.42),
    band = o.band ? ink(o.band) : undefined,
    soil = ink("#86654f"),
    lip = H * 0.2,
    wob = r() * 6.28,
    /* 从底往上，再翻过沿口进到里面：多宽、多高、朝上几成、什么色 */
    rows: [wide: number, high: number, up: number, tone: ReturnType<typeof ink>, edge?: number][] = [
      [0.66, -0.04, 0, dark],
      [0.76, H * 0.3, -0.08, clay],
      ...((band
        ? [
            [0.805, H * 0.42, -0.08, clay],
            [0.81, H * 0.42, -0.08, band],
            [0.855, H * 0.56, -0.08, band],
            [0.85, H * 0.56, -0.08, clay],
          ]
        : []) as [number, number, number, typeof clay][]),
      [0.9, H - lip, -0.08, clay],
      [0.89, H - lip, -0.8, dark],
      [1.0, H - lip, -0.5, dark],
      [1.0, H - lip * 0.96, 0, clay],
      [1.03, H - lip * 0.12, 0.05, blend(clay, light, 0.4)],
      [1.0, H, 0.75, light, 1],
      [0.88, H, 0.95, light, 1],
      [0.86, H - lip * 0.5, 0, dark],
      [0.86, H - lip * 0.45, 1, soil],
    ],
    ids = rows.map(([wide, y, up, tone, edge], k) =>
      Array.from({ length: n + 1 }, (_, j) => {
        const a = (j / n) * 6.2832,
          q = R * wide * (1 + 0.012 * Math.sin(a * 2 + wob)),
          flat = Math.sqrt(Math.max(0, 1 - up * up));
        return into.put(
          {
            p: [Math.cos(a) * q, y, Math.sin(a) * q],
            n: [Math.cos(a) * flat, up, Math.sin(a) * flat],
            ink: tone,
            skin: [(j / n) * R * 6, y],
            edge: edge ?? 0,
          },
          k === rows.length - 1 ? "mortar" : "plaster",
          3,
        );
      }),
    ),
    top = H - lip * 0.45,
    mid = into.put({ p: [0, top + 0.012, 0], n: [0, 1, 0], ink: soil, skin: [0, 0] }, "mortar", 3);
  for (let k = 0; k + 1 < rows.length - 0; k++)
    for (let j = 0; j < n; j++) into.quad(ids[k][j], ids[k + 1][j], ids[k + 1][j + 1], ids[k][j + 1]);
  const last = ids.at(-1)!;
  for (let j = 0; j < n; j++) into.tri(mid, last[j + 1], last[j]);
  return top;
};
