import type { Asset } from "../engine/things/types";
import { withFeel } from "./feel";
import { fringed } from "./fringe";
import { sortKnobs } from "./houses/zones";
import { STYLES } from "./houses/styles";
import { rocky } from "./rocky";
import { rooted } from "./rooted";
import { sized } from "./scale";

/** 房子的旋钮多，按部位排好，再配上几套现成的样式 */
const housed = (a: Asset): Asset => {
  if (a.group !== "build" && !STYLES[a.id]) return a;
  const b = sortKnobs(a);
  b.styles ??= STYLES[a.id];
  return b;
};
/** 每样写自己的那一份以后，都要再添上共用的几样：石面和木纹、脚边的小草、露土、碰到会晃、大小总表 */
export const dressed = (list: Asset[]) => list.map((a) => sized(withFeel(rooted(fringed(rocky(housed(a)))))));
