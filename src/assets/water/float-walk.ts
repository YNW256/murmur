import * as T from "three";
import { blend, dice, ink, lump, place } from "../../engine/kit/clay";
import { plank, type WoodInk } from "../../engine/kit/limb";
import {
  num,
  str,
  type Asset,
  type Block,
  type Foot,
  type Lamp,
  type Piece,
  type Put,
} from "../../engine/things/types";
import { log, rope } from "../fences/wood";
import { lantern } from "../houses/bits";
import { turned } from "../houses/slab";
import { fits, heading, luckOf, track } from "../../engine/things/track";
import { pole, potted } from "../scenes/common";
import { bag, bloomOf, choice, woodsOn } from "./bridgework";
import { timberKnobs, timberOf } from "./span";

const KINDS = 4,
  vec = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
/** 一块浮台：长 1、宽 1 按真的大小做。底下是圆木或者木桶，上面钉一层横板 */
const deck = (
  i: number,
  o: { long: number; wide: number; under: string; edge: string; c: WoodInk },
): Piece => ({
  key: `float-deck|${i}|${JSON.stringify(o)}`,
  make(detail) {
    const l = lump(),
      r = dice(i * 47 + 5),
      { long: L, wide: W, c } = o,
      far = detail === 2,
      n = far ? 3 : Math.max(3, Math.round(L / 0.105)),
      top = 0.07;
    /* 浮子：露出水面一小截 */
    if (o.under === "barrel") {
      const m = Math.max(2, Math.round(W / 0.22)),
        [wood, pale, hoop] = [ink("#a9785a"), ink("#c99a77"), ink("#7f7a80")];
      for (const e of [-1, 1])
        for (let k = 0; k < m; k++) {
          const z = ((k + 0.5) / m - 0.5) * W * 0.96,
            h = (W / m) * 0.45,
            q = 0.062;
          turned(
            l.solid,
            [
              [0, -h],
              [q * 0.84, -h],
              [q, -h * 0.3],
              [q, h * 0.3],
              [q * 0.84, h],
              [0, h],
            ],
            [10, 8, 5][detail],
            {
              stuff: "wood",
              seed: k + 3,
              m: new T.Matrix4()
                .makeTranslation(e * L * 0.34, 0.002, z)
                .multiply(new T.Matrix4().makeRotationX(Math.PI / 2)),
              ink: (t, q) => blend(t > 0.3 && t < 0.42 ? hoop : wood, pale, Math.max(0, q.y) * 0.5),
            },
          );
        }
    } else
      for (const e of [-1, 0, 1])
        pole(l.solid, vec(e * L * 0.36, 0.0, -W * 0.53), vec(e * L * 0.36, 0.0, W * 0.53), {
          from: 0.056 * r.of(0.92, 1.06),
          to: 0.052,
          colours: { base: "#94775f", light: "#b99a7c", shade: "#6b564c" },
          seed: i * 5 + e + 2,
          detail,
          sides: 7,
          ends: "both",
        });
    for (let k = 0; k < n; k++)
      l.solid.add(
        plank({
          size: [W * r.of(0.97, 1.02), 0.024, L / n - 0.008],
          bevel: 0.005,
          wonky: 0.04,
          colours: c,
          seed: i * 17 + k,
          plain: far,
        }),
        place(
          [((k + 0.5) / n - 0.5) * L, top - 0.012 + r.of(-0.002, 0.002), 0],
          Math.PI / 2 + r.of(-0.012, 0.012),
        ),
      );
    if (o.edge === "rim" && !far)
      /* 四边各钉一条护木 */
      for (const s of [-1, 1])
        l.solid.add(
          plank({
            size: [L * 1.0, 0.03, 0.034],
            bevel: 0.006,
            wonky: 0.05,
            colours: c,
            seed: i * 7 + s + 30,
          }),
          place([0, top + 0.014, s * W * 0.485]),
        );
    return l;
  },
});
const post = (i: number, tall: number, c: WoodInk): Piece => ({
  key: `float-post|${i}|${JSON.stringify([tall, c])}`,
  make(detail) {
    const l = lump();
    l.solid.add(log({ r: 0.032, h: tall, sunk: 0.3, seed: i * 9 + 3, detail, colours: c }));
    return l;
  },
});
const lampPost = (c: WoodInk): Piece => ({
  key: `float-lamp|${JSON.stringify(c)}`,
  make(detail) {
    const l = lump();
    l.solid.add(log({ r: 0.03, h: 0.5, sunk: 0.3, seed: 5, detail, colours: c }));
    lantern(l.solid, [0.105, 0.4, 0], { wood: c, back: 0.085, yaw: Math.PI / 2, seed: 7, detail, s: 1.1 });
    return l;
  },
});
const pot = (i: number, bloom: string): Piece => ({
  key: `float-pot|${i}|${bloom}`,
  make(detail) {
    const l = lump();
    potted(l, vec(0, 0, 0), 1.3, bloom, i * 7 + 2, detail);
    return l;
  },
});
/** 两块浮台之间拴着的一小段绳。长一分米，两头平齐，中间垂下去 */
const tie = (): Piece => ({
  key: "float-tie",
  make(detail) {
    const l = lump();
    rope(
      {
        path: (t) => vec((t - 0.5) * 0.16, 0.012 - 0.09 * t * (1 - t), 0),
        fat: 0.0095,
        rows: detail === 2 ? 3 : 6,
        detail: detail ? 2 : 1,
      },
      l.solid,
    );
    return l;
  },
});
/** 浮台栈道：一块块木筏子似的浮台浮在水上，用绳子一块拴着一块，拐弯的地方错开一点 */
export const floatWalk: Asset = {
  id: "float-walk",
  name: "浮台栈道",
  group: "water",
  place: "line",
  span: 0.28,
  knobs: [
    {
      t: "num",
      key: "long",
      name: "一块多长",
      min: 0.24,
      max: 0.9,
      step: 0.02,
      at: 0.46,
      u: "米",
      d: 2,
      roam: [0.36, 0.64],
    },
    {
      t: "num",
      key: "wide",
      name: "多宽",
      min: 0.7,
      max: 1.5,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.85, 1.25],
    },
    {
      t: "num",
      key: "gap",
      name: "隔多远",
      min: 0.01,
      max: 0.2,
      step: 0.01,
      at: 0.05,
      u: "厘米",
      k: 100,
      d: 0,
      roam: [0.03, 0.09],
    },
    {
      t: "num",
      key: "crooked",
      name: "摆得多歪",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0.4,
      d: 2,
      roam: [0.1, 0.9],
    },
    choice(
      "under",
      "用什么浮着",
      [
        ["logs", "圆木"],
        ["barrel", "木桶"],
      ],
      "logs",
      ["logs", "barrel", "barrel"],
    ),
    choice(
      "edge",
      "台边",
      [
        ["none", "平的"],
        ["rim", "钉护木"],
      ],
      "none",
      ["none", "rim"],
    ),
    choice(
      "beside",
      "两边摆什么",
      [
        ["none", "没有"],
        ["posts", "系绳的木桩"],
        ["lamps", "灯笼"],
        ["pots", "花盆"],
      ],
      "posts",
      ["none", "posts", "posts", "lamps", "pots"],
    ),
    ...woodsOn(timberKnobs),
  ],
  staging: { as: ["bridge", "water"], mood: ["coast", "valley", "camp", "festival"], wide: 0.6 },
  pieces: () => [],
  lay(site, v, world) {
    const s = site.r / 0.28,
      t = track(site, { round: site.r * 0.55, least: num(v, "long") * s }),
      { own, use } = bag(),
      c = timberOf(v),
      L = num(v, "long"),
      W = Math.round(0.56 * num(v, "wide") * 100) / 100,
      hop = (L + num(v, "gap")) * s,
      crooked = num(v, "crooked"),
      beside = str(v, "beside"),
      puts: Put[] = [],
      feet: Foot[] = [],
      blocks: Block[] = [],
      lamps: Lamp[] = [],
      n = Math.max(1, Math.floor((t.length + num(v, "gap") * s + 1e-6) / hop));
    let last: { x: number; z: number; yaw: number } | undefined;
    for (let i = 0; i < n; i++) {
      const r = luckOf(site.seed + 71, i),
        p = t.at(n > 1 ? (i + 0.5) * hop : t.length / 2, r.of(-0.045, 0.045) * crooked * s),
        yaw = heading(p.dx, p.dz) + r.of(-0.09, 0.09) * crooked,
        [cx, sx] = [Math.cos(yaw), Math.sin(yaw)],
        /* 这块浮台上的一点落在哪 */
        spot = (x: number, z: number) => ({ x: p.x + (x * cx + z * sx) * s, z: p.z + (z * cx - x * sx) * s });
      if (!fits(world, p.x, p.z, 0.12)) {
        last = undefined;
        continue;
      }
      puts.push({
        piece: use(
          deck(Math.floor(r() * KINDS), {
            long: L,
            wide: W,
            under: str(v, "under"),
            edge: str(v, "edge"),
            c,
          }),
        ),
        m: place([p.x, 0, p.z], yaw, s, r.of(-0.012, 0.012), r.of(-0.012, 0.012)),
        tint: r.of(0.94, 1.06),
        wet: "float",
        room: Math.min(L, W) * 0.5 * s,
      });
      feet.push({ x: p.x, z: p.z, rx: L * 0.5 * s, rz: W * 0.5 * s, yaw, bare: 0.02, dark: 0.5, over: true });
      blocks.push({ t: "slab", x: p.x, z: p.z, rx: L * 0.52 * s, rz: W * 0.52 * s, yaw, top: 0.07 * s });
      /* 和前一块之间左右各拴一段绳 */
      if (last)
        for (const q of [-0.3, 0.3]) {
          const a = {
              x: last.x + ((L / 2 - 0.03) * Math.cos(last.yaw) + q * W * Math.sin(last.yaw)) * s,
              z: last.z + (q * W * Math.cos(last.yaw) - (L / 2 - 0.03) * Math.sin(last.yaw)) * s,
            },
            b = spot(-(L / 2 - 0.03), q * W),
            d = Math.hypot(b.x - a.x, b.z - a.z);
          puts.push({
            piece: use(tie()),
            m: place([(a.x + b.x) / 2, 0.068 * s, (a.z + b.z) / 2], heading(b.x - a.x, b.z - a.z), [
              d / 0.16,
              s,
              s,
            ]),
            wet: "float",
          });
        }
      last = { x: p.x, z: p.z, yaw };
      const side = i % 2 ? 1 : -1;
      if (beside === "posts" || (beside === "lamps" && i % 2)) {
        for (const q of beside === "posts" ? [-1, 1] : [side]) {
          if (beside === "posts" && r() < 0.3) continue;
          const e = spot(L * 0.36, q * (W / 2 + 0.035));
          puts.push({
            piece: use(post(Math.floor(r() * 3), [0.16, 0.2, 0.25][Math.floor(r() * 3)], c)),
            m: place([e.x, 0, e.z], r() * 6, s, r.of(-0.05, 0.05), r.of(-0.05, 0.05)),
            wet: "span",
          });
          blocks.push({ t: "post", x: e.x, z: e.z, r: 0.033 * s, top: 0.2 * s });
        }
      } else if (beside === "lamps") {
        const e = spot(L * 0.3, side * (W / 2 + 0.035)),
          turn = yaw + (side > 0 ? Math.PI / 2 : -Math.PI / 2);
        puts.push({ piece: use(lampPost(c)), m: place([e.x, 0, e.z], turn, s), wet: "span" });
        lamps.push({
          x: e.x + Math.cos(turn) * 0.105 * s,
          y: 0.4 * s,
          z: e.z - Math.sin(turn) * 0.105 * s,
          r: 0.9 * s,
          colour: "#ffc873",
          power: 1.05,
          body: 0.08 * s,
        });
        blocks.push({ t: "post", x: e.x, z: e.z, r: 0.033 * s, top: 0.5 * s });
      } else if (beside === "pots" && r() < 0.75) {
        const e = spot(L * 0.3 * (r() < 0.5 ? -1 : 1), side * (W / 2 - 0.09));
        puts.push({
          piece: use(pot(i % 3, bloomOf(site.seed + (i % 2)))),
          m: place([e.x, 0.07 * s, e.z], r() * 6, s),
          wet: "float",
        });
      }
    }
    return { puts, feet, blocks, lamps, own };
  },
};

export default floatWalk;
