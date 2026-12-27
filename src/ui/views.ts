/** 从哪看：几个现成的镜头，和走到摆好的小景跟前 */
import { lens, views } from "../app/world";
import { clamp } from "./dom";
import { showWhole } from "./framing";
import { panel, room } from "./panel";
import { follow, isWide, session } from "./session";

/** 现在是哪个镜头；自己动过镜头以后就哪个都不是 */
let viewNow: string | undefined;
export const onView = new Set<(name?: string) => void>();
export const markView = (name?: string) => {
  viewNow = name;
  for (const f of onView) f(name);
};
export const viewOn = () => viewNow;
/** 这会儿用得上的几个，和按钮上怎么叫。边缘只有一小块才有，远望只有一大片才有 */
export const viewsNow = (): [key: string, name: string][] =>
  isWide()
    ? [
        ["近看", "近看"],
        ["平视", "平视"],
        ["远望", "远望"],
        ["整块", "全景"],
        ["俯视", "俯视"],
      ]
    : [
        ["近看", "近看"],
        ["平视", "平视"],
        ["外沿", "边缘"],
        ["整块", "整块"],
        ["俯视", "俯视"],
      ];
/** 一大片很大，几个镜头要退得更远 */
const wideViews = (): typeof views => {
  const R = session.doc.area.far;
  return {
    远望: views.远望,
    整块: [
      [R * 0.2, R * 0.62, R * 0.86],
      [0, 0, -R * 0.06],
    ],
    俯视: [
      [0, 15, 3.4],
      [0, 0, 0.05],
    ],
  };
};
/** 换个镜头。整块和俯视要装得下整片地：地方小就退远一点 */
export const look = (name: string, jump = false) => {
  if (panel.lip && !isWide() && (name === "整块" || name === "俯视")) {
    if (name === "整块") showWhole({ yaw: 0.26, pitch: 0.66 }, jump);
    else showWhole({ yaw: 0, pitch: 1.4 }, jump, false);
    return markView(name);
  }
  const [from, to] = (isWide() && wideViews()[name]) || views[name],
    close = !panel.side && name === "近看",
    /* 手机竖着拿，左右看得见的窄，要退远一点；近看时往左让一让，花才露得全 */
    at = [to[0] - (close ? 0.14 : 0), to[1], to[2] - (close ? 0.1 : 0)],
    slim = panel.side ? 1 : clamp((1.05 * innerHeight) / innerWidth, 1, close ? 2.2 : 1.5),
    r = room(),
    k = ["整块", "俯视"].includes(name)
      ? Math.max(1, (1.22 * innerHeight) / r.w, innerHeight / (r.h + 60))
      : slim * Math.max(1, Math.min(panel.lip ? 1 : 1.7, innerHeight / (r.h + 260)));
  lens.look(
    from.map((v, i) => at[i] + (v - to[i]) * k),
    at,
    jump,
  );
  markView(name);
};

/** 走到摆好的小景那里。换大小时本来会自动换镜头，这一下就不用了 */
let posed = 0;
export const pose = (from: number[], to: number[], jump = false) => {
  posed = performance.now() + 600;
  lens.look(from, to, jump);
  markView();
};

/** 走到自带的小景那里。它们的镜头是照着横的画面摆的，手机竖着拿就得退到装得下 */
export const visit = ([from, to]: [number[], number[]]) => {
  if (panel.side) return pose(from, to);
  const [x, y, z] = from.map((v, i) => v - to[i]),
    k = clamp((1.25 * innerHeight) / innerWidth, 1, 1.8);
  posed = performance.now() + 600;
  markView();
  if (isWide())
    return lens.look(
      [x, y, z].map((v, i) => to[i] + v * k),
      to,
    );
  showWhole({ yaw: Math.atan2(x, z), pitch: Math.asin(y / Math.hypot(x, y, z)) });
};

export const mountViews = () => {
  let wasWide = isWide();
  follow.always.add(() => {
    const wide = isWide();
    if (wide === wasWide) return;
    wasWide = wide;
    markView();
    /* 一小块、一大片来回换，镜头跟着拉近、退远 */
    setTimeout(() => performance.now() > posed && look(wide ? "远望" : "整块"), wide ? 60 : 160);
  });
};
