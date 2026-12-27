/**
 * 把 src/assets 里的每样摆件、src/scenes 里的每处场景登记起来。放进文件夹就有，删掉就没有，不用到别处写。
 * 规矩只有一条：文件末尾 export default 一样（或者一个数组，装着几样）。
 * 打包、测试、试验台之前都会先跑一遍；单独跑：node scripts/registry.mjs
 *
 * 摆件写出两份东西，文件名里都带 generated，不进仓库：
 *   parcels/<文件夹>.generated.ts   这个文件夹里的做法，打成一包，用到了才去取
 *   cards.generated.txt             全部摆件的卡片：名字、分类、旋钮、默认值，没有做法。托盘、参数卡、存档都只看卡片
 * 卡片是把做法真的跑一遍抄下来的，所以改了摆件不用另外改它。源码没动就不重抄
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url))),
  NOTE = "自动生成的，别手改：node scripts/registry.mjs",
  esbuild = () => {
    const native = path.join(root, "node_modules/esbuild");
    return fs.statSync(native).isFile() ? native : path.join(root, "node_modules/.bin/esbuild");
  };
const walk = (dir) =>
  fs.existsSync(dir)
    ? fs.readdirSync(dir, { withFileTypes: true }).flatMap((f) => {
        const at = path.join(dir, f.name);
        return f.isDirectory()
          ? walk(at)
          : f.name.endsWith(".ts") && !f.name.includes(".generated.")
            ? [at]
            : [];
      })
    : [];
/** 几组测试会同时跑它：先写到旁边，再一下换过去，别人读到的总是整份的。没变就不写 */
const save = (file, text) => {
  if (fs.existsSync(file) && fs.readFileSync(file, "utf8") === text) return;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const near = `${file}.${process.pid}`;
  fs.writeFileSync(near, text);
  fs.renameSync(near, file);
};
const offered = (dir) => walk(dir).filter((f) => /^export default /m.test(fs.readFileSync(f, "utf8")));
const listed = (files, from) => {
  const at = files.map((f) => {
    const p = path.relative(from, f).replace(/\\/g, "/").replace(/\.ts$/, "");
    return p.startsWith(".") ? p : `./${p}`;
  });
  return {
    lines: at.map((f, i) => `import a${i} from "${f}";\n`).join(""),
    names: `[\n${at.map((_, i) => `  a${i},\n`).join("")}].flat()`,
  };
};

const scenes = () => {
  const dir = path.join(root, "src/scenes"),
    { lines, names } = listed(offered(dir).sort(), dir);
  save(
    path.join(dir, "registry.generated.ts"),
    `/* ${NOTE} */\n${lines}\n/** 全部场景 */\nexport const FOUND = ${names};\n`,
  );
};

const assets = () => {
  const dir = path.join(root, "src/assets"),
    into = path.join(dir, "parcels"),
    parcels = Map.groupBy(offered(dir).sort(), (f) => path.relative(dir, f).split(path.sep)[0]);
  for (const [name, files] of parcels) {
    const { lines, names } = listed(files, into);
    save(
      path.join(into, `${name}.generated.ts`),
      `/* ${NOTE} */\nimport { dressed } from "../dressed";\n${lines}\nexport default dressed(${names});\n`,
    );
  }
  /* 文件夹删掉了，它那一包也跟着收走。index、all 是总的两份，不算 */
  const keep = new Set([...parcels.keys(), "index", "all"]);
  for (const f of fs.existsSync(into) ? fs.readdirSync(into) : [])
    if (f.endsWith(".generated.ts") && !keep.has(f.split(".")[0]))
      fs.rmSync(path.join(into, f), { force: true });
  const all = [...parcels.keys()].sort();
  save(
    path.join(into, "index.generated.ts"),
    `/* ${NOTE} */\nimport type { Asset } from "../../engine/things/types";\n\n` +
      `/** 每一包做法怎么取 */\nexport const PARCELS: Record<string, () => Promise<{ default: Asset[] }>> = {\n` +
      all.map((n) => `  ${n}: () => import("./${n}.generated"),\n`).join("") +
      `};\n`,
  );
  save(
    path.join(into, "all.generated.ts"),
    `/* ${NOTE} */\nimport type { Asset } from "../../engine/things/types";\n` +
      all.map((n) => `import ${n} from "./${n}.generated";\n`).join("") +
      `\n/** 全部的包，一口气装好。不分批取的地方用：测试、试验台 */\nexport const FULL: Record<string, Asset[]> = { ${all.join(", ")} };\n`,
  );
  cards(dir);
};

/** 抄卡片。源码的指纹记在第一行，没动就不重抄 */
const cards = (dir) => {
  const file = path.join(dir, "cards.generated.txt"),
    sum = createHash("sha1");
  for (const f of [...walk(dir), ...walk(path.join(root, "src/engine")), path.join(dir, "order.txt")].sort())
    sum.update(f.slice(root.length)).update(fs.readFileSync(f));
  sum.update(fs.readFileSync(fileURLToPath(import.meta.url)));
  const mark = sum.digest("hex");
  if (fs.existsSync(file) && fs.readFileSync(file, "utf8").startsWith(mark)) return;
  const out = execFileSync(
    esbuild(),
    [
      "src/assets/copy-cards.ts",
      "--bundle",
      "--platform=node",
      "--format=cjs",
      "--loader:.txt=text",
      "--log-level=error",
    ],
    { cwd: root, maxBuffer: 1e9 },
  );
  save(file, `${mark}\n${execFileSync(process.execPath, ["-"], { input: out, cwd: root, maxBuffer: 1e9 })}`);
};

export const register = () => {
  assets();
  scenes();
};
if (process.argv[1] === fileURLToPath(import.meta.url)) register();
