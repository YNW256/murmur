/** 不开浏览器的测试用：把几段源码打成一个包，直接在这里跑 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { register } from "../scripts/registry.mjs";
import { takeCpu } from "../tools/cpu.mjs";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url))),
  native = path.join(root, "node_modules/esbuild"),
  esbuild = fs.statSync(native).isFile() ? native : path.join(root, "node_modules/.bin/esbuild");
/** source 里的 ROOT 会换成仓库的位置 */
export const bundle = async (source) => {
  await takeCpu();
  register();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "caodi-")),
    file = path.join(dir, "in.ts");
  /* 作品里做法是分批取的；这里先一口气装好，后面随便用 */
  fs.writeFileSync(file, `import "${root}/src/assets/all";\n` + source.replaceAll("ROOT", root));
  try {
    execFileSync(
      esbuild,
      [
        file,
        "--bundle",
        "--format=esm",
        "--platform=node",
        "--loader:.txt=text",
        `--outfile=${dir}/out.mjs`,
        "--log-level=error",
      ],
      { cwd: root, env: { ...process.env, NODE_PATH: path.join(root, "node_modules") } },
    );
    return await import(pathToFileURL(`${dir}/out.mjs`).href);
  } finally {
    fs.rmSync(dir, { recursive: true });
  }
};
