import type { Asset, Fringe, HerbLook, Knob, Laid, Site, Sown, Values } from "../engine/things/types";

/** 小草平常的颜色。旋钮停在这个颜色上，就跟着全局的走 */
export const HERB = "#86bb58";
const LOOKS: [HerbLook, string][] = [
  ["mix", "混着"],
  ["broad", "宽叶"],
  ["round", "圆叶"],
  ["bloom", "带小花"],
  ["none", "不长"],
];
/** 每样东西的脚边都是同样这四个数 */
const knobs = (o: Sown): Knob[] => [
  {
    t: "num",
    key: "herbs",
    name: "小草密度",
    min: 0,
    max: 3,
    step: 0.05,
    at: o.many ?? 1,
    u: "倍",
    d: 2,
    zone: "base",
  },
  { t: "sel", key: "herbLook", name: "小草种类", at: o.look ?? "mix", options: LOOKS, zone: "base" },
  {
    t: "num",
    key: "herbTall",
    name: "小草高度",
    min: 0.4,
    max: 2,
    step: 0.05,
    at: o.tall ?? 1,
    u: "倍",
    d: 2,
    zone: "base",
  },
  { t: "col", key: "herb", name: "小草颜色", at: HERB, zone: "base" },
];
/** 东西放大了，小草也跟着大一点，但不会长成芭蕉 */
export const clampSize = (s: number) => Math.min(1.8, Math.max(0.6, s));
/** 矮的东西脚边也长得矮：立着的叶子不能盖过它半腰。有多高照球会撞到的地方看 */
const lowness = ({ blocks = [] }: Laid) => {
  const high = Math.max(0, ...blocks.map((b) => (b.t === "ball" ? b.y + b.r : b.top)));
  return high ? Math.min(1, 0.6 + 0.4 * Math.max(0, (high - 0.06) / 0.28)) : 1;
};
/** 照着旋钮，说清楚脚边想长什么。s 是东西放大到几倍 */
const wish = (o: Sown, site: Site, v: Values, laid: Laid, s: number, low: number): Fringe[] => {
  const look = v.herbLook as HerbLook,
    many = v.herbs as number,
    k = clampSize(s);
  /* 边上不长了，缝里的归缝里那个数管 */
  if (look === "none" || (many <= 0 && !laid.skirt?.spots?.length)) return [];
  return [
    {
      many,
      tall: (v.herbTall as number) * k ** 0.7 * low,
      wide: (o.wide ?? 0.15) * k ** 0.6,
      look,
      ...(v.herb === HERB ? {} : { ink: v.herb as string }),
      around: o.around?.(site, v, laid),
      ...(o.boxy ? { boxy: true } : {}),
      ...laid.skirt,
    },
  ];
};
const bare = ({ herbs, herbLook, herbTall, herb, ...v }: Values): Values => v;
/** 写了 sown 的东西：多出脚边那四个数，摆好以后告诉草场想长什么。长在哪由草场定，见 engine/grass/herbs */
export const fringed = (a: Asset): Asset => {
  const { sown } = a;
  if (!sown) return a;
  /* 物件自己用不着这四个数，就当它们不存在：调小草时，零件一块都不用重做 */
  const mine = (v: Values) => (sown.inner ? v : bare(v));
  return {
    ...a,
    knobs: [...a.knobs, ...knobs(sown)],
    pieces: (v) => a.pieces(mine(v)),
    lay(site, v, world) {
      const laid = a.lay(site, mine(v), world);
      return {
        ...laid,
        fringe: wish(sown, site, v, laid, site.r / a.span, a.place === "point" ? lowness(laid) : 1),
      };
    },
  };
};
