import { rooted } from "./rooted";
import * as T from "three";
import { blend, dice, ink, lump, place, Solid, type V3 } from "../../engine/kit/clay";
import { num, str, when, type Asset, type Block, type Detail, type Values } from "../../engine/things/types";
import type { WoodInk } from "../../engine/kit/limb";
import { runner } from "./extras";
import { heap, loadOptions, type Load } from "./goods";
import { along, paintOf, PAINTS, timber, woodKnobs, woodLook, woodOf } from "./parts";
import { turn } from "./turn";

const LOOKS = 4,
  PLAIN = "#b8946f",
  HOLDS = ["flowers", "hay", "pumpkin", "cabbage", "carrot", "fruit", "potato", "logs"] as const,
  vec = (x: number, y: number, z: number) => new T.Vector3(x, y, z);

/**
 * 一只木轮，躺着做好（轴朝 y），圆心在原点。solid 是实心的：几块板拼的圆片，外面一圈轮箍。
 * 小推车、玩具车、纺车都用它
 */
export const wheelOf = (o: {
  R: number;
  half: number;
  spokes: number;
  solid?: boolean;
  colours: WoodInk;
  rim: WoodInk;
  seed: number;
  detail: Detail;
}) => {
  const { R, half, detail } = o,
    wheel = new Solid(),
    plain = detail === 2,
    lay = new T.Quaternion().setFromAxisAngle(vec(1, 0, 0), Math.PI / 2),
    ring = (r0: number, r1: number, h: number, sides: number, seed: number, c: WoodInk) => {
      const look = woodLook(c, 0.003, o.seed + 9, lay);
      turn(
        {
          steps: [
            { r: r0, y: -h },
            { r: r1, y: -h },
            { r: r1, y: h },
            { r: r0, y: h },
            { r: r0, y: -h },
          ],
          sides,
          rib: 0.003,
          wobble: 0.012,
          face: (m, p, luck) => look.face(m, p, luck).multiplyScalar(0.93 + luck * 0.12),
          edge: (m, p, luck) => blend(look.edge(m, p, luck), ink(c.base), 0.45),
          stuff: "wood",
          round: 0.3,
          seed,
          detail,
        },
        wheel,
      );
    };
  ring(R * (o.solid ? 0.84 : 0.76), R, half, plain ? 10 : 12, o.seed * 3 + 1, o.rim);
  ring(0, R * 0.22, half * 1.5, plain ? 6 : 8, o.seed * 3 + 2, o.rim);
  let n = o.seed * 40 + 20;
  if (o.solid) {
    /* 三块板拼成一片，板和板之间留着缝 */
    for (const k of plain ? [0] : [-1, 0, 1]) {
      const w = plain ? 1.5 : 0.52,
        x = k * R * 0.545,
        long = 2 * R * 0.86 * Math.sqrt(1 - Math.min(0.86, Math.abs(k) * 0.62) ** 2);
      timber(
        {
          size: [R * w, plain ? R * 1.5 : long, half * 1.1],
          seed: ++n,
          bevel: 0.004,
          wonky: 0.5,
          colours: o.colours,
          detail,
        },
        along([x, 0, -long / 2], [x, 0, long / 2], [0, 1, 0]),
        wheel,
      );
    }
  } else
    for (let k = 0; k < o.spokes; k++) {
      const a = ((k + 0.25) / o.spokes) * Math.PI * 2;
      timber(
        { size: [0.032, R * 0.72, 0.028], seed: ++n, bevel: 0.003, colours: o.colours, detail },
        along(
          [Math.cos(a) * R * 0.12, 0, Math.sin(a) * R * 0.12],
          [Math.cos(a) * R * 0.84, 0, Math.sin(a) * R * 0.84],
          [0, 1, 0],
        ),
        wheel,
      );
    }
  return wheel;
};

/** 车斗离地多高、车轮在哪：两轮的、独轮的、四轮的各不一样 */
const frameOf = (v: Values) => {
  const kind = str(v, "kind"),
    R0 = num(v, "wheel"),
    L = num(v, "long"),
    R = kind === "wagon" ? R0 * 0.62 : kind === "barrow" ? R0 * 0.86 : R0;
  return {
    kind,
    R,
    L: kind === "barrow" ? L * 0.92 : L,
    floor: kind === "two" ? R * 1.12 : kind === "barrow" ? R * 0.98 : R * 1.62,
  };
};

/** 小推车：木板钉的车斗。两只大轮、独轮、四只小轮，装的东西有八种 */
export const cart: Asset = {
  id: "cart",
  name: "小推车",
  group: "prop",
  place: "point",
  span: 0.6,
  deal: 5,
  staging: {
    as: ["hero", "near", "far"],
    mood: ["village", "farm", "garden", "town", "festival"],
    wide: 0.55,
  },
  knobs: [
    {
      t: "sel",
      key: "kind",
      name: "哪种车",
      at: "two",
      options: [
        ["two", "两只大轮"],
        ["barrow", "独轮车"],
        ["wagon", "四只小轮"],
      ],
      roam: ["two", "barrow", "wagon"],
    },
    {
      t: "num",
      key: "long",
      name: "车斗多长",
      min: 0.3,
      max: 1,
      step: 0.02,
      at: 0.56,
      u: "米",
      d: 2,
      roam: [0.5, 0.68],
    },
    {
      t: "num",
      key: "wide",
      name: "车斗多宽",
      min: 0.22,
      max: 0.7,
      step: 0.02,
      at: 0.38,
      u: "米",
      d: 2,
      roam: [0.34, 0.44],
    },
    {
      t: "num",
      key: "deep",
      name: "车斗多深",
      min: 0.1,
      max: 0.4,
      step: 0.01,
      at: 0.2,
      u: "米",
      d: 2,
      roam: [0.14, 0.24],
    },
    {
      t: "sel",
      key: "side",
      name: "车斗的板",
      at: "board",
      options: [
        ["board", "一块挨一块"],
        ["rail", "留着缝的栏板"],
      ],
      roam: ["board", "board", "rail"],
    },
    {
      t: "num",
      key: "wheel",
      name: "轮子多大",
      min: 0.12,
      max: 0.36,
      step: 0.01,
      at: 0.21,
      u: "米",
      d: 2,
      roam: [0.18, 0.25],
    },
    {
      t: "sel",
      key: "disc",
      name: "轮子",
      at: "spoke",
      options: [
        ["spoke", "有辐条"],
        ["solid", "实心的"],
      ],
      roam: ["spoke", "spoke", "solid"],
    },
    { t: "num", key: "spokes", name: "几根辐条", min: 4, max: 10, step: 1, at: 6, d: 0, roam: [5, 8] },
    {
      t: "num",
      key: "handle",
      name: "把手多长",
      min: 0.1,
      max: 0.7,
      step: 0.02,
      at: 0.36,
      u: "米",
      d: 2,
      roam: [0.28, 0.42],
    },
    {
      t: "sel",
      key: "load",
      name: "装着什么",
      at: "flowers",
      options: [["none", "空着"], ...loadOptions([...HOLDS])],
      roam: [...HOLDS],
    },
    {
      t: "sel",
      key: "extra",
      name: "上面有",
      at: "none",
      options: [
        ["none", "什么都没有"],
        ["cloth", "搭着一块布"],
      ],
      roam: ["none", "none", "cloth"],
    },
    { t: "col", key: "bloom", name: "花", at: "#f0a7b4", roam: ["#f0a7b4", "#f3cf7a", "#ec8a72", "#fff1e0"] },
    when("load", ["fruit"], {
      t: "col",
      key: "fruit",
      name: "果子",
      at: "#de6350",
      roam: ["#de6350", "#e9a13f"],
    }),
    ...woodKnobs(),
    {
      t: "col",
      key: "paint",
      name: "车斗的板色",
      at: PLAIN,
      roam: [
        PLAIN,
        PLAIN,
        PLAIN,
        PAINTS.sage[0],
        PAINTS.blue[0],
        PAINTS.brick[0],
        PAINTS.cream[0],
        PAINTS.mustard[0],
      ],
    },
  ],
  pieces: (v) =>
    Array.from({ length: LOOKS }, (_, i) => ({
      key: `cart|${i}|${JSON.stringify(v)}`,
      make(detail) {
        const l = lump(),
          r = dice(i * 97 + 31),
          { kind, R, L, floor } = frameOf(v),
          W = num(v, "wide") * (kind === "barrow" ? 0.96 : 1),
          D = num(v, "deep"),
          colours = woodOf(v),
          own = str(v, "paint") === PLAIN ? colours : paintOf(str(v, "paint")),
          rail = str(v, "side") === "rail",
          t = 0.034;
        let n = i * 40;
        const wood = (w: number, d: number, a: V3, b: V3, face: V3, wonky = 1, c = colours) =>
          timber(
            {
              size: [w, new T.Vector3(...a).distanceTo(new T.Vector3(...b)), d],
              seed: ++n,
              bevel: 0.005,
              wonky,
              colours: c,
              detail,
            },
            along(a, b, face),
            l.solid,
          );
        /* 底板 */
        wood(W, t, [-L / 2, floor, 0], [L / 2, floor, 0], [0, 1, 0]);
        /* 四面各两块板，长的那两面盖住短的。越往上越往外撇，独轮车撇得多 */
        const board = D / 2,
          flare = kind === "barrow" ? 0.034 : 0.012;
        for (let k = 0; k < 2; k++) {
          const y = floor + t / 2 + (k + 0.5) * board,
            out = k * flare,
            tall = rail ? board * 0.62 : board - 0.004;
          for (const s of [1, -1]) {
            const z = s * (W / 2 + out);
            wood(
              tall,
              t,
              [-L / 2 - 0.02 - out * 0.7, y, z],
              [L / 2 + 0.02 + out * 0.7 + r() * 0.012, y, z],
              [0, kind === "barrow" ? -0.3 : 0, s],
              1,
              own,
            );
            const x = s * (L / 2 - t * 0.2 + out);
            wood(
              tall,
              t,
              [x, y - 0.002, -W / 2 + t / 2 - out * 0.8],
              [x, y - 0.002, W / 2 - t / 2 + out * 0.8],
              [s, kind === "barrow" ? -0.3 : 0, 0],
              1,
              own,
            );
          }
        }
        /* 角上的立柱 */
        if (kind !== "barrow")
          for (const s of [1, -1])
            for (const e of [1, -1])
              wood(
                0.048,
                0.036,
                [e * (L / 2 - 0.045), floor - 0.02, s * (W / 2 + 0.036)],
                [e * (L / 2 - 0.045), floor + D + 0.03, s * (W / 2 + 0.046)],
                [0, 0, s],
                1.4,
              );
        if (rail && kind !== "barrow" && detail < 2)
          for (const s of [1, -1])
            wood(
              0.042,
              0.03,
              [0, floor - 0.02, s * (W / 2 + 0.034)],
              [0, floor + D + 0.012, s * (W / 2 + 0.04)],
              [0, 0, s],
              1.4,
            );
        const H = num(v, "handle"),
          wheel = wheelOf({
            R,
            half: kind === "wagon" ? 0.021 : 0.026,
            spokes: num(v, "spokes"),
            solid: str(v, "disc") === "solid",
            colours,
            rim: colours,
            seed: i,
            detail,
          }),
          roll = (x: number, z: number, s: number) =>
            l.solid.add(
              wheel,
              new T.Matrix4()
                .makeTranslation(x, R * 0.98, z)
                .multiply(new T.Matrix4().makeRotationX((s * Math.PI) / 2 + r.of(-0.03, 0.03))),
            );
        if (kind === "two") {
          /* 把手：从车底一直伸到后面，梢头翘一点 */
          for (const s of [1, -1]) {
            const z = s * W * 0.33;
            wood(
              0.05,
              0.05,
              [L * 0.3, floor - 0.04, z],
              [-L / 2 - H * 0.6, floor + 0.0, z * 1.06],
              [0, 0, 1],
            );
            wood(
              0.042,
              0.042,
              [-L / 2 - H * 0.5, floor - 0.012, z * 1.06],
              [-L / 2 - H, floor + 0.045, z * 1.1],
              [0, 0, 1],
              1.6,
            );
            /* 停着的时候撑地的短腿 */
            wood(0.045, 0.045, [-L * 0.36, -0.05, z], [-L * 0.36, floor - 0.02, z], [0, 0, 1]);
          }
          for (const s of [1, -1]) roll(L * 0.12, s * (W / 2 + 0.085), s);
          wood(
            0.045,
            0.045,
            [L * 0.12, R * 0.98, -W / 2 - 0.07],
            [L * 0.12, R * 0.98, W / 2 + 0.07],
            [0, 1, 0],
          );
        } else if (kind === "barrow") {
          /* 独轮车：两根长杆从轮轴一路伸到把手，车斗坐在杆上，后面两条腿撑着 */
          const X = L / 2 + R * 0.86;
          for (const s of [1, -1]) {
            wood(
              0.046,
              0.046,
              [X + 0.03, R * 0.98, s * 0.062],
              [-L / 2 - H * 0.55, floor + 0.05, s * W * 0.44],
              [0, 1, 0],
            );
            wood(
              0.05,
              0.05,
              [-L / 2 - H * 0.45, floor + 0.046, s * W * 0.435],
              [-L / 2 - H * 0.95, floor + 0.09, s * W * 0.47],
              [0, 1, 0],
              1.6,
            );
            wood(
              0.05,
              0.042,
              [-L * 0.33, -0.05, s * W * 0.43],
              [-L * 0.27, floor + 0.03, s * W * 0.39],
              [0, 0, 1],
              1.4,
            );
          }
          wood(
            0.036,
            0.03,
            [-L * 0.312, floor * 0.42, -W * 0.42],
            [-L * 0.312, floor * 0.42, W * 0.42],
            [1, 0, 0],
          );
          roll(X, 0, 1);
        } else {
          /* 四轮的：前面一根拉杆，头上一截横木 */
          for (const e of [1, -1]) {
            for (const s of [1, -1]) roll(e * L * 0.3, s * (W / 2 + 0.05), s);
            wood(
              0.05,
              0.05,
              [e * L * 0.3, R * 0.98, -W / 2 - 0.04],
              [e * L * 0.3, R * 0.98, W / 2 + 0.04],
              [0, 1, 0],
            );
            wood(
              0.05,
              floor - R * 1.1,
              [e * L * 0.3, (floor + R * 0.96) / 2 - 0.008, -W * 0.34],
              [e * L * 0.3, (floor + R * 0.96) / 2 - 0.008, W * 0.34],
              [0, 1, 0],
            );
          }
          const tip: V3 = [-L / 2 - H * 0.8, 0.045, W * 0.1];
          wood(0.036, 0.036, [-L * 0.32, R * 0.9, 0], tip, [0, 0, 1]);
          wood(
            0.036,
            0.036,
            [tip[0], tip[1], tip[2] - 0.075],
            [tip[0] - 0.012, tip[1], tip[2] + 0.075],
            [0, 1, 0],
            1.4,
          );
        }
        const load = str(v, "load") as Load,
          top = floor + D + t / 2;
        if (load !== "none") {
          if (load !== "flowers" && load !== "hay") {
            /* 垫一层草，缝里看不见底 */
            const c = ink("#c9a063"),
              q = [
                [-1, -1],
                [-1, 1],
                [1, 1],
                [1, -1],
              ].map(([a, b]) =>
                l.solid.put(
                  {
                    p: [(a * (L - t)) / 2, top - 0.06, (b * (W - t)) / 2],
                    n: [0, 1, 0],
                    ink: c,
                    skin: [a, b],
                    open: 0.6,
                  },
                  "plaster",
                  3,
                ),
              );
            l.solid.quad(q[0], q[1], q[2], q[3]);
          }
          heap(
            l,
            load,
            { L: L - t * 1.5, W: W - t * 1.5, y: top - 0.012 },
            { seed: i * 3 + 1, detail, fruit: str(v, "fruit"), bloom: str(v, "bloom") },
          );
        }
        const extra = str(v, "extra");
        if (extra === "cloth") {
          const x = -L * 0.22,
            z = W / 2 + flare + 0.03,
            c = PAINTS_OF[i % PAINTS_OF.length];
          runner(
            l.solid,
            [
              vec(x, top + 0.004, z - 0.075),
              vec(x, top + 0.004, z - 0.02),
              vec(x, top - 0.008, z),
              vec(x, top - D * 0.45, z + 0.004),
              vec(x, top - D * 0.8, z + 0.012),
            ],
            vec(-1, 0, 0),
            { wide: L * 0.32, colour: c, stripe: "#fbefda", detail },
          );
        }
        return l;
      },
    })),
  lay(site, v) {
    const r = dice(site.seed * 61 + 5),
      [x, z] = site.points[0],
      s = site.r / 0.6,
      f = frameOf(v),
      half = (f.L / 2) * s,
      W = num(v, "wide") * s,
      c = Math.cos(site.yaw),
      n = Math.sin(site.yaw),
      top = (f.floor + num(v, "deep")) * s,
      at = (t: number, wide: number): Block => ({
        t: "post",
        x: x + c * half * t,
        z: z - n * half * t,
        r: wide,
        top,
      });
    return {
      puts: [
        { piece: site.seed % LOOKS, m: place([x, 0, z], site.yaw, s), lie: true, tint: r.of(0.95, 1.05) },
      ],
      feet: [
        {
          x: x + c * half * (f.kind === "barrow" ? 0.3 : 0.05),
          z: z - n * half * (f.kind === "barrow" ? 0.3 : 0.05),
          rx: half * (f.kind === "barrow" ? 1.15 : 0.95),
          rz: W * 0.5 + (f.kind === "barrow" ? -0.02 : 0.08) * s,
          yaw: site.yaw,
          lush: 0,
          bare: 0.06 * s,
          dark: 0.5,
        },
      ],
      blocks: [-0.65, 0, 0.65].map((t) => at(t, W * 0.6)),
    };
  },
};
const PAINTS_OF = ["#d98b76", "#8fb0a6", "#e2b766", "#92a9c0"];

export default rooted(cart, {
  box: (v) =>
    v.kind === "barrow"
      ? [num(v, "long") * 0.5 + num(v, "wheel") * 0.7, num(v, "wide") / 2 + 0.02]
      : [num(v, "long") * 0.46, num(v, "wide") / 2 + 0.13],
});
