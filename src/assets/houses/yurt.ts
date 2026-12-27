import type * as T from "three";
import { blend, dice, ink, lump, place, smooth, type Solid } from "../../engine/kit/clay";
import { limb } from "../../engine/kit/limb";
import { rope } from "../../engine/kit/rope";
import { num, on, str, type Foot, type Knob, type Values } from "../../engine/things/types";
import { steps, stovepipe } from "./bits";
import {
  BARE,
  type Build,
  colour,
  count,
  GLASS,
  house,
  lampAt,
  LOWER,
  metres,
  ringPlot,
  roams,
  STONE,
  WOOD,
} from "./common";
import {
  doorGlow,
  doorLamp,
  extraKnobs,
  chosen,
  hood,
  hoodBlocks,
  hoodFeet,
  type Hood,
  type HoodKind,
} from "./extras";
import { hemRing } from "./hem";
import { around, CLUTTER, leanBlocks, leanFeet, leanGaps, leanOn, type Lean } from "./lean";
import { barnDoor, windowAt } from "./openings";
import { dome } from "./roof";
import { band, box, drum, hoop, loft, slab, timber, turned, vec, wooden, type XY } from "./slab";
import { stoneInk, wallShade, woodInk } from "./wall";

/** 花边的颜色：第一种由人挑，另外几种跟着种子换 */
const DYES = ["#6f9bb0", "#d9a14e", "#7fa274", "#b77f9c"],
  ROPE = woodInk("#d3a57a");
/** 毡房：矮矮的一圈白毡墙，鼓鼓的圆顶，檐下一道三角花边，几根绳子从顶上勒下来 */
const tent = (v: Values, look: number): Build => {
  const r = dice(look * 101 + 3),
    R = num(v, "wide") / 2,
    H = num(v, "tall"),
    rise = num(v, "rise"),
    felt = ink(str(v, "felt")),
    dye = ink(on(v, "vary") && look ? DYES[look - 1] : str(v, "trim")),
    wood = woodInk(str(v, "wood")),
    leaf = woodInk("#" + blend(ink(str(v, "wood")), dye, 0.55).getHexString()),
    warm = blend(felt, ink("#d2a582"), 0.36),
    /* 墙腰微微鼓出来，被绳子勒住的地方收一点 */
    radius = (y: number) => {
      const t = Math.min(1, Math.max(0, y / H));
      return R * (1 + 0.035 * Math.sin(Math.PI * t)) + 0.03 * Math.exp(-Math.max(0, y) / 0.08);
    },
    over = 0.055,
    skin = dome({ eave: H - 0.015, wide: R + over, deep: R + over, square: 2, rise, round: num(v, "round") }),
    crown = Math.min(0.17, R * 0.27),
    /* 顶圈在坡面的哪一格 */
    k1 = 1 - crown / (R + over),
    topY = skin.at(0, k1).y,
    doorW = Math.min(0.4, R * 0.66),
    doorH = Math.min(0.54, H - 0.03),
    n = num(v, "windows"),
    windows = Array.from({ length: n }, (_, i) => ({
      a: 1.05 + (i * 4.2) / Math.max(1, n - 1 || 1) + r.of(-0.05, 0.05),
      y: H * 0.54,
    })),
    pipe = str(v, "top") === "mix" ? look % 2 === 1 : str(v, "top") === "pipe";
  /* 毡房背后：生炉子的那几座堆着柴，别的搁粮袋、木桶 */
  const props: Lean[] = on(v, "clutter")
    ? [
        {
          ...around(radius(0.05) + 0.03, look % 2 ? 2.75 : -2.7),
          kind: pipe ? "wood" : look === 2 ? "sacks" : "barrel",
          wide: R * 0.85,
        },
      ]
    : [];
  /* 门口支出来的一片棚 */
  const porch: Hood = {
      kind: chosen<HoodKind>(v, "hood"),
      x: 0,
      z: radius(H * 0.5) + 0.02,
      wide: doorW + 0.24,
      y: doorH + 0.075,
    },
    glow = on(v, "porch-lamp")
      ? { x: (look % 2 ? -1 : 1) * (doorW / 2 + 0.13), y: doorH * 0.86, z: R * 0.93 }
      : undefined,
    shade2 = {
      kind: "shake" as const,
      form: "shake" as const,
      size: 0.1,
      unit: 0.16,
      colour: "#b0937c",
      cool: false,
      messy: 1,
      thick: 0.05,
      tall: 0,
      bloom: 0,
      rise: 0,
    };
  return {
    parts: [],
    feet: [
      ...ringPlot(radius(0) + 0.01, BARE, { z: radius(0) + 0.2, r: doorW * 0.65 }),
      ...leanFeet(props),
      ...hoodFeet(porch),
    ],
    blocks: [
      { t: "post", x: 0, z: 0, r: radius(0.1), top: H + rise * 0.4 },
      ...leanBlocks(props),
      ...hoodBlocks(porch),
    ],
    hem: [hemRing(radius(0) + 0.02, [{ x: 0, z: radius(0), r: doorW / 2 + 0.07 }, ...leanGaps(props)])],
    vents: pipe ? [{ x: 0, y: topY + 0.4, z: 0, r: 0.035 }] : undefined,
    lamps: [
      ...windows.map((w) => {
        const d = radius(w.y) + 0.07;
        return lampAt(Math.sin(w.a) * d, w.y, Math.cos(w.a) * d);
      }),
      { x: 0, y: topY + 0.12, z: 0, r: 0.7, colour: "#ffc873", power: 0.5 },
      ...(glow ? [doorGlow(glow)] : []),
    ],
    *body(into, detail, leafy) {
      leanOn({ solid: into, leafy }, props, look, detail);
      hood(
        { solid: into, leafy },
        {
          ...porch,
          cover: shade2,
          wood,
          stone: stoneInk(STONE),
          cloth: "#" + dye.getHexString(),
          seed: look,
          detail,
        },
      );
      if (glow) doorLamp(into, glow, wood, look + 80, detail);
      const far = detail === 2,
        around = far ? 16 : detail ? 24 : 40,
        shade = wallShade(H, 0.66),
        cloth = (p: T.Vector3) => blend(felt, warm, 0.6 * (1 - smooth(0, 0.3, p.y)));
      loft(
        into,
        (far ? [-0.15, 0, H * 0.5, H + 0.02] : [-0.15, 0, 0.06, H * 0.3, H * 0.6, H + 0.02]).map((y) =>
          hoop(radius(y), y, around),
        ),
        { stuff: "plaster", ink: cloth, open: (p) => shade(p.y), seed: look },
      );
      /* 圆顶：两层毡子，外面一层短，边上看得见厚度 */
      const cover = (from: number, up: number, tone: T.Color, seed: number) => {
        const rows = far ? 3 : detail ? 5 : 8,
          at = (t: number, lift: number) =>
            hoop(1, 0, around).map((_, i) => {
              const p = skin.at(i / around, t),
                q = skin.at(i / around, Math.min(0.999, t + 0.01)),
                out = vec(p.x, 0, p.z).normalize(),
                slope = Math.atan2(q.y - p.y, Math.hypot(p.x, p.z) - Math.hypot(q.x, q.z));
              return p.addScaledVector(out, Math.sin(slope) * lift).add(vec(0, Math.cos(slope) * lift, 0));
            });
        loft(
          into,
          [
            at(from, 0.0),
            at(from, up * 0.7),
            at(from + 0.006, up),
            ...Array.from({ length: rows }, (_, j) => at(from + (k1 + 0.02 - from) * ((j + 1) / rows), up)),
          ],
          {
            stuff: "plaster",
            ink: (p, m) =>
              m.y < 0.2 ? blend(tone, ink("#b98f78"), 0.35) : blend(tone, felt, 0.4 * smooth(H, topY, p.y)),
            seed,
          },
        );
      };
      cover(0, 0.028, blend(felt, warm, 0.5), look + 1);
      yield;
      /* 上面那层短的，有的染过色 */
      cover(0.34, 0.052, on(v, "dyed") ? blend(dye, felt, 0.12) : felt, look + 2);
      /* 檐底：收回墙上 */
      loft(into, [hoop(R + over, H - 0.015, around), hoop(R - 0.02, H + 0.01, around)], {
        stuff: "plaster",
        ink: () => blend(warm, ink("#7a5a56"), 0.3),
        open: () => 0.6,
      });
      /* 檐下的花边：一条色带，一排三角 */
      const wrap = drum((y) => radius(y) + 0.004, 0, R),
        whole = Math.PI * 2 * R,
        m = far ? 0 : num(v, "teeth"),
        h = num(v, "lace"),
        y1 = H - 0.012,
        strip = (yy: number, wide: number, tone: T.Color) => {
          const bits = far ? 16 : 40;
          band(
            into,
            wrap,
            Array.from({ length: bits }, (_, i): XY => [(whole * i) / bits, yy]),
            {
              stuff: "plaster",
              face: tone,
              edge: blend(tone, ink("#fff4e0"), 0.4),
              side: tone,
              wide,
              thick: 0.012,
              bevel: far ? 0 : 0.003,
              closed: true,
              seed: 3,
            },
          );
        };
      if (h > 0.02) {
        strip(y1 - h * 0.16, h * 0.32, dye);
        for (let i = 0; i < m; i++) {
          const x = (whole * (i + 0.5)) / m,
            w = (whole / m) * 0.46;
          slab(into, wrap, {
            stuff: "plaster",
            face: dye,
            edge: blend(dye, ink("#fff4e0"), 0.4),
            rim: [
              [x - w, y1 - h * 0.3],
              [x, y1 - h],
              [x + w, y1 - h * 0.3],
            ],
            thick: 0.011,
            bevel: 0.0025,
            soft: 0.1,
            seed: i + 1,
          });
        }
      }
      strip(0.05, 0.05, blend(dye, warm, 0.35));
      /* 腰上两道绳子 */
      if (!far)
        for (const y of [H * 0.32, H * 0.5]) {
          const bits = 28;
          band(
            into,
            wrap,
            Array.from({ length: bits }, (_, i): XY => [(whole * i) / bits, y]),
            { ...wooden(ROPE, 0.5, 0.3), wide: 0.014, thick: 0.012, bevel: 0.004, closed: true },
          );
        }
      /* 从顶圈勒下来的绳子 */
      if (!far) {
        const ropes = num(v, "ropes");
        for (let i = 0; i < ropes; i++) {
          const u = (i + 0.5) / ropes,
            a = u * Math.PI * 2,
            path = [k1, 0.62, 0.36, 0.16, 0].map((t) =>
              skin
                .at(u, t)
                .add(
                  vec(
                    Math.sin(a) * (0.026 - 0.012 * smooth(0.34, 0, t)),
                    0.056 - 0.03 * smooth(0.34, 0, t),
                    Math.cos(a) * (0.026 - 0.012 * smooth(0.34, 0, t)),
                  ),
                ),
            );
          /* 翻过檐口，拉下来系在腰上那道绳子上 */
          const turn = (q: number) => Math.abs(q - Math.PI * 2 * Math.round(q / (Math.PI * 2))),
            /* 底下正好是窗或者门的，只系到檐口 */
            free = turn(a) > (doorW * 0.62) / R && windows.every((w) => turn(a - w.a) > 0.15 / R + 0.03);
          for (const [y, out] of free
            ? [
                [H - 0.045, 0.034],
                [H * 0.74, 0.02],
                [H * 0.5, 0.014],
              ]
            : [[H - 0.03, 0.03]]) {
            const q = radius(y) + out;
            path.push(vec(Math.sin(a) * q, y, Math.cos(a) * q));
          }
          rope({ path, r: 0.0085, rows: 11, colour: "#ecd0a2", detail, seed: i }, into);
        }
      }
      yield;
      /* 顶圈：一圈木头，中间盖一块布，或者伸出一截烟囱 */
      ringOf(into, crown, topY + 0.045, wood, far ? 10 : 22);
      const capY = topY + 0.075;
      if (pipe)
        stovepipe(into, { at: [0, capY + 0.052, 0], r: Math.min(0.042, crown * 0.3), tall: 0.24, detail });
      turned(
        into,
        [
          [crown * 0.94, capY - 0.03],
          [crown * 0.8, capY + 0.02],
          [crown * 0.4, capY + 0.055],
          [0, capY + 0.065],
        ],
        far ? 8 : 20,
        { stuff: "glow", ink: (t) => blend(ink("#ffdf9f"), ink("#fff1cc"), t) },
      );
      if (!far && !pipe)
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) / 4,
            c = Math.cos(a),
            s = Math.sin(a),
            path = [-1, -0.5, 0, 0.5, 1].map((t) =>
              vec(s * crown * t, capY + 0.066 - 0.078 * t * t, c * crown * t),
            );
          limb({ path, radius: () => 0.011, around: 5, rows: 8, colours: wood, seed: i }, into);
        }
      /* 两扇矮木门 */
      const flatDoor = drum(() => radius(H * 0.5) + 0.012, 0, 40);
      barnDoor(into, {
        wrap: (x, y) => {
          const f = flatDoor(0, y);
          return { ...f, o: f.o.addScaledVector(f.X, x) };
        },
        x: 0,
        y: 0.015,
        wide: doorW,
        tall: doorH,
        leaves: 2,
        wood: leaf,
        trim: wood,
        seed: look + 5,
        detail,
        open: (_, y) => 0.68 + 0.32 * smooth(0, 0.18, y),
      });
      /* 门框后面垫一圈料，圆墙和平门之间才没有缝 */
      if (!far)
        slab(
          into,
          (x, y) => {
            const f = flatDoor(0, y);
            return { ...f, o: f.o.addScaledVector(f.X, x) };
          },
          {
            ...wooden(wood, 0.4),
            rim: box(-doorW / 2 - 0.045, doorW / 2 + 0.045, 0, doorH + 0.06),
            from: -0.12,
            thick: 0.115,
            bevel: 0,
          },
        );
      windows.forEach((w, i) =>
        windowAt(into, {
          wrap: drum((y) => radius(y) + 0.006, w.a),
          x: 0,
          y: w.y,
          kind: "round",
          size: 0.19,
          wood,
          glass: GLASS,
          seed: look * 4 + i,
          detail,
        }),
      );
    },
  };
};
/** 一座毡房，垫不垫木台、旁边连不连着一间小的。小的就是照着缩一号再搭一座 */
const build = (v: Values, look: number): Build => {
  const one = tent(v, look),
    F = num(v, "deck"),
    R = num(v, "wide") / 2,
    side = look % 2 ? 1 : -1,
    twin = str(v, "camp") === "twin";
  if (F < 0.02 && !twin) return one;
  const wood = woodInk(str(v, "wood")),
    r2 = R * 0.62,
    /* 小的那间往后靠一点，和大的贴着 */
    at = { x: side * (R + r2 * 0.8), z: -R * 0.34, yaw: side * 0.36 },
    kid = twin
      ? tent(
          {
            ...v,
            wide: r2 * 2,
            tall: num(v, "tall") * 0.82,
            rise: num(v, "rise") * 0.66,
            windows: 0,
            teeth: Math.max(8, Math.round(num(v, "teeth") * 0.64)),
            top: "sky",
            hood: "none",
            clutter: false,
            "porch-lamp": false,
          },
          look,
        )
      : undefined,
    [c, n] = [Math.cos(at.yaw), Math.sin(at.yaw)],
    move = <P extends { x: number; z: number }>(p: P): P => ({
      ...p,
      x: at.x + p.x * c + p.z * n,
      z: at.z + p.z * c - p.x * n,
    }),
    lift = <P extends { y: number }>(p: P): P => ({ ...p, y: p.y + F }),
    /* 木台：比毡房宽一圈，正面伸出去一截当门廊 */
    deckR = R + 0.2,
    count = Math.max(1, Math.round(F / 0.075)),
    pads = [{ x: 0, z: 0, r: deckR }, ...(kid ? [{ x: at.x, z: at.z, r: r2 + 0.16 }] : [])];
  return {
    parts: [],
    feet:
      F < 0.02
        ? [...one.feet, ...(kid ? kid.feet.map(move) : [])]
        : [
            ...pads.map((p): Foot => ({
              x: p.x,
              z: p.z,
              rx: p.r,
              rz: p.r,
              bare: BARE,
              lush: LOWER,
              dark: 0.5,
              hull: "round",
            })),
            {
              x: 0,
              z: deckR + 0.12 * count,
              rx: 0.3,
              rz: 0.22,
              bare: 0.1,
              lush: LOWER,
              dark: 0.1,
              door: true,
            },
          ],
    blocks: [...one.blocks, ...(kid ? kid.blocks.map(move) : [])],
    hem:
      F < 0.02
        ? [
            ...(one.hem ?? []),
            ...(kid ? [hemRing(r2 + 0.05, [{ x: -at.x, z: -at.z, r: R * 1.02 }], [at.x, at.z])] : []),
          ]
        : [
            hemRing(deckR + 0.02, [
              { x: 0, z: deckR, r: 0.34 },
              ...(kid ? [{ x: at.x, z: at.z, r: r2 }] : []),
            ]),
          ],
    vents: one.vents?.map(lift),
    lamps: [...one.lamps, ...(kid ? kid.lamps.map(move) : [])].map(lift),
    *body(into, detail, leafy) {
      const far = detail === 2;
      for (const [k, b] of [one, kid].entries()) {
        if (!b) continue;
        const l = lump();
        const work = b.body(l.solid, detail, l.leafy);
        if (work) yield* work;
        const m = k ? place([at.x, F, at.z], at.yaw) : place([0, F, 0]);
        into.add(l.solid, m);
        leafy.add(l.leafy, m);
        yield;
      }
      if (F < 0.02) return;
      into.zone = "base";
      const plank = woodInk("#" + blend(ink(str(v, "wood")), ink("#e9c79a"), 0.4).getHexString()),
        c2 = wooden(plank, 0.6, 0.4);
      for (const [k, p] of pads.entries()) {
        /* 小台比大台低一指，叠在一起的地方不打架 */
        const top = F - k * 0.012;
        turned(
          into,
          [
            [p.r - 0.03, -0.1],
            [p.r - 0.03, top - 0.05],
            [p.r, top - 0.05],
            [p.r + 0.012, top - 0.02],
            [p.r, top],
            [0, top],
          ],
          far ? 14 : 30,
          {
            stuff: "wood",
            m: place([p.x, 0, p.z]),
            crisp: true,
            ink: (_, q) => (q.y > 0.6 ? c2.face : (c2.edge ?? c2.face)),
          },
        );
        if (far) continue;
        /* 台边一圈竖板 */
        const m = Math.round((p.r * 6.283) / 0.15);
        for (let i = 0; i < m; i++) {
          const a = (i / m) * Math.PI * 2;
          timber(
            into,
            [
              vec(p.x + Math.sin(a) * (p.r - 0.024), -0.05, p.z + Math.cos(a) * (p.r - 0.024)),
              vec(p.x + Math.sin(a) * (p.r - 0.024), top - 0.05, p.z + Math.cos(a) * (p.r - 0.024)),
            ],
            {
              wide: 0.036,
              tall: 0.03,
              up: vec(Math.sin(a), 0, Math.cos(a)),
              colours: wood,
              seed: i,
              bevel: 0,
            },
          );
        }
      }
      yield;
      steps(into, {
        x: 0,
        z: deckR - 0.02,
        wide: 0.5,
        tall: F,
        count: far ? 1 : count,
        tread: 0.12,
        colours: stoneInk(STONE),
        seed: look + 3,
        detail,
      });
    },
  };
};
const ringOf = (into: Solid, r: number, y: number, wood: ReturnType<typeof woodInk>, bits: number) => {
  const c = wooden(wood, 0.6, 0.3);
  turned(
    into,
    [
      [r + 0.028, y - 0.05],
      [r + 0.034, y],
      [r + 0.022, y + 0.016],
      [r - 0.012, y + 0.016],
      [r - 0.02, y - 0.02],
    ],
    bits,
    { stuff: "wood", m: place([0, 0, 0]), crisp: true, ink: (_, n) => (n.y > 0.6 ? c.edge : c.face) },
  );
};
export const yurt = house({
  id: "yurt",
  name: "毡房",
  staging: { as: ["hero", "far"], mood: ["camp", "wild", "winter", "valley"], wide: 1.1 },
  knobs: [
    roams(metres("wide", "多宽", 0.9, 2, 1.36, 0.02), [1.1, 1.8]),
    roams(metres("tall", "墙多高", 0.4, 0.9, 0.58, 0.02), [0.5, 0.74]),
    roams(metres("rise", "圆顶多高", 0.15, 0.9, 0.44, 0.02), [0.28, 0.76]),
    {
      t: "num",
      key: "round",
      name: "圆顶多鼓",
      min: -0.2,
      max: 1,
      step: 0.05,
      at: 0.45,
      d: 2,
      roam: [0, 0.9],
    },
    roams(metres("lace", "花边多宽", 0, 0.24, 0.13, 0.01), [0.07, 0.21]),
    roams(count("teeth", "几个三角", 8, 40, 22), [13, 32]),
    roams(count("ropes", "几根绳子", 0, 16, 9), [5, 14]),
    roams(count("windows", "几扇窗", 0, 4, 2), [1, 3]),
    {
      t: "sel",
      key: "top",
      name: "顶上",
      at: "mix",
      options: [
        ["mix", "混着"],
        ["sky", "天窗"],
        ["pipe", "铁皮烟筒"],
      ],
      roam: ["sky", "pipe"],
    },
    { t: "tog", key: "dyed", name: "染色的顶毡", zone: "roof", at: false, roam: 0.45 },
    ...extraKnobs({ hood: ["none", "none", "cloth", "gable"], lantern: 0.5 }),
    { t: "tog", key: "vary", name: "花边颜色换着来", at: true },
    CLUTTER,
    roams(colour("felt", "毡子", "#fbeedb"), [
      "#fbeedb",
      "#fbeedb",
      "#f3dfc4",
      "#e6d6c2",
      "#f7e2cf",
      "#e4e6da",
      "#dfe4e6",
    ]),
    colour("trim", "花边", "#d77c66"),
    colour("wood", "木头", WOOD),
    {
      t: "sel",
      key: "camp",
      name: "旁边连着",
      zone: "whole",
      at: "none",
      options: [
        ["none", "没有"],
        ["twin", "一间小的"],
      ],
      roam: ["none", "twin"],
    },
    { ...metres("deck", "木台多高", 0, 0.36, 0, 0.02), zone: "base", roam: [-0.2, 0.24] } as Knob,
  ],
  build,
});

export default yurt;
