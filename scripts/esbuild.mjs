/** esbuild 的可执行文件在哪。Windows 上 .bin 里那个是脚本，不能直接执行，所以每个系统都去自己那份包里取 */
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."),
  own = path.join(root, "node_modules/esbuild"),
  { platform, arch } = process;
const find = () => {
  /* 有的机器上放的就是可执行文件本身 */
  if (fs.statSync(own).isFile()) return own;
  try {
    return createRequire(path.join(own, "package.json")).resolve(
      `@esbuild/${platform}-${arch}/${platform === "win32" ? "esbuild.exe" : "bin/esbuild"}`,
    );
  } catch {
    return path.join(root, "node_modules/.bin/esbuild");
  }
};
export const esbuild = find();
