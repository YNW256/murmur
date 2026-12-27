/** 正在种的这一排灌木：按下种一丛，拖着走，隔一段种一丛；松手记成一步撤销 */
import { land, now, stage } from "./world";
import { apart, gapOf, isShrub, plant, spotOf, spotsIn, type Bush, type Spot } from "./bushes";
import { catchUp, refoot } from "./brush";
import { copy, type Doc } from "./doc";
import { fresh } from "./build";
import { allThings } from "./order";
import { roomy } from "./wild";
import { encode } from "../engine/paint/strokes";
import type { Foot } from "../engine/things/types";

type Row = {
  bush: Bush;
  /** 笔多粗，米；流量，0 到 1 */ r: number;
  flow: number;
  from: Doc;
  shown: Doc;
  last: [x: number, z: number];
  spots: Spot[];
  /** 房子、石头、水这些占着的地方 */ solid: Foot[];
};
let live: Row | undefined;
export const isPlanting = () => !!live;
/** 拖着走时，隔这么远问一次能不能种，米 */
const STEP = 0.04;

const put = (l: Row, x: number, z: number) => {
  const spot = { x, z, gap: gapOf(l.r, l.flow, l.bush) };
  if (land.inside(x, z) < 0 || !apart(l.spots, spot) || !roomy(l.solid, x, z, l.r)) return;
  const list = l.shown.paint.strokes ? l.shown.paint.strokes.split(";") : [],
    [made] = fresh([plant(l.bush, list.length, x, z, l.r)], list),
    next = { ...l.shown, paint: { ...l.shown.paint, strokes: [...list, encode([made])].join(";") } };
  l.spots.push(spot);
  refoot(l.shown, next, "follow");
  l.shown = next;
};
export const beginRow = (bush: Bush, r: number, flow: number, x: number, z: number) => {
  const from = copy(now.want),
    there = allThings(from),
    [mine, others] = [there.filter((p) => isShrub(p.asset)), there.filter((p) => !isShrub(p.asset))];
  live = {
    bush,
    r,
    flow,
    from,
    shown: from,
    last: [x, z],
    /* 自己长在那儿的几丛也算 */
    spots: [
      ...spotsIn(from.paint.strokes),
      ...mine.flatMap(({ wild, asset }) => (wild ? [spotOf(asset!, wild.x, wild.z, wild.r)] : [])),
    ],
    solid: others.flatMap((p) => p.laid.feet),
  };
  put(live, x, z);
};
export const rowTo = (x: number, z: number) => {
  const l = live;
  if (!l) return;
  const [x0, z0] = l.last,
    n = Math.max(1, Math.ceil(Math.hypot(x - x0, z - z0) / STEP));
  for (let i = 1; i <= n; i++) put(l, x0 + ((x - x0) * i) / n, z0 + ((z - z0) * i) / n);
  l.last = [x, z];
  stage.requestRender();
};
/** 松手。返回新的一串笔画，一丛都没种下就是空的 */
export const endRow = () => {
  const l = live;
  live = undefined;
  catchUp();
  return l && l.shown !== l.from ? l.shown.paint.strokes : undefined;
};
/** 不要了，种下的缩回去 */
export const cancelRow = () => {
  const l = live;
  live = undefined;
  if (l && l.shown !== l.from) refoot(l.shown, l.from);
};
