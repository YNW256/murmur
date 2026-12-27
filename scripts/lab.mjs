/** 打试验台：dist/lab.html。用法：node scripts/lab.mjs */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { register } from "./registry.mjs";
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const native = path.join(root, "node_modules/esbuild");
const esbuild = fs.statSync(native).isFile() ? native : path.join(root, "node_modules/.bin/esbuild");
register();
const inside = (code) => code.replaceAll("</script", "<\\/script");
const bundle = (entry) =>
  execFileSync(
    esbuild,
    [entry, "--bundle", "--format=iife", "--target=es2022", "--loader:.txt=text", "--log-level=warning"],
    {
      cwd: root,
      maxBuffer: 1e9,
    },
  ).toString();
fs.mkdirSync(path.join(root, "dist"), { recursive: true });
fs.writeFileSync(
  path.join(root, "dist/lab.html"),
  fs
    .readFileSync(path.join(root, "src/lab/page.html"), "utf8")
    .replace("/*__WORKER__*/", () => inside(JSON.stringify(bundle("src/engine/ground/worker.ts"))))
    .replace("/*__JS__*/", () => inside(bundle("src/lab/lab.ts"))),
);
console.log("dist/lab.html");
