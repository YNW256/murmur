import { headPath, turnPath } from "./kit";
/** 直接拖的小圆钮上的图：转、放大、调高、接着画。24 格，圆头粗线，箭头的头和别处同一个比例 */
const icon = (line: string, heads = "", w = 2.9) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${line}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>${heads && `<path d="${heads}" fill="currentColor"/>`}</svg>`;
/** 两头都有箭头的，线粗一点，头才够大 */
const BOTH = 3.3;
export const gripArt = {
  turn: icon(...turnPath(12, 13.4, 7.6, 0, 270, 2.9)),
  size: icon(
    "M8.500 15.500L15.500 8.500",
    headPath(20.4, 3.6, -45, BOTH) + headPath(3.6, 20.4, 135, BOTH),
    BOTH,
  ),
  high: icon("M12 8V16", headPath(12, 1.4, -90, BOTH) + headPath(12, 22.6, 90, BOTH), BOTH),
  more: icon("M12 5V19M5 12H19"),
};
