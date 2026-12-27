import * as T from "three";
import { blend, dice, ink, place, smooth, Solid } from "../../engine/kit/clay";
import { limb } from "../../engine/kit/limb";
import { stone } from "../../engine/kit/stone";
import { num, str, when, type Asset, type Foot } from "../../engine/things/types";
import { LOOKS, looks, pole, potted, stand, vec } from "../scenes/common";
import { hue, metres, pick } from "./dials";
import { fallen } from "./extras";
import { blossom, bouquet } from "./greens";
import { along, timber, woodKnobs, woodOf } from "./parts";
import { hat } from "./picnic";
import { rooted } from "./rooted";
import { glove, trowel } from "./tools";
import { turn } from "./turn";
import { bail, woven } from "./woven";

/** 一双雨靴：并排站着，一只歪一点 */
const boots = (into: Solid, m: T.Matrix4, k: number, colour: string, detail: 0 | 1 | 2) => {
  const c = ink(colour),
    light = blend(c, ink("#fffaf0"), 0.45),
    deep = blend(c, ink("#4d4460"), 0.35),
    sole = ink("#f1e2c4");
  for (const [x, yaw, lean] of [
    [-0.052, 0.12, 0],
    [0.056, -0.1, 0.05],
  ]) {
    const one = new Solid(),
      shade = (n: T.Vector3) =>
        blend(
          blend(c, light, smooth(0.1, 1, n.y * 0.7 + n.x * 0.4) * 0.8),
          deep,
          smooth(0, -1, n.y * 0.5 + n.x * 0.5) * 0.5,
        );
    /* 靴筒：往上敞一点，口上一道浅边 */
    turn(
      {
        steps: [
          { r: 0.036, y: 0.03 },
          { r: 0.036, y: 0.1, edge: 0 },
          { r: 0.044, y: 0.175, edge: 0, tag: "cuff" },
          { r: 0.047, y: 0.198, edge: 0.002 },
          { r: 0.04, y: 0.198, edge: 0.002, tag: "in" },
          { r: 0.033, y: 0.12, tag: "in" },
          { r: 0, y: 0.12 },
        ],
        sides: detail === 2 ? 7 : 11,
        rib: 0,
        wobble: 0.01,
        face: (n, _p, _l, tag) =>
          tag === "in" ? blend(deep, ink("#3f3848"), 0.4) : tag === "cuff" ? sole : shade(n),
        edge: () => light,
        stuff: "plaster",
        round: 0.9,
        seed: 3,
        detail,
      },
      one,
    );
    /* 靴头：往前鼓出去的一团，压扁一点 */
    const toe = new Solid();
    limb(
      {
        path: [vec(0, 0.034, -0.03), vec(0, 0.036, 0.02), vec(0, 0.032, 0.075), vec(0, 0.028, 0.1)],
        radius: (t) =>
          0.037 *
          (1 + 0.1 * Math.sin(t * 3)) *
          Math.sqrt(Math.max(0.05, 1 - Math.max(0, (t - 0.62) / 0.4) ** 2)) *
          Math.sqrt(Math.min(1, 0.4 + t * 4)),
        around: detail === 2 ? 6 : 10,
        rows: detail === 2 ? 3 : 8,
        colours: { base: colour, light: "#" + light.getHexString(), shade: "#" + deep.getHexString() },
        stuff: "plaster",
        cap: true,
      },
      toe,
    );
    one.add(toe);
    /* 鞋底 */
    limb(
      {
        path: [vec(0, 0.006, -0.036), vec(0, 0.006, 0.03), vec(0, 0.006, 0.106)],
        radius: (t) => 0.038 * Math.sqrt(Math.max(0.08, 1 - (Math.abs(t - 0.5) * 2) ** 6)),
        around: detail === 2 ? 5 : 9,
        rows: detail === 2 ? 2 : 6,
        colours: { base: "#e6d3b0", light: "#f8ecd2", shade: "#b89c80" },
        stuff: "plaster",
        cap: true,
      },
      one,
    );
    for (let e = 1; e < one.pos.length; e += 3) if (one.pos[e] < -0.004) one.pos[e] = -0.004;
    into.add(one, m.clone().multiply(place([x * k, 0, 0], yaw, k, 0, lean)));
  }
};

/** 歇一会儿：草帽、手套、小铲搁在凳上，旁边一双雨靴，或者半篮刚摘的花 */
const gardenRest: Asset = {
  id: "garden-rest",
  name: "草帽和手套",
  group: "prop",
  place: "point",
  span: 0.35,
  deal: 9,
  sways: true,
  habit: { give: 0.8, hz: 5, hush: 0.24, rustle: 0.4, stiff: true },
  staging: { as: ["near"], mood: ["garden", "farm", "village", "valley"], wide: 0.3 },
  knobs: [
    pick("seat", "搁在什么上", { stool: "小木凳", stump: "木墩", stone: "大石头", bucket: "倒扣的木桶" }),
    metres("tall", "凳子多高", [0.12, 0.42], 0.24, [0.19, 0.3]),
    metres("wide", "凳子多宽", [0.1, 0.26], 0.165, [0.145, 0.19]),
    metres("brim", "帽檐多大", [0.08, 0.2], 0.135, [0.12, 0.155], 0.005),
    pick<"boots" | "basket" | "pot" | "none">(
      "beside",
      "旁边有",
      { boots: "一双雨靴", basket: "一只提篮", pot: "一盆花", none: "什么都没有" },
      ["boots", "boots", "basket", "pot"],
    ),
    pick("extra", "帽子上", { none: "没有", flower: "别着小花", leaf: "落着叶子" }),
    ...woodKnobs(undefined, ["sage", "cream"]),
    hue("band", "帽带", ["#d98b76", "#8fb0a6", "#92a9c0", "#e2b766"]),
    hue("glove", "手套", ["#8fb0a6", "#e9b98c", "#d98b76", "#a9b877"]),
    hue("boot", "雨靴", ["#e4b563", "#d0705f", "#7f9f8f", "#8aa6bf"]),
    when("beside", ["basket", "pot"], hue("bloom", "花", ["#f0a7b4", "#fff1e0", "#f3cf7a", "#c9a7dc"]), {
      key: "extra",
      is: ["flower"],
    }),
  ],
  pieces: (v) =>
    looks("garden-rest", v, (l, i, detail) => {
      const into = l.solid,
        plain = detail === 2,
        H = num(v, "tall"),
        R = num(v, "wide"),
        B = num(v, "brim"),
        wood = woodOf(v),
        seat = str(v, "seat"),
        side = i % 2 ? 1 : -1;
      let n = i * 23;
      const bar = (
        w: number,
        d: number,
        a: [number, number, number],
        b: [number, number, number],
        f: [number, number, number],
      ) =>
        timber(
          {
            size: [w, vec(...a).distanceTo(vec(...b)), d],
            seed: ++n,
            bevel: 0.0055,
            wonky: 1.2,
            colours: wood,
            detail,
          },
          along(a, b, f),
          into,
        );
      if (seat === "stool") {
        for (const s of [1, -1])
          bar(
            R * 0.92,
            0.03,
            [-R * 1.12, H - 0.015, s * R * 0.47],
            [R * 1.12, H - 0.015, s * R * 0.47],
            [0, 1, 0],
          );
        for (const x of [1, -1])
          for (const z of [1, -1])
            bar(
              0.038,
              0.038,
              [x * R * 1.02, -0.05, z * R * 0.88],
              [x * R * 0.86, H - 0.02, z * R * 0.7],
              [0, 0, 1],
            );
        for (const x of [1, -1])
          bar(
            0.03,
            0.022,
            [x * R * 0.95, H * 0.42, -R * 0.78],
            [x * R * 0.95, H * 0.42, R * 0.78],
            [1, 0, 0],
          );
      } else if (seat === "stump")
        pole(into, vec(0, -0.05, 0), vec(0, H, 0), {
          from: R * 1.12,
          to: R * 1.02,
          colours: { base: "#a98a6e", light: "#c9ab88", shade: "#7f6858" },
          pale: "#efcda0",
          seed: i + 2,
          detail,
          sides: 12,
        });
      else if (seat === "stone") {
        const one = new Solid();
        stone(
          {
            size: [R * 1.35, H + 0.06, R * 1.2],
            cuts: 14,
            uneven: 0.4,
            seed: i * 5 + 4,
            sunk: 0.42,
            flatTop: 0.3,
          },
          undefined,
          one,
        );
        let top = -1;
        for (let k = 1; k < one.pos.length; k += 3) top = Math.max(top, one.pos[k]);
        into.add(one, place([0, H - top + 0.002, 0], i));
      } else {
        const look = ink(wood.base);
        turn(
          {
            steps: [
              { r: R * 1.08, y: -0.015 },
              { r: R * 1.02, y: H * 0.5, edge: 0 },
              { r: R * 0.92, y: H, edge: 0.004 },
              { r: R * 0.82, y: H, edge: 0.003 },
              { r: R * 0.8, y: H - 0.01, rib: 0 },
              { r: 0, y: H - 0.01 },
            ],
            sides: plain ? 8 : 12,
            rib: 0.005,
            groove: 0.007,
            seam: blend(ink(wood.shade), ink("#6b4230"), 0.4),
            wobble: 0.012,
            face: (m, _p, luck) =>
              blend(
                blend(look, ink(wood.light), smooth(0, 1, m.y) * 0.6),
                ink(wood.shade),
                smooth(0, -1, m.y) * 0.4,
              ).multiplyScalar(0.9 + luck * 0.18),
            edge: () => ink(wood.light),
            stuff: "wood",
            stave: true,
            round: 0.45,
            seed: i,
            detail,
          },
          into,
        );
        const metal = ink("#8b8785");
        for (const y of [0.2, 0.74]) {
          const q = R * (1.07 - 0.14 * y);
          turn(
            {
              steps: [
                { r: q, y: H * y - 0.013 },
                { r: q + 0.009, y: H * y - 0.013 },
                { r: q + 0.007, y: H * y + 0.013 },
                { r: q - 0.002, y: H * y + 0.013 },
              ],
              sides: plain ? 8 : 12,
              rib: 0.002,
              wobble: 0.012,
              face: (m) => blend(metal, ink("#c2bdb8"), smooth(0, 1, m.y) * 0.5),
              edge: () => ink("#c2bdb8"),
              stuff: "plaster",
              round: 0.5,
              seed: i,
              detail,
            },
            into,
          );
        }
      }
      /* 帽子搁在后半边，手套搭在前沿，小铲斜靠着 */
      const top = H + (seat === "bucket" ? 0.0 : 0.001),
        [hx, hz] = [-side * R * 0.16, -R * 0.22];
      hat(into, place([hx, top + 0.002, hz], 0.6 + i, 1, 0.05, 0.05 * side), B, str(v, "band"), detail);
      const g = str(v, "glove");
      /* 一只平躺在凳上、指头搭出前沿，一只压着它 */
      glove(
        into,
        place([side * R * 0.52, top + 0.013, R * 0.6], 0.25 * side, 1, Math.PI / 2 + 0.16),
        1.05,
        g,
        "#f6ead0",
        detail,
        1,
      );
      if (!plain)
        glove(
          into,
          place([side * R * 0.18, top + 0.026, R * 0.66], -0.45 * side, 1, Math.PI / 2 + 0.3),
          1.05,
          g,
          "#f6ead0",
          detail,
          -1,
        );
      if (!plain)
        trowel(
          into,
          place([side * R * 1.16, 0.085, R * 0.92], 0.5 * side, 1, Math.PI - 0.36, 0.1 * side),
          1.12,
          str(v, "band"),
          detail,
        );
      const extra = str(v, "extra");
      if (extra === "leaf")
        fallen(l, place([hx + B * 0.66, top + 0.03, hz + B * 0.4], 0.8, 1, 0, -0.1), 0.07, i, detail);
      else if (extra === "flower")
        for (const [a, k, c] of [
          [0.5, 1, str(v, "bloom")],
          [0.95, 0.75, "#fff3e2"],
          [0.12, 0.7, str(v, "bloom")],
        ] as [number, number, string][]) {
          const p = vec(hx + Math.sin(a) * B * 0.58, top + B * 0.16, hz + Math.cos(a) * B * 0.58);
          blossom(
            {
              at: p,
              dir: vec(Math.sin(a), 0.45, Math.cos(a)).normalize(),
              size: 0.034 * k,
              colour: c,
              seed: i + Math.round(a * 10),
              detail: detail === 0 ? 1 : detail,
            },
            l,
          );
        }
      const beside = str(v, "beside"),
        x = -side * (R * 1.2 + 0.12);
      if (beside === "boots")
        boots(into, place([x, 0, 0.1], -0.35 * side + 0.1), 1.05, str(v, "boot"), detail);
      else if (beside === "pot") potted(l, vec(x, -0.003, 0.08), 1.3, str(v, "bloom"), i * 3 + 1, detail);
      else if (beside === "basket") {
        const one = new Solid(),
          rim = { base: "#a87a52", light: "#cfa277", shade: "#7a573f" };
        woven(one, {
          line: [
            [0.07, 0],
            [0.098, 0.06],
            [0.1, 0.1],
          ],
          rows: 3,
          sides: 16,
          base: "#dcae7c",
          rim,
          long: 1.2,
          seed: i,
          detail,
          inside: true,
          fat: 0.009,
        });
        bail(one, { r: 0.118, y: 0.09, up: 0.14, thick: 0.009, colours: rim, seed: i, detail });
        into.add(one, place([x, -0.003, 0.08], 0.4 * side));
        bouquet(
          {
            at: vec(x, 0.088, 0.08),
            size: [0.092, 0.062, 0.074],
            leaf: 0.066,
            count: plain ? 7 : 11,
            blooms: 6,
            bloom: str(v, "bloom"),
            seed: i * 3 + 1,
            detail,
          },
          l,
        );
      }
    }),
  lay(site, v) {
    const r = dice(site.seed * 127 + 3),
      R = num(v, "wide"),
      side = (site.seed % LOOKS) % 2 ? 1 : -1,
      beside = str(v, "beside"),
      x = -side * (R * 1.2 + 0.12),
      feet: Foot[] = [{ x: 0, z: 0, rx: R * 1.05, rz: R, bare: 0.07, dark: 0.5 }];
    if (beside !== "none")
      feet.push({
        x,
        z: 0.09,
        rx: beside === "pot" ? 0.05 : 0.1,
        rz: beside === "pot" ? 0.05 : 0.085,
        bare: 0.06,
        dark: 0.45,
      });
    return stand(site, 0.35, {
      puts: [
        {
          piece: site.seed % LOOKS,
          m: place([0, 0, 0], r.of(-0.12, 0.12)),
          lie: true,
          tint: r.of(0.97, 1.03),
        },
      ],
      feet,
      blocks: [
        { t: "post", x: 0, z: 0, r: R * 1.1, top: num(v, "tall") },
        ...(beside === "none" ? [] : [{ t: "post" as const, x, z: 0.09, r: 0.1, top: 0.18 }]),
      ],
    });
  },
};

export default rooted(gardenRest);
