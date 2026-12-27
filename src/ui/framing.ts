/** 把整块地、或者正在调的那一件，框进真正看得见的那块画面 */
import * as T from "three";
import { lens, things } from "../app/world";
import { PLOT } from "../engine/plot";
import { markView } from "./views";
import { clear, panel } from "./panel";

const W = PLOT.width / 2 - 0.12,
  D = PLOT.depth / 2 - 0.1,
  /** 地块的四个角，前面两个带上侧面的厚度 */
  GROUND = [
    [-W, 0, -D],
    [W, 0, -D],
    [-W, -0.36, D],
    [W, -0.36, D],
  ].map((p) => new T.Vector3(...p)),
  /** 靠后的房子，屋顶大概有这么高 */
  ROOFS = [
    [-W * 0.75, 1.95, -D * 0.6],
    [W * 0.75, 1.95, -D * 0.6],
  ].map((p) => new T.Vector3(...p));

/** 整块地是不是都露着，而且不是贴着地平着看 */
const wholeSeen = () => lens.sees(GROUND, clear(), -6) && lens.pitch > 0.3;
/** 看整块地。from 是从哪个方向看，不给就尽量照现在的 */
export const showWhole = (from: { yaw?: number; pitch?: number } = {}, jump = false, roofs = true) => {
  const box = clear();
  /* 边上留一点空 */
  for (const k of ["left", "right", "top", "bottom"] as const) box[k] -= panel.lip ? 10 : 16;
  lens.frame(roofs ? [...GROUND, ...ROOFS] : GROUND, box, 4, from, jump);
};
export const cornersOf = (b: T.Box3) =>
  [0, 1, 2, 3, 4, 5, 6, 7].map(
    (i) =>
      new T.Vector3(
        i & 1 ? b.max.x : b.min.x,
        i & 2 ? b.max.y : Math.max(b.min.y, b.max.y - 9),
        i & 4 ? b.max.z : b.min.z,
      ),
  );
/** 脚边那两个圆钮伸到它外面多远，米 */
const DOTS = new T.Vector3(0.22, 0, 0.22);
/** 选中的那件让面板、托盘挡住了：镜头让一让，连脚边的圆钮一起露出来 */
export const reveal = (owners: string[]) => {
  const all = owners.flatMap((o) => {
    const b = things.boxOf(o);
    return b ? cornersOf(b.clone().expandByVector(DOTS)) : [];
  });
  if (all.length && lens.reveal(all, clear())) markView();
};
let back: { from: ReturnType<typeof viewOf>; to: ReturnType<typeof viewOf> } | undefined;
const viewOf = () => lens.view;
/**
 * 把一件东西带到看得见的那块中间。已经整个露着就不动；
 * closer 是要细看它：离得远就凑过去，看完了 letGo 再退回来
 */
export const bring = (owner: string, closer = false) => {
  const b = things.boxOf(owner);
  if (!b) return;
  const box = clear(),
    points = cornersOf(b),
    seen = lens.sees(points, box);
  if (seen && !closer) return;
  /* 四周留一圈空，看得见它站在哪 */
  const [w, h] = [box.left + box.right, box.top + box.bottom].map((v) => v * (closer ? 0.14 : 0.05));
  box.left -= w;
  box.right -= w;
  box.top -= h;
  box.bottom -= h;
  const from = lens.view,
    far = lens.spot.dist;
  lens.frame(points, box, closer && panel.lip ? 3 : Math.min(far, 9));
  if (closer) back = { from, to: lens.view };
};
/** 细看完了，退回原来的地方。中间自己动过镜头就不管 */
export const letGo = () => {
  const b = back;
  back = undefined;
  if (b && String(b.to) === String(lens.view)) lens.look(...b.from);
};
/** 要在地上摆东西了：看不全整块地，就退到看得全。返回动没动 */
export const overlookPlot = (pitch: number) => {
  if (wholeSeen()) return false;
  const { pitch: p, yaw } = lens;
  /* 手机竖着拿，正对着看，地块最窄，也就最大 */
  showWhole({ pitch: Math.max(pitch, p), ...(panel.lip && Math.abs(yaw) < 0.9 && { yaw: yaw * 0.5 }) });
  return true;
};
