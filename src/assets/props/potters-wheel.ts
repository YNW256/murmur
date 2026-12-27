import { blend, dice, ink, place, smooth, Solid } from "../../engine/kit/clay";
import { num, str, type Asset, type Block, type Foot } from "../../engine/things/types";
import { turned, type XY } from "../houses/slab";
import { LOOKS, looks, stand, vec } from "../scenes/common";
import { dial, hue, metres, pick } from "./dials";
import { along, CLAY, paintOf, timber, woodKnobs, woodOf } from "./parts";
import { rooted } from "./rooted";
import { jar } from "./jars";
import { turn } from "./turn";

/** 转盘上那团还没干的泥：几种没做完的样子 */
const WET: Record<string, XY[]> = {
  bowl: [
    [0.5, 0],
    [0.6, 0.06],
    [1.02, 0.4],
    [1.28, 0.78],
    [1.24, 0.8],
    [0.94, 0.42],
    [0, 0.2],
  ],
  vase: [
    [0.62, 0],
    [0.7, 0.05],
    [0.98, 0.5],
    [0.92, 0.92],
    [0.52, 1.3],
    [0.6, 1.5],
    [0.53, 1.5],
    [0.42, 1.28],
    [0, 1.0],
  ],
  lump: [
    [0.8, 0],
    [0.92, 0.1],
    [0.88, 0.4],
    [0.62, 0.7],
    [0.4, 0.78],
    [0.2, 0.66],
    [0, 0.6],
  ],
  cup: [
    [0.66, 0],
    [0.72, 0.05],
    [0.8, 0.5],
    [0.8, 1.05],
    [0.72, 1.05],
    [0.7, 0.5],
    [0, 0.3],
  ],
};

/** 拉坯转盘：矮木架上一只圆转盘，坯子正转着；旁边一只小凳、晾着的罐子 */
const pottersWheel: Asset = {
  id: "potters-wheel",
  name: "拉坯转盘",
  group: "prop",
  place: "point",
  span: 0.45,
  deal: 3,
  sways: true,
  habit: { give: 0.3, hz: 5, hush: 0.26, rustle: 0, stiff: true },
  staging: { as: ["near", "hero"], mood: ["village", "town", "garden", "east"], wide: 0.45 },
  knobs: [
    pick("kind", "转盘的架子", { table: "方木架", kick: "底下带脚踢的大盘", stone: "一只石墩" }),
    metres("tall", "转盘多高", [0.2, 0.6], 0.36, [0.3, 0.42]),
    metres("wide", "转盘多大", [0.1, 0.28], 0.165, [0.145, 0.19]),
    pick("wet", "盘上的坯", { vase: "一只花瓶", bowl: "一只大碗", cup: "一只杯子", lump: "一团泥" }),
    dial("big", "坯子多大", [0.6, 1.6], 1, [0.85, 1.25]),
    pick("side", "旁边有", { jars: "两只晾着的罐子", stool: "小凳和水盆", both: "都有" }),
    ...woodKnobs(),
    hue("clay", "泥", ["#b98a72", "#b98a72", "#c9a184", "#a8938a", "#c47f62"]),
    hue("a", "罐子", [CLAY.base, "#9cc3b6", "#e9dbc1", "#93a9bd"], "jar"),
    hue("b", "另一只罐子", ["#e9dbc1", "#d8b167", "#c9805c", "#cb918a"], "jar"),
  ],
  /* 前四种是架子和旁边的东西，后四种是转盘连着坯子：一拨就转 */
  pieces: (v) => [
    ...looks("potters-wheel", { ...v, wet: 0, big: 0 }, (l, i, detail) => {
      const into = l.solid,
        plain = detail === 2,
        r = dice(i * 71 + 3),
        H = num(v, "tall"),
        R = num(v, "wide"),
        wood = woodOf(v),
        kind = str(v, "kind"),
        side = i % 2 ? 1 : -1;
      let n = i * 19;
      const bar = (
        w: number,
        d: number,
        a: [number, number, number],
        b: [number, number, number],
        f: [number, number, number],
        wonky = 1,
      ) =>
        timber(
          {
            size: [w, vec(...a).distanceTo(vec(...b)), d],
            seed: ++n,
            bevel: 0.006,
            wonky,
            colours: wood,
            detail,
          },
          along(a, b, f),
          into,
        );
      if (kind === "stone") {
        /* 石墩：上下两只粗圈，中间一截腰 */
        const c = ink("#bfb1a4");
        turn(
          {
            steps: [
              { r: R * 0.98, y: -0.04 },
              { r: R * 0.98, y: H * 0.24 },
              { r: R * 0.66, y: H * 0.36 },
              { r: R * 0.62, y: H * 0.66 },
              { r: R * 0.84, y: H * 0.78 },
              { r: R * 0.84, y: H - 0.02 },
              { r: 0, y: H - 0.018, rib: 0 },
            ],
            sides: plain ? 8 : 10,
            rib: 0,
            wobble: 0.03,
            face: (q, p, luck) =>
              blend(
                blend(c, ink("#dbc8b5"), smooth(0, 1, q.y) * 0.7),
                ink("#9c9599"),
                smooth(H * 0.6, 0, p.y) * 0.4,
              ).multiplyScalar(0.95 + luck * 0.1),
            edge: () => ink("#e6d6c3"),
            stuff: "stone",
            round: 0.2,
            seed: i + 2,
            detail,
          },
          into,
        );
      } else {
        /* 方木架：四条粗腿、上下两圈横档，后头一块搁手的板 */
        const W = R * 1.22,
          D = R * 1.12,
          top = H - 0.045;
        for (const x of [1, -1])
          for (const z of [1, -1])
            bar(0.052, 0.052, [x * W * 1.06, -0.06, z * D * 1.06], [x * W, top, z * D], [0, 0, 1], 1.2);
        for (const s of [1, -1]) {
          bar(0.05, 0.036, [-W * 1.08, top - 0.03, s * D], [W * 1.08, top - 0.03, s * D], [0, 0, 1]);
          bar(0.05, 0.036, [s * W, top - 0.03, -D], [s * W, top - 0.03, D], [1, 0, 0]);
          if (kind === "table")
            bar(0.04, 0.032, [-W * 1.04, 0.09, s * D * 1.03], [W * 1.04, 0.09, s * D * 1.03], [0, 0, 1]);
        }
        /* 台面后半边的搁板 */
        bar(
          D * 0.62,
          0.024,
          [-W * 1.12, top + 0.004, -D * 0.86],
          [W * 1.12, top + 0.004, -D * 0.86],
          [0, 1, 0],
        );
        /* 中轴 */
        turned(
          into,
          [
            [0.022, 0.0],
            [0.022, H - 0.03],
          ],
          plain ? 5 : 8,
          { stuff: "plaster", ink: (_t, q) => blend(ink("#8b8785"), ink("#c2bdb8"), smooth(0, 1, q.x)) },
        );
        if (kind === "kick") {
          /* 底下的大飞盘：脚一蹬就转 */
          const k = R * 1.02,
            look = ink(wood.base);
          turned(
            into,
            [
              [0, 0.055],
              [k * 0.96, 0.056],
              [k, 0.062],
              [k, 0.09],
              [k * 0.96, 0.096],
              [0, 0.098],
            ],
            plain ? 8 : 16,
            {
              stuff: "wood",
              crisp: true,
              seed: 5,
              ink: (_t, q) =>
                q.y > 0.8 ? blend(look, ink(wood.light), 0.45) : q.y < -0.5 ? ink(wood.shade) : look,
            },
          );
        }
      }
      const what = str(v, "side"),
        spot = side * (R * 1.3 + 0.2);
      if (what !== "stool") {
        const pair = [
          { form: "urn", R: 0.09, H: 0.2, x: spot, z: -0.12, c: "a" },
          { form: "tall", R: 0.105, H: 0.26, x: spot + side * 0.13, z: 0.07, c: "b" },
        ] as const;
        for (const q of what === "both" ? pair.slice(0, 1) : pair) {
          const one = new Solid();
          jar(one, {
            form: q.form,
            R: q.R,
            H: q.H,
            clay: str(v, q.c),
            band: str(v, q.c === "a" ? "b" : "a"),
            trim: "band",
            seed: i + 3,
            detail,
          });
          into.add(one, place([q.x, -0.003, q.z], r() * 6));
        }
      }
      if (what !== "jars") {
        /* 小凳，凳上一只水盆，盆沿搭着一块海绵 */
        const x = what === "both" ? -spot * 0.94 : spot,
          z = 0.12,
          h = 0.21;
        bar(0.19, 0.03, [x - 0.115, h, z], [x + 0.115, h, z], [0, 1, 0]);
        for (const s of [1, -1])
          bar(0.15, 0.03, [x + s * 0.092, -0.05, z], [x + s * 0.075, h - 0.012, z], [1, 0, 0], 1.3);
        bar(0.036, 0.024, [x - 0.08, h * 0.48, z], [x + 0.08, h * 0.48, z], [0, 0, 1]);
        const c = ink(str(v, "b")),
          m = place([x, h + 0.015, z]);
        turned(
          into,
          [
            [0.045, 0],
            [0.052, 0.006],
            [0.08, 0.05],
            [0.084, 0.056],
            [0.076, 0.057],
            [0.068, 0.043],
          ],
          plain ? 7 : 13,
          {
            stuff: "plaster",
            m,
            ink: (_t, q) =>
              blend(
                blend(c, ink("#fff6e6"), smooth(0.1, 1, q.y * 0.6 + q.x * 0.5) * 0.5),
                ink("#6d5564"),
                smooth(0.2, -1, q.x + q.y) * 0.3,
              ),
          },
        );
        turned(
          into,
          [
            [0.069, 0.043],
            [0, 0.043],
          ],
          plain ? 7 : 13,
          { stuff: "plaster", m, ink: (t) => blend(ink("#a9cfcb"), ink("#7fb3b4"), t) },
        );
        if (!plain)
          timber(
            {
              size: [0.034, 0.05, 0.02],
              seed: 4,
              bevel: 0.006,
              wonky: 1.6,
              colours: paintOf("#ecc77c"),
              detail,
            },
            place([x + 0.06, h + 0.074, z + 0.03], 0.5, 1, 1.1),
            into,
          );
      }
    }),
    ...looks(
      "potters-wheel-top",
      { wide: v.wide, wet: v.wet, big: v.big, clay: v.clay, wood: v.wood, woodShade: v.woodShade },
      (l, i, detail) => {
        const into = l.solid,
          plain = detail === 2,
          R = num(v, "wide"),
          wood = woodOf(v),
          c = ink(str(v, "clay")),
          light = blend(c, ink("#ffe9d2"), 0.42),
          deep = blend(c, ink("#6d4a50"), 0.4),
          line = WET[str(v, "wet")],
          S = R * 0.52 * num(v, "big");
        /* 圆转盘：上面几道同心的划痕 */
        turned(
          into,
          [
            [0, -0.018],
            [R * 0.95, -0.017],
            [R, -0.01],
            [R, 0.012],
            [R * 0.96, 0.018],
            [R * 0.72, 0.0185],
            [R * 0.7, 0.0165],
            [R * 0.68, 0.0185],
            [0, 0.0185],
          ],
          plain ? 9 : 22,
          {
            stuff: "wood",
            crisp: true,
            seed: i,
            ink: (_t, q) =>
              q.y > 0.8
                ? blend(ink(wood.base), ink(wood.light), 0.6)
                : q.y < -0.5
                  ? ink(wood.shade)
                  : ink(wood.base),
          },
        );
        /* 泥坯：一圈圈指痕，湿的，亮一点 */
        const rows: XY[] = [];
        const m = plain ? 1 : detail ? 2 : 3;
        line.forEach(([a, y], k) => {
          if (!k) return void rows.push([a * S, y * S]);
          const [p, q] = line[k - 1];
          for (let e = 1; e <= m; e++) {
            const t = e / m,
              groove = m > 1 && e < m && k < 5 ? 0.025 : 0;
            rows.push([(p + (a - p) * t + groove) * S, (q + (y - q) * t) * S]);
          }
        });
        const one = new Solid(),
          top = Math.max(...line.map((q) => q[1])) * S;
        turned(one, rows, plain ? 8 : 18, {
          stuff: "plaster",
          seed: 4,
          ink: (t, q) =>
            blend(
              blend(c, light, smooth(0.1, 1, q.x * 0.6 + q.y * 0.6 + q.z * 0.3) * 0.75),
              deep,
              smooth(0.1, -1, q.x * 0.6 + q.y * 0.5) * 0.55 + (t > 0.82 ? 0.45 : 0),
            ),
        });
        /* 不是正正的圆，转起来才看得出在转：口沿捏了一下，身上划了一道 */
        for (let k = 0; k < one.pos.length; k += 3) {
          const a = Math.atan2(one.pos[k], one.pos[k + 2]),
            e = 1 + 0.05 * Math.cos(a) * smooth(0, top, one.pos[k + 1]);
          one.pos[k] *= e;
          one.pos[k + 2] *= e;
        }
        into.add(one, place([0, 0.0185, 0]));
        if (!plain)
          for (const a of [0.4, 2.6, 4.4]) {
            /* 盘面上甩出来的几点泥 */
            const p = vec(Math.sin(a) * R * 0.83, 0.0192, Math.cos(a) * R * 0.83),
              ids = Array.from({ length: 6 }, (_, k) =>
                into.put(
                  {
                    p: [p.x + Math.sin(k * 1.047) * R * 0.05, p.y, p.z + Math.cos(k * 1.047) * R * 0.08],
                    n: [0, 1, 0],
                    ink: light,
                    skin: [0, 0],
                  },
                  "plaster",
                ),
              );
            for (let k = 1; k < 5; k++) into.tri(ids[0], ids[k], ids[k + 1]);
          }
      },
    ),
  ],
  lay(site, v) {
    const r = dice(site.seed * 113 + 3),
      i = site.seed % LOOKS,
      H = num(v, "tall"),
      R = num(v, "wide"),
      side = i % 2 ? 1 : -1,
      what = str(v, "side"),
      spot = side * (R * 1.3 + 0.2),
      tint = r.of(0.97, 1.03),
      m = place([0, 0, 0], r.of(-0.12, 0.12)),
      feet: Foot[] = [
        {
          x: 0,
          z: 0,
          rx: R * (str(v, "kind") === "stone" ? 0.95 : 1.4),
          rz: R * (str(v, "kind") === "stone" ? 0.95 : 1.3),
          bare: 0.07,
          dark: 0.45,
        },
      ],
      blocks: Block[] = [{ t: "post", x: 0, z: 0, r: R * 1.2, top: H }],
      put = (x: number, z: number, q: number, top: number) => {
        feet.push({ x, z, rx: q, rz: q, bare: 0.07, dark: 0.45 });
        blocks.push({ t: "post", x, z, r: q * 1.1, top });
      };
    if (what !== "stool") put(spot, -0.12, 0.07, 0.2);
    if (what === "jars") put(spot + side * 0.13, 0.07, 0.075, 0.26);
    if (what !== "jars") put(what === "both" ? -spot * 0.94 : spot, 0.12, 0.1, 0.22);
    return stand(site, 0.45, {
      puts: [
        { piece: i, m, lie: true, tint },
        {
          piece: LOOKS + i,
          m: m.clone().multiply(place([0, H, 0], r() * 6)),
          lie: true,
          tint,
          part: true,
          split: true,
          joint: "disc",
        },
      ],
      feet,
      blocks,
    });
  },
};

export default rooted(pottersWheel, { at: 0.9 });
