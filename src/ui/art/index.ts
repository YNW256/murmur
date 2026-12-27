import type { Art } from "./kit";
import * as a from "./grass-colour";
import * as b from "./ground-shrub";
import * as c from "./flower";
import * as d from "./light-wind";
import * as e from "./touch";
import * as g from "./time-land";
import * as h from "./brush";
import * as i from "./life";
import * as j from "./item";
import * as l from "./lamps";
import * as q from "./quality";
import * as w from "./weather";
import { flowArt, knobArt, knobPick, knobSwatch, meetArt, seasonArt } from "./knobs";
import { kindPath } from "../../app/own";
import { assetOf } from "../../assets";
import { frame } from "./kit";
/** 参数 path → 小图 */
export const art: Record<string, Art> = {
  ...a.art,
  ...b.art,
  ...c.art,
  ...d.art,
  ...e.art,
  ...g.art,
  ...h.art,
  ...i.art,
  ...j.art,
  ...l.art,
  ...w.art,
  ...q.art,
  "paint.meet": meetArt,
  "scene.water": flowArt,
  ...seasonArt,
};
/** “path=选项” → 选项图 */
export const options: Record<string, Art> = { ...e.options, ...g.options, ...q.options };
export const swatches = c.swatches;
/** 摆件的数按名字找图，见 knobs.ts */
const knobOf = (at: string) => {
  const path = kindPath(at);
  if (!path.startsWith("kit.")) return undefined;
  const [id, key] = path.slice(4).split(":"),
    a = assetOf(id),
    k = a?.knobs.find((q) => q.key === key);
  return a && k ? { a, k } : undefined;
};
const kitArt = (path: string): Art | undefined => {
  const q = knobOf(path);
  return q && knobArt(q.a.id, q.k.name);
};
export const picture = (path: string, t: number, v: number) => {
  const p = art[kindPath(path)] ?? kitArt(path);
  return p ? frame(p[0], p[1](Math.min(1, Math.max(0, t)), v)) : "";
};
export const option = (path: string, v: string) => {
  if (path === "paint.base") return h.bases[v];
  const q = knobOf(path);
  const p = options[kindPath(path) + "=" + v] ?? (q && knobPick(q.a.id, q.k.name, v));
  return p ? frame(p[0], p[1](0, 0)) : "";
};
export const swatch = (path: string, c: string) => {
  const k = knobOf(path)?.k;
  return `<svg viewBox="0 0 64 64" aria-hidden="true">${k ? knobSwatch(k.name, c) : (swatches[path]?.(c) ?? `<circle cx="32" cy="32" r="22" fill="${c}"/>`)}</svg>`;
};
