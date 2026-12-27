import * as T from "three";
import { dice, type Solid } from "../../engine/kit/clay";
import { plank, type WoodInk } from "../../engine/kit/limb";
import type { Detail } from "../../engine/things/types";
import { bow, log } from "./wood";

/**
 * 鸟居的架子：两根略往里靠的圆柱，上头一道翘角的笠木，底下一道贯穿两柱的横木。
 * 小神龛前立一座小的，单独摆的那座（new 出来的 torii-gate）也是它
 */
export const torii = (
  into: Solid,
  m: T.Matrix4,
  o: {
    /** 两柱中线隔多远的一半、总高、柱子半径 */ half: number;
    high: number;
    fat: number;
    colours: WoodInk;
    /** 笠木另用一种颜色 */ cap?: WoodInk;
    /** 两头翘多少，米 */ flick?: number;
    seed: number;
    detail: Detail;
  },
) => {
  const { half, high, fat, detail } = o,
    r = dice(o.seed),
    cap = o.cap ?? o.colours,
    lean = 0.035,
    top = high - fat * 1.7,
    flick = o.flick ?? high * 0.035,
    put = (s: Solid, q: T.Matrix4) => into.add(s, m.clone().multiply(q));
  for (const s of [-1, 1])
    put(
      log({ r: fat, h: top, seed: o.seed + s + 2, detail, colours: o.colours, sunk: 0.08, taper: 0.06 }),
      new T.Matrix4()
        .makeTranslation(s * half, 0, 0)
        .multiply(new T.Matrix4().makeRotationZ(s * lean))
        .multiply(new T.Matrix4().makeRotationY(r() * 6)),
    );
  /* 笠木：一道往上弯的厚梁，底下贴一道窄的 */
  const reach = half + fat * 4.6,
    n = [12, 8, 4][detail],
    curve = (y: number, long: number) =>
      Array.from({ length: n + 1 }, (_, k) => {
        const t = (k / n) * 2 - 1;
        return new T.Vector3(t * long, y + flick * Math.abs(t) ** 2.6, 0).applyMatrix4(m);
      }),
    flat = new T.Vector3(0, 0, 1).transformDirection(m);
  bow(
    {
      path: curve(top + fat * 1.02, reach),
      wide: fat * 1.35,
      thick: fat * 2.5,
      flat,
      bevel: detail === 2 ? 0.0001 : fat * 0.2,
      seed: o.seed + 5,
      colours: cap,
    },
    into,
  );
  bow(
    {
      path: curve(top + fat * 0.02, reach * 0.93),
      wide: fat * 0.95,
      thick: fat * 1.75,
      flat,
      bevel: detail === 2 ? 0.0001 : fat * 0.15,
      seed: o.seed + 6,
      colours: o.colours,
    },
    into,
  );
  /* 贯：穿过两根柱子，两头各露一截；正中一块小额束 */
  const y = high * 0.72;
  put(
    plank({
      size: [(half - y * lean) * 2 + fat * 4.6, fat * 1.35, fat * 0.95],
      bevel: fat * 0.18,
      wonky: 0.04,
      seed: o.seed + 7,
      colours: o.colours,
      plain: detail === 2,
    }),
    new T.Matrix4().makeTranslation(0, y, 0),
  );
  put(
    plank({
      size: [top - y - fat * 0.6, fat * 1.2, fat * 0.8],
      bevel: fat * 0.15,
      wonky: 0.03,
      seed: o.seed + 8,
      colours: o.colours,
      plain: detail === 2,
    }),
    new T.Matrix4()
      .makeTranslation(0, (top + y) / 2 + fat * 0.1, 0)
      .multiply(new T.Matrix4().makeRotationZ(Math.PI / 2)),
  );
};
