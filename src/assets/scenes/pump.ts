import { blend, dice, ink, place, smooth } from "../../engine/kit/clay";
import { limb } from "../../engine/kit/limb";
import { STONE, stone, stoneLook } from "../../engine/kit/stone";
import { num, str, type Values } from "../../engine/things/types";
import { colour, metres } from "../houses/common";
import { timber, vec } from "../houses/slab";
import { stoneInk, woodInk } from "../houses/wall";
import { rooted } from "../props/rooted";
import { turn } from "../props/turn";
import { cord } from "./common";
import { heavy, prop } from "./prop";
import { choice, donut, pail, roam, suit, woods } from "./trinkets";

const tone = (v: Values) => {
    const c = ink(str(v, "paint"));
    return { c, lit: blend(c, ink("#fff8ea"), 0.38), dim: blend(c, ink("#3f3f58"), 0.32) };
  },
  /** 手柄的轴有多高 */
  pivot = (v: Values) => num(v, "tall") * 0.9 + base(v),
  /** 底座多高 */
  base = (v: Values) => ({ slab: 0.07, crate: 0.17, ring: 0.13 })[str(v, "foot") as "slab"];
/** 手压水泵：一根铁筒立在石座上，弯弯的长手柄，出水口底下接着一只桶 */
const pump = prop({
  id: "hand-pump",
  name: "手压水泵",
  span: 0.4,
  habit: heavy(0.35, 5.4, 0.28),
  staging: { as: ["near"], mood: ["farm", "village", "garden", "camp"], wide: 0.45 },
  knobs: [
    choice(
      "foot",
      "底座",
      "slab",
      [
        ["slab", "一块石板"],
        ["crate", "木箱子"],
        ["ring", "一圈石头"],
      ],
      ["slab", "crate", "ring"],
    ),
    choice(
      "head",
      "顶上",
      "dome",
      [
        ["dome", "圆盖子"],
        ["spike", "尖顶子"],
        ["open", "敞口"],
      ],
      ["dome", "spike", "open", "open", "dome", "spike"],
    ),
    choice(
      "under",
      "水接在",
      "pail",
      [
        ["pail", "木桶里"],
        ["tin", "铁皮桶里"],
        ["trough", "石头水槽里"],
        ["none", "地上"],
      ],
      ["pail", "tin", "trough", "pail", "tin", "trough"],
    ),
    roam(metres("tall", "多高", 0.36, 1, 0.58, 0.01), [0.5, 0.7]),
    roam(metres("fat", "铁筒多粗", 0.03, 0.1, 0.056, 0.002), [0.046, 0.066]),
    roam(metres("arm", "手柄多长", 0.2, 0.7, 0.4, 0.01), [0.34, 0.48]),
    {
      t: "num",
      key: "lift",
      name: "抬多高",
      min: -30,
      max: 40,
      step: 1,
      at: 14,
      u: "度",
      d: 0,
      roam: [-6, 28],
    },
    ...suit(
      "paint:0:0",
      [
        ["#6f9f92", "#e0b266"],
        ["#6f9f92", "#e0b266"],
        ["#c9705c", "#e9cf9a"],
        ["#5f7f9f", "#e0b266"],
        ["#6b6a74", "#b8a98f"],
        ["#d3a24e", "#8f6a4e"],
      ],
      colour("paint", "铁上的漆", "#6f9f92"),
      colour("knob", "箍和把手头", "#e0b266"),
    ),
    roam(colour("wood", "木头", "#b98462"), woods("#b98462", 1, 5)),
  ],
  build(l, i, detail, v) {
    const into = l.solid,
      r = dice(i * 19 + 3),
      plain = detail === 2,
      { c, lit, dim } = tone(v),
      brass = ink(str(v, "knob")),
      H = num(v, "tall"),
      R = num(v, "fat"),
      B = base(v),
      foot = str(v, "foot"),
      wood = woodInk(str(v, "wood")),
      sides = plain ? 7 : 13,
      paint = (n: { y: number; x: number; z: number }) =>
        blend(
          blend(c, lit, smooth(-0.1, 1, n.y * 0.7 + n.x * 0.3 + 0.2) * 0.7),
          dim,
          smooth(0.1, -0.9, n.y) * 0.5,
        );
    if (foot === "slab") {
      const look = stoneLook(STONE, 0.12, 0, i);
      turn(
        {
          steps: [
            { r: 0.2, y: -0.06 },
            { r: 0.2, y: B - 0.018 },
            { r: 0.185, y: B, tag: "top" },
            { r: 0.001, y: B + 0.002, edge: 0 },
          ],
          sides: 6,
          rib: 0,
          wobble: 0.05,
          face: look.face,
          edge: look.edge!,
          open: look.open,
          stuff: "stone",
          round: 0.16,
          seed: i,
          detail,
        },
        into,
      );
    } else if (foot === "crate") {
      const s = 0.17;
      for (const y of plain ? [B / 2] : [B * 0.26, B * 0.74])
        for (const q of [1, -1]) {
          timber(into, [vec(-s, y, q * s * 0.94), vec(s, y, q * s * 0.94)], {
            wide: 0.03,
            tall: plain ? B : B * 0.48,
            colours: wood,
            seed: i + q + Math.round(y * 90),
            bevel: plain ? 0.002 : 0.007,
          });
          timber(into, [vec(q * s * 0.94, y, -s), vec(q * s * 0.94, y, s)], {
            wide: 0.03,
            tall: plain ? B : B * 0.48,
            colours: wood,
            seed: i + q + Math.round(y * 90) + 9,
            bevel: plain ? 0.002 : 0.007,
          });
        }
      for (let k = 0; k < (plain ? 1 : 3); k++) {
        const w = (s * 2.1) / (plain ? 1 : 3);
        timber(
          into,
          [
            vec(-s * 1.05, B + 0.008, -s * 1.05 + w * (k + 0.5)),
            vec(s * 1.05, B + 0.008, -s * 1.05 + w * (k + 0.5)),
          ],
          { wide: w * 0.96, tall: 0.03, colours: wood, seed: i + k + 30, bevel: plain ? 0.002 : 0.006 },
        );
      }
    } else {
      const m = 7;
      for (let k = 0; k < m; k++) {
        const a = (k / m) * 6.283 + 0.2;
        into.add(
          stone({
            size: [0.088 * r.of(0.92, 1.08), B * r.of(0.95, 1.15), 0.06],
            cuts: plain ? 6 : 10,
            uneven: 0.3,
            seed: i * 20 + k,
            sunk: 0.3,
            flatTop: 0.25,
          }),
          place([Math.sin(a) * 0.15, -0.02, Math.cos(a) * 0.15], a),
        );
      }
      turn(
        {
          steps: [
            { r: 0.15, y: B - 0.05 },
            { r: 0.13, y: B - 0.012, edge: 0 },
            { r: 0.001, y: B, edge: 0 },
          ],
          sides: 9,
          rib: 0,
          face: () => ink("#9a7a63"),
          edge: () => ink("#9a7a63"),
          stuff: "plaster",
          seed: 3,
          detail,
        },
        into,
      );
    }
    /* 铁筒：底下一圈法兰，中间一道箍，上面鼓出来的泵头 */
    const y = (t: number) => B + H * t;
    turn(
      {
        steps: [
          { r: R * 1.9, y: B },
          { r: R * 1.85, y: B + 0.022, edge: 0.003 },
          { r: R * 1.05, y: B + 0.034 },
          { r: R * 0.9, y: y(0.42), edge: 0.002 },
          { r: R * 1.5, y: y(0.5), edge: 0.003 },
          { r: R * 1.55, y: y(0.8), edge: 0.003 },
          { r: R * 1.78, y: y(0.82), edge: 0.003 },
          { r: R * 1.78, y: y(0.86), edge: 0.003 },
          ...(str(v, "head") === "dome"
            ? [
                { r: R * 1.5, y: y(0.93), edge: 0 },
                { r: R * 0.7, y: y(1.0), edge: 0 },
                { r: 0.001, y: y(1.015), edge: 0 },
              ]
            : str(v, "head") === "spike"
              ? [
                  { r: R * 0.8, y: y(0.95), edge: 0 },
                  { r: R * 0.34, y: y(1.06), edge: 0 },
                  { r: R * 0.42, y: y(1.1), edge: 0 },
                  { r: 0.001, y: y(1.15), edge: 0 },
                ]
              : [
                  { r: R * 1.4, y: y(0.86) },
                  { r: 0.001, y: y(0.78), edge: 0, tag: "in" },
                ]),
        ],
        sides,
        rib: 0,
        wobble: 0.004,
        face: (n, _p, _k, tag) => (tag === "in" ? dim : paint(n)),
        edge: () => lit,
        stuff: "plaster",
        round: 0.92,
        seed: i,
        detail,
      },
      into,
    );
    for (const t of plain ? [] : [0.2, 0.47])
      donut(into, place([0, y(t), 0]), {
        R: R * (t > 0.4 ? 1.24 : 1.0),
        r: 0.0085,
        bits: sides,
        around: 5,
        flat: 1.4,
        ink: (_a, n) => blend(brass, ink("#fff3d2"), smooth(0, 1, n.y) * 0.5),
      });
    /* 出水口：往前弯下来的一截粗管 */
    const mouth = vec(0, y(0.52), R * 1.2 + 0.15);
    limb(
      {
        path: [
          vec(0, y(0.66), R * 1.2),
          vec(0, y(0.665), R * 1.2 + 0.07),
          vec(0, y(0.62), R * 1.2 + 0.135),
          mouth,
        ],
        radius: (t) => R * (0.62 + 0.06 * Math.cos(t * 6)),
        around: plain ? 5 : 9,
        rows: plain ? 4 : 10,
        colours: { base: str(v, "paint"), light: "#" + lit.getHexString(), shade: "#" + dim.getHexString() },
        stuff: "plaster",
        seed: i,
      },
      into,
    );
    donut(into, place([mouth.x, mouth.y, mouth.z], 0, 1, 0.12), {
      R: R * 0.62,
      r: 0.0095,
      bits: plain ? 6 : 11,
      around: 4,
      ink: (_a, n) => blend(brass, ink("#fff3d2"), smooth(0, 1, n.y) * 0.5),
    });
    /* 托着手柄的叉 */
    const P = pivot(v);
    for (const s of [1, -1])
      timber(into, [vec(-R * 0.6, y(0.8), s * R * 0.62), vec(-R * 1.95, P + 0.022, s * R * 0.62)], {
        wide: 0.018,
        tall: 0.05,
        up: vec(0.7, 0.7, 0),
        colours: woodInk(str(v, "paint")),
        seed: i + s,
        bevel: plain ? 0.001 : 0.004,
      });
    /* 接水的：一根水柱落进去 */
    const under = str(v, "under"),
      z = mouth.z + 0.012,
      low = under === "none" ? 0.004 : under === "trough" ? 0.13 : 0.125;
    if (under === "pail" || under === "tin")
      pail(l, [0, 0, z], 0.092, {
        load: "water",
        metal: under === "tin",
        wood: str(v, "wood"),
        seed: i + 2,
        detail,
      });
    else if (under === "trough") {
      const st = stoneInk(STONE.base),
        look = stoneLook(st, 0.2, 0, i),
        [a, b, h] = [0.27, 0.125, 0.16];
      turn(
        {
          steps: [
            { r: 0.9, y: -0.05 },
            { r: 1, y: h * 0.9 },
            { r: 0.98, y: h },
            { r: 0.78, y: h },
            { r: 0.74, y: h * 0.72, tag: "in" },
            { r: 0.001, y: h * 0.7, tag: "in", edge: 0 },
          ],
          sides: 8,
          rib: 0,
          wobble: 0.02,
          spin: Math.PI / 8,
          bend: (p) => {
            p.x *= a;
            p.z = p.z * b + z + 0.04;
          },
          face: (n, p, k, tag) => (tag === "in" ? ink("#8fc3c6") : look.face(n, p, k)),
          edge: (n, p, k, tag) => (tag === "in" ? ink("#b9dfdd") : look.edge!(n, p, k)),
          open: look.open,
          stuff: "stone",
          round: 0.16,
          seed: i,
          detail,
        },
        into,
      );
    }
    const wet = ink("#a9d5d8");
    cord(
      into,
      [
        mouth.clone().add(vec(0, -0.004, 0.004)),
        vec(0, (mouth.y + low) / 2, z + 0.004),
        vec(0, low, z + 0.008),
      ],
      {
        r: under === "none" ? 0.0065 : 0.0105,
        colour: "#" + wet.getHexString(),
        plain: true,
        detail,
        rows: 4,
      },
    );
    if (!plain && under !== "none")
      donut(into, place([0, low + 0.004, z + 0.008]), {
        R: 0.024,
        r: 0.004,
        bits: 9,
        around: 3,
        ink: () => ink("#f2fbf8"),
      });
  },
  moving: [
    {
      id: "arm",
      keys: ["arm", "paint", "knob", "tall", "fat"],
      joint: "tip",
      room: (v) => num(v, "arm"),
      /* 绕着自己的 z 轴上下压；手柄往后伸，弯一道 */
      at: (v) => place([-num(v, "fat") * 1.95, pivot(v), 0], 0, 1, 0, (-num(v, "lift") * Math.PI) / 180),
      build(l, i, detail, v) {
        const { lit, dim } = tone(v),
          L = num(v, "arm"),
          R = num(v, "fat"),
          brass = ink(str(v, "knob")),
          colours = {
            base: str(v, "paint"),
            light: "#" + lit.getHexString(),
            shade: "#" + dim.getHexString(),
          };
        limb(
          {
            path: [
              vec(R * 2.0, 0.012, 0),
              vec(R * 0.6, 0.026, 0),
              vec(-L * 0.22, 0.012, 0),
              vec(-L * 0.62, -0.055, 0),
              vec(-L, -0.15, 0),
            ],
            radius: (t) => 0.0145 - 0.003 * t,
            around: detail === 2 ? 4 : 7,
            rows: detail === 2 ? 5 : 16,
            colours,
            cap: true,
            stuff: "plaster",
            seed: i,
          },
          l.solid,
        );
        /* 把手头上一颗圆球，轴上一颗铜钉 */
        turn(
          {
            steps: [
              { r: 0.001, y: -0.026, edge: 0 },
              { r: 0.021, y: -0.014, edge: 0 },
              { r: 0.021, y: 0.014, edge: 0 },
              { r: 0.001, y: 0.026, edge: 0 },
            ],
            sides: detail === 2 ? 5 : 9,
            rib: 0,
            bend: (p) => p.add(vec(-L, -0.152, 0)),
            face: (n) => blend(brass, ink("#fff3d2"), smooth(-0.2, 1, n.y) * 0.5),
            edge: () => brass,
            stuff: "plaster",
            round: 1,
            seed: 2,
            detail,
          },
          l.solid,
        );
        cord(l.solid, [vec(0, 0.018, -R * 0.78), vec(0, 0.018, R * 0.78)], {
          r: 0.0125,
          colour: str(v, "knob"),
          plain: true,
          detail: 2,
        });
      },
    },
  ],
  feet: (v) => [
    { x: 0, z: 0, rx: 0.2, rz: 0.2, bare: 0.09, dark: 0.5 },
    ...(str(v, "under") === "none"
      ? []
      : [
          {
            x: 0,
            z: num(v, "fat") * 1.2 + 0.18,
            rx: str(v, "under") === "trough" ? 0.26 : 0.09,
            rz: 0.11,
            bare: 0.08,
            dark: 0.45,
          },
        ]),
  ],
  blocks: (v) => [
    { t: "post", x: 0, z: 0, r: 0.17, top: base(v) },
    { t: "post", x: 0, z: 0, r: num(v, "fat") * 1.7, top: base(v) + num(v, "tall") },
    ...(str(v, "under") === "none"
      ? []
      : [{ t: "post" as const, x: 0, z: num(v, "fat") * 1.2 + 0.18, r: 0.11, top: 0.16 }]),
  ],
});
export default rooted(pump, { at: 1.1 });
