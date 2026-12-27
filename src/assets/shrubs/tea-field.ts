import * as T from "three";
import { dice, smooth } from "../../engine/kit/clay";
import { OUTLINES } from "../../engine/kit/leaves";
import { num } from "../../engine/things/types";
import { Crown, star, type LeafForm } from "../trees/parts/crown";
import { slider } from "../trees/parts/stand";
import { SHAPES } from "./blade";
import { blossom } from "./blossom";
import { GREENS, inkKnobs, inkOf } from "./common";
import { spread } from "./fields";

const LEAF: LeafForm = {
  outline: OUTLINES.oval,
  half: 0.34,
  rise: -0.16,
  curl: 0.12,
  cup: 0.16,
  ragged: 0.04,
  fade: 0.4,
  grain: 3,
  round: true,
};
/** 近处的叶子：胖一点、弯一点，叶尖自己翘出来 */
const NEAR: LeafForm = {
  ...LEAF,
  outline: (t) => SHAPES.round(t) * (1 - 0.18 * smooth(0.55, 0.95, t)),
  half: 0.43,
  rise: 0.1,
  curl: 0.14,
  cup: 0.3,
  fade: 0.62,
};
/** 茶田：一垄垄剪得圆圆的茶树，顺着笔弯过去，垄顶冒着一层嫩黄的新芽 */
export const teaField = spread({
  id: "tea-field",
  name: "茶田",
  mood: ["east", "valley", "farm"],
  each: 1,
  rowed: true,
  level: true,
  /* 半人高的灌木，推得动，但比庄稼硬得多 */
  habit: {
    give: 1.6,
    hz: 2.2,
    hush: 0.16,
    rustle: 0.8,
    soft: true,
    crop: true,
    stem: { most: 0.2, arc: 0.6, head: 0 },
  },
  plain: 93,
  styles: [{ name: "开了茶花", values: { blooms: 0.6, sprout: 0.2 }, wild: 7 }],
  rows: { pitch: 0.42, hop: 0.31, fat: 0.8 },
  knobs: [
    slider("high", "多高", 0.18, 0.7, 0.34, { step: 0.02, u: "米", roam: [0.22, 0.5] }),
    slider("wide", "一垄多宽", 0.6, 1.3, 1, { u: "倍", roam: [0.86, 1.1] }),
    slider("round", "上面多圆", 0, 1, 0.6, { roam: [0, 1] }),
    slider("leaf", "叶子多大", 0.7, 1.5, 1, { u: "倍", roam: [0.92, 1.2] }),
    slider("sprout", "顶上冒的嫩芽", 0, 1, 0.6, { roam: [0.2, 1] }),
    slider("blooms", "开多少花", 0, 1, 0, {}),
    ...inkKnobs({ deep: "#2f7356", main: "#5b9c58", light: "#b9d873" }, [
      GREENS.dark,
      GREENS.cool,
      { deep: "#3d7f54", main: "#74ad56", light: "#d3e47c" },
    ]),
  ],
  hump(l, v, i, detail, end) {
    const r = dice(i * 281 + 127),
      ink = inkOf(v),
      H = num(v, "high"),
      far = detail === 2,
      /* 近处的叶尖翘在外面，身子就收窄一点，垄和垄之间的缝才还在 */
      W = 0.155 * num(v, "wide") * (far ? 1 : 0.9),
      /* 两头伸进隔壁那一截里，接起来才是一条 */ half = 0.198,
      power = 2 + 3.2 * (1 - num(v, "round")),
      c = new Crown(l.leafy, detail === 2 ? 2 : 1, ink, 0.3),
      /** 圆头：走到 x 处收成几成，到头正好合拢。中间那一截处处一样粗 */
      girth = (x: number) => (end && x > 0 ? Math.sqrt(Math.max(0, 1 - x * x)) : 1),
      /** 近处的壳子有起伏：一截鼓一两个包，看得出是一丛丛茶树挨着剪平的。两头和隔壁接着，不动 */
      swell = (a: number, x: number) =>
        far ? 1 : 1 + (1 - x * x) * (0.07 * Math.sin(a * 5 + i * 1.7) + 0.05 * Math.cos(a * 3 - i * 2.3)),
      /** 截面上走到 a（0 在正顶，±1 贴地）、沿长走到 x（-1 到 1）：离中线多远、多高、朝哪 */
      skin = (a: number, x: number) => {
        const b = (a * Math.PI) / 2,
          [s, k] = [Math.sin(b), Math.cos(b)],
          f = (Math.abs(s) ** power + Math.abs(k) ** power) ** (-1 / power),
          g = girth(x) * swell(a, x);
        return {
          z: s * f * W * g,
          y: H * (0.16 + 0.84 * Math.min(1, k * f) * (0.3 + 0.7 * g)),
          out: new T.Vector3(end && x > 0 ? (x * x) / half : 0, k / H, s / W).normalize(),
        };
      };
    /* 底子：一截圆角的拱，两头敞着，藏在叶子和隔壁里头 */
    const at = end ? (far ? [-1, 0.2, 0.9, 1] : [-1, 0, 0.5, 0.8, 0.95, 1]) : far ? [-1, 1] : [-1, 0, 1],
      cols = at.length - 1,
      ring = far ? 4 : 8,
      ids = at.map((x) =>
        Array.from({ length: ring + 1 }, (_, j) => {
          const a = (j / ring) * 2 - 1,
            s = skin(a, x),
            y = Math.abs(a) > 0.99 ? -0.01 : s.y * 0.93;
          return l.leafy.put(
            {
              p: [x * half, y, s.z * 0.92],
              n: [s.out.x * 0.8, Math.max(0.35, s.out.y), s.out.z * 0.8],
              ink: c.colour((far ? 0.1 : 0.17) + 0.34 * (1 - Math.abs(a))),
            },
            [0, H * 0.4, 0],
            0.3,
            0,
            0,
          );
        }),
      );
    for (let x = 0; x < cols; x++)
      for (let j = 0; j < ring; j++) {
        l.leafy.tri(ids[x][j], ids[x][j + 1], ids[x + 1][j]);
        l.leafy.tri(ids[x][j + 1], ids[x + 1][j + 1], ids[x + 1][j]);
      }
    const leaf = [0.104, 0.13, 0.143][detail] * num(v, "leaf"),
      n = Math.round([72, 43, 12][detail] / num(v, "leaf") ** 1.3);
    if (far)
      for (let k = 0; k < n; k++) {
        /* 两个方向各走各的步子，铺得匀，又看不出一行一行 */
        const a = (((k * 0.75487 + 0.3) % 1) * 2 - 1) * 0.93,
          x = ((k * 0.56984 + 0.1) % 1) * 2 - 1,
          s = skin(a, x),
          side = Math.sign(a) || 1,
          /* 叶尖顺着面往下搭，左右各歪一点 */
          down = new T.Vector3(
            r.of(-0.9, 0.9) * (1 - s.out.x) + 1.4 * s.out.x * s.out.y,
            -Math.abs(s.out.z) - s.out.x - 0.12,
            side * s.out.y,
          ).normalize(),
          lift = r.of(0.16, 0.5);
        down.addScaledVector(s.out, -down.dot(s.out)).normalize();
        c.add({
          form: LEAF,
          at: new T.Vector3(x * half, s.y, s.z).addScaledVector(down, -leaf * 0.3),
          along: down
            .clone()
            .multiplyScalar(Math.cos(lift))
            .addScaledVector(s.out, Math.sin(lift))
            .normalize(),
          face: s.out.clone(),
          length: leaf * r.of(0.85, 1.15),
          lit: 0.3 + 0.4 * (1 - Math.abs(a)) + r.of(-0.1, 0.1),
          puff: s.out
            .clone()
            .setY(s.out.y + 0.4)
            .normalize(),
          hub: new T.Vector3(x * half, s.y, s.z),
          sway: 0.35,
        });
      }
    else {
      /*
       * 从垄脚往上一层压一层，上一层的叶尖盖住下一层的叶根。每片都掀起来、转开一点：
       * 贴平了就像墙上糊的纸，翘出去了，边上才是毛茸茸的
       */
      const path = Array.from({ length: 33 }, (_, k) => skin(((k / 32) * 2 - 1) * 0.94, 0)),
        long = [0];
      for (let k = 1; k <= 32; k++)
        long.push(long[k - 1] + Math.hypot(path[k].z - path[k - 1].z, path[k].y - path[k - 1].y));
      const rows = 2 * Math.round(long[32] / leaf / 1.04),
        at = (want: number) => {
          let k = 1;
          while (k < 32 && long[k] < want) k++;
          return (((k - 1 + (want - long[k - 1]) / (long[k] - long[k - 1])) / 32) * 2 - 1) * 0.94;
        };
      const all = Math.round(n * (end ? 1.3 : 1));
      for (let k = 0; k < all; k++) {
        const j = k % rows,
          lane = Math.floor(k / rows),
          lanes = Math.ceil((all - j) / rows),
          a = at((long[32] * (j + 0.5 + r.of(-0.25, 0.25))) / rows),
          u = ((lane + ((j * 0.618) % 1) * 0.95 + r.of(-0.1, 0.18)) / lanes) * 2 - 1,
          /* 圆头那边顺着弧走，叶子才裹得住头 */
          x = end && u > 0 ? Math.sin(Math.min(0.94, u) * 1.5708) : u;
        const s = skin(a, x),
          side = Math.sign(a) || 1,
          top = 1 - Math.min(1, Math.abs(a) * 1.9),
          down = new T.Vector3(
            r.of(-0.55, 0.55) * (1 + 2.2 * top) + 1.2 * s.out.x * s.out.y,
            -Math.abs(s.out.z) - s.out.x - 0.06,
            side * s.out.y,
          );
        down.addScaledVector(s.out, -down.dot(s.out)).normalize();
        /* 垄沿上那一排搭下来，盖住拐角 */
        const lift = r.of(0.3, 0.72) + 0.25 * top - 0.4 * Math.exp(-(((Math.abs(a) - 0.42) / 0.13) ** 2)),
          along = down
            .clone()
            .multiplyScalar(Math.cos(lift))
            .addScaledVector(s.out, Math.sin(lift))
            .normalize(),
          /* 最底下一排再往下坐一点，盖到土上 */
          root = new T.Vector3(
            x * half,
            s.y - H * 0.11 * smooth(0.6, 0.94, Math.abs(a)),
            s.z,
          ).addScaledVector(s.out, -leaf * 0.16);
        c.add({
          form: NEAR,
          at: root.addScaledVector(down, -leaf * 0.35),
          along,
          face: s.out.clone().applyAxisAngle(along, r.of(-0.62, 0.62)),
          length: leaf * r.of(0.84, 1.16),
          lit: 0.36 + 0.34 * (1 - Math.abs(a)) + r.of(-0.17, 0.17),
          puff: s.out
            .clone()
            .setY(s.out.y + 0.4)
            .normalize(),
          hub: new T.Vector3(x * half, s.y, s.z),
          sway: 0.35,
        });
      }
    }
    /* 垄顶的新芽：两叶一心，嫩黄的，立着 */
    const shoots = Math.round([9, 5, 2][detail] * num(v, "sprout") * (far ? 1 : r.of(0.85, 1.2)));
    for (let k = 0; k < shoots; k++) {
      const a = r.of(-0.5, 0.5),
        x = r.of(-0.95, end ? 0.7 : 0.95),
        s = skin(a, x),
        at = new T.Vector3(x * half, s.y, s.z);
      star(
        c,
        {
          at,
          dir: s.out
            .clone()
            .setY(s.out.y + 1.2)
            .normalize(),
          size: far ? leaf * 0.8 : 0.057 * num(v, "leaf") * [1, 1.35, 1][detail],
          lit: 1,
          puff: new T.Vector3(0, 1, 0),
        },
        { form: LEAF, leaves: 3, seed: i * 90 + k, up: [0.7, 1.2], sway: 0.5 },
      );
    }
    c.bake();
    /* 茶花：深秋开，小小的白瓣，一大团黄蕊，藏在叶子边上 */
    const blooms = Math.round(num(v, "blooms") * [5, 5, 2][detail]);
    for (let k = 0; k < blooms; k++) {
      const r = dice(i * 281 + k * 19 + 600),
        a = r.of(-0.72, 0.72),
        x = r.of(-0.9, end ? 0.6 : 0.9),
        s = skin(a, x),
        root = new T.Vector3(x * half, s.y, s.z);
      blossom(l.leafy, {
        at: root.clone().addScaledVector(s.out, 0.022),
        dir: s.out
          .clone()
          .setY(s.out.y + 0.3)
          .normalize(),
        root,
        hub: root,
        size: 0.04 * (far ? 1.4 : 1) * r.of(0.85, 1.15),
        petals: 5,
        ink: { petal: "#efe6c8", tip: "#fffaf0", eye: "#f0bd4c", calyx: ink.main },
        detail: detail ? 2 : 1,
        sway: 0.4,
        seed: i * 13 + k,
      });
    }
  },
});

export default teaField;
