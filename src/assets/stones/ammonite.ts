import * as T from "three";
import { blend, dice, ink, smooth, type Solid } from "../../engine/kit/clay";
import { carve, type Block } from "../../engine/kit/stone";
import { num, str, when, type Asset, type Detail, type Values } from "../../engine/things/types";
import { looks, stand } from "../scenes/common";
import { dome, hew, hull, moved, rockInkOf, rockInks, rockLook, slabBlock, ring, used } from "./rock";
import { cutsOf, coverKnob, growKnob, growOn, mossOver } from "./traits";

const KINDS = 4;
/** 几种壳：象牙白、蜜色、青灰、藕色。各是壳、亮处、缝里 */
const SHELLS: [string, string, string][] = [
  ["#d2bda1", "#f0e0c6", "#94806f"],
  ["#d2bda1", "#f0e0c6", "#94806f"],
  ["#c99a6c", "#ecc795", "#8a6351"],
  ["#a3b0b1", "#d3dcd6", "#727f8c"],
  ["#c8a49c", "#ecd0c3", "#8e6d70"],
];
/** 切掉 n 那一侧，露出一大块平面 */
const slice = (b: Block, n: T.Vector3, d: number): Block => {
  const m = Math.max(...used(b).map((p) => Math.max(Math.abs(p.x), Math.abs(p.y), Math.abs(p.z)))) * 1.1;
  return carve([m, m, m], [...cutsOf(b), { n, d }]);
};
/**
 * 盘起来的螺壳：一根越来越粗的管子绕着正中转几圈，外面一道道棱。
 * 做在 xy 平面上，正中是原点，最外圈半径是 R
 */
const whorl = (
  into: Solid,
  v: Values,
  o: { R: number; turns: number; ribs: number; seed: number; detail: Detail; m: T.Matrix4 },
) => {
  const base = ink(str(v, "shell")),
    pale = ink(str(v, "shellLight")),
    deep = ink(str(v, "shellDeep")),
    grow = 2.15,
    around = [9, 7, 5][o.detail],
    end = o.turns * 6.283,
    per = [2, 1.5, 1][o.detail],
    rows = Math.round((o.ribs * o.turns * 0.72 + 6) * per),
    /* 一圈是上一圈的两倍多一点；管子正好填满两圈之间 */
    far = (a: number) => (o.R * grow ** ((a - end) / 6.283)) / 1.36,
    fat = (a: number) => far(a) * 0.36,
    N3 = new T.Matrix3().getNormalMatrix(o.m),
    ids: number[][] = [];
  for (let i = 0; i <= rows; i++) {
    /* 外圈一步步走得匀：角度按比例往里密 */
    const a = end * (1 - (1 - i / rows) ** 1.25 * 0.94),
      /* 棱：外圈看得清，里圈慢慢淡掉 */
      wave = 0.5 + 0.5 * Math.cos(a * o.ribs),
      bump = 1 + (wave - 0.5) * 0.17 * smooth(0.25, 0.7, i / rows),
      q = far(a),
      w = fat(a) * bump * (i === rows ? 0.94 : 1),
      [c, s] = [Math.cos(-a), Math.sin(-a)];
    ids.push(
      Array.from({ length: around + 1 }, (_, j) => {
        const t = (j / around) * 6.283,
          out = Math.cos(t),
          up = Math.sin(t),
          p = new T.Vector3((q + out * w) * c, (q + out * w) * s, up * w * 1.02).applyMatrix4(o.m),
          n = new T.Vector3(out * c, out * s, up * 1.15).applyMatrix3(N3).normalize(),
          col = blend(
            blend(deep, base, smooth(-0.55, 0.45, Math.abs(up) * 0.8 + out * 0.3)),
            pale,
            wave * 0.45 * Math.abs(up),
          );
        return into.put(
          {
            p: [p.x, p.y, p.z],
            n: [n.x, n.y, n.z],
            ink: col,
            skin: [t * w, a * q],
            open: 0.72 + 0.28 * Math.abs(up),
          },
          "mortar",
          o.seed,
        );
      }),
    );
  }
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < around; j++) into.quad(ids[i][j], ids[i][j + 1], ids[i + 1][j + 1], ids[i + 1][j]);
  /* 壳口：里头是暗的 */
  const a = end,
    q = far(a),
    mouth = new T.Vector3(q * Math.cos(-a), q * Math.sin(-a), 0).applyMatrix4(o.m),
    dir = new T.Vector3(Math.sin(-a), -Math.cos(-a), 0).applyMatrix3(N3).normalize(),
    put = (p: T.Vector3, col: T.Color) =>
      into.put(
        { p: [p.x, p.y, p.z], n: [dir.x, dir.y, dir.z], ink: col, skin: [0, 0], open: 0.8 },
        "mortar",
        3,
      ),
    at = (k: number) => new T.Vector3().fromArray(into.pos, ids[rows][k] * 3),
    rim = Array.from({ length: around }, (_, k) => put(at(k), blend(pale, base, 0.3))),
    inn = Array.from({ length: around }, (_, k) =>
      put(at(k).lerp(mouth, 0.22), deep.clone().multiplyScalar(0.7)),
    ),
    hub = put(mouth, deep.clone().multiplyScalar(0.55));
  for (let k = 0; k < around; k++) {
    const e = (k + 1) % around;
    into.quad(rim[k], rim[e], inn[e], inn[k]);
    into.tri(inn[k], inn[e], hub);
  }
};
/** 最外圈的半径。单独立着的做大一点，不然埋掉一截就没影了 */
const sizeOf = (v: Values) => (str(v, "kind") === "stand" ? 0.34 : 0.27) * num(v, "size");
/** 菊石化石：盘成一圈圈的大螺壳，半截埋在土里，或者嵌在一块石头上 */
export const ammonite: Asset = {
  id: "ammonite",
  name: "菊石化石",
  group: "stone",
  place: "point",
  span: 0.4,
  knobs: [
    {
      t: "sel",
      key: "kind",
      name: "怎么放",
      at: "stand",
      options: [
        ["stand", "半截埋着"],
        ["stone", "嵌在石头上"],
        ["lying", "躺在石板上"],
      ],
      roam: ["stand", "stone", "lying", "stand"],
    },
    {
      t: "num",
      key: "size",
      name: "多大",
      min: 0.4,
      max: 2,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0.75, 1.25],
    },
    { t: "num", key: "turns", name: "几圈", min: 1.5, max: 5, step: 0.25, at: 3, d: 2, roam: [2.25, 3.75] },
    { t: "num", key: "ribs", name: "几道棱", min: 0, max: 24, step: 1, at: 13, d: 0, roam: [8, 18] },
    { t: "num", key: "pals", name: "旁边几个小的", min: 0, max: 3, step: 1, at: 1, d: 0, roam: [-0.4, 2.4] },
    when("kind", ["stone"], coverKnob(0.35, -0.4)),
    growKnob(["none", "tuft", "fern", "bloom"], ["none", "none", "tuft", "fern"]),
    ...(
      [
        ["shell", "壳"],
        ["shellLight", "壳的亮处"],
        ["shellDeep", "壳的缝里"],
      ] as const
    ).map(([key, name], i) => ({
      t: "col" as const,
      key,
      name,
      at: SHELLS[0][i],
      roam: SHELLS.map((s) => s[i]),
      tie: "shell",
      zone: "whole" as const,
    })),
    ...rockInks(),
  ],
  rock: {},
  sown: { many: 1.3, tall: 1 },
  staging: { as: ["hero", "near", "far"], mood: ["coast", "ruin", "valley", "wild"], wide: 0.4 },
  pieces: (v) =>
    looks(
      "ammonite",
      v,
      (l, i, detail) => {
        const r = dice(i * 197 + 29),
          kind = str(v, "kind"),
          R = sizeOf(v),
          c = rockInkOf(v),
          shell = (R: number, m: T.Matrix4, seed: number, d = detail) =>
            whorl(l.solid, v, { R, turns: num(v, "turns"), ribs: num(v, "ribs"), seed, detail: d, m });
        let bed = undefined as ReturnType<typeof hull> | undefined;
        if (kind === "stand") {
          /* 歪一点插在土里，露出大半 */
          const tilt = new T.Matrix4()
            .makeTranslation(0, R * r.of(0.62, 0.74), 0)
            .multiply(new T.Matrix4().makeRotationY(r.of(-0.3, 0.3)))
            .multiply(new T.Matrix4().makeRotationX(r.of(-0.2, -0.06)))
            .multiply(new T.Matrix4().makeRotationZ(r.of(-0.5, 0.9)));
          shell(R, tilt, i);
          /* 脚下挤着两块石头，扶住它 */
          for (const [k, q] of [-1, 1].entries()) {
            const h = R * r.of(0.34, 0.5),
              b = moved(
                hull({
                  size: [R * r.of(0.34, 0.46), h, R * 0.34],
                  profile: dome(2.4, 0.52),
                  cuts: detail === 2 ? 10 : 17,
                  uneven: 0.5,
                  chips: detail === 2 ? 0 : 4,
                  seed: i * 23 + k,
                }),
                new T.Matrix4().makeTranslation(
                  q * R * r.of(0.55, 0.8),
                  0,
                  R * r.of(0.1, 0.3) * (k ? -1 : 1),
                ),
              );
            hew(b, rockLook(c, { height: h, seed: i * 2 + k }), l.solid);
            bed = b;
          }
          if (bed) growOn(l, str(v, "grow"), bed, { seed: i, detail, k: 0.8 });
        } else if (kind === "stone") {
          /* 一块斜面朝前的石头，壳嵌在斜面上，露出一半厚 */
          const h = R * 2.25,
            n = new T.Vector3(0, 0.42, 1).normalize(),
            whole = hull({
              size: [R * 1.34, h, R * 1.05],
              profile: dome(3, 0.5),
              cuts: detail === 2 ? 14 : 26,
              uneven: 0.45,
              chips: detail === 2 ? 0 : 8,
              seed: i * 43 + 7,
            }),
            face = slice(whole, n, R * 0.62);
          hew(face, rockLook(c, { height: h, seed: i, round: 0.2 }), l.solid);
          const at = n
              .clone()
              .multiplyScalar(R * 0.62)
              .add(new T.Vector3(0, h * 0.47 - n.y * R * 0.62, 0)),
            /* 落在斜面上：沿着朝向挪到面上 */
            on = at.addScaledVector(n, (R * 0.62 - at.dot(n)) / 1);
          shell(
            R * 0.9,
            new T.Matrix4()
              .compose(
                on,
                new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), n),
                new T.Vector3(1, 1, 0.75),
              )
              .multiply(new T.Matrix4().makeRotationZ(r() * 6.283)),
            i,
          );
          mossOver(l.solid, face, num(v, "cover") * 0.5, h, i, detail);
          growOn(l, str(v, "grow"), face, { seed: i, detail, off: 0.1 });
        } else {
          const h = 0.085 * num(v, "size") + 0.03,
            slab = slabBlock({
              outline: ring(8, R * 1.42, R * 1.22, 0.16, r),
              height: h,
              slope: 0.22,
              facets: detail === 2 ? 0 : 3,
              worn: detail === 2 ? 0 : 0.008,
              chips: detail === 2 ? 0 : 4,
              deep: 0.06,
              seed: i + 5,
            });
          hew(slab, rockLook(c, { height: h * 1.4, seed: i, round: 0.16 }), l.solid);
          shell(
            R,
            new T.Matrix4()
              .makeTranslation(0, h + R * 0.06, 0)
              .multiply(new T.Matrix4().makeRotationX(-Math.PI / 2 + 0.05))
              .multiply(new T.Matrix4().makeRotationZ(r() * 6.283))
              .multiply(new T.Matrix4().makeScale(1, 1, 0.8)),
            i,
          );
          growOn(l, str(v, "grow"), slab, { seed: i, detail, k: 0.8, off: 1 });
        }
        for (let k = 0; k < num(v, "pals"); k++) {
          const a = 0.5 + k * 2.3 + i,
            q = R * r.of(0.26, 0.36),
            far = R * r.of(1.35, 1.6);
          shell(
            q,
            new T.Matrix4()
              .makeTranslation(Math.cos(a) * far, q * 0.42, Math.abs(Math.sin(a)) * far)
              .multiply(new T.Matrix4().makeRotationY(r.of(-0.8, 0.8)))
              .multiply(new T.Matrix4().makeRotationX(-r.of(0.5, 1.1)))
              .multiply(new T.Matrix4().makeRotationZ(r() * 6)),
            i * 5 + k,
            detail === 0 ? 1 : 2,
          );
        }
      },
      KINDS,
    ),
  lay(site, v) {
    const r = dice(site.seed * 61 + 13),
      R = sizeOf(v),
      kind = str(v, "kind"),
      [a, b] =
        kind === "stand"
          ? [R * 1.05, R * 0.5]
          : kind === "stone"
            ? [R * 1.25, R * 0.95]
            : [R * 1.35, R * 1.15];
    return stand(site, 0.4, {
      puts: [{ piece: site.seed % KINDS, m: new T.Matrix4(), tint: r.of(0.97, 1.04), lie: kind === "lying" }],
      feet: [{ x: 0, z: 0, rx: a, rz: b, bare: 0.1, trim: 0.6, dark: 0.5 }],
      blocks: [{ t: "ball", x: 0, y: R * 0.3, z: 0, r: R }],
    });
  },
};

export default ammonite;
