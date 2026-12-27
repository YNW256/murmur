/**
 * 从零写一件参数化摆件：一条石脚木面的长凳。
 *
 * 一件东西就是一个对象：knobs 是能调的数，pieces 按这些数造零件，lay 说零件摆在哪、脚下的草怎么让。
 * 登记（enroll）以后就能摆；每个数的滑块是照着 knobs 自己生成的，一行界面都不用写。
 */
import { place, lump } from "../../src/engine/kit/clay";
import { plank } from "../../src/engine/kit/limb";
import { stone } from "../../src/engine/kit/stone";
import { enroll, kitOf } from "../../src/engine/things/catalog";
import { placeAll } from "../../src/engine/things/placing";
import { num, type Asset, type Values } from "../../src/engine/things/types";
import { params, patch } from "../patch";

const bench: Asset = {
  id: "bench",
  name: "长凳",
  group: "yard",
  place: "point",
  span: 0.5,
  knobs: [
    { t: "num", key: "long", name: "多长", min: 0.5, max: 2, step: 0.02, at: 1.1, u: "米" },
    { t: "num", key: "high", name: "多高", min: 0.16, max: 0.5, step: 0.01, at: 0.28, u: "米" },
    { t: "num", key: "boards", name: "几块板", min: 1, max: 4, step: 1, at: 2 },
  ],
  /* 两种零件：一块石脚、一块木板。同一种零件场上有多少个，都只存一份网格 */
  pieces: (v) => {
    const [long, high, boards] = ["long", "high", "boards"].map((k) => num(v, k)),
      wide = 0.36 / boards;
    return [
      {
        key: `脚${high}`,
        make: () => {
          const l = lump();
          stone(
            { size: [0.09, high, 0.15], cuts: 9, uneven: 0.4, seed: 3, flatTop: 0.35 },
            undefined,
            l.solid,
          );
          return l;
        },
      },
      {
        key: `板${long}${boards}`,
        make: (detail) => {
          const l = lump();
          plank({ size: [long, 0.05, wide * 0.92], seed: 5, plain: detail === 2 }, l.solid);
          return l;
        },
      },
    ];
  },
  lay: ({ points: [[x, z]], yaw }, v) => {
    const [long, high, boards] = ["long", "high", "boards"].map((k) => num(v, k)),
      [c, s] = [Math.cos(yaw), Math.sin(yaw)],
      /* 凳子自己的左右、前后，换成地上的位置 */
      at = (a: number, b: number, y: number) => place([x + a * c + b * s, y, z - a * s + b * c], yaw),
      feet = [-1, 1].map((side) => side * (long / 2 - 0.16));
    return {
      puts: [
        ...feet.map((a) => ({ piece: 0, m: at(a, 0, 0) })),
        ...Array.from({ length: boards }, (_, i) => ({
          piece: 1,
          m: at(0, (i - (boards - 1) / 2) * (0.36 / boards), high + 0.02),
        })),
      ],
      /* 脚下不长草，跟前的草矮一点；球撞上来会停 */
      feet: [{ x, z, rx: long / 2, rz: 0.22, yaw, clear: 0.12, trim: 0.55, dark: 0.35 }],
      blocks: [{ t: "slab", x, z, rx: long / 2, rz: 0.18, yaw, top: high + 0.045 }],
    };
  },
};
enroll([bench]);

const { lens, sow, world } = patch(
  document.querySelector<HTMLCanvasElement>("#view")!,
  params((d) => (d.day.time = 16.4)),
);
lens.look([1.5, 1.2, 2.9], [0, 0.12, 0], true);

/** 现在调成的数 */
const now: Values = {};
const show = () =>
  sow(
    placeAll(
      [
        {
          tool: "thing",
          r: bench.span,
          a: 1,
          thing: { id: "bench", yaw: 0.35, seed: 0 },
          points: [[0, 0.1]],
        },
      ],
      kitOf(now),
      world,
      "",
    ),
  );
show();

const panel = document.createElement("form");
panel.style.cssText =
  "position:fixed;left:20px;bottom:20px;display:grid;gap:10px;padding:16px 18px;border-radius:18px;background:#fffdf4e6;font:15px/1.2 system-ui;color:#4c6a5d;accent-color:#8fbf6a";
for (const k of bench.knobs) {
  if (k.t !== "num") continue;
  const line = document.createElement("label"),
    slider = Object.assign(document.createElement("input"), {
      type: "range",
      min: k.min,
      max: k.max,
      step: k.step,
    });
  line.style.cssText = "display:grid;grid-template-columns:4em 160px;align-items:center";
  slider.value = String(k.at);
  slider.oninput = () => {
    now[`bench:${k.key}`] = +slider.value;
    show();
  };
  line.append(k.name, slider);
  panel.append(line);
}
document.body.append(panel);
