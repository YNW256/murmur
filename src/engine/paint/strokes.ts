/**
 * 笔画。只记用什么画的、多粗、从哪到哪，长出来的样子由参数决定。
 * 存成一行字，跟别的数值放在一起，所以撤销、相册、复制都不用另外处理：
 *   g30 -120,45 3,1 2,-4;s18 0,0 …
 * 第一个字母是工具，后面是半径（厘米），第一对数是起点（厘米），其余是每一步走了多少。
 * 半径后面还可以带三个百分数：g30/50/40/80 是硬度五成、流量四成、最多刷到八成（到顶就省掉不写）。
 * 只有半径的是边缘齐整、一笔画满。
 * @round-tree~45~7~30 是一棵树：名字、朝向（度）、第几个样子、笔的半径。
 * 单独调过的，后面再跟一串：@cottage~0~7~90~wide=1.6,roof=#8aa2b0。没写到的照同类的来。
 */
export type Tool =
  /* 连成一片的：哪里有草，草多高，颜色多深 */
  | "grass"
  | "soil"
  | "tall"
  | "short"
  | "light"
  | "deep"
  /* 一棵一棵的 */
  | "mixed"
  | "white"
  | "pink"
  | "yellow"
  | "foliage"
  /* 小草：混着、宽叶、圆叶、带小花的，见 herbage.ts */
  | "herb"
  | "broad"
  | "round"
  | "bloom"
  /* 抹掉加上去的花、高矮和深浅，草留着 */
  | "eraser"
  /** 摆上去的东西：石头、树、路……是哪一样记在 thing 里 */
  | "thing";
const LETTER: Record<Tool, string> = {
  grass: "g",
  soil: "s",
  tall: "t",
  short: "c",
  light: "l",
  deep: "d",
  mixed: "m",
  white: "w",
  pink: "p",
  yellow: "y",
  foliage: "f",
  herb: "h",
  broad: "v",
  round: "o",
  bloom: "n",
  eraser: "e",
  thing: "@",
};
const TOOL = Object.fromEntries(Object.entries(LETTER).map(([t, l]) => [l, t])) as Record<string, Tool>;

/** 都是 0 到 1。hard 从多靠边开始变稀，flow 刷一遍加几成，cap 最多加到几成 */
export type Soft = { hard: number; flow: number; cap: number };
export type Own = Record<string, number | string | boolean>;
export type Stroke = {
  tool: Tool;
  /** 半径，米 */ r: number;
  /** 早先的“疏密”，0 到 1 */ a: number;
  /** 软硬和流量。没有就是边缘齐整、一笔画满 */ soft?: Soft;
  /** 摆的是哪一样、朝哪（弧度）、第几个样子 */ thing?: {
    id: string;
    yaw: number;
    seed: number;
    /** 只这一件不一样的数 */ own?: Own;
  };
  /** 一个个点，米 */ points: [x: number, z: number][];
};
/** 点都落在一厘米的格子上，存下来再读回去，和画的时候一模一样 */
export const snap = (v: number) => Math.round(v * 100) / 100;

/**
 * 第几个样子。复制出来的和原来那件长得一样，但要有自己的编号：种子加上一万的整数倍，摆的时候再去掉
 */
export const COPY = 10000;
export const lookOf = (seed: number) => seed % COPY;

export const encode = (strokes: Stroke[]) =>
  strokes
    .map(({ tool, r, a, soft, thing, points }) => {
      let px = 0,
        pz = 0;
      return (
        LETTER[tool] +
        (thing ? `${thing.id}~${Math.round((thing.yaw * 180) / Math.PI)}~${thing.seed}~` : "") +
        Math.round(r * 100) +
        (thing?.own && Object.keys(thing.own).length
          ? "~" +
            Object.entries(thing.own)
              .map(([k, v]) => k + "=" + encodeURIComponent(v))
              .join(",")
          : "") +
        (a < 1 ? ":" + Math.round(a * 100) : "") +
        (soft
          ? [soft.hard, soft.flow, ...(soft.cap < 1 ? [soft.cap] : [])]
              .map((v) => "/" + Math.round(v * 100))
              .join("")
          : "") +
        points
          .map(([x, z]) => {
            const X = Math.round(x * 100),
              Z = Math.round(z * 100),
              s = ` ${X - px},${Z - pz}`;
            px = X;
            pz = Z;
            return s;
          })
          .join("")
      );
    })
    .join(";");
const ownOf = (text: string): Own =>
  Object.fromEntries(
    text.split(",").map((q) => {
      const at = q.indexOf("="),
        v = decodeURIComponent(q.slice(at + 1));
      return [
        q.slice(0, at),
        v === "true" || v === "false" ? v === "true" : v !== "" && Number.isFinite(+v) ? +v : v,
      ];
    }),
  );
export const decode = (text: string): Stroke[] =>
  text
    ? text.split(";").flatMap((s): Stroke[] => {
        const [head, ...steps] = s.split(" "),
          tool = TOOL[head[0]],
          [id, turn, seed, width, extra] = head[0] === "@" ? head.slice(1).split("~") : [],
          thing = id
            ? { id, yaw: (+turn * Math.PI) / 180, seed: +seed, ...(extra ? { own: ownOf(extra) } : {}) }
            : undefined,
          [size, ...more] = (width ?? head.slice(1)).split("/"),
          [wide, strong = "100"] = size.split(":"),
          [hard, flow, cap = 1] = more.map((v) => +v / 100),
          soft = more.length ? { hard, flow, cap } : undefined,
          fine = !soft || (hard >= 0 && hard <= 1 && flow > 0 && flow <= 1 && cap > 0 && cap <= 1),
          r = +wide / 100,
          a = +strong / 100;
        let x = 0,
          z = 0;
        const points = steps.map((p): [number, number] => {
          const [dx, dz] = p.split(",").map(Number);
          return [(x += dx) / 100, (z += dz) / 100];
        });
        /* 手抄错的、别处来的，读不懂就跳过 */
        return tool &&
          fine &&
          r > 0 &&
          r < 20 &&
          a > 0 &&
          a <= 1 &&
          points.length &&
          points.every((q) => q.every(Number.isFinite))
          ? [{ tool, r, a, soft, thing, points }]
          : [];
      })
    : [];

/** 一点到从 a 到 b 这一段有多远 */
export const toSegment = (x: number, z: number, a: [number, number], b: [number, number]) => {
  const dx = b[0] - a[0],
    dz = b[1] - a[1],
    l = dx * dx + dz * dz,
    t = l ? Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / l)) : 0;
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
};
