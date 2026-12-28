/**
 * 谁能用谁：不开浏览器，只看源码里的引用。
 *   engine 引擎，谁都不靠；assets 摆件，只靠引擎；app 总调度，靠引擎和摆件；scenes 场景；ui 界面，在最上面。
 * 往下用可以，往上用不行。引擎里头也不许绕成圈，不然想单独拿走一块都拿不出来。
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
let passed = 0;
const failed = [],
  check = (name, ok, more = "") => {
    if (ok) return void passed++;
    failed.push(name);
    console.log("没过  ", name, more);
  };
const walk = (dir) =>
    fs.readdirSync(dir, { withFileTypes: true }).flatMap((f) => {
      const at = path.join(dir, f.name);
      return f.isDirectory()
        ? walk(at)
        : f.name.endsWith(".ts") && !f.name.includes(".generated.")
          ? [at]
          : [];
    }),
  files = [...walk(path.join(root, "src")), ...walk(path.join(root, "examples"))],
  text = new Map(files.map((f) => [f, fs.readFileSync(f, "utf8")])),
  known = new Set(files),
  /* 下面全拿正斜杠认，Windows 的反斜杠换掉 */ short = (f) =>
    path.relative(root, f).replaceAll(path.sep, "/");
/** 真的会带进来的引用。只引类型的不算，打完包就没有了 */
const needs = (f, types = false) =>
  [...text.get(f).matchAll(/^(?:import|export)\b([^;]*?)from "(\.[^"]+)";/gms)].flatMap(([, what, to]) => {
    if (!types && /^\s*type\b/.test(what)) return [];
    const at = path.resolve(path.dirname(f), to);
    return [at + ".ts", path.join(at, "index.ts")].filter((q) => known.has(q));
  });
const layer = (f) => short(f).split("/").slice(0, 2).join("/");

const MAY = {
  "src/engine": [],
  "src/assets": ["src/engine"],
  "src/scenes": ["src/engine", "src/assets", "src/app"],
  "src/app": ["src/engine", "src/assets", "src/scenes"],
};
for (const [from, may] of Object.entries(MAY)) {
  const off = files
    .filter((f) => layer(f) === from)
    .flatMap((f) =>
      needs(f, true)
        .filter(
          (q) =>
            layer(q) !== from &&
            /^src\/(engine|assets|app|scenes|ui|lab)$/.test(layer(q)) &&
            !may.includes(layer(q)),
        )
        .map((q) => `${short(f)} → ${short(q)}`),
    );
  check(`${from} 没有往上用`, !off.length, off.slice(0, 5).join("；"));
}
{
  const off = files
    .filter((f) => short(f).startsWith("examples"))
    .flatMap((f) =>
      needs(f)
        .filter((q) => !/^(src\/engine|examples)/.test(short(q)))
        .map((q) => `${short(f)} → ${short(q)}`),
    );
  check("小例子只用引擎", !off.length, off.join("；"));
}
/* 引擎里有没有绕成圈的 */
{
  const mine = files.filter((f) => layer(f) === "src/engine"),
    state = new Map(),
    rings = [];
  const go = (f, way) => {
    if (state.get(f) === 2) return;
    if (state.get(f) === 1) return void rings.push([...way.slice(way.indexOf(f)), f].map(short).join(" → "));
    state.set(f, 1);
    for (const q of needs(f)) if (layer(q) === "src/engine") go(q, [...way, f]);
    state.set(f, 2);
  };
  for (const f of mine) go(f, []);
  check("引擎里没有绕成圈的引用", !rings.length, rings.slice(0, 3).join("；"));
  /*
   * 先画进一张图的，都从 offscreen.ts 进出。例外：after.ts 是最后上屏的那一步；
   * stage、rehearsal、fireflies 里那几处不是在画，是让 WebGL 提前备着色器
   */
  const own = /(offscreen|after|stage|rehearsal|fireflies)\.ts$/,
    loose = mine.filter((f) => /\.setRenderTarget\(/.test(text.get(f)) && !own.test(short(f))).map(short);
  check("画进图里的都走同一个入口", !loose.length, loose.join("；"));
}
console.log(`分层：过了 ${passed} 项${failed.length ? "，没过：" + failed.join("、") : ""}`);
if (failed.length) process.exitCode = 1;
