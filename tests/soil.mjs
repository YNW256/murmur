/**
 * 花草、灌木脚下露不露土：默认长满草，拉起来才空出一圈，地方照样占着。不开浏览器，几秒跑完。
 */
import { bundle } from "./node.mjs";
const { ASSETS, valuesOf, kitDefaults, underFeet, FRAME } = await bundle(`
export { ASSETS, valuesOf, kitDefaults } from "ROOT/src/assets";
export { underFeet } from "ROOT/src/engine/things/feet";
export { FRAME } from "ROOT/src/engine/plot";`);
const kit = kitDefaults(),
  world = { height: () => 0, inside: () => true };
let bad = 0,
  n = 0;
const check = (name, ok, more = "") => {
  n++;
  if (!ok) bad++;
  if (!ok) console.log("没过  ", name, more);
};
/** 到处都是草的一块地，放上这些脚，一格一格问还长不长 */
const open = {
    material: () => ({ grass: true, signed: 9, distance: 9 }),
    green: () => true,
    broken: () => 0,
    lift: () => 1,
  },
  holes = (feet) => {
    const f = underFeet(open, feet, 1);
    let out = 0;
    for (let i = 0; i < 120; i++)
      for (let j = 0; j < 120; j++) if (!f.green((i / 119) * FRAME.width, (j / 119) * FRAME.height)) out++;
    return out;
  };
for (const a of ASSETS) {
  /* 泥土路的 earth 是哪一种土，不是露多少 */
  const has = a.knobs.some((k) => k.key === "earth" && typeof k.at === "number"),
    leafy = a.group === "plant" || a.group === "shrub";
  if (!has) {
    if (leafy) check(a.name + "：没有“露土”的只有田", /-field$/.test(a.id), a.id);
    continue;
  }
  const points =
      a.place === "point"
        ? [[0, 0]]
        : [
            [-0.6, 0],
            [0, 0.05],
            [0.6, 0],
          ],
    lay = (soil) =>
      a.lay({ points, r: a.span, yaw: 0, seed: 3 }, { ...valuesOf(a, kit), earth: soil }, world),
    [none, some, all] = [0, 0.4, 1].map((s) => holes(lay(s).feet));
  check(a.name + "：默认脚下长满草", valuesOf(a, kit).earth === 0 && none === 0, none);
  check(a.name + "：拉起来，空的那圈越来越大", some > 0 && all > some, `${some} → ${all}`);
  check(
    a.name + "：草长进来，地方照样占着",
    lay(0).feet.length > 0 && lay(0).feet.every((f, i) => f.rx === lay(1).feet[i * 2]?.rx),
  );
}
console.log(`露土：查了 ${n} 条，${bad ? bad + " 条没过" : "都好"}`);
if (bad) process.exitCode = 1;
