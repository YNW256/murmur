import { blend, ink, place, type Solid } from "../../engine/kit/clay";
import type { WoodInk } from "../../engine/kit/limb";
import {
  num,
  on,
  str,
  type Block,
  type Detail,
  type Knob,
  type Lamp,
  type Values,
} from "../../engine/things/types";
import { finial, flag, lantern, railing } from "./bits";
import { housed, wallKnobs, wallOf, type WallSpec } from "./clad";
import {
  BARE,
  type Build,
  BUILT,
  colour,
  house,
  lampAt,
  LOWER,
  metres,
  rad,
  roams,
  steep,
  STONE,
} from "./common";
import { coverKnobs, coverOf, coverPieces, domed, gabled, spireAt, type CoverSpec } from "./cover";
import { fitKnobs, fitOf, glaze, holesOf, type Pane } from "./fit";
import { footed } from "./hem";
import { dome } from "./roof";
import { timber, vec } from "./slab";
import { block, boards, SIDES, stoneInk, woodInk } from "./wall";

const SKIN: WallSpec = {
    at: "board",
    name: "小屋的料",
    kinds: ["board", "lap", "log"],
    tint: { board: "wall" },
    size: { board: { at: 0.11 }, plank: { at: 0.085 }, log: { at: 0.09 } },
  },
  COVER: CoverSpec = {
    at: "shake",
    size: 0.24,
    thick: 0.09,
    range: [0.14, 0.34],
    when: { key: "top", is: ["hip", "gable"] },
  };
/** 四条腿之间打的叉：每面一格或者两格 */
const braces = (
  into: Solid,
  leg: (a: number, b: number, y: number) => ReturnType<typeof vec>,
  o: { from: number; to: number; rows: number; wood: WoodInk; seed: number; detail: Detail },
) => {
  const corners = [
      [-1, 1],
      [1, 1],
      [1, -1],
      [-1, -1],
    ],
    bevel = o.detail === 2 ? 0 : undefined;
  for (let k = 0; k < 4; k++) {
    const [p, q] = [corners[k], corners[(k + 1) % 4]];
    for (let j = 0; j < o.rows; j++) {
      const y0 = o.from + ((o.to - o.from) * j) / o.rows,
        y1 = o.from + ((o.to - o.from) * (j + 1)) / o.rows,
        up = leg(p[0], p[1], y0)
          .add(leg(q[0], q[1], y0))
          .setY(0)
          .normalize();
      /* 正面最底下那格要放梯子，不打叉 */
      if (!(k === 0 && j === 0))
        for (const s of o.detail === 2 ? [0] : [0, 1]) {
          const [a, b] = s ? [q, p] : [p, q];
          timber(into, [leg(a[0], a[1], y0 + 0.03), leg(b[0], b[1], y1 - 0.03)], {
            wide: 0.036,
            tall: 0.042,
            up,
            colours: o.wood,
            seed: o.seed + k * 7 + j * 3 + s,
            bevel,
          });
        }
      if (j)
        timber(into, [leg(p[0], p[1], y0), leg(q[0], q[1], y0)], {
          wide: 0.046,
          tall: 0.05,
          up,
          colours: o.wood,
          seed: o.seed + k * 7 + j + 50,
          bevel,
        });
    }
  }
};
/** 瞭望塔：四条腿往外撑开，打着叉，上面一方台子围着栏杆，戴一顶小帽；一架梯子靠到台边 */
const build = (v: Values, look: number): Build => {
  const F = num(v, "tall"),
    X = num(v, "wide") / 2,
    room = num(v, "room"),
    spread = num(v, "spread"),
    kind = str(v, "kind"),
    top = str(v, "top"),
    shut = kind === "hut",
    H = F + room,
    pitch = rad(v, "pitch"),
    cover = coverOf(v, COVER),
    skin = wallOf(v, SKIN),
    fit = fitOf(v, skin),
    wood = woodInk(str(v, "wood")),
    stone = stoneInk(str(v, "stone")),
    way = look % 2 ? -1 : 1,
    /* 腿在 y 这么高的地方离中心多远 */
    leg = (a: number, b: number, y: number) => {
      const r = X * 0.86 + spread * (1 - y / F);
      return vec(a * r, y, b * r);
    },
    over = 0.17,
    hipSkin = dome({
      eave: H + 0.05,
      wide: X + over,
      deep: X + over,
      square: 5,
      rise: (X + over) * Math.tan(pitch),
      round: -0.1,
    }),
    hip = domed(cover, {
      skin: hipSkin,
      seed: look + 2,
      board: 0.026,
      wood,
      nu: [28, 20, 8],
      nt: [4, 4, 3],
      ribs: { from: 0.95 },
    }),
    pent = gabled(cover, {
      g: { half: X, eave: H + 0.05, front: X + over, back: -X - over, over, pitch, flare: 0.12, sag: 0.015 },
      seed: look + 2,
      board: 0.026,
      wood,
      nu: [4, 2, 2],
      nt: [4, 2, 2],
      barge: {
        face: X,
        out: over - 0.012,
        drop: 0.05 / Math.cos(pitch),
        wide: 0.036,
        tall: 0.06,
        bends: [3, 2],
        seed: look + 40,
      },
    }),
    /* 台上关起来的小屋：比台子小一圈，留出一圈走道 */
    hut = X * 0.68,
    walls = SIDES(hut * 2, hut * 2).map((s) => s.wrap),
    boardy = skin.kind === "board",
    panes: Pane[] = shut
      ? [0, 1, 2, 3].map((side) => ({
          on: walls[side],
          side,
          x: 0,
          y: F + room * 0.58,
          kind: fit.pane ?? ("square" as const),
          size: Math.min(0.2, hut * 0.62),
          seed: look + side,
          lift: boardy ? 0.02 : 0.011,
          bare: boardy,
        }))
      : [],
    ladX = way * X * 0.42,
    ladder = 0.16 + F * 0.16,
    front = X * 0.86 + spread,
    lampY = shut ? F + room * 0.8 : H - 0.2,
    lit = on(v, "lamp"),
    lamps: Lamp[] = [
      ...panes.map((p) => {
        const q = p.on(p.x, p.y);
        return { ...lampAt(q.o.x + q.N.x * 0.06, p.y, q.o.z + q.N.z * 0.06), face: Math.atan2(q.N.x, q.N.z) };
      }),
      ...(lit
        ? [
            {
              x: shut ? -way * (hut + 0.03) : 0,
              y: lampY,
              z: shut ? hut + 0.09 : 0,
              r: 1.1,
              colour: "#ffc873",
              power: 1.4,
            } as Lamp,
          ]
        : []),
    ],
    corners = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ];
  return {
    parts: top === "none" ? [] : top === "gable" ? pent.puts : hip.puts,
    feet: [
      ...corners.map(([a, b]) => ({
        x: a * front,
        z: b * front,
        rx: 0.085,
        rz: 0.085,
        bare: 0.08,
        lush: LOWER,
        dark: 0.4,
      })),
      { x: 0, z: 0, rx: front * 0.8, rz: front * 0.8, clear: 0, trim: 0.4, dark: 0.12 },
      {
        x: ladX,
        z: front + ladder * 0.8,
        rx: 0.2,
        rz: 0.17,
        bare: BARE * 0.8,
        lush: LOWER,
        dark: 0.1,
        door: true,
      },
    ],
    blocks: [
      ...corners.map(([a, b]): Block => ({ t: "post", x: a * front, z: b * front, r: 0.07, top: F })),
      { t: "post", x: ladX, z: front + ladder * 0.7, r: 0.1, top: 0.3 },
    ],
    hem: [],
    lamps,
    *body(into, detail, leafy) {
      const l = { solid: into, leafy },
        far = detail === 2,
        bevel = far ? 0 : undefined,
        seed = look * 17;
      into.zone = "trim";
      /* 腿和脚下的石头 */
      for (const [a, b] of corners) {
        timber(into, [leg(a, b, -0.06), leg(a, b, F + 0.02)], {
          wide: 0.085,
          tall: 0.085,
          colours: wood,
          seed: seed + a + b * 3 + 5,
          bevel,
        });
        if (!far)
          block(
            into,
            place([a * front, 0.01, b * front], a * 0.2),
            [0.2, 0.14, 0.2],
            stone,
            seed + a + b * 3 + 9,
            { detail: 1, chop: 0.034 },
          );
      }
      braces(into, leg, { from: 0.08, to: F - 0.04, rows: F > 1.25 ? 2 : 1, wood, seed, detail });
      yield;
      /* 台子 */
      if (far)
        timber(into, [vec(-X, F - 0.02, 0), vec(X, F - 0.02, 0)], {
          wide: X * 2,
          tall: 0.07,
          bevel: 0,
          colours: wood,
          seed,
        });
      else {
        boards(
          into,
          (x, q) => ({ o: vec(x, F - 0.01, -q), X: vec(1, 0, 0), Y: vec(0, 0, -1), N: vec(0, 1, 0) }),
          {
            x0: -X + 0.02,
            x1: X - 0.02,
            y0: -X + 0.02,
            top: () => X - 0.02,
            wide: 0.12,
            colours: wood,
            seed: seed + 4,
            detail,
          },
        );
        timber(into, [vec(-X + 0.03, F - 0.028, 0), vec(X - 0.03, F - 0.028, 0)], {
          colours: { ...wood, base: wood.shade, light: wood.shade },
          seed: 3,
          wide: X * 2 - 0.06,
          tall: 0.02,
          bevel: 0.002,
        });
        for (const s of [-1, 1]) {
          timber(into, [vec(-X - 0.02, F - 0.04, s * (X - 0.02)), vec(X + 0.02, F - 0.04, s * (X - 0.02))], {
            wide: 0.055,
            tall: 0.08,
            colours: wood,
            seed: seed + s + 11,
          });
          timber(
            into,
            [vec(s * (X - 0.015), F - 0.04, -X + 0.03), vec(s * (X - 0.015), F - 0.04, X - 0.03)],
            {
              wide: 0.05,
              tall: 0.076,
              colours: wood,
              seed: seed + s + 14,
            },
          );
        }
      }
      /* 栏杆：正面留出上梯子的口 */
      const e = X - 0.035,
        rail = { low: F + 0.06, high: F + 0.25, wood, detail },
        gap = 0.14,
        span = (a: ReturnType<typeof vec>, b: ReturnType<typeof vec>, k: number) => {
          const long = a.distanceTo(b);
          if (long < 0.1) return;
          if (far)
            timber(into, [a.setY(rail.high), b.setY(rail.high)], {
              wide: 0.04,
              tall: 0.05,
              colours: wood,
              seed: k,
              bevel: 0,
            });
          else railing(into, a, b, { ...rail, posts: Math.max(1, Math.round(long / 0.17)), seed: seed + k });
        };
      span(vec(-e, 0, -e), vec(e, 0, -e), 60);
      for (const s of [-1, 1]) {
        span(vec(s * e, 0, -e), vec(s * e, 0, e), 64 + s);
        span(vec(s * e, 0, e), vec(ladX + s * gap, 0, e), 70 + s);
      }
      /* 撑屋顶的四根柱子。不盖顶的，柱子只到栏杆 */
      const high = top === "none" ? F + 0.3 : H + 0.05;
      for (const [a, b] of corners)
        timber(into, [vec(a * e, F - 0.02, b * e), vec(a * e, high, b * e)], {
          wide: 0.056,
          tall: 0.056,
          colours: wood,
          seed: seed + a * 2 + b + 80,
          bevel,
        });
      if (top !== "none")
        for (const s of [-1, 1]) {
          timber(into, [vec(-X - 0.02, H + 0.01, s * e), vec(X + 0.02, H + 0.01, s * e)], {
            wide: 0.05,
            tall: 0.06,
            colours: wood,
            seed: seed + s + 90,
            bevel,
          });
          timber(into, [vec(s * e, H + 0.004, -X - 0.02), vec(s * e, H + 0.004, X + 0.02)], {
            wide: 0.05,
            tall: 0.06,
            colours: wood,
            seed: seed + s + 94,
            bevel,
          });
        }
      yield;
      if (shut) {
        into.zone = "wall";
        yield* housed(into, skin, {
          w: hut * 2,
          d: hut * 2,
          from: F - 0.005,
          top: () => H + 0.04,
          eave: H,
          holes: holesOf(fit, panes),
          thick: 0.055,
          seed: look + 3,
          detail,
        });
        glaze(l, fit, panes, { wood, detail: far ? 2 : 1, seed: look });
        into.zone = "trim";
      }
      if (top === "gable") yield* pent.body(l, detail);
      else if (top === "hip") {
        yield* hip.body(l, detail);
        finial(into, [0, spireAt(cover, hipSkin.at(0, 0.999).y - 0.02), 0], 0.05, "ball", wood, detail);
      }
      if (on(v, "flag"))
        flag(
          into,
          top === "none"
            ? [e * -way, F + 0.28, -e]
            : [0, (top === "gable" ? pent.ridge : hipSkin.at(0, 0.999).y) + cover.rise + 0.05, 0],
          {
            tall: top === "none" ? 0.6 : 0.36,
            wide: 0.28,
            cloth: str(v, "cloth"),
            wood,
            seed: look,
            detail,
          },
        );
      yield;
      /* 梯子 */
      const z0 = front + ladder,
        n = Math.max(4, Math.round(F / 0.15));
      for (const s of [-1, 1])
        timber(into, [vec(ladX + s * 0.1, -0.05, z0 + 0.02), vec(ladX + s * 0.088, F + 0.12, X - 0.01)], {
          wide: 0.04,
          tall: 0.048,
          colours: wood,
          seed: seed + s + 30,
          bevel,
        });
      for (let i = 0; i < (far ? 4 : n); i++) {
        const t = (i + 0.75) / ((far ? 4 : n) + 0.3),
          y = t * (F + 0.08);
        timber(into, [vec(ladX - 0.12, y, z0 + (X - z0) * t), vec(ladX + 0.12, y, z0 + (X - z0) * t)], {
          wide: 0.045,
          tall: 0.03,
          colours: {
            base: wood.light,
            light: "#" + blend(ink(wood.light), ink("#fff0d6"), 0.3).getHexString(),
            shade: wood.base,
          },
          seed: seed + i + 34,
          bevel,
        });
      }
      if (lit) {
        if (shut)
          lantern(into, [-way * (hut + 0.03), lampY, hut + 0.1], { wood, seed: look, detail, back: 0.09 });
        else if (top !== "none") {
          lantern(into, [0, lampY, 0], { wood, seed: look, detail, s: 1.2 });
          if (!far)
            timber(into, [vec(0, lampY + 0.09, 0), vec(0, H + 0.08, 0)], {
              wide: 0.012,
              tall: 0.012,
              bevel: 0,
              colours: woodInk("#d3a57a"),
              seed: 4,
            });
        }
      }
    },
  };
};
const tower = house({
  id: "watchtower",
  name: "望楼",
  staging: { as: ["hero", "far"], mood: ["wild", "camp", "farm", "coast"], wide: 0.95 },
  rock: BUILT,
  knobs: [
    roams(metres("tall", "台子多高", 0.7, 2.2, 1.3, 0.02), [1, 1.85]),
    roams(metres("wide", "台子多宽", 0.7, 1.4, 0.94, 0.02), [0.82, 1.14]),
    { ...metres("spread", "腿撑开多少", 0, 0.4, 0.17, 0.01), zone: "whole", roam: [0.06, 0.28] } as Knob,
    { ...metres("room", "上面多高", 0.4, 0.9, 0.56, 0.02), zone: "whole", roam: [0.5, 0.7] } as Knob,
    {
      t: "sel",
      key: "kind",
      name: "台上",
      zone: "whole",
      at: "open",
      options: [
        ["open", "敞着"],
        ["hut", "一间小屋"],
      ],
      roam: ["open", "hut"],
    },
    {
      t: "sel",
      key: "top",
      name: "顶的样子",
      zone: "roof",
      at: "hip",
      options: [
        ["hip", "四角尖顶"],
        ["gable", "双坡"],
        ["none", "不盖顶"],
      ],
      roam: ["hip", "gable"],
    },
    ...wallKnobs(SKIN).map((k): Knob => ({
      ...k,
      needs: [{ key: "kind", is: ["hut"] }, ...(Array.isArray(k.needs) ? k.needs : k.needs ? [k.needs] : [])],
    })),
    ...coverKnobs(COVER),
    { ...steep(38, 24, 56), needs: { key: "top", is: ["hip", "gable"] }, roam: [28, 50] } as Knob,
    ...fitKnobs({ pane: "square" }).map((k): Knob => ({ ...k, needs: { key: "kind", is: ["hut"] } })),
    { t: "tog", key: "flag", name: "旗子", zone: "trim", at: true, roam: 0.6 },
    { t: "tog", key: "lamp", name: "挂一盏灯", at: true, roam: 0.7 },
    roams(colour("cloth", "旗子的颜色", "#d98a6e"), ["#d98a6e", "#8fa9b8", "#dcb163", "#8fae7c"]),
    {
      ...colour("wall", "墙板", "#b98465"),
      needs: [
        { key: "kind", is: ["hut"] },
        { key: "skin", is: ["board"] },
      ],
    },
    colour("wood", "木头", "#b98a63"),
    colour("stone", "石头", STONE),
  ],
  dyes: { wall: "boards" },
  styles: [
    { name: "瓦顶哨塔", values: { cover: "tile" }, wild: 1 },
    { name: "草顶哨塔", values: { cover: "straw" }, wild: 1 },
    { name: "白板哨所", values: { kind: "hut", skin: "lap", cover: "slate" }, wild: 1 },
  ],
  build,
  parts: (v) => coverPieces(coverOf(v, COVER), rad(v, "pitch")),
});
/* 脚是四条腿，小草各围着一条腿长 */
export const watchtower: typeof tower = {
  ...tower,
  lay(site, v, world) {
    const laid = tower.lay(site, v, world);
    return { ...laid, skirt: footed(laid.feet, []) };
  },
};

export default watchtower;
