/** 打小例子：examples 里一个文件夹一个，打成 dist/examples/<名字>.html，双击就能看。用法：node scripts/examples.mjs [名字…] */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { register } from "./registry.mjs";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url))),
  native = path.join(root, "node_modules/esbuild"),
  esbuild = fs.statSync(native).isFile() ? native : path.join(root, "node_modules/.bin/esbuild"),
  all = fs
    .readdirSync(path.join(root, "examples"), { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name),
  names = process.argv.slice(2).length ? process.argv.slice(2) : all,
  page = fs.readFileSync(path.join(root, "examples/page.html"), "utf8");
register();
fs.mkdirSync(path.join(root, "dist/examples"), { recursive: true });
for (const name of names) {
  const js = execFileSync(
    esbuild,
    [
      `examples/${name}/main.ts`,
      "--bundle",
      "--minify",
      "--format=iife",
      "--target=es2022",
      "--charset=utf8",
      "--loader:.txt=text",
      "--log-level=warning",
    ],
    { cwd: root, maxBuffer: 1e9 },
  )
    .toString()
    .replaceAll("</script", "<\\/script");
  const file = `dist/examples/${name}.html`;
  fs.writeFileSync(
    path.join(root, file),
    page.replace("/*__NAME__*/", () => name).replace("/*__JS__*/", () => js),
  );
  console.log(file, Math.round(js.length / 1024) + " KB");
}
