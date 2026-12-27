import type { Values } from "../things/types";

/** 掉下来的是什么：花瓣、宽叶、细长叶、绒毛、果子 */
export type LitterKind = "petal" | "leaf" | "thin" | "fluff" | "fruit";
export type Litter = {
  kind: LitterKind;
  /** 使劲摇一下掉几片 */ many: number;
  /** 没人碰时也飘：风不大不小时，几秒一片。不写就不飘 */ every?: number;
  /** 多长，米 */ size: number;
  /** 从哪几种颜色里挑 */ inks(v: Values): string[];
  /** 数值里这一项是 0 就没得掉 */ need?: string;
};
/** 一样东西的脾气：好不好晃、晃得多快、停得多快、叶子响不响、掉什么 */
export type Habit = {
  /** 同样撞一下，歪得多厉害 */ give: number;
  /** 一秒晃几个来回（一米四高的树算，越高越慢） */ hz: number;
  /** 阻尼：0.05 晃很久，0.3 一两下就停 */ hush: number;
  /** 叶子抖得多厉害 */ rustle: number;
  /**
   * 有木头杆子的：树、灌木。give、hz、hush 说的是树冠；杆子另算，埋死在土里，越靠下越不动。
   * flex 梢头最多偏多少（正切），hz 自己颤得多快，hush 停得多快，
   * take 树冠歪过去时带动它几成，shape 弯成什么样：2 是一头埋死的硬杆子，1 软一点
   */
  wood?: { flex: number; hz: number; hush: number; take: number; shape: number };
  /**
   * 一根根秆子站着的：花、麦子、芦苇。手和球压过来，照着触摸的场倒，和草是同一片动静（glsl-sway.ts 的 stemmed）。
   * most 四十五厘米高的，使劲一碰歪多少弧度（越高歪得越开）；arc 从根往上几成是弯的：0.15 是硬秆，整根从根上倒，
   * 0.9 是软的，弯成一道弧；head 梢头多重：重的慢半拍，还会点头
   */
  stem?: { most: number; arc: number; head: number };
  /** 软的：球能从里面挤过去，枝叶顺着让开 */ soft?: boolean;
  /** 开着花，蝴蝶会来 */ bloom?: boolean;
  /** 只有长叶子的那几块会动：菜地里的菜晃，垄和架子不晃 */ leaves?: boolean;
  /** 成片的庄稼：几百丛，只照着触摸的场倒，不一丛丛地记 */ crop?: boolean;
  /** 又硬又重：不弯，整块闷闷地一颤就停 */ stiff?: boolean;
  /** 底下是弯的（小木马）：碰一下就前后摇，顺着自己的 x，摇得比别的硬东西开 */ rocks?: boolean;
  /** 摆在水上时浮着，会晃、会沉一下；摆在地上就照 stiff 算 */ boat?: boolean;
  litter?: Litter[];
};
