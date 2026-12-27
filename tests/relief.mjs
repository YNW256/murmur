/**
 * 立体感：圆的东西（树枝、圆木、绳子、手写的圆筒）要认得出是圆的，方木和石头不能被当成圆的；
 * 圆木绕一圈的深浅不能太大，不然又成了塑料管。不开浏览器，直接造网格来看
 */
import { bundle } from "./node.mjs";
const { T, Solid, ink, limb, plank, stone, turn, FLATTER } = await bundle(`
export * as T from "three";
export { Solid, ink } from "ROOT/src/engine/kit/clay";
export { limb, plank } from "ROOT/src/engine/kit/limb";
export { stone } from "ROOT/src/engine/kit/stone";
export { turn } from "ROOT/src/assets/props/turn";
export { FLATTER } from "ROOT/src/engine/material/things";
`);
const bad = [],
  check = (name, ok, more = "") => {
    console.log(ok ? "  过  " : "没过  ", name, more);
    if (!ok) bad.push(name);
  },
  v = (x, y, z) => new T.Vector3(x, y, z),
  /** 每个点有多圆：0 到 1。浅边不算 */
  round = (s) => {
    const a = s.geometry().attributes.aLook.array;
    return Array.from({ length: a.length / 3 }, (_, i) => a[i * 3 + 2])
      .filter((z) => z <= 0)
      .map((z) => Math.abs(z));
  },
  most = (l) => l.reduce((a, b) => Math.max(a, b), 0),
  least = (l) => l.reduce((a, b) => Math.min(a, b), 1);

const bough = limb({
  path: [v(-0.5, 0.2, 0), v(0, 0.22, 0), v(0.5, 0.2, 0)],
  radius: () => 0.05,
  around: 10,
});
check("树枝整根都是圆的", least(round(bough)) === 1);
{
  const lum = [];
  for (let i = 0; i < bough.ink.length; i += 3)
    lum.push(0.2126 * bough.ink[i] + 0.7152 * bough.ink[i + 1] + 0.0722 * bough.ink[i + 2]);
  const k = most(lum) / Math.min(...lum);
  check("横着的圆木，顶上的颜色最多是底下的一倍半亮", k < 1.5, k.toFixed(2) + " 倍");
}
const post = new Solid();
turn(
  {
    steps: [
      { r: 0.05, y: 0 },
      { r: 0.05, y: 0.5 },
    ],
    sides: 9,
    rib: 0.002,
    face: () => ink("#b08050"),
    edge: () => ink("#d0a070"),
    stuff: "wood",
    seed: 1,
  },
  post,
);
check("车出来的圆桩是圆的", least(round(post)) === 1);
const tube = new Solid(),
  rows = [0, 1].map((y) =>
    Array.from({ length: 9 }, (_, j) => {
      const a = (j / 8) * Math.PI * 2,
        [c, s] = [Math.cos(a), Math.sin(a)];
      return tube.put(
        { p: [c * 0.1, y * 0.4, s * 0.1], n: [c, 0, s], ink: ink("#ffffff"), skin: [a, y] },
        "plaster",
      );
    }),
  );
for (let j = 0; j < 8; j++) tube.quad(rows[0][j], rows[1][j], rows[1][j + 1], rows[0][j + 1]);
check("没写 round 的圆筒，自己认得出来", least(round(tube)) > 0.9);
check("方木不是圆的", most(round(plank({ size: [1, 0.06, 0.2], seed: 3 }))) < 0.01);
check("石头不看有多圆", most(round(stone({ size: [0.4, 0.3, 0.35], seed: 4 }))) === 0);
check(
  "圆的比方的收得平，石头收得最少",
  FLATTER.round > 1 && FLATTER.stone < Math.min(FLATTER.wood, FLATTER.plaster),
);
console.log(bad.length ? `立体感：${bad.length} 处没过` : "立体感：都过");
process.exit(bad.length ? 1 : 0);
