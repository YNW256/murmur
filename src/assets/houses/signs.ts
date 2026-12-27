import * as T from "three";
import { blend, dice, ink, lump, place, Solid } from "../../engine/kit/clay";
import type { WoodInk } from "../../engine/kit/limb";
import type { Detail } from "../../engine/things/types";
import { disc, flat, slab, timber, turned, vec, wooden, type Wrap, type XY } from "./slab";
import { bread } from "./stall";
import { woodInk } from "./wall";

/** 店铺的招牌。不写字，只挂一样东西的样子：面包、杯子、锤子、马蹄铁 */
export type Emblem = "loaf" | "pretzel" | "cup" | "hammer" | "horseshoe" | "drop" | "wheat";
const IRON: WoodInk = { base: "#6f696b", light: "#a39b98", shade: "#565256" };
const CREAM = ink("#fff1da");
/** 一串点连成的粗线，画招牌上的图形用 */
const stroke = (into: Solid, wrap: Wrap, line: XY[], k: number, colour: T.Color, from: number) => {
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, b] = [line[i], line[i + 1]],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
      n: XY = [(-(b[1] - a[1]) / l) * k, ((b[0] - a[0]) / l) * k],
      e: XY = [((b[0] - a[0]) / l) * k * 0.5, ((b[1] - a[1]) / l) * k * 0.5];
    slab(into, wrap, {
      stuff: "plaster",
      face: colour,
      rim: [
        [a[0] - n[0] - e[0], a[1] - n[1] - e[1]],
        [b[0] - n[0] + e[0], b[1] - n[1] + e[1]],
        [b[0] + n[0] + e[0], b[1] + n[1] + e[1]],
        [a[0] + n[0] - e[0], a[1] + n[1] - e[1]],
      ],
      from,
      thick: 0.007,
      bevel: 0,
      flat: true,
    });
  }
};
const emblem = (into: Solid, wrap: Wrap, kind: Emblem, r: number, from: number, detail: Detail) => {
  const gold = ink("#d79a52"),
    dark = ink("#9c6440"),
    ring = (n: number, f: (a: number) => XY) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
  if (kind === "loaf") {
    slab(into, wrap, {
      stuff: "plaster",
      face: gold,
      edge: blend(gold, CREAM, 0.5),
      rim: disc(1, detail ? 10 : 16).map(([x, y]): XY => [x * r * 0.72, y * r * 0.42]),
      from,
      thick: 0.014,
      bevel: 0.005,
      puff: 0.008,
    });
    for (const x of [-0.34, 0, 0.34])
      stroke(
        into,
        wrap,
        [
          [r * (x - 0.09), -r * 0.16],
          [r * (x + 0.09), r * 0.2],
        ],
        r * 0.045,
        blend(gold, CREAM, 0.75),
        from + 0.014,
      );
  } else if (kind === "pretzel") {
    const line = ring(detail ? 14 : 22, (t): XY => {
      const a = t * Math.PI * 2 - Math.PI / 2;
      return [Math.cos(a) * r * 0.62 * (1 + 0.12 * Math.cos(2 * a)), Math.sin(a) * r * 0.5 + r * 0.04];
    });
    stroke(into, wrap, line, r * 0.1, gold, from);
    stroke(
      into,
      wrap,
      [
        [-r * 0.34, -r * 0.44],
        [-r * 0.1, r * 0.02],
        [r * 0.3, r * 0.4],
      ],
      r * 0.09,
      gold,
      from + 0.004,
    );
    stroke(
      into,
      wrap,
      [
        [r * 0.34, -r * 0.44],
        [r * 0.1, r * 0.02],
        [-r * 0.3, r * 0.4],
      ],
      r * 0.09,
      gold,
      from + 0.006,
    );
  } else if (kind === "cup") {
    slab(into, wrap, {
      stuff: "plaster",
      face: CREAM,
      rim: [
        [-r * 0.3, -r * 0.42],
        [r * 0.2, -r * 0.42],
        [r * 0.36, r * 0.12],
        [-r * 0.46, r * 0.12],
      ],
      from,
      thick: 0.012,
      bevel: 0.003,
    });
    stroke(
      into,
      wrap,
      ring(6, (t): XY => [r * 0.34 + Math.sin(t * Math.PI) * r * 0.2, r * 0.04 - t * r * 0.32]),
      r * 0.05,
      CREAM,
      from,
    );
    for (const x of [-0.2, 0.08])
      stroke(
        into,
        wrap,
        ring(5, (t): XY => [r * (x + 0.06 * Math.sin(t * 6)), r * (0.22 + t * 0.36)]),
        r * 0.035,
        blend(CREAM, dark, 0.2),
        from,
      );
  } else if (kind === "hammer") {
    stroke(
      into,
      wrap,
      [
        [-r * 0.34, -r * 0.44],
        [r * 0.16, r * 0.2],
      ],
      r * 0.07,
      ink("#c79a6e"),
      from,
    );
    slab(into, wrap, {
      stuff: "stone",
      face: ink("#8f8a8b"),
      rim: [
        [-0.12, 0.3],
        [0.34, -0.1],
        [0.5, 0.1],
        [0.04, 0.5],
      ].map(([x, y]): XY => [x * r, y * r]),
      from: from + 0.004,
      thick: 0.016,
      bevel: 0.004,
    });
  } else if (kind === "horseshoe")
    stroke(
      into,
      wrap,
      ring(detail ? 8 : 14, (t): XY => {
        const a = -0.85 + t * (Math.PI + 1.7);
        return [Math.cos(a) * r * 0.46, Math.sin(a) * r * 0.5];
      }),
      r * 0.1,
      ink("#8f8a8b"),
      from,
    );
  else if (kind === "drop") {
    /* 温泉：一汪水上三道热气 */
    stroke(
      into,
      wrap,
      ring(8, (t): XY => [
        Math.cos(Math.PI * (1 + t)) * r * 0.58,
        -r * 0.12 + Math.sin(Math.PI * (1 + t)) * r * 0.36,
      ]),
      r * 0.09,
      CREAM,
      from,
    );
    for (const x of [-0.26, 0, 0.26])
      stroke(
        into,
        wrap,
        ring(5, (t): XY => [r * (x + 0.07 * Math.sin(t * 6.3)), r * (-0.16 + t * (x ? 0.56 : 0.72))]),
        r * 0.055,
        CREAM,
        from,
      );
  } else {
    stroke(
      into,
      wrap,
      [
        [0, -r * 0.56],
        [0, r * 0.3],
      ],
      r * 0.035,
      dark,
      from,
    );
    for (let i = 0; i < 4; i++)
      for (const s of [-1, 1])
        slab(into, wrap, {
          stuff: "plaster",
          face: gold,
          rim: disc(1, 8).map(([x, y]): XY => {
            const a = s * 0.6;
            return [
              s * r * 0.13 + (x * Math.cos(a) * 0.07 + y * Math.sin(a) * 0.15) * r,
              r * (-0.18 + i * 0.2) + (-x * Math.sin(a) * 0.07 + y * Math.cos(a) * 0.15) * r,
            ];
          }),
          from: from + 0.002,
          thick: 0.01,
          bevel: 0.002,
        });
  }
};
/** 伸出墙来的一根横杆，底下吊一块圆牌，两面都画着。at 是横杆根部的墙面，yaw 是墙朝哪 */
export const hangingSign = (
  into: Solid,
  at: [number, number, number],
  yaw: number,
  o: { kind: Emblem; board: string; wood: WoodInk; seed: number; detail: Detail; r?: number },
) =>
  into.one("trim", () => {
    const { detail } = o,
      far = detail === 2,
      r = o.r ?? 0.125,
      out = r + 0.09,
      one = new Solid(),
      c = wooden(woodInk(o.board), 0.5, 0.25);
    timber(one, [vec(0, 0, -0.02), vec(0, 0, out + r * 0.9)], {
      wide: 0.024,
      tall: 0.03,
      colours: far ? o.wood : IRON,
      seed: o.seed,
      bevel: far ? 0 : undefined,
    });
    if (!far) {
      timber(one, [vec(0, -0.1, 0), vec(0, -0.01, out * 0.7)], {
        wide: 0.016,
        tall: 0.018,
        colours: IRON,
        seed: 2,
      });
      for (const s of [-1, 1])
        timber(one, [vec(0, 0, out + s * r * 0.6), vec(0, -0.075, out + s * r * 0.6)], {
          wide: 0.01,
          tall: 0.01,
          bevel: 0,
          colours: IRON,
          seed: 3,
        });
    }
    const y = -0.055 - r;
    for (const s of [1, -1]) {
      const wrap = flat([0, y, out], (s * Math.PI) / 2);
      slab(one, wrap, {
        ...c,
        rim: disc(r, far ? 8 : detail ? 14 : 22),
        from: -0.002,
        thick: 0.018,
        bevel: far ? 0 : 0.005,
        seed: o.seed + s,
      });
      if (!far) emblem(one, wrap, o.kind, r, 0.016, detail);
    }
    into.add(one, place(at, yaw));
  });
/** 门口地上支着的小黑板：两块板靠在一起 */
export const easel = (
  into: Solid,
  m: T.Matrix4,
  o: { kind: Emblem; wood: WoodInk; seed: number; detail: Detail },
) =>
  into.one("trim", () => {
    const one = new Solid(),
      h = 0.32,
      w = 0.12,
      lean = 0.22;
    for (const s of o.detail === 2 ? [1] : [1, -1]) {
      const wrap: Wrap = (x, y) => ({
        o: vec(s * x, y * Math.cos(lean), s * (0.075 - y * Math.sin(lean))),
        X: vec(s, 0, 0),
        Y: vec(0, Math.cos(lean), -s * Math.sin(lean)),
        N: vec(0, Math.sin(lean), s * Math.cos(lean)),
      });
      slab(one, wrap, {
        ...wooden(o.wood, 0.5, 0.3),
        rim: [
          [-w - 0.022, -0.01],
          [w + 0.022, -0.01],
          [w + 0.022, h + 0.02],
          [-w - 0.022, h + 0.02],
        ],
        thick: 0.016,
        bevel: o.detail ? 0 : 0.004,
        seed: o.seed + s,
      });
      slab(one, wrap, {
        stuff: "plaster",
        face: ink("#5f706c"),
        rim: [
          [-w, 0.05],
          [w, 0.05],
          [w, h],
          [-w, h],
        ],
        from: 0.014,
        thick: 0.004,
        bevel: 0,
        thin: true,
      });
      if (o.detail < 2) emblem(one, (x, y) => wrap(x, y + h * 0.58), o.kind, 0.095, 0.019, 1);
    }
    into.add(one, m);
  });
/** 篮子里竖着的长面包，门口摆一筐 */
export const baguettes = (into: Solid, at: T.Vector3, seed: number, detail: Detail) => {
  const r = dice(seed * 7 + 3),
    one = lump().solid,
    c = wooden(woodInk("#d6a768"), 0.5);
  turned(
    one,
    [
      [0.055, 0],
      [0.072, 0.1],
      [0.08, 0.13],
      [0.066, 0.135],
      [0.06, 0.09],
      [0, 0.08],
    ],
    detail === 2 ? 7 : 12,
    { stuff: "wood", crisp: true, ink: (_, n) => (Math.abs(n.y) > 0.6 ? c.edge : c.face) },
  );
  for (let i = 0; i < (detail === 2 ? 2 : 5); i++) {
    const a = (i / 5) * 6.283;
    bread(
      one,
      new T.Matrix4()
        .makeTranslation(Math.cos(a) * 0.034, 0.17, Math.sin(a) * 0.034)
        .multiply(new T.Matrix4().makeRotationY(-a))
        .multiply(new T.Matrix4().makeRotationZ(Math.PI / 2 - r.of(0.1, 0.24))),
      0.105,
      0.03,
      detail ? 2 : 1,
    );
  }
  into.add(one, new T.Matrix4().setPosition(at));
};
