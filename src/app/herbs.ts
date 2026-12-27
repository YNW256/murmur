/** 小草：把谁脚边想长什么、脚下的草什么颜色，一起交给草场去长 */
import type { Box } from "../engine/grass/herbs/grid";
import { awayFrom, changedFringes, fringesOf, type HerbInput } from "../engine/grass/herbs/sow";
import type { Sowing } from "../engine/grass/herbs/herbs";
import { hillAt, massAt } from "../engine/meadow/terrain";
import { pigments } from "../engine/ground/pigments";
import { herbBoxes, herbed, type Herbage } from "../engine/paint/herbage";
import type { Doc } from "../engine/params";
import type { Placed } from "../engine/things/things";
import { changedFeet } from "../engine/things/feet";
import type { Foot } from "../engine/things/types";
import { same } from "./doc";
import { allFeet, allThings, coverOf, pastOf, poolsIn } from "./order";
import { herbs, land, stage, things } from "./world";

export const herbInput = (d: Doc, drawn = herbed(d.paint.strokes)): HerbInput => {
  const wet = [poolsIn(d), pastOf(d)].filter((b) => !!b),
    { leaves } = pigments(d.ground, d.colours),
    { hills, far, size } = d.area;
  return {
    set: d.herbs,
    fringes: allThings(d).flatMap((p) => fringesOf(p.laid)),
    feet: allFeet(d),
    field: coverOf(d, leaves),
    leaves,
    drawn,
    /* 草坡上一大片一大片的颜色，小草也跟着 */
    mass:
      size === "meadow"
        ? (x, z) => massAt(x, z, hillAt(x, z, hills, far), hills, leaves.seed) * d.area.mass
        : undefined,
    /* 水面底下、水边上都不长 */
    inside: (x, z) => Math.min(land.inside(x, z), ...wet.map((b) => -0.03 - (b.at(x, z)?.d ?? -9))),
  };
};
const boxOfFoot = (f: Foot): Box => {
  const r = Math.max(f.rx, f.rz) * 1.02 + 0.05;
  return { x0: f.x - r, x1: f.x + r, z0: f.z - r, z1: f.z + r };
};
/** 从 a 到 b，哪几块地上的小草要重新问：一圈换了的、旁边的东西挪了的、刷过的 */
const touched = (a: { d: Doc; input: HerbInput }, b: { d: Doc; input: HerbInput }): Box[] => [
  ...changedFringes(a.input.fringes, b.input.fringes),
  ...changedFeet(a.input.feet, b.input.feet).map(boxOfFoot),
  ...herbBoxes(a.d.paint.strokes, b.d.paint.strokes),
];
/** 新来的东西一样样落地，它脚边的跟在后面长；别处马上就变 */
export const landing = (list: Placed[]): Sowing => {
  const now = performance.now(),
    late = list.flatMap((p) =>
      p.late ? changedFringes([], fringesOf(p.laid)).map((box) => ({ box, late: p.late! })) : [],
    );
  return {
    /* 几千丛每丛都要问一遍，写得省一点 */
    due: (x, z) => {
      let n = 0;
      for (const { box: b, late: t } of late)
        if (t > n && x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1) n = t;
      return now + n + 160;
    },
    until: now + 2600,
  };
};
let last: { d: Doc; input: HerbInput } | undefined;
/** 除了东西和笔画，别的数也变了：颜色、疏密、地势，全都得重新问 */
const deeper = (a: Doc, b: Doc) =>
  (["herbs", "ground", "colours", "land"] as const).some((k) => !same(a[k], b[k])) ||
  !same({ ...a.area, blooms: 0 }, { ...b.area, blooms: 0 }) ||
  !same({ ...a.paint, held: 0, open: 0, strokes: "" }, { ...b.paint, held: 0, open: 0, strokes: "" });
export const growHerbs = (d: Doc, how: Sowing = {}) => {
  const input = herbInput(d),
    was = last;
  last = { d, input };
  if (!herbs.any && !input.fringes.length && !input.drawn) return;
  herbs.dress(d.settings, d.area.sharp, d.plants.shadows);
  const boxes = was && !deeper(was.d, d) ? touched(was, last) : undefined;
  if (boxes && !boxes.length) return;
  herbs.sow(input, { ...how, boxes });
};
/** 正在画的这一笔：只重新问 box 那一块 */
export const brushHerbs = (d: Doc, drawn: Herbage, box: Box, due: (x: number, z: number) => number) => {
  herbs.dress(d.settings, d.area.sharp, d.plants.shadows);
  herbs.sow(herbInput(d, drawn), { boxes: [box], due });
};
/** 一笔画完，已经一丛丛长好了：下次不用重问 */
export const adoptHerbs = (d: Doc) => {
  last = { d, input: herbInput(d) };
};
/** 从镜头往地上的 at 看过去，指着的是谁脚边的小草。刷出来的不算 */
export const herbHolder = (at: { x: number; z: number }): string | undefined => {
  if (!herbs.any) return undefined;
  const eye = stage.camera.position,
    ground = land.height(at.x, at.z);
  /* 叶子是立着的：沿着视线，离地一拃、半拃、贴地各看一眼，先碰到的算 */
  for (const up of [0.11, 0.05, 0]) {
    const k = up / Math.max(0.2, eye.y - ground),
      s = herbs.near(at.x + (eye.x - at.x) * k, at.z + (eye.z - at.z) * k, up ? 0.05 : 0.07);
    if (!s) continue;
    let owner: string | undefined,
      least = 0.45;
    for (const p of things.list)
      for (const f of fringesOf(p.laid)) {
        const d = awayFrom(f, s.x, s.z);
        if (d < least) [least, owner] = [d, p.id];
      }
    if (owner) return owner;
  }
  return undefined;
};
stage.movers.push(() => herbs.tick(performance.now()));
