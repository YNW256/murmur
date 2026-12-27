import { rooted } from "./rooted";
import * as T from "three";
import { blend, dice, ink, lump, place, smooth, Solid } from "../../engine/kit/clay";
import { OUTLINES, rosette } from "../../engine/kit/leaves";
import { BARK, limb } from "../../engine/kit/limb";
import { stone } from "../../engine/kit/stone";
import { pole } from "../scenes/common";
import { num, str, when, type Asset } from "../../engine/things/types";
import { toadstools } from "./extras";
import { bouquet } from "./greens";
import { moss, rings, woodKnobs, woodLook, woodOf } from "./parts";
import { round } from "./round";
import { onTurned, turn } from "./turn";

/** 立着做好，再放倒：y 变成 x */
const DOWN = new T.Matrix4().makeBasis(
  new T.Vector3(0, 0, 1),
  new T.Vector3(1, 0, 0),
  new T.Vector3(0, 1, 0),
);

const LOOKS = 4;
/** 空心圆木：横躺着，两头看得进去，背上一片苔 */
export const log: Asset = {
  id: "log",
  name: "空心圆木",
  group: "prop",
  place: "point",
  turn: 42,
  span: 0.45,
  deal: 15,
  staging: { as: ["near", "far"], mood: ["wild", "valley", "camp", "village"], wide: 0.45, most: 2 },
  knobs: [
    {
      t: "num",
      key: "long",
      name: "多长",
      min: 0.35,
      max: 1.6,
      step: 0.05,
      at: 0.78,
      u: "米",
      d: 2,
      roam: [0.55, 1.1],
    },
    {
      t: "num",
      key: "fat",
      name: "多粗",
      min: 0.1,
      max: 0.34,
      step: 0.01,
      at: 0.19,
      u: "米",
      d: 2,
      roam: [0.14, 0.25],
    },
    {
      t: "num",
      key: "wall",
      name: "木头多厚",
      min: 0.1,
      max: 0.5,
      step: 0.01,
      at: 0.22,
      d: 2,
      roam: [0.16, 0.36],
    },
    { t: "num", key: "sides", name: "几个面", min: 7, max: 16, step: 1, at: 11, d: 0, roam: [9, 13] },
    {
      t: "sel",
      key: "ends",
      name: "两头",
      at: "saw",
      options: [
        ["saw", "锯齐的"],
        ["torn", "断开的"],
      ],
      roam: ["saw", "saw", "torn"],
    },
    {
      t: "sel",
      key: "mate",
      name: "旁边",
      at: "none",
      options: [
        ["none", "单独一根"],
        ["branch", "伸着一根粗枝"],
        ["second", "搭着一根细的"],
        ["stones", "靠着几块石头"],
      ],
      roam: ["none", "branch", "second", "stones"],
    },
    {
      t: "num",
      key: "moss",
      name: "苔藓",
      min: 0,
      max: 1.6,
      step: 0.05,
      at: 1,
      u: "倍",
      d: 2,
      roam: [0, 1.5],
    },
    { t: "num", key: "leaves", name: "长出几簇叶子", min: 0, max: 4, step: 1, at: 2, d: 0, roam: [0, 3] },
    {
      t: "sel",
      key: "extra",
      name: "上面有",
      at: "none",
      options: [
        ["none", "什么都没有"],
        ["mushroom", "小蘑菇"],
        ["flowers", "洞口开着花"],
        ["shelf", "一层层的木耳"],
      ],
      roam: ["none", "mushroom", "mushroom", "flowers", "shelf"],
    },
    when("extra", ["mushroom", "shelf"], {
      t: "col",
      key: "cap",
      name: "蘑菇",
      at: "#d9735c",
      roam: ["#d9735c", "#e8b45c", "#cf8f86"],
    }),
    when("extra", ["flowers"], {
      t: "col",
      key: "bloom",
      name: "花",
      at: "#f0a7b4",
      roam: ["#f0a7b4", "#f3cf7a", "#c9a7dc", "#fff1e0"],
    }),
    { t: "col", key: "green", name: "苔", at: "#a9c86c", roam: ["#a9c86c", "#a9c86c", "#93bb72", "#c0c866"] },
    {
      t: "col",
      key: "pale",
      name: "锯开的面",
      at: "#ffd2ac",
      roam: ["#ffd2ac", "#ffd2ac", "#f0c08e", "#ead6ba"],
    },
    ...woodKnobs(BARK),
  ],
  pieces: (v) =>
    Array.from({ length: LOOKS }, (_, i) => ({
      key: `log|${i}|${JSON.stringify(v)}`,
      make(detail) {
        const l = lump(),
          up = new Solid(),
          r = dice(i * 67 + 21),
          plain = detail === 2,
          half = (num(v, "long") * r.of(0.94, 1.06)) / 2,
          R = num(v, "fat"),
          hole = R * (1 - num(v, "wall")),
          sides = plain ? 8 : num(v, "sides"),
          wood = woodOf(v),
          look = woodLook(wood, 0.004, i + 1, new T.Quaternion().setFromRotationMatrix(DOWN)),
          shade = ink(wood.shade),
          pale = ink(str(v, "pale")),
          dark = blend(shade, ink("#54404a"), 0.45),
          taper = r.of(0.02, 0.07),
          /* 两头锯得不齐：每一瓣长短差一点 */
          rough = str(v, "ends") === "torn" ? 3.2 : 1,
          jag = Array.from({ length: sides }, () => r.of(-0.012, 0.012) * rough),
          corners = turn(
            {
              steps: [
                { r: R * (1 + taper), y: -half, edge: 0.006 },
                { r: R * (1.01 + taper * 0.5), y: -half * 0.35, edge: 0 },
                { r: R, y: half * 0.3, edge: 0 },
                { r: R * (1 - taper * 0.4), y: half, edge: 0.007, tag: "cut" },
                { r: hole, y: half, edge: 0.005, tag: "in" },
                { r: hole * 0.97, y: 0, edge: 0, tag: "in" },
                { r: hole * 1.03, y: -half, edge: 0.005, tag: "cut" },
                { r: R * (1 + taper), y: -half, edge: 0 },
              ],
              sides,
              rib: 0.005,
              wobble: 0.035,
              bend: (p, k, j) => {
                if (k === 0 || k === 6 || k === 7) p.y = -half + jag[j];
                else if (k === 3 || k === 4) p.y = half + jag[(j * 3 + 1) % sides];
              },
              face: (n, p, luck, tag) =>
                tag === "cut"
                  ? pale.clone().multiplyScalar(0.95 + luck * 0.1)
                  : tag === "in"
                    ? blend(dark, shade, smooth(half * 0.1, half, Math.abs(p.y)) * 0.7)
                    : look.face(n, p, luck).multiplyScalar(0.88 + luck * 0.2),
              ribInk: (_j, c, tag) => (tag === "in" ? shade : c),
              edge: (n, p, luck, tag) =>
                tag === "in"
                  ? blend(pale, shade, 0.2)
                  : blend(look.edge(n, p, luck), ink(wood.base), tag === "cut" ? 0.05 : 0.4),
              open: (p, tag) =>
                tag === "in" ? 0.42 + 0.5 * smooth(half * 0.2, half * 1.05, Math.abs(p.y)) : 1,
              stuff: "wood",
              stave: true,
              round: 0.3,
              seed: i * 9 + 4,
              detail,
            },
            up,
          );
        /* 断掉的一截小枝 */
        const way = i % 2 ? -1 : 1,
          stubAt = way * r.of(0.3, 0.6) * half,
          stubTo = (r() < 0.5 ? -1 : 1) * r.of(0.3, 0.75),
          stub = R * 0.27,
          rim = turn(
            {
              steps: [
                { r: stub * 1.5, y: R * 0.8 },
                { r: stub * 1.05, y: R * 1.12, edge: 0 },
                { r: stub, y: R * 1.42, edge: 0.004 },
                { r: stub * 0.86, y: R * 1.42 },
              ],
              sides: plain ? 5 : 7,
              rib: 0.004,
              wobble: 0.05,
              face: (n, p, luck) => look.face(n, p, luck).multiplyScalar(0.98),
              edge: (n, p, luck) => blend(look.edge(n, p, luck), ink(wood.base), 0.3),
              stuff: "wood",
              stave: true,
              seed: i + 60,
              detail,
            },
            l.solid,
          ).at(-1)!;
        rings(
          rim.toReversed(),
          new T.Vector3(0, 1, 0),
          { pale: str(v, "pale"), line: "#d5a479", count: plain ? 0 : 1, seed: i },
          l.solid,
        );
        const tilt = new T.Matrix4()
            .makeTranslation(-stubAt, R * 0.9, 0)
            .multiply(new T.Matrix4().makeRotationX(stubTo)),
          whole = new Solid().add(up, new T.Matrix4().makeTranslation(0, R * 0.9, 0).multiply(DOWN));
        whole.add(l.solid, tilt);
        l.solid = whole;
        /* 苔：盖在背上，往两边垂下来 */
        const on = onTurned(corners.slice(0, 4)),
          size = num(v, "moss"),
          lay = new T.Matrix4().makeTranslation(0, R * 0.9, 0).multiply(DOWN),
          turned = new T.Matrix3().setFromMatrix4(DOWN),
          patch = (x: number, side: number, long: number, wide: number, n: number) =>
            moss(
              {
                on: (a, b) => {
                  /* 立着的时候朝 +x 的那一侧，放倒以后朝上 */
                  const q = on(x + a, side + b / R);
                  return { p: q.p.applyMatrix4(lay), n: q.n.applyMatrix3(turned) };
                },
                size: [long, wide],
                thick: 0.0095,
                seed: i * 11 + n,
                light: "#" + blend(ink(str(v, "green")), ink("#cfe292"), 0.55).getHexString(),
                deep: "#" + blend(ink(str(v, "green")), ink("#6fa253"), 0.62).getHexString(),
                around: plain ? 14 : detail ? 28 : 56,
              },
              l.solid,
            );
        if (size > 0.05) {
          const top = UPSIDE + r.of(-0.15, 0.15),
            x = way * half * r.of(0.05, 0.32);
          patch(x, top, Math.min(half * 0.6, 0.24 * size), Math.min(R * 1.12, 0.2 * size), 1);
          if (!plain) {
            patch(x - way * half * r.of(0.85, 1), top + r.of(0.3, 0.6), 0.09 * size, 0.075 * size, 2);
            /* 大片旁边零星两三点 */
            for (let k = 0; k < 3; k++)
              patch(
                x + way * half * r.of(-0.75, 0.55),
                top + (k % 2 ? 1 : -1) * r.of(0.95, 1.25),
                r.of(0.022, 0.045) * size,
                r.of(0.02, 0.035) * size,
                3 + k,
              );
          }
        }
        for (let k = 0; k < num(v, "leaves"); k++) {
          const q = on(half * (k % 2 ? r.of(-0.55, -0.2) : r.of(0.1, 0.6)), UPSIDE + r.of(-0.5, 0.5)),
            at = q.p.applyMatrix4(lay),
            n = q.n.applyMatrix3(turned);
          rosette(
            l.leafy,
            {
              at,
              dir: n.add(new T.Vector3(0, 0.6, 0)).normalize(),
              lit: 0.75,
              size: R * r.of(0.4, 0.6),
              seed: i * 5 + k,
            },
            {
              shape: {
                outline: OUTLINES.spoon,
                length: 1,
                half: 0.3,
                rise: 0.1,
                curl: 0.12,
                sweep: 0,
                rows: plain ? 2 : 6,
              },
              leaves: 5,
              open: 0.45,
              ink: { deep: "#4f9152", main: "#86b850", light: "#b5d56a" },
              puff: new T.Vector3(0, 1, 0),
              sway: 0.3,
            },
          );
        }
        const mate = str(v, "mate");
        if (mate === "branch") {
          /* 一根粗枝斜着伸上去，再分个小杈，梢头还活着 */
          const x = way * half * 0.5,
            foot = new T.Vector3(x, R * 1.5, 0),
            tip = new T.Vector3(x + way * half * 0.42, R * 1.8 + 0.36, 0.05),
            mid = foot
              .clone()
              .lerp(tip, 0.52)
              .add(new T.Vector3(-way * 0.03, 0.02, 0)),
            twig = mid.clone().add(new T.Vector3(-way * 0.13, 0.15, 0.05));
          limb(
            {
              path: [foot, mid, tip],
              radius: (t) => R * 0.34 * (1 - 0.62 * t),
              around: plain ? 5 : 8,
              rows: plain ? 3 : 8,
              colours: wood,
              cap: true,
              seed: i,
            },
            l.solid,
          );
          limb(
            {
              path: [mid, mid.clone().lerp(twig, 0.5), twig],
              radius: (t) => R * 0.15 * (1 - 0.5 * t),
              around: plain ? 4 : 6,
              rows: plain ? 1 : 4,
              colours: wood,
              cap: true,
              seed: i + 1,
            },
            l.solid,
          );
          for (const [at, size] of [
            [tip, 0.1],
            [twig, 0.085],
          ] as [T.Vector3, number][])
            rosette(
              l.leafy,
              {
                at,
                dir: new T.Vector3(way * 0.3, 1, 0.2).normalize(),
                lit: 0.8,
                size,
                seed: i * 3 + Math.round(size * 100),
              },
              {
                shape: {
                  outline: OUTLINES.spoon,
                  length: 1,
                  half: 0.32,
                  rise: 0,
                  curl: 0.12,
                  sweep: 0,
                  rows: plain ? 2 : 5,
                },
                leaves: 6,
                open: 0.7,
                ink: { deep: "#4f9152", main: "#86b850", light: "#b5d56a" },
                puff: new T.Vector3(0, 1, 0),
                sway: 0.5,
              },
            );
        } else if (mate === "second") {
          /* 细的一根斜斜地搭在前头，锯面朝着人 */
          const q = R * 0.46;
          pole(
            l.solid,
            new T.Vector3(way * half * 0.72, q * 0.9, R + 0.3),
            new T.Vector3(-way * half * 0.12, R * 1.86, -R * 0.2),
            {
              from: q,
              to: q * 0.8,
              colours: wood,
              pale: str(v, "pale"),
              ends: "both",
              seed: i + 3,
              detail,
              sides: 9,
            },
          );
        } else if (mate === "stones")
          for (let k = 0; k < (plain ? 2 : 4); k++) {
            const big = [0.12, 0.085, 0.065, 0.055][k],
              one = new Solid();
            stone(
              { size: [big, big * 1.3, big * 0.9], cuts: 12, uneven: 0.6, seed: i * 9 + k + 2, sunk: 0.24 },
              undefined,
              one,
            );
            l.solid.add(
              one,
              place(
                [-way * half * [0.62, 0.3, 0.92, 0.1][k], -0.01, R * 0.95 + big * [0.6, 0.9, 0.2, 0.8][k]],
                k * 2 + i,
              ),
            );
          }
        const extra = str(v, "extra"),
          back = (x: number, side: number) => {
            const q = on(x, UPSIDE + side);
            return { p: q.p.applyMatrix4(lay), n: q.n.applyMatrix3(turned) };
          };
        if (extra === "mushroom")
          for (const [x, side, tall, count] of [
            [-way * half * 0.45, 0.55, 0.13, 3],
            [way * half * 0.62, -0.2, 0.1, 2],
          ]) {
            const { p, n } = back(x, side),
              q = new T.Quaternion().setFromUnitVectors(
                new T.Vector3(0, 1, 0),
                n.lerp(new T.Vector3(0, 1, 0), 0.6).normalize(),
              );
            toadstools(l.solid, new T.Matrix4().compose(p, q, new T.Vector3(1, 1, 1)), {
              tall: tall * (0.7 + R * 1.6),
              colour: str(v, "cap"),
              count,
              seed: i * 3 + count,
              detail,
              spots: true,
            });
          }
        else if (extra === "shelf")
          /* 木耳：半圆的小搁板，一层层贴在侧面 */
          for (let k = 0; k < (plain ? 3 : 6); k++) {
            const { p, n } = back(-way * half * (0.1 + 0.13 * k), -0.85 - 0.28 * Math.sin(k * 2.3)),
              size = 0.076 - 0.008 * Math.abs(k - 2),
              one = new Solid();
            round(
              {
                line: (t) =>
                  t < 0.3
                    ? [size * (t / 0.3), -size * 0.12 * (1 - t / 0.3)]
                    : [
                        size * Math.max(0, 1 - ((t - 0.3) / 0.7) ** 2.4),
                        size * 0.34 * ((t - 0.3) / 0.7) ** 0.7,
                      ],
                around: [12, 8, 6][detail],
                rows: [6, 4, 3][detail],
                ink: (m, q) =>
                  blend(
                    blend(
                      ink(str(v, "cap")),
                      ink("#ffe9c6"),
                      m.y < 0 ? 0.75 : smooth(size * 0.55, size, Math.hypot(q.x, q.z)) * 0.7,
                    ),
                    ink("#8a5a4e"),
                    m.y < 0 ? 0.1 : 0,
                  ),
                seed: k + 2,
              },
              one,
            );
            l.solid.add(
              one,
              new T.Matrix4()
                .makeTranslation(p.x - n.x * 0.012, p.y - n.y * 0.012, p.z - n.z * 0.012)
                .multiply(new T.Matrix4().makeRotationX(0.18)),
            );
          }
        else if (extra === "flowers")
          bouquet(
            {
              at: new T.Vector3(half * 1.02, R * 0.42, 0),
              size: [R * 0.62, R * 0.74, R * 0.92],
              leaf: 0.085 + R * 0.12,
              count: plain ? 8 : 13,
              blooms: plain ? 4 : 6,
              bloom: str(v, "bloom"),
              seed: i * 5 + 1,
              detail,
            },
            l,
          );
        return l;
      },
    })),
  lay(site, v) {
    const r = dice(site.seed * 43 + 3),
      [x, z] = site.points[0],
      s = site.r / 0.45,
      R = num(v, "fat") * s,
      half = (num(v, "long") / 2) * s,
      c = Math.cos(site.yaw),
      n = Math.sin(site.yaw);
    return {
      puts: [
        {
          piece: site.seed % LOOKS,
          m: place([x, -0.01 * s, z], site.yaw, s, 0, r.of(-0.03, 0.03)),
          lie: true,
          tint: r.of(0.94, 1.06),
        },
      ],
      feet: [{ x, z, rx: half * 0.98, rz: R * 0.82, yaw: site.yaw, lush: 0.12, bare: 0.05 * s, dark: 0.5 }],
      blocks: [-0.75, -0.25, 0.25, 0.75].map((t) => ({
        t: "ball" as const,
        x: x + c * half * t,
        y: R * 0.85,
        z: z - n * half * t,
        r: R * 1.02,
      })),
    };
  },
};
/** 放倒以后朝上的那个角度 */
const UPSIDE = Math.PI / 2;

export default rooted(log, { box: (v) => [num(v, "long") / 2, num(v, "fat") + 0.035] });
