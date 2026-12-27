/** 每样会动的东西都有的那几个数：晃动幅度、回弹时长、软硬 */
import { C, L, O, ball, leaf, mix } from "./kit";
import { art as life } from "./life";
import { art as touch } from "./touch";
import { K } from "./parts";
import { air, type Rule } from "./stage";
import { ribbon } from "./trees";

export const feels: Rule[] = [
  [/^晃动幅度$/, life["life.shake"]],
  [/^回弹时长$/, touch["touch.wobble"]],
  /* 一根横枝，梢上压着一个球：软的一压就弯下去，硬的纹丝不动 */
  [
    /^软硬$/,
    air((t) => {
      const drop = L(26, 0, t),
        at = (s: number): [number, number] => [L(4, L(51, 59, t), s), 35 - 3 * s + drop * s ** 2.2],
        [x, y] = at(0.84),
        leafAt = (s: number, up: boolean, l: number) => {
          const [a, b] = at(s),
            [a1, b1] = at(s + 0.02),
            q = (Math.atan2(b1 - b, a1 - a) * 180) / Math.PI;
          return leaf(
            a,
            b,
            l,
            l * 0.36,
            q + (up ? -52 : 52),
            up ? C.grass : C.grassD,
            up ? C.grassD : C.grassX,
            false,
          );
        };
      return (
        leafAt(0.62, false, 13) +
        leafAt(0.34, false, 12) +
        ribbon(at, (s) => 3.6 - 1.8 * s, K.wood) +
        ribbon(
          (s) => [at(s)[0], at(s)[1] + 1.4 - 0.6 * s],
          (s) => 1.4 - 0.7 * s,
          K.woodD,
          0.7,
        ) +
        leafAt(0.24, true, 13) +
        leafAt(0.5, true, 14) +
        leaf(at(1)[0], at(1)[1], 9, 3.2, L(70, -8, t), C.grass, C.grassD, false) +
        ball(x - 2, y - 12.8, 11.5) +
        O(-3, 32, 10, mix(K.wood, K.woodD, 0.2), 60) +
        O(-6, 32, 10, K.wood, 60)
      );
    }),
  ],
];
