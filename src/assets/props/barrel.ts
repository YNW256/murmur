import { rooted } from "./rooted";
import * as T from "three";
import { blend, dice, ink, lump, place, smooth, Solid, type Lump } from "../../engine/kit/clay";
import { limb } from "../../engine/kit/limb";
import { chisel, carve } from "../../engine/kit/stone";
import { num, str, when, type Asset, type Detail, type Values } from "../../engine/things/types";
import { mossy } from "./extras";
import { bouquet, broadLeaves, FRESH } from "./greens";
import { heap } from "./goods";
import { METAL, metalLook, timber, woodKnobs, woodLook, woodOf } from "./parts";
import { turn } from "./turn";

const LOOKS = 4,
  vec = (x: number, y: number, z: number) => new T.Vector3(x, y, z);

/** 桶身立着，底在 y=0。cap 是桶口里封着什么：lid 盖子，floor 只看见深处的桶底 */
const cask = (v: Values, i: number, detail: Detail, cap: "lid" | "floor", into: Solid) => {
  const r = dice(i * 53 + 9),
    plain = detail === 2,
    H = num(v, "tall"),
    R = num(v, "fat"),
    sides = plain ? Math.min(10, num(v, "staves")) : num(v, "staves"),
    wood = woodOf(v),
    look = woodLook(wood, 0.003, i + 1),
    shade = ink(wood.shade),
    at = (y: number) => R * (1 + num(v, "belly") * (1 - ((y / H) * 2 - 1) ** 2)),
    spin = r() * 6.28,
    rows = plain ? 3 : 4,
    thick = Math.min(0.04, R * 0.19),
    lid = cap === "lid",
    sunk = lid ? 0.045 : H * 0.8;
  turn(
    {
      steps: [
        ...Array.from({ length: rows + 1 }, (_, k) => {
          const y = (k / rows) * (H + 0.03) - 0.03;
          return {
            r: at(Math.max(0, y)),
            y,
            edge: k === rows ? 0.005 : 0,
            tag: k === rows ? "rim" : "",
          };
        }),
        { r: at(H) - thick, y: H, edge: 0.004, tag: "in" },
        { r: at(H) - thick - 0.004, y: H - sunk },
      ],
      sides,
      rib: 0.006,
      groove: 0.009,
      seam: blend(shade, ink("#6b4230"), 0.4),
      wobble: 0.012,
      /* 每条木条高低差一点点 */
      bend: (p, k, j) => {
        if (k >= rows) p.y += (r.at(j + 60) - 0.5) * 0.007;
      },
      face: (n, p, luck, tag) =>
        tag === "in"
          ? blend(look.face(n, p, luck), shade, 0.55)
          : look.face(n, p, 0.5).multiplyScalar(0.9 + luck * 0.18),
      edge: look.edge,
      open: (p) => 0.6 + 0.4 * smooth(0, 0.1, p.y),
      stuff: "wood",
      stave: true,
      round: 0.45,
      seed: i * 7 + 3,
      spin,
      detail,
    },
    into,
  );
  /* 箍：贴着肚子的一条宽带 */
  const count = num(v, "hoops"),
    half = Math.min(num(v, "hoop"), (H / count) * 0.7) / 2,
    metal = metalLook(H, 0.003, i + 40, hoopInk(str(v, "metal")));
  for (let k = 0; k < count; k++) {
    const y = H * (count === 1 ? 0.5 : 0.2 + (0.6 * k) / (count - 1)),
      out = 0.011;
    turn(
      {
        steps: [
          { r: at(y - half) - 0.004, y: y - half },
          { r: at(y - half) + out, y: y - half },
          { r: at(y + half) + out, y: y + half },
          { r: at(y + half) - 0.004, y: y + half },
        ],
        sides,
        rib: 0.0035,
        wobble: 0.012,
        face: metal.face,
        edge: metal.edge!,
        stuff: "plaster",
        round: 0.45,
        seed: i * 7 + 3,
        spin,
        detail,
      },
      into,
    );
  }
  /* 盖子：几块并排的板，裁成圆的 */
  const inside = at(H) - thick - 0.003;
  boards(
    wood,
    inside,
    i,
    detail,
    lid ? 0.85 : 0.3,
    into,
    place([0, H - sunk - 0.012 - r() * 0.003, 0], spin),
  );
  return { inside, at, spin };
};
/** 箍换了颜色，亮边和暗处也跟着走 */
const hoopInk = (base: string) =>
  base === METAL.base
    ? METAL
    : {
        base,
        light: "#" + blend(ink(base), ink("#fff0d8"), 0.3).getHexString(),
        shade: "#" + blend(ink(base), ink("#4c4456"), 0.35).getHexString(),
        edge: "#" + blend(ink(base), ink("#fff4e0"), 0.5).getHexString(),
      };
/** 一块圆木盖：三块板拼的，中心在 m 的原点 */
const boards = (
  wood: ReturnType<typeof woodOf>,
  inside: number,
  i: number,
  detail: Detail,
  open: number,
  into: Solid,
  m: T.Matrix4,
) => {
  const wide = (inside * 2) / 3,
    /* 边和板缝的夹角都是 30 度的倍数，不会切出又尖又细的角 */
    rim = Array.from({ length: 12 }, (_, j) => {
      const a = (j / 12) * Math.PI * 2;
      return { n: new T.Vector3(Math.cos(a), 0, Math.sin(a)), d: inside * 1.02 };
    });
  for (let k = 0; k < 3; k++) {
    const z = -inside + (k + 0.5) * wide,
      look = woodLook(wood, detail === 2 ? 0 : 0.004, i * 5 + k + 70),
      board = carve(
        [inside * 1.1, 0.012, inside * 1.1],
        [
          ...rim,
          { n: new T.Vector3(0, 0, 1), d: z + wide / 2 },
          { n: new T.Vector3(0, 0, -1), d: -z + wide / 2 },
        ],
      );
    into.add(chisel(board, { ...look, open: () => open }), m);
  }
};
/** 桶里的一汪水：靠边一圈浅，两道弯弯的亮纹，漂着一片叶子 */
const pail = (l: Lump, R: number, y: number, i: number, detail: Detail) => {
  const n = detail === 2 ? 8 : 16,
    deep = ink("#7fb3b4"),
    pale = ink("#bfe0d5"),
    put = (far: number, a: number, c: T.Color, up = 0) =>
      l.solid.put(
        { p: [Math.cos(a) * far, y + up, Math.sin(a) * far], n: [0, 1, 0], ink: c, skin: [0, 0] },
        "plaster",
        9,
      ),
    ring = (r0: number, r1: number, c0: T.Color, c1: T.Color, from = 0, to = 6.2832, up = 0) => {
      const m = Math.max(3, Math.round((n * (to - from)) / 6.2832));
      for (let k = 0; k < m; k++) {
        const [a, b] = [k, k + 1].map((q) => from + ((to - from) * q) / m);
        l.solid.quad(put(r0, a, c0, up), put(r0, b, c0, up), put(r1, b, c1, up), put(r1, a, c1, up));
      }
    };
  ring(0.0001, R * 0.78, deep, deep);
  ring(R * 0.78, R * 0.8, pale, pale);
  ring(R * 0.8, R * 1.03, blend(deep, pale, 0.45), blend(deep, pale, 0.45));
  if (detail === 2) return;
  ring(R * 0.42, R * 0.46, ink("#e6f4ea"), ink("#e6f4ea"), 0.6 + i, 2.2 + i, 0.001);
  ring(R * 0.58, R * 0.61, ink("#e6f4ea"), ink("#e6f4ea"), 3.6 + i, 4.7 + i, 0.001);
  broadLeaves(
    {
      at: vec(R * 0.2, y - R * 0.2, -R * 0.15),
      size: R * 0.24,
      count: 2,
      leaf: R * 0.62,
      ink: FRESH,
      seed: i + 2,
      detail: 1,
    },
    l,
  );
};

type Use = "lid" | "open" | "water" | "flowers" | "fruit" | "flip" | "side";
/** 木桶：一圈鼓肚子的木条，几道箍。盖着、装水、种花、倒扣着、横着躺都有 */
export const barrel: Asset = {
  id: "barrel",
  name: "木桶",
  group: "prop",
  place: "point",
  span: 0.4,
  deal: 6,
  staging: { as: ["near", "far"], mood: ["village", "farm", "town", "camp", "coast"], wide: 0.3, most: 3 },
  knobs: [
    {
      t: "num",
      key: "tall",
      name: "多高",
      min: 0.3,
      max: 0.9,
      step: 0.01,
      at: 0.55,
      u: "米",
      d: 2,
      roam: [0.38, 0.66],
    },
    {
      t: "num",
      key: "fat",
      name: "多粗",
      min: 0.14,
      max: 0.4,
      step: 0.01,
      at: 0.225,
      u: "米",
      d: 2,
      roam: [0.18, 0.27],
    },
    {
      t: "num",
      key: "belly",
      name: "肚子多鼓",
      min: 0,
      max: 0.4,
      step: 0.01,
      at: 0.2,
      d: 2,
      roam: [0.06, 0.3],
    },
    { t: "num", key: "staves", name: "几条木条", min: 8, max: 20, step: 1, at: 11, d: 0, roam: [9, 14] },
    { t: "num", key: "hoops", name: "几道箍", min: 1, max: 4, step: 1, at: 2, d: 0, roam: [1.6, 3.4] },
    {
      t: "num",
      key: "hoop",
      name: "箍多宽",
      min: 0.02,
      max: 0.09,
      step: 0.005,
      at: 0.06,
      u: "厘米",
      k: 100,
      d: 1,
      roam: [0.03, 0.07],
    },
    {
      t: "sel",
      key: "use",
      name: "拿来做什么",
      at: "lid",
      options: [
        ["lid", "盖着盖子"],
        ["open", "敞着口"],
        ["water", "接着水"],
        ["flowers", "种着花"],
        ["fruit", "装着果子"],
        ["flip", "倒扣着"],
        ["side", "横放着"],
      ],
      roam: ["lid", "open", "water", "flowers", "fruit", "flip", "side"],
    },
    {
      t: "sel",
      key: "extra",
      name: "上面有",
      at: "none",
      options: [
        ["none", "什么都没有"],
        ["moss", "青苔"],
      ],
      roam: ["none", "none", "moss"],
    },
    when("use", ["flowers"], {
      t: "col",
      key: "bloom",
      name: "花",
      at: "#f0a7b4",
      roam: ["#f0a7b4", "#f3cf7a", "#c9a7dc", "#fff1e0", "#ec8a72"],
    }),
    when("use", ["fruit"], {
      t: "col",
      key: "fruit",
      name: "果子",
      at: "#de6350",
      roam: ["#de6350", "#e9a13f", "#a9bf55"],
    }),
    ...woodKnobs(undefined, ["sage", "blue"]),
    {
      t: "col",
      key: "metal",
      name: "铁箍",
      at: METAL.base,
      roam: [METAL.base, METAL.base, "#6f6d74", "#b98f5a", "#a3775b"],
    },
  ],
  pieces: (v) =>
    Array.from({ length: LOOKS }, (_, i) => ({
      key: `barrel|${i}|${JSON.stringify(v)}`,
      make(detail) {
        const l = lump(),
          use = str(v, "use") as Use,
          extra = str(v, "extra"),
          H = num(v, "tall"),
          R = num(v, "fat"),
          one = new Solid(),
          { inside, at, spin } = cask(
            v,
            i,
            detail,
            use === "lid" || use === "flip" || use === "side" ? "lid" : "floor",
            one,
          );
        if (use === "side") {
          /* 横着躺在两根垫木上，前头一只龙头 */
          const wide = at(H / 2),
            rest = wide * 0.24,
            up = wide + rest * 0.72;
          l.solid.add(
            one,
            new T.Matrix4()
              .makeTranslation(0, up, -H / 2)
              .multiply(new T.Matrix4().makeRotationX(Math.PI / 2)),
          );
          const wood = woodOf({ ...v, wood: "#a07d5f", woodShade: "#735a4d" });
          for (const z of [-0.27, 0.27]) {
            timber(
              {
                size: [0.055, wide * 1.9, rest + 0.05],
                seed: i * 3 + 8 + z * 10,
                bevel: 0.006,
                wonky: 1.2,
                colours: wood,
                detail,
              },
              place([0, rest / 2 - 0.025, z * H], 0, 1).multiply(
                new T.Matrix4().makeBasis(vec(0, 0, 1), vec(1, 0, 0), vec(0, 1, 0)),
              ),
              l.solid,
            );
            for (const s of [1, -1])
              timber(
                {
                  size: [0.05, wide * 0.5, 0.05],
                  seed: i * 3 + s + 18,
                  bevel: 0.005,
                  wonky: 1.4,
                  colours: wood,
                  detail,
                },
                place([s * wide * 0.74, rest + wide * 0.12, z * H], 0, 1, 0, s * 0.75).multiply(
                  place([0, 0, 0], Math.PI / 2),
                ),
                l.solid,
              );
          }
          if (detail < 2) {
            const brass = { base: "#c79a57", light: "#ecc987", shade: "#92704f" },
              y = up - wide * 0.42,
              z = H / 2;
            limb(
              {
                path: [
                  vec(0, y, z - 0.05),
                  vec(0, y, z + 0.055),
                  vec(0, y - 0.012, z + 0.075),
                  vec(0, y - 0.045, z + 0.078),
                ],
                radius: () => 0.013,
                around: 6,
                rows: detail ? 4 : 8,
                colours: brass,
                stuff: "plaster",
                cap: true,
              },
              l.solid,
            );
            timber(
              { size: [0.014, 0.055, 0.02], seed: 3, detail: 1, colours: brass, bevel: 0.003 },
              place([0, y + 0.032, z + 0.04]),
              l.solid,
            );
          }

          return l;
        }
        if (use === "flip")
          /* 倒扣着：桶底朝天，盖子那头压在地上 */
          l.solid.add(
            one,
            new T.Matrix4().makeTranslation(0, H - 0.028, 0).multiply(new T.Matrix4().makeRotationX(Math.PI)),
          );
        else l.solid.add(one);
        if (use === "flip") {
          boards(woodOf(v), R * 0.98, i + 3, detail, 1, l.solid, place([0, H - 0.006, 0], spin));
        } else if (use === "open") {
          /* 盖子靠在桶边 */
          boards(
            woodOf(v),
            inside * 1.06,
            i + 3,
            detail,
            1,
            l.solid,
            place([inside * 0.5, inside * 0.95, R * 1.1 + 0.1], 0.42, 1, Math.PI / 2 - 0.34),
          );
        } else if (use === "water") pail(l, inside, H * 0.86, i, detail);
        else if (use === "fruit")
          heap(
            l,
            "fruit",
            { L: inside * 1.5, W: inside * 1.5, y: H + 0.004 },
            { seed: i + 2, detail, fruit: str(v, "fruit") },
          );
        else if (use === "flowers") {
          bouquet(
            {
              at: vec(0, H - 0.02, 0),
              size: [inside * 1.12, inside * 0.95, inside * 1.12],
              leaf: 0.135,
              count: detail === 2 ? 12 : 20,
              blooms: 9,
              bloom: str(v, "bloom"),
              seed: i * 7 + 3,
              detail,
            },
            l,
          );
        }
        if (use === "fruit" && detail < 2)
          /* 果子底下垫一层，缝里才不会望到桶底 */
          boards(
            woodOf({ ...v, wood: "#8a6a55", woodShade: "#6d5148" }),
            inside,
            i,
            2,
            0.6,
            l.solid,
            place([0, H - 0.07, 0]),
          );
        if (extra === "moss" && use === "flip")
          mossy(l.solid, {
            at: [R * 0.1, H + 0.007, R * 0.55],
            front: R * 0.9,
            size: [R * 0.36, R * 0.3],
            seed: i + 5,
            detail,
          });
        return l;
      },
    })),
  lay(site, v) {
    const r = dice(site.seed * 23 + 5),
      [x, z] = site.points[0],
      s = site.r / 0.4,
      R = num(v, "fat") * s,
      use = str(v, "use"),
      side = use === "side",
      H = num(v, "tall") * s,
      wide = R * (1 + num(v, "belly")),
      spin = r() * 6.28;
    if (side)
      return {
        puts: [
          { piece: site.seed % LOOKS, m: place([x, 0, z], site.yaw, s), lie: true, tint: r.of(0.95, 1.05) },
        ],
        feet: [{ x, z, rx: wide * 0.98, rz: H * 0.42, yaw: site.yaw, lush: 0.05, bare: 0.045, dark: 0.5 }],
        blocks: [-0.3, 0, 0.3].map((t) => ({
          t: "ball" as const,
          x: x + Math.sin(site.yaw) * H * t,
          y: wide * 1.1,
          z: z + Math.cos(site.yaw) * H * t,
          r: wide * 1.02,
        })),
      };
    return {
      puts: [
        {
          piece: site.seed % LOOKS,
          /* 盖子靠在边上的、停着鸟的，要转到看得见的那一面 */
          m: place(
            [x, 0, z],
            use === "open" || str(v, "extra") !== "none"
              ? site.yaw + (spin / 6.28 - 0.5) * 0.7
              : site.yaw + spin,
            s,
            r.of(-0.025, 0.025),
            r.of(-0.025, 0.025),
          ),
          tint: r.of(0.95, 1.05),
        },
      ],
      feet: [{ x, z, rx: R * 0.97, rz: R * 0.97, lush: 0.12, bare: 0.045, dark: 0.5 }],
      blocks: [{ t: "post", x, z, r: R * 1.1, top: H }],
    };
  },
};

export default rooted(barrel);
