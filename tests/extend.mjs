/**
 * 摆件和场景真的能随便加、随便删：把源码抄一份，删掉三分之一的摆件文件，再放进一个新的，重新收表、打包，
 * 现成的场景、随机场景都要照常摆得出来。不开浏览器
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { esbuild } from "../scripts/esbuild.mjs";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url))),
  dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "caodi-extend-")));
let passed = 0;
const failed = [],
  check = (name, ok, detail = "") => {
    if (ok) passed++;
    else failed.push(name);
    console.log(ok ? "  过  " : "没过  ", name, detail);
  };
const walk = (d) =>
  fs
    .readdirSync(d, { withFileTypes: true })
    .flatMap((f) => (f.isDirectory() ? walk(path.join(d, f.name)) : [path.join(d, f.name)]));
try {
  for (const f of ["src", "scripts", "package.json", "tsconfig.json"])
    /* 写上 filter 才走 js 的那条路：不写的那条，Windows 上文件夹名字带中文，node 当场就没了，一个字不留 */
    fs.cpSync(path.join(root, f), path.join(dir, f), { recursive: true, filter: () => true });
  fs.symlinkSync(
    fs.realpathSync(path.join(root, "node_modules")),
    path.join(dir, "node_modules"),
    "junction",
  );
  const all = walk(path.join(dir, "src")).filter((f) => f.endsWith(".ts")),
    text = new Map(all.map((f) => [f, fs.readFileSync(f, "utf8")])),
    /* 别的文件直接用到了它里面的零件，就不能单独删 */
    needed = new Set(
      [...text].flatMap(([f, s]) =>
        f.endsWith(".generated.ts")
          ? []
          : [...s.matchAll(/from "(\.[^"]+)"/g)].map((m) => path.resolve(path.dirname(f), m[1]) + ".ts"),
      ),
    ),
    loose = all.filter(
      (f) =>
        f.includes(path.normalize("/src/assets/")) && /^export default /m.test(text.get(f)) && !needed.has(f),
    ),
    gone = loose.filter((_, i) => i % 3 === 1);
  for (const f of gone) fs.rmSync(f);
  /* 场景也一样：删掉几处的文件就没有了 */
  const places = all.filter(
      (f) => path.dirname(f) === path.join(dir, "src/scenes") && /^export default /m.test(text.get(f)),
    ),
    dropped = places.filter((_, i) => i % 5 === 2);
  for (const f of dropped) fs.rmSync(f);
  fs.writeFileSync(
    path.join(dir, "src/assets/props/brand-new.ts"),
    `import { lump, place } from "../../engine/kit/clay";
import { stone } from "../../engine/kit/stone";
import type { Asset } from "../../engine/things/types";
import { roundTree } from "../trees/round-tree";
void [lump, place, stone];
const brandNew: Asset = { ...roundTree, id: "brand-new", name: "新来的", group: "prop",
  staging: { as: ["near", "far"], mood: ["village", "garden"], wide: 0.3 } };
export default brandNew;
`,
  );
  fs.writeFileSync(
    path.join(dir, "in.ts"),
    `import "./src/assets/all";
export { ASSETS, assetOf, kitDefaults } from "./src/assets";
export { compose, SCENES } from "./src/scenes";
export { placeAll } from "./src/engine/things/placing";
export { decode } from "./src/engine/paint/strokes";
export { absorb } from "./src/app/doc";`,
  );
  execFileSync(process.execPath, [path.join(dir, "scripts/registry.mjs")]);
  execFileSync(
    esbuild,
    [
      "in.ts",
      "--bundle",
      "--format=esm",
      "--platform=node",
      "--loader:.txt=text",
      "--outfile=out.mjs",
      "--log-level=error",
    ],
    { cwd: dir },
  );
  const { ASSETS, assetOf, kitDefaults, SCENES, compose, placeAll, decode, absorb } = await import(
    pathToFileURL(path.join(dir, "out.mjs")).href
  );
  check(`删掉 ${gone.length} 个文件，还剩 ${ASSETS.length} 样`, gone.length > 20 && ASSETS.length > 80);
  check("新放进来的，不用登记就有了", !!assetOf("brand-new") && ASSETS.at(-1).id !== undefined);
  check(
    `删掉 ${dropped.length} 处场景，还剩 ${SCENES.length} 处`,
    dropped.length > 3 && SCENES.length === places.length - dropped.length,
  );
  const world = { plot: { w: 1.7, d: 1.1 }, inside: () => true, height: () => 0 },
    kit = kitDefaults(),
    /** 摆得出来、没有报错，返回摆出来几件、缺了几件 */
    lay = (doc) => {
      const strokes = decode(doc.paint.strokes),
        got = placeAll(strokes, { ...kit, ...doc.kit }, world, "x").filter(Boolean),
        lost = strokes.filter((s) => s.thing && !assetOf(s.thing.id));
      return [got.length, lost.length];
    };
  let missing = 0;
  for (const s of SCENES)
    try {
      const [n, lost] = lay(s.doc);
      missing += lost;
      check(`${s.name}：缺了 ${lost} 件，照样摆出 ${n} 件`, n > 0);
    } catch (e) {
      check(`${s.name}：缺了东西也能打开`, false, String(e).split("\\n")[0]);
    }
  check("场景里点了名、又被删掉的，都有同类顶上或者空着", !missing, missing);
  let bad = "";
  for (let i = 1; i <= 40; i++)
    try {
      const doc = compose(i, i % 2 === 0).doc;
      if (decode(doc.paint.strokes).some((s) => s.thing && !assetOf(s.thing.id)))
        bad ||= `${i} 号摆了没有的东西`;
      lay(doc);
    } catch (e) {
      bad ||= `${i} 号 ${String(e).split("\\n")[0]}`;
    }
  check("随机场景只用现有的", !bad, bad);
  const old = absorb({
    paint: { strokes: "@round-tree~20~3~70 0,0;@没有这样~0~1~40 10,10" },
    kit: { "没有这样:tall": 3 },
  });
  check("提到没有的东西，不报错", lay(old)[0] >= 1);
} finally {
  fs.rmSync(dir, { recursive: true });
}
console.log(`加减：过了 ${passed} 项${failed.length ? "，没过：" + failed.join("、") : ""}`);
if (failed.length) process.exitCode = 1;
