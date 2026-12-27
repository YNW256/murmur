import * as T from "three";
import { blend, dice, ink, place, smooth, Solid, type Lump } from "../../engine/kit/clay";
import { TIMBER } from "../../engine/kit/limb";
import { stoneLook, type StoneInk } from "../../engine/kit/stone";
import { num, str, when, type Asset, type Detail } from "../../engine/things/types";
import { log } from "../fences/wood";
import { bouquet } from "../props/greens";
import { turn } from "../props/turn";
import { looks, pole, stand } from "../scenes/common";
import { dome, hew, hull, moved, rockInkOf, rockInks, rockLook, slabBlock, ring } from "./rock";
import { coverKnob, growOn, mossOver } from "./traits";

const KINDS = 4;
/** 一扇磨盘：圆圆的厚石饼，正中一个孔，面上刻着一道道斜槽。躺平做，底在 y=0 */
const wheel = (o: {
  R: number;
  hole: number;
  thick: number;
  cuts: number;
  c: StoneInk;
  seed: number;
  detail: Detail;
}) => {
  const one = new Solid(),
    { R, hole, thick, detail } = o,
    look = stoneLook(o.c, thick * 2.2, 0, o.seed),
    sides = [22, 16, 10][detail],
    lip = Math.min(0.012, thick * 0.16);
  turn(
    {
      steps: [
        { r: hole, y: 0 },
        { r: R - lip, y: 0 },
        { r: R, y: lip },
        { r: R * 1.004, y: thick - lip },
        { r: R - lip * 1.3, y: thick },
        { r: hole * 1.12, y: thick, tag: "in" },
        { r: hole, y: thick - lip * 0.6, tag: "in" },
        { r: hole, y: 0, tag: "in" },
      ],
      sides,
      rib: 0,
      wobble: 0.012,
      face: (n, p, luck, tag) =>
        tag === "in" && Math.abs(n.y) < 0.5
          ? ink(o.c.shade).multiplyScalar(0.7)
          : n.y > 0.9
            ? look.face(n, p, 0.5)
            : look.face(n, p, luck).multiplyScalar(0.96 + luck * 0.07),
      edge: (n, p, luck) => look.edge!(n, p, luck),
      stuff: "stone",
      round: 0.25,
      seed: o.seed,
      detail,
    },
    one,
  );
  if (detail === 2) return one;
  /* 斜槽：从孔边斜着甩到外沿，细细一道暗的，贴着面 */
  const groove = blend(ink(o.c.shade), ink("#5e5560"), 0.35),
    put = (x: number, z: number) =>
      one.put({ p: [x, thick + 0.0022, z], n: [0, 1, 0], ink: groove, skin: [x, z], open: 0.8 }, "mortar", 3);
  for (let k = 0; k < o.cuts; k++) {
    const a = (k / o.cuts) * 6.283,
      row = [0, 0.25, 0.5, 0.75, 1].map((t) => {
        const far = hole * 1.45 + (R * 0.93 - hole * 1.45) * t,
          b = a + 0.62 * t,
          w = (0.004 + 0.0045 * t) * (R / 0.3),
          [c, s] = [Math.cos(b), Math.sin(b)];
        return [put(c * far - s * w, s * far + c * w), put(c * far + s * w, s * far - c * w)];
      });
    for (let q = 0; q < 4; q++) one.quad(row[q][0], row[q + 1][0], row[q + 1][1], row[q][1]);
  }
  return one;
};
const flower = (l: Lump, at: T.Vector3, k: number, bloom: string, seed: number, detail: Detail) =>
  bouquet(
    {
      at,
      size: [0.075 * k, 0.05 * k, 0.075 * k],
      leaf: 0.072 * k,
      count: detail === 2 ? 5 : 9,
      blooms: 4,
      bloom,
      seed,
      detail: detail === 0 ? 1 : detail,
    },
    l,
  );
/** 旧石磨：不用了的磨盘。有斜倚着的，有整副磨还架在石台上的，有躺在草里、孔里长出花来的 */
export const millstone: Asset = {
  id: "millstone",
  name: "旧石磨",
  group: "stone",
  place: "point",
  span: 0.4,
  knobs: [
    {
      t: "sel",
      key: "kind",
      name: "怎么放",
      at: "lean",
      options: [
        ["lean", "斜倚着"],
        ["quern", "整副磨"],
        ["flat", "躺着长花"],
        ["pair", "一躺一倚"],
      ],
      roam: ["lean", "quern", "flat", "pair"],
    },
    {
      t: "num",
      key: "size",
      name: "多大",
      min: 0.5,
      max: 1.8,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.82, 1.2],
    },
    {
      t: "num",
      key: "thick",
      name: "多厚",
      min: 0.04,
      max: 0.2,
      step: 0.005,
      at: 0.095,
      u: "厘米",
      k: 100,
      d: 1,
      roam: [0.075, 0.13],
    },
    {
      t: "num",
      key: "hole",
      name: "洞多宽",
      min: 0.4,
      max: 2,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.8, 1.4],
    },
    { t: "num", key: "cuts", name: "几道槽", min: 0, max: 20, step: 1, at: 11, d: 0, roam: [7, 15] },
    when("kind", ["flat", "pair"], {
      t: "col",
      key: "bloom",
      name: "花",
      at: "#ee8aa0",
      roam: ["#ee8aa0", "#f0b844", "#f3e3cf", "#b27cc8", "#e6695a"],
    }),
    coverKnob(0.5, -0.3),
    ...rockInks(),
  ],
  rock: { mud: 0.6 },
  sown: { many: 1.3, tall: 0.95 },
  staging: { as: ["near", "hero", "far"], mood: ["farm", "village", "ruin", "garden"], wide: 0.45 },
  pieces: (v) =>
    looks(
      "millstone",
      v,
      (l, i, detail) => {
        const r = dice(i * 181 + 37),
          kind = str(v, "kind"),
          R = 0.3 * num(v, "size"),
          thick = num(v, "thick"),
          hole = Math.min(R * 0.4, 0.05 * num(v, "hole")),
          c = rockInkOf(v),
          bloom = str(v, "bloom"),
          disc = (k: number, seed: number) =>
            wheel({ R: R * k, hole, thick, cuts: num(v, "cuts"), c, seed: i * 7 + seed, detail }),
          rock = (at: T.Matrix4, size: [number, number, number], seed: number) => {
            const b = moved(
              hull({
                size,
                profile: dome(2.6, 0.5),
                cuts: detail === 2 ? 10 : 18,
                uneven: 0.5,
                chips: detail === 2 ? 0 : 5,
                seed: i * 29 + seed,
              }),
              at,
            );
            hew(b, rockLook(c, { height: size[1], seed: i + seed }), l.solid);
            return b;
          },
          /** 立着倚过去的那扇：斜 tip 弧度，靠在后面 */
          lean = (x: number, z: number, yaw: number, tip: number, k: number, seed: number) => {
            const m = new T.Matrix4()
              .makeTranslation(x, R * k * Math.cos(tip) - 0.035, z)
              .multiply(new T.Matrix4().makeRotationY(yaw))
              .multiply(new T.Matrix4().makeRotationX(Math.PI / 2 - tip))
              .multiply(new T.Matrix4().makeTranslation(0, -thick / 2, 0))
              .multiply(new T.Matrix4().makeRotationY(r() * 6));
            l.solid.add(disc(k, seed), m);
          };
        if (kind === "lean" || kind === "pair") {
          const back = rock(
            place([r.of(-0.04, 0.04), 0, -R * 0.62], r.of(-0.4, 0.4)),
            [R * 0.72, R * 1.15, R * 0.46],
            3,
          );
          mossOver(l.solid, back, num(v, "cover") * 0.8, R * 1.15, i, detail);
          lean(0, -R * 0.02, r.of(-0.12, 0.12), 0.34, 1, 1);
          if (kind === "lean") growOn(l, "tuft", back, { seed: i, detail, k: 0.8 });
          else {
            const m = place(
              [R * 0.62 * (i % 2 ? -1 : 1), -0.03, R * 0.88],
              0,
              1,
              r.of(-0.05, 0.05),
              r.of(-0.05, 0.05),
            );
            l.solid.add(disc(0.72, 2), m);
            flower(l, new T.Vector3(0, thick - 0.02, 0).applyMatrix4(m), 0.75, bloom, i * 3 + 2, detail);
          }
        } else if (kind === "flat") {
          const m = place([0, -0.02, 0], 0, 1, r.of(-0.06, 0.06), r.of(-0.08, 0.08));
          l.solid.add(disc(1.08, 1), m);
          flower(l, new T.Vector3(0, thick - 0.015, 0).applyMatrix4(m), 1.25, bloom, i * 3 + 2, detail);
          rock(place([-R * 1.2, 0, R * 0.3]), [0.085, 0.09, 0.07], 5);
        } else {
          /* 整副的：三块粗石垫着一只大石盘，上面一扇，边上插一根木把 */
          const up = R * 0.72,
            tray = slabBlock({
              outline: ring(detail === 2 ? 10 : 15, R * 1.36, R * 1.36, 0.03, r),
              height: 0.075,
              slope: 0.04,
              facets: detail === 2 ? 0 : 2,
              facet: 0.02,
              worn: detail === 2 ? 0 : 0.01,
              chips: detail === 2 ? 0 : 2,
              deep: 0.01,
              seed: i + 9,
            });
          for (let k = 0; k < 3; k++) {
            const a = k * 2.094 + i;
            rock(
              place([Math.cos(a) * R * 0.78, 0, Math.sin(a) * R * 0.78], -a),
              [R * 0.44, up + 0.02, R * 0.36],
              11 + k,
            );
          }
          hew(
            moved(tray, new T.Matrix4().makeTranslation(0, up, 0)),
            {
              ...rockLook(c, { height: up * 1.6, seed: i }),
              hideBelow: undefined,
              open: (p) => 0.75 + 0.25 * smooth(up - 0.02, up + 0.05, p.y),
            },
            l.solid,
          );
          const y = up + 0.066,
            low = wheel({
              R: R * 0.93,
              hole,
              thick: thick * 0.75,
              cuts: 0,
              c: { ...c, base: c.shade },
              seed: i + 2,
              detail,
            });
          l.solid.add(low, new T.Matrix4().makeTranslation(0, y, 0));
          l.solid.add(disc(0.92, 3), place([0, y + thick * 0.75 + 0.004, 0], r() * 6, 1, 0.012, 0.01));
          const a = r.of(-0.6, 0.9),
            top = y + thick * 1.75,
            e = new T.Vector3(Math.cos(a) * R * 0.72, top - 0.02, Math.sin(a) * R * 0.72);
          l.solid.add(
            log({ r: 0.019, h: 0.15, sunk: 0, seed: i + 3, detail, colours: TIMBER }),
            new T.Matrix4().makeTranslation(e.x, e.y, e.z),
          );
          pole(
            l.solid,
            new T.Vector3(e.x * 0.1, top + 0.045, e.z * 0.1),
            new T.Vector3(e.x * 1.1, top + 0.05, e.z * 1.1),
            { from: 0.02, colours: TIMBER, seed: i, detail, sides: 6, ends: "both" },
          );
        }
      },
      KINDS,
    ),
  lay(site, v) {
    const r = dice(site.seed * 77 + 3),
      R = 0.3 * num(v, "size"),
      kind = str(v, "kind"),
      quern = kind === "quern";
    return stand(site, 0.4, {
      puts: [{ piece: site.seed % KINDS, m: new T.Matrix4(), tint: r.of(0.97, 1.04), lie: kind === "flat" }],
      feet:
        kind === "flat"
          ? [{ x: 0, z: 0, rx: R * 1.02, rz: R * 1.02, bare: 0.085, trim: 0.6, dark: 0.4 }]
          : quern
            ? [{ x: 0, z: 0, rx: R * 1.12, rz: R * 1.12, bare: 0.1, trim: 0.6, dark: 0.55 }]
            : [
                { x: 0, z: -R * 0.35, rx: R * 0.95, rz: R * 0.66, bare: 0.09, trim: 0.6, dark: 0.5 },
                ...(kind === "pair"
                  ? [
                      {
                        x: R * 0.62 * ((site.seed % KINDS) % 2 ? -1 : 1),
                        z: R * 0.88,
                        rx: R * 0.7,
                        rz: R * 0.7,
                        bare: 0.07,
                        trim: 0.6,
                        dark: 0.4,
                      },
                    ]
                  : []),
              ],
      blocks:
        kind === "flat"
          ? [{ t: "slab", x: 0, z: 0, rx: R, rz: R, yaw: 0, top: num(v, "thick") }]
          : [{ t: "post", x: 0, z: quern ? 0 : -R * 0.3, r: quern ? R * 1.1 : R * 0.6, top: R * 1.5 }],
    });
  },
};

export default millstone;
