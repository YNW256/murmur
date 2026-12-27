import * as T from "three";
import { blend, dice, ink, lump } from "../../engine/kit/clay";
import { leaf, OUTLINES, type LeafInk } from "../../engine/kit/leaves";
import type { Piece } from "../../engine/things/types";

/** 小草的绿：根是青绿，尖是嫩黄绿。脚边的小草由草场来长（engine/grass/herbs），这里只管物件自己身上的 */
export const HERB: LeafInk = { deep: "#5b9658", main: "#8dbd5c", light: "#b9d774" };
/** 石头上铺的苔，和苔石同一种 */
export const MOSS: LeafInk = { deep: "#84b05e", main: "#a3c566", light: "#c3da80" };
/** 只给一个主色，深浅照 like 的样子配 */
export const herbInk = (main: string, like = HERB): LeafInk => {
  const m = ink(main),
    shift = (was: string) => {
      const c = ink(was),
        base = ink(like.main);
      return (
        "#" +
        m
          .clone()
          .setRGB(
            ...([c.r / base.r, c.g / base.g, c.b / base.b].map((k, i) =>
              Math.min(1, k * [m.r, m.g, m.b][i]),
            ) as [number, number, number]),
          )
          .getHexString()
      );
    };
  return main === like.main ? like : { deep: shift(like.deep), main, light: shift(like.light) };
};
/** 离了地的一小丛圆叶有几种 */
export const TUFTS = 5;
/** 石柱顶上积了土，冒出来的一小丛圆叶。它不踩在地上，草场管不着，所以还是物件自己的零件 */
export const tufts = (c: LeafInk): Piece[] =>
  Array.from({ length: TUFTS }, (_, k) => ({
    key: `tuft|${k}|${Object.values(c).join()}`,
    make(detail) {
      const l = lump(),
        r = dice((k + 4) * 109 + 17),
        [deep, main, light] = [ink(c.deep), ink(c.main), ink(c.light)],
        /* 一朵贴地的小圆叶，整朵往外倾一点，从旁边看也看得到叶面 */
        rosette = (px: number, pz: number, n: number, long: number, lit: number) => {
          const turn = r() * 6.28,
            tip = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), r.of(0.2, 0.45));
          for (let k = 0; k < n; k++) {
            const a = turn + (k / n) * 6.283 + r.of(-0.22, 0.22),
              up = r.of(0.25, 0.5),
              x = new T.Vector3(
                Math.cos(a) * Math.cos(up),
                Math.sin(up),
                Math.sin(a) * Math.cos(up),
              ).applyQuaternion(tip),
              face = new T.Vector3(
                -Math.cos(a) * Math.sin(up),
                Math.cos(up),
                -Math.sin(a) * Math.sin(up),
              ).applyQuaternion(tip),
              size = long * r.of(0.85, 1.15),
              glow = lit + r.of(-0.12, 0.12),
              body = glow < 0.5 ? blend(deep, main, glow * 2) : blend(main, light, glow * 2 - 1),
              z = new T.Vector3().crossVectors(x, face).normalize(),
              y = new T.Vector3().crossVectors(z, x);
            leaf(
              l.leafy,
              {
                outline: OUTLINES.spoon,
                length: size,
                half: size * 0.43,
                rise: -0.12,
                curl: 0.13,
                sweep: r.of(-0.07, 0.07),
                rows: [5, 4, 3][detail],
                cup: 0.16,
              },
              { root: blend(body, deep, 0.5), tip: blend(body, light, 0.25 + glow * 0.3) },
              new T.Matrix4().makeBasis(x, y, z).setPosition(px, 0.008, pz),
              {
                hub: new T.Vector3(px, 0.05, pz),
                puff: y
                  .clone()
                  .multiplyScalar(0.35)
                  .add(new T.Vector3(0, 1, 0.1))
                  .normalize(),
                own: 0.4,
                sway: 0.25,
                luck: r(),
              },
            );
          }
        };
      /* 一大一小连成一片，边上自然是一圈圆齿 */
      rosette(0, 0.018, 5, 0.072, 0.66);
      if ((k + 4) % 3 !== 1) rosette(0.07 * (k % 2 ? 1 : -1), 0.045, 4, 0.05, 0.82);
      return l;
    },
  }));
