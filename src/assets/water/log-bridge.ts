import * as T from "three";
import { blend, dice, ink, lump, place } from "../../engine/kit/clay";
import { limb, type WoodInk } from "../../engine/kit/limb";
import { num, str, type Asset, type Block, type Detail, type Knob } from "../../engine/things/types";
import { log } from "../fences/wood";
import { moss as patch, rings } from "../props/parts";
import { MOSS } from "../stones/herbs";
import { growOn } from "../stones/traits";
import { carve } from "../../engine/kit/stone";
import { bag, choice, railing } from "./bridgework";
import { cobble, cobbles } from "./shore";
import { deckOf, landing, seat, underDeck } from "./span";

/** 几种树皮：棕的、灰的、白桦、深红棕。各是树皮、亮处、暗处、锯口 */
const BARKS: [string, string, string, string][] = [
  ["#a0826a", "#c4a688", "#776054", "#ecc79a"],
  ["#a0826a", "#c4a688", "#776054", "#ecc79a"],
  ["#9b938a", "#beb5a8", "#736d71", "#e2cfb0"],
  ["#d3c9b8", "#ece4d3", "#a2998f", "#f0d8b0"],
  ["#926d5b", "#b58c74", "#6b4f4b", "#e0ab82"],
];
/** 独木桥：一根大树干倒在水上，上面削平了一条好走人；身上还带着枝杈、苔藓、蘑菇 */
export const logBridge: Asset = {
  id: "log-bridge",
  name: "独木桥",
  group: "water",
  place: "line",
  rigid: true,
  span: 0.24,
  knobs: [
    choice(
      "count",
      "几根",
      [
        ["1", "一根大的"],
        ["2", "两根并着"],
        ["3", "三根扎一排"],
      ],
      "1",
      ["1", "1", "1", "2", "2", "3"],
    ),
    {
      t: "num",
      key: "fat",
      name: "多粗",
      min: 0.06,
      max: 0.26,
      step: 0.01,
      at: 0.145,
      u: "米",
      d: 2,
      roam: [0.115, 0.18],
    },
    { t: "num", key: "bend", name: "多弯", min: 0, max: 1, step: 0.05, at: 0.4, d: 2, roam: [0.05, 0.9] },
    {
      t: "num",
      key: "flat",
      name: "上面削平多少",
      min: 0,
      max: 1,
      step: 0.05,
      at: 0.6,
      d: 2,
      roam: [0.2, 0.95],
    },
    { t: "num", key: "twigs", name: "几根断枝", min: 0, max: 6, step: 1, at: 2, d: 0, roam: [0, 5] },
    {
      t: "num",
      key: "moss",
      name: "苔藓",
      min: 0,
      max: 1.6,
      step: 0.05,
      at: 0.7,
      u: "倍",
      d: 2,
      roam: [0, 1.5],
    },
    choice(
      "grow",
      "上面长什么",
      [
        ["none", "没有"],
        ["shroom", "蘑菇"],
        ["fern", "蕨"],
        ["sprout", "小树苗"],
      ],
      "shroom",
      ["none", "shroom", "shroom", "fern", "sprout"],
    ),
    choice(
      "railing",
      "栏杆",
      [
        ["none", "没有"],
        ["rope", "一边拉绳"],
        ["branch", "一边树枝"],
      ],
      "none",
      ["none", "none", "none", "rope", "branch"],
    ),
    ...(
      [
        ["bark", "树皮"],
        ["barkLight", "树皮的亮处"],
        ["barkShade", "树皮的暗处"],
        ["saw", "锯开的面"],
      ] as const
    ).map(([key, name], i): Knob => ({
      t: "col",
      key,
      name,
      at: BARKS[0][i],
      roam: BARKS.map((b) => b[i]),
      tie: "wood",
    })),
  ],
  rock: { mud: 0 },
  staging: { as: ["bridge"], mood: ["wild", "valley", "camp"], wide: 0.6 },
  pieces: () => [],
  lay(site, v, world) {
    const s = site.r / 0.24,
      n = +str(v, "count"),
      R = (num(v, "fat") * s) / (n > 1 ? (n > 2 ? 1.75 : 1.4) : 1),
      wide = R * 2 * (n > 1 ? n * 0.96 : 0.86),
      d = deckOf(site, world, { wide, least: 0.6, usual: 1.4, rise: 0 }),
      { own, use } = bag(),
      tilt = Math.tan(d.pitch(0)),
      long = d.long + 0.26,
      wood: WoodInk = { base: str(v, "bark"), light: str(v, "barkLight"), shade: str(v, "barkShade") },
      flat = num(v, "flat"),
      /* 圆木下沿离地一点点，搁在岸上 */ mid = R * 0.72,
      top = mid + R * (1 - 0.34 * flat),
      kind = str(v, "railing"),
      dims = [long, R, tilt, n].map((q) => Math.round(q * 1000) / 1000),
      knobs = [v.bend, flat, v.twigs, v.moss, v.grow, kind];
    const puts = [
        {
          piece: use({
            key: `log-bridge|${site.seed}|${JSON.stringify([dims, knobs, wood, v.saw])}`,
            make(detail: Detail) {
              const l = lump(),
                r = dice(site.seed * 71 + 3),
                saw = str(v, "saw"),
                line = "#" + blend(ink(saw), ink(wood.base), 0.55).getHexString();
              for (let k = 0; k < n; k++) {
                const z0 = n > 1 ? (k - (n - 1) / 2) * R * 1.94 : 0,
                  bow =
                    num(v, "bend") *
                    r.of(0.6, 1) *
                    (r() < 0.5 ? -1 : 1) *
                    Math.min(0.09, long * 0.05) *
                    (n > 1 ? 0.35 : 1),
                  /* 根那头粗，梢那头细 */
                  way = (k + site.seed) % 2 ? 1 : -1,
                  half = (long / 2) * r.of(0.96, 1.04),
                  fat = (t: number) => R * (1.1 - 0.2 * t) * (1 + 0.025 * Math.sin(t * 13 + k)),
                  path = [-1, -0.5, 0, 0.5, 1].map(
                    (t) =>
                      new T.Vector3(
                        way * t * half,
                        mid + way * t * half * tilt + 0.012 * Math.sin(t * 4 + k),
                        z0 + bow * (1 - t * t),
                      ),
                  ),
                  around = [14, 10, 6][detail],
                  body = limb({
                    path,
                    radius: fat,
                    around,
                    rows: [12, 8, 4][detail],
                    colours: wood,
                    seed: site.seed + k * 7,
                    /* 树皮一棱一棱的 */
                    lobe: (a, t) =>
                      1 + (detail === 2 ? 0 : 0.028 * Math.cos(a * 7 + t * 3)) + 0.02 * Math.cos(a * 3 + 1),
                  }),
                  worn = blend(ink(saw), ink(wood.light), 0.35);
                /* 走人的那条削平：高过削面的点压下来，换成木头里子的颜色 */
                if (flat > 0.04)
                  for (let i = 0; i < body.pos.length; i += 3) {
                    const x = body.pos[i],
                      t = Math.min(1, Math.max(0, (way * x + half) / (2 * half))),
                      line0 = mid + x * tilt + fat(t) * (1 - 0.34 * flat);
                    if (body.pos[i + 1] <= line0) continue;
                    body.pos[i + 1] = line0;
                    [body.nor[i], body.nor[i + 1], body.nor[i + 2]] = [0, 1, 0];
                    [body.ink[i], body.ink[i + 1], body.ink[i + 2]] = [worn.r, worn.g, worn.b];
                  }
                l.solid.add(body);
                /* 两头的锯口 */
                for (const e of [0, 1]) {
                  const at = (i: number) => new T.Vector3().fromArray(body.pos, i * 3),
                    first = e ? (body.pos.length / 3 / (around + 1) - 1) * (around + 1) : 0,
                    rim = Array.from({ length: around }, (_, i) => at(first + i)),
                    face = new T.Vector3(e ? way : -way, 0, 0);
                  rings(
                    e ? rim : rim.toReversed(),
                    face,
                    { pale: saw, line, count: detail === 2 ? 0 : 3, seed: site.seed + e },
                    l.solid,
                  );
                }
                /* 断枝：短短一截，斜着翘在旁边 */
                if (k === 0 || k === n - 1)
                  for (let q = 0; q < num(v, "twigs") / (n > 1 ? 2 : 1); q++) {
                    const side = n > 1 ? (k ? 1 : -1) : q % 2 ? 1 : -1,
                      x = half * r.of(-0.78, 0.78),
                      from = new T.Vector3(x, mid + x * tilt + R * 0.25, z0 + side * R * 0.62),
                      dir = new T.Vector3(r.of(-0.5, 0.5), r.of(0.3, 0.85), side).normalize(),
                      out = R * r.of(0.7, 1.6) + 0.03;
                    limb(
                      {
                        path: [
                          from,
                          from.clone().addScaledVector(dir, out * 0.55),
                          from
                            .clone()
                            .addScaledVector(dir, out)
                            .add(new T.Vector3(0, out * 0.16, 0)),
                        ],
                        radius: (t) => R * 0.2 * (1 - 0.35 * t),
                        around: detail === 2 ? 4 : 6,
                        rows: detail === 2 ? 2 : 4,
                        colours: { ...wood, light: saw },
                        cap: true,
                        seed: q + 3,
                      },
                      l.solid,
                    );
                  }
                /* 苔从肩膀上往下搭 */
                const green = num(v, "moss");
                if (green > 0.05)
                  for (let q = 0; q < (detail === 2 ? 1 : 3); q++) {
                    const side = q % 2 ? 1 : -1,
                      x0 = half * [0.45, -0.35, -0.78][q] * r.of(0.8, 1.15),
                      size = R * r.of(0.7, 1.05) * Math.min(1.25, 0.55 + green * 0.5);
                    if (n > 1 && ((k === 0 && side > 0) || (k === n - 1 && side < 0) || (k && k < n - 1)))
                      continue;
                    patch(
                      {
                        on: (a, b) => {
                          const x = x0 + a,
                            t = Math.min(1, Math.max(0, (way * x + half) / (2 * half))),
                            q1 = fat(t) * 1.012,
                            /* 从削面的边上起，顺着圆身子往下 */
                            turn = 0.95 - b / q1,
                            z = Math.cos(turn) * q1,
                            y = Math.min(Math.sin(turn) * q1, fat(t) * (1 - 0.34 * flat) + 0.002),
                            u = Math.min(1, Math.abs(x) / half);
                          return {
                            p: new T.Vector3(x, mid + x * tilt + y, z0 + bow * (1 - u * u) + side * z),
                            n: new T.Vector3(0, Math.sin(turn), side * Math.cos(turn)),
                          };
                        },
                        size: [size * 1.35, size * 0.72],
                        thick: 0.008,
                        seed: site.seed * 3 + q + k,
                        light: MOSS.light,
                        deep: MOSS.deep,
                        around: detail ? 12 : 22,
                        tooth: 0.02,
                        soft: 1,
                      },
                      l.solid,
                    );
                  }
              }
              /* 长在边上的东西，不挡着走 */
              const grow = str(v, "grow");
              for (let q = 0; q < 2; q++) {
                const one = lump(),
                  side = q ? 1 : -1,
                  x = d.long * (q ? 0.27 : -0.33) * r.of(0.8, 1.2);
                growOn(one, grow, carve([0.05, 0.01, 0.05], []), {
                  seed: site.seed + q,
                  detail,
                  k: 0.75,
                  off: 0,
                });
                const m = place(
                  [x, top + x * tilt - 0.012 - R * 0.06, side * (wide / 2 - R * 0.34)],
                  r() * 6,
                );
                l.solid.add(one.solid, m);
                l.leafy.add(one.leafy, m);
              }
              /* 只在一边有栏杆：用两边都有的那套，挪到一侧，另一侧的不要 */
              if (kind !== "none") {
                const both = lump();
                railing(
                  both.solid,
                  {
                    kind,
                    half: d.long / 2 - 0.02,
                    z: wide / 2 + 0.03,
                    floor: (x) => mid + x * tilt,
                    tall: 0.34,
                    bar: 0.04,
                    posts: 0,
                    post: 0.042,
                    wood,
                  },
                  detail,
                );
                /* 两头各立一根桩，绳子、树枝拴在上面 */
                for (const e of [-1, 1])
                  for (const q of [-1, 1]) {
                    const x = e * (d.long / 2 - 0.02),
                      low = mid + x * tilt;
                    both.solid.add(
                      log({ r: 0.028, h: 0.42 + low, sunk: 0.3, seed: 9 + e, detail, colours: wood }),
                      place([x, 0, q * (wide / 2 + 0.03)], e, 1, 0.04 * q, 0.03 * e),
                    );
                  }
                const keep = site.seed % 2 ? 1 : -1,
                  { pos, idx } = both.solid;
                both.solid.idx.splice(
                  0,
                  idx.length,
                  ...idx.filter((_, i, a) => Math.sign(pos[a[i - (i % 3)] * 3 + 2]) === keep),
                );
                l.solid.add(both.solid);
              }
              return l;
            },
          }),
          m: seat(d, 0, 0, 0),
          wet: "span" as const,
        },
      ],
      feet = [...underDeck({ ...d, wide: wide * 1.1 }, 0.02), ...landing(d, 0.05)],
      blocks: Block[] = [],
      [cx, cz] = d.spot(0, 0),
      r = dice(site.seed * 41 + 9);
    blocks.push({ t: "slab", x: cx, z: cz, rx: long / 2, rz: wide / 2, yaw: d.yaw, top });
    /* 两头各塞一两块石头，不让它滚 */
    for (const e of [-1, 1])
      for (const q of [-1, 1]) {
        if (r() < 0.3) continue;
        const [x, z] = d.spot(e * (d.long / 2 + r.of(0, 0.05)), q * (wide / 2 + 0.05 * s)),
          o = cobble(x, z, r.of(0.06, 0.095) * s, site.seed * 37 + e * 2 + q + 5, 0.05, false);
        puts.push({ ...o.put, piece: use(cobbles("bridge")[o.put.piece]), wet: "span" as const });
        feet.push({ ...o.foot, shy: false, clear: 1, bare: 0.03 });
      }
    return { puts, feet, blocks, own };
  },
};

export default logBridge;
