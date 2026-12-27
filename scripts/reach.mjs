/**
 * 量每样摆件实际有多大，存进 src/scenes/kit/reach.json：布置场景时照它让开，屋檐、树冠才不会扎到别人身上。
 * 每样把自己的几副样子都量一遍。加了摆件、改了大小以后跑一遍：node scripts/reach.mjs
 *   [左右伸多远, 前后伸多远, 多高, 正面到哪, 树冠多宽]，都是从正中量、原大时的厘米。画线的只有第二、三个有用
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { bundle } from "../tests/node.mjs";

const file = path.join(
  path.dirname(path.dirname(fileURLToPath(import.meta.url))),
  "src/scenes/kit/reach.json",
);
const { ASSETS, placeAll, kitDefaults, decode } = await bundle(`
export { ASSETS, kitDefaults } from "ROOT/src/assets";
export { decode } from "ROOT/src/engine/paint/strokes";
export { placeAll } from "ROOT/src/engine/things/placing";`);
const world = { height: () => 0, inside: () => true },
  kit = kitDefaults();
/** 第 share 成那么远：一根翘出去的小枝不算 */
const far = (l, share) => (l.length ? l.sort((a, b) => a - b)[Math.floor((l.length - 1) * share)] : 0);
export const measure = (a) => {
  const looks = Math.max(1, a.looks ?? 8),
    line = a.place === "line",
    every = [];
  for (let seed = 1; seed <= Math.min(8, looks); seed++) {
    const r = Math.round(a.span * 100),
      text = line ? `@${a.id}~0~${seed}~${r} -100,0 100,0 100,0` : `@${a.id}~0~${seed}~${r} 0,0`,
      [xs, zs, front, crown] = [[], [], [], []];
    let tall = 0;
    /* 只在这一副里留着，量完就丢 */
    const shapes = new Map();
    for (const p of placeAll(decode(text), kit, world, "量" + a.id))
      for (const q of p.laid.puts) {
        const piece = p.pieces[q.piece];
        if (piece.sown) continue;
        const e = q.m.elements,
          m = shapes.get(piece) ?? piece.make(2);
        shapes.set(piece, m);
        for (const { pos } of [m.solid, m.leafy])
          for (let i = 0; i < pos.length; i += 3) {
            const [x, y, z] = [pos[i], pos[i + 1], pos[i + 2]],
              X = e[0] * x + e[4] * y + e[8] * z + e[12],
              Y = e[1] * x + e[5] * y + e[9] * z + e[13],
              Z = e[2] * x + e[6] * y + e[10] * z + e[14];
            if (Y < -0.02) continue;
            tall = Math.max(tall, Y);
            if (Y < 1 && Math.abs(X) < 0.25) front.push(Z);
            /* 树看的是树冠；脚下只看贴地的那一截 */
            if (a.group === "tree") crown.push(Math.hypot(X, Z));
            if (a.group === "tree" && Y > 0.35) continue;
            xs.push(Math.abs(X));
            zs.push(Math.abs(Z));
          }
      }
    const got = [far(xs, 0.98), far(zs, 0.98), tall, far(front, 0.99), far(crown, 0.96)];
    every.push(got);
  }
  /* 几副样子有大有小：往大的那头靠一点，不照最大的，不然处处都留得太空 */
  return every[0].map((_, i) => {
    const l = every.map((g) => g[i]),
      mean = l.reduce((a, b) => a + b, 0) / l.length;
    return Math.round((mean + (Math.max(...l) - mean) * 0.5) * 100);
  });
};
/** 量一遍，写下来 */
export const save = () => {
  const all = {};
  for (const a of ASSETS)
    try {
      all[a.id] = measure(a);
    } catch (e) {
      console.log("量不了", a.id, String(e).slice(0, 120));
    }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const rows = Object.keys(all)
    .sort()
    .map((id) => `  "${id}": ${JSON.stringify(all[id])}`);
  fs.writeFileSync(file, "{\n" + rows.join(",\n") + "\n}\n");
  console.log("量了", rows.length, "样");
};
if (process.argv[1] === fileURLToPath(import.meta.url)) save();
