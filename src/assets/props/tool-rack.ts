import * as T from "three";
import { blend, dice, ink, place, smooth } from "../../engine/kit/clay";
import { num, str, type Asset, type Block, type Foot } from "../../engine/things/types";
import { cord, LOOKS, looks, potted, stand, vec } from "../scenes/common";
import { count, hue, metres, pick } from "./dials";
import { fork } from "./hay-bale";
import { along, timber, woodKnobs, woodOf } from "./parts";
import { hat } from "./picnic";
import { rooted } from "./rooted";
import { glove, tool, TOOLS } from "./tools";
import { turn } from "./turn";

/** 工具架：铲子、耙子、锄头、扫帚插了一排，边上挂着草帽和手套 */
const toolRack: Asset = {
  id: "tool-rack",
  name: "工具架",
  group: "prop",
  place: "point",
  span: 0.45,
  deal: 24,
  sways: true,
  habit: { give: 0.3, hz: 4, hush: 0.16, rustle: 0, stiff: true },
  staging: { as: ["near"], mood: ["farm", "garden", "village"], wide: 0.38 },
  knobs: [
    pick("kind", "怎么放", { rack: "木架上一排", tub: "插在桶里", rail: "靠着矮栏杆" }),
    count("many", "几样家什", [1, 7], 4, [3, 5]),
    metres("tall", "柄多长", [0.4, 1.1], 0.7, [0.6, 0.8]),
    metres("wide", "架子多宽", [0.3, 1], 0.56, [0.46, 0.68]),
    pick("hang", "挂着", { hat: "草帽", gloves: "一双手套", both: "草帽和手套", none: "没有" }),
    ...woodKnobs(undefined, ["sage", "cream"]),
    hue("paint", "铁头上的漆", ["#9a9995", "#9a9995", "#7f9f8f", "#c8705f", "#7f9ab0"]),
    hue("cloth", "帽带和手套", ["#d98b76", "#8fb0a6", "#e2b766", "#92a9c0"]),
    hue("bloom", "花", ["#f0a7b4", "#f3cf7a", "#c9a7dc", "#fff1e0"]),
  ],
  pieces: (v) =>
    looks("tool-rack", v, (l, i, detail) => {
      const into = l.solid,
        r = dice(i * 67 + 5),
        kind = str(v, "kind"),
        W = num(v, "wide"),
        long = num(v, "tall"),
        many = num(v, "many"),
        wood = woodOf(v),
        side = i % 2 ? 1 : -1,
        paint = str(v, "paint"),
        cloth = str(v, "cloth"),
        hang = str(v, "hang"),
        /* 换着来的几样，隔一样插一把草叉 */
        put = (k: number, m: T.Matrix4, k2 = 1) => {
          const what = (k * 2 + i) % (TOOLS.length + 1),
            h = long * r.of(0.94, 1.12) * k2;
          if (what === TOOLS.length)
            fork(into, m.clone().multiply(place([0, h, 0], 0, 1, Math.PI)), h, detail);
          else
            tool(into, m, TOOLS[what], h, detail, {
              paint: paint === "#9a9995" ? undefined : paint,
              seed: k + i,
            });
        };
      let n = i * 13;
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
      let peg: [number, number, number] = [0, 0, 0];
      if (kind === "tub") {
        /* 木桶：一圈木条两道箍，家什朝四面撇着 */
        const R = 0.13,
          H = 0.25;
        turn(
          {
            steps: [
              { r: R * 0.86, y: -0.02 },
              { r: R * 0.95, y: H * 0.5, edge: 0 },
              { r: R, y: H, edge: 0.004 },
              { r: R * 0.86, y: H, edge: 0.003, tag: "in" },
              { r: R * 0.8, y: H * 0.7, edge: 0, tag: "in" },
              { r: 0, y: H * 0.7, rib: 0 },
            ],
            sides: detail === 2 ? 8 : 12,
            rib: 0.005,
            groove: 0.007,
            seam: blend(ink(wood.shade), ink("#6b4230"), 0.4),
            wobble: 0.012,
            face: (m, _p, luck, tag) =>
              tag === "in"
                ? blend(ink(wood.shade), ink("#6b4230"), 0.3)
                : blend(
                    blend(ink(wood.base), ink(wood.light), smooth(0, 1, m.y) * 0.5),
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
        for (const y of [0.26, 0.76])
          turn(
            {
              steps: [
                { r: R * (0.87 + 0.12 * y), y: H * y - 0.015 },
                { r: R * (0.88 + 0.12 * y) + 0.008, y: H * y - 0.015 },
                { r: R * (0.88 + 0.12 * y) + 0.008, y: H * y + 0.015 },
                { r: R * (0.87 + 0.12 * y), y: H * y + 0.015 },
              ],
              sides: detail === 2 ? 8 : 12,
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
        for (let k = 0; k < many; k++) {
          const a = (k / many) * 6.2832 + 0.5;
          /* 脚都在桶底当中，头往四面撇开；脸尽量朝前 */
          put(
            k,
            new T.Matrix4()
              .makeTranslation(-Math.cos(a) * R * 0.3, H * 0.4, -Math.sin(a) * R * 0.3)
              .multiply(new T.Matrix4().makeRotationZ(-Math.cos(a) * 0.24))
              .multiply(new T.Matrix4().makeRotationX(Math.sin(a) * 0.2))
              .multiply(new T.Matrix4().makeRotationY(r.of(-0.5, 0.5))),
            0.92,
          );
        }
        peg = [side * R * 0.95, H, R * 0.42];
      } else if (kind === "rack") {
        const H = 0.44;
        for (const s of [1, -1]) {
          bar(0.05, 0.044, [s * W * 0.5, -0.06, 0], [s * W * 0.5, H + 0.07, 0], [0, 0, 1]);
          bar(0.044, 0.04, [s * W * 0.5, 0.03, -0.12], [s * W * 0.5, 0.03, 0.14], [0, 1, 0]);
        }
        /* 上头一前一后两根横木，家什夹在当中；底下一块托板 */
        for (const z of [-0.034, 0.05])
          bar(0.044, 0.026, [-W * 0.5 - 0.03, H, z], [W * 0.5 + 0.03, H, z], [0, 0, 1]);
        bar(0.14, 0.024, [-W * 0.5, 0.05, 0.008], [W * 0.5, 0.05, 0.008], [0, 1, 0]);
        for (let k = 0; k < many; k++)
          put(
            k,
            place(
              [((k + 0.5) / many - 0.5) * (W - 0.09), 0.062, 0.008],
              r.of(-0.25, 0.25),
              1,
              0,
              r.of(-0.05, 0.05),
            ),
          );
        peg = [side * (W * 0.5 + 0.004), H + 0.06, 0.03];
      } else {
        /* 矮栏杆：两根横的、三根竖的，家什斜靠着 */
        const H = 0.46;
        for (const x of [-0.5, 0, 0.5])
          bar(
            0.05,
            0.044,
            [x * W, -0.07, -0.05],
            [x * W + r.of(-0.01, 0.01), H + 0.06 + r.of(0, 0.02), -0.05],
            [0, 0, 1],
          );
        for (const y of [0.2, H - 0.02])
          bar(
            0.05,
            0.024,
            [-W * 0.5 - 0.06, y + r.of(-0.01, 0.01), -0.016],
            [W * 0.5 + 0.06, y + r.of(-0.01, 0.01), -0.016],
            [0, 0, 1],
          );
        for (let k = 0; k < many; k++)
          put(
            k,
            place(
              [((k + 0.5) / many - 0.5) * (W - 0.04), -0.01, 0.13 + r.of(-0.015, 0.02)],
              r.of(-0.25, 0.25),
              1,
              -0.3,
              r.of(-0.09, 0.09),
            ),
          );
        peg = [side * W * 0.5, H + 0.07, -0.015];
      }
      if (hang === "hat" || hang === "both")
        hat(
          into,
          place([peg[0], peg[1] - 0.03, peg[2] + 0.02], 0.3, 1, 0.9, -0.25 * side),
          0.11,
          cloth,
          detail,
        );
      if ((hang === "gloves" || hang === "both") && detail < 2) {
        const [x, y, z] =
          kind === "tub"
            ? [-side * 0.05, 0.2, 0.15]
            : kind === "rack"
              ? [-side * W * 0.3, 0.36, 0.078]
              : [-side * W * 0.26, 0.38, 0.02];
        cord(
          into,
          [
            vec(x - 0.02, y + 0.07, z - 0.006),
            vec(x, y + 0.09, z - 0.004),
            vec(x + 0.03, y + 0.066, z - 0.002),
          ],
          { r: 0.004, detail, rows: 4 },
        );
        glove(into, place([x - 0.026, y, z], 0, 1, 0.06, Math.PI + 0.12), 0.88, cloth, "#f3e4c6", detail, 1);
        glove(
          into,
          place([x + 0.036, y - 0.008, z + 0.02], 0, 1, 0.06, Math.PI - 0.16),
          0.88,
          cloth,
          "#f3e4c6",
          detail,
          -1,
        );
      }
      const extra = str(v, "extra");
      if (extra === "pot")
        potted(
          l,
          vec(-side * (kind === "tub" ? 0.22 : W * 0.5 + 0.09), -0.003, 0.1),
          1.2,
          str(v, "bloom"),
          i * 3 + 1,
          detail,
        );
    }),
  lay(site, v) {
    const r = dice(site.seed * 103 + 3),
      kind = str(v, "kind"),
      W = num(v, "wide"),
      side = (site.seed % LOOKS) % 2 ? 1 : -1,
      feet: Foot[] = [],
      blocks: Block[] = [];
    if (kind === "tub") {
      feet.push({ x: 0, z: 0, rx: 0.115, rz: 0.115, bare: 0.08, dark: 0.5 });
      blocks.push({ t: "post", x: 0, z: 0, r: 0.13, top: 0.5 });
    } else {
      feet.push({
        x: 0,
        z: kind === "rack" ? 0 : 0.03,
        rx: W * 0.52,
        rz: kind === "rack" ? 0.11 : 0.14,
        bare: 0.06,
        dark: 0.4,
      });
      for (const t of [-0.4, 0, 0.4]) blocks.push({ t: "post", x: t * W, z: 0, r: 0.09, top: 0.5 });
    }
    if (str(v, "extra") === "pot")
      feet.push({
        x: -side * (kind === "tub" ? 0.22 : W * 0.5 + 0.09),
        z: 0.1,
        rx: 0.05,
        rz: 0.05,
        bare: 0.06,
        dark: 0.4,
      });
    return stand(site, 0.45, {
      puts: [
        { piece: site.seed % LOOKS, m: place([0, 0, 0], r.of(-0.1, 0.1)), lie: true, tint: r.of(0.97, 1.03) },
      ],
      feet,
      blocks,
    });
  },
};

export default rooted(toolRack);
