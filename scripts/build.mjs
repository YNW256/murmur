/**
 * 打包。用法：node scripts/build.mjs [--dev] [--single | --site]
 *
 *   dist/site/         放到网上的：代码按“引擎、界面、各类摆件”分开，用到了才取，浏览器会记住取过的
 *   dist/index.html    离线版：整个作品就这一个文件，双击就能打开，发给别人也只要发它。测试跑的也是它
 *
 * 两样是同一份代码，只是装法不同，不写就都打。
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import { register } from "./registry.mjs";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const dev = process.argv.includes("--dev");
const native = path.join(root, "node_modules/esbuild");
const esbuild = fs.statSync(native).isFile() ? native : path.join(root, "node_modules/.bin/esbuild");

const only = ["single", "site"].filter((k) => process.argv.includes(`--${k}`)),
  wants = (k) => !only.length || only.includes(k);

/* 先看看文件夹里现在有哪些摆件和场景 */
register();
const OPTIONS = [
  "--bundle",
  "--target=es2022",
  "--loader:.txt=text",
  "--log-level=warning",
  /* 中文照原样写，不写成 \\u 加四位：短一半 */ "--charset=utf8",
  ...(dev ? [] : ["--minify"]),
];
const run = (...args) => execFileSync(esbuild, args, { cwd: root, maxBuffer: 1e9 }).toString(),
  bundle = (entry) => run(entry, "--format=iife", ...OPTIONS);

/**
 * 着色器写在字符串里，打包时里面的中文注释不会自己去掉，加起来几十 KB。
 * 这时代码自己的注释早就没了，剩下带中文的注释一定在着色器里。拿不准的（夹着引号、换行写成两个字的）不动
 */
const CJK = /[\u4e00-\u9fff]/,
  sure = (text) => CJK.test(text) && !/["`]|\\n|\$\{/.test(text),
  plain = (code) =>
    code
      .replace(/\/\*(?:(?!\*\/)[^`])*?\*\//g, (q) => (sure(q) ? " " : q))
      .replace(/[ \t]*\/\/[^\n`]*(?=\n)/g, (q) => (sure(q) ? "" : q));

const read = (file) => fs.readFileSync(path.join(root, file), "utf8"),
  page = read("src/ui/page.html"),
  /** 放进网页里的一段字，不能让它提前把 script 收了尾 */ inside = (code) =>
    code.replaceAll("</script", "<\\/script"),
  data = (text) => text.replaceAll("<", "\\u003c"),
  print = (...parts) => {
    const sum = createHash("sha1");
    for (const p of parts) sum.update(p);
    return sum.digest("hex");
  },
  /* 网上传的是压过的，所以按压过以后多大来算 */ weigh = (text) => gzipSync(text).length,
  size = (text) => Buffer.byteLength(text),
  kb = (n) => `${Math.round(n / 1024)} KB`;
/* 界面的样式：style.css 打底，别的几份跟在后面。自成一块的界面各写各的一份 */
const sheets = fs
  .readdirSync(path.join(root, "src/ui"))
  .filter((f) => f.endsWith(".css") && f !== "style.css");
const css = (list) =>
  list
    .map((f) =>
      execFileSync(esbuild, [`src/ui/${f}`, ...(dev ? [] : ["--minify"])], {
        cwd: root,
        maxBuffer: 1e8,
      }).toString(),
    )
    .join("\n");
const style = css(["style.css", ...sheets.sort()]);
/* 开场那张纸自己带着样式和一小段脚本，排在最前面 */
const firstStyle = css(["first/first.css", "first/motifs.css"]),
  firstScript = bundle("src/ui/first/first.ts").replaceAll("</script", "<\\/script");
const face = (url) =>
    `@font-face{font-family:"Caodi Round";src:url(${url}) format("woff2");font-weight:100 900;font-display:block}`,
  round = fs.readFileSync(path.join(root, "src/ui/font/round.woff2"));
/** 几包小图，见 src/ui/pictures.ts */
const PICTURES = { thumbs: "src/assets", looks: "src/assets", thumbnails: "src/app", about: "src/ui" },
  pictures = Object.fromEntries(
    Object.entries(PICTURES).map(([name, dir]) => [
      name,
      JSON.stringify(JSON.parse(read(`${dir}/${name}.json`))),
    ]),
  );
const { version } = JSON.parse(read("package.json"));
/* 英文版的字典：中文当钥匙。放在代码前头，界面一搭起来就要用；中文版不去读它，见 src/ui/lang/lang.ts */
const words = JSON.stringify(
  JSON.parse(fs.readFileSync(path.join(root, "src/ui/lang/en.json"), "utf8")),
).replaceAll("<", "\\u003c");
/* 静止封面上的连笔，和界面里用的是同一条线 */
const logo = /d: "(M[^"]+)"/.exec(read("src/ui/art/script.ts"))[1];
/** 网页的骨架。sum 是代码的指纹：反馈时认得出是哪一份 */
const dressed = ({ sum, worker, font, early = "" }) =>
  page
    .replace("/*__WORDS__*/", () => words)
    .replace("/*__BUILT__*/", () => `${version} ${sum.slice(0, 7)}`)
    .replace("/*__FIRST_CSS__*/", () => firstStyle)
    .replace("/*__LOGO__*/", () => logo)
    .replace("/*__FIRST_JS__*/", () => firstScript)
    .replace("/*__WORKER__*/", () => worker)
    .replace("<!--__EARLY__-->", () => early)
    .replace("/*__CSS__*/", () => face(font) + style);
const clean = (code) => (dev ? code : plain(code)),
  painter = bundle("src/engine/ground/worker.ts");
fs.mkdirSync(path.join(root, "dist"), { recursive: true });

/** 离线版：样样都塞进一个文件 */
const single = () => {
  const script = clean(inside(bundle("src/main.ts")));
  if (/<!--/.test(script)) throw Error("代码里有 <!--，切开放进网页会读错，换个写法");
  /**
   * 代码和小图都切成一段一段，段与段之间插一小句，告诉开场那张纸收到了几成：浏览器收到哪，进度条就走到哪。
   * 代码先当成文字收着，收齐了由 first.ts 接起来跑。切在哪都行，只是不能把一个字切成两半
   */
  const cut = (text, size = 200000) => {
    const out = [];
    for (let i = 0; i < text.length;) {
      let j = Math.min(text.length, i + size);
      if (/[\ud800-\udbff]/.test(text[j - 1])) j++;
      out.push(text.slice(i, j));
      i = j;
    }
    return out;
  };
  const head = dressed({
      sum: print(script),
      worker: `URL.createObjectURL(new Blob([${inside(JSON.stringify(painter))}], { type: "text/javascript" }))`,
      font: `data:font/woff2;base64,${round.toString("base64")}`,
    }),
    coded = cut(script).map((text) => `<script type="text/plain" class="part">${text}</script>`),
    boxes = Object.entries(pictures).flatMap(([name, text]) =>
      cut(data(text)).map((t) => `<script type="application/json" class="pictures-${name}">${t}</script>`),
    ),
    all = [head, ...coded, ...boxes].map(weigh),
    whole = all.reduce((a, b) => a + b),
    told = (i) =>
      `<script>first.got(${(all.slice(0, i + 1).reduce((a, b) => a + b) / whole).toFixed(3)})</script>`,
    after = (list, from) => list.map((text, i) => text + told(from + i)).join("\n"),
    out = head
      .replace("<!--__JS__-->", () => told(0) + "\n" + after(coded, 1) + "\n<script>first.run()</script>")
      .replace("<!--__PICTURES__-->", () => after(boxes, 1 + coded.length));
  fs.writeFileSync(path.join(root, "dist/index.html"), out);
  console.log("dist/index.html", kb(size(out)), "，传的时候", kb(weigh(out)));
  return script;
};

/**
 * 放到网上的：index.html 之外的文件，名字里都带着内容的指纹，内容变了名字就变，所以可以让浏览器一直记着；
 * 只有 index.html 每次要问一声有没有新的
 */
const site = () => {
  const dir = path.join(root, "dist/site"),
    near = `${dir}.${process.pid}`;
  const report = path.join(near, "made.json");
  run(
    "src/main.ts",
    "--format=esm",
    "--splitting",
    `--outdir=${near}`,
    `--metafile=${report}`,
    "--entry-names=[name]-[hash]",
    "--chunk-names=[name]-[hash]",
    /* 去注释是打完包以后的事，它改了写法，指纹也得跟着变 */
    `--banner:js=/*${print(plain.toString()).slice(0, 6)}*/`,
    ...OPTIONS,
  );
  const { outputs } = JSON.parse(fs.readFileSync(report, "utf8"));
  fs.rmSync(report);
  const made = Object.entries(outputs).map(([file, o]) => {
      const name = path.basename(file),
        at = path.join(near, name),
        code = clean(fs.readFileSync(at, "utf8"));
      fs.writeFileSync(at, code);
      return { name, code, from: o.entryPoint ?? "", needs: o.imports };
    }),
    of = (from) => made.find((m) => m.from === from),
    /** 要跑它，得先有哪几份 */ chain = (m, seen = new Set()) => {
      if (seen.has(m)) return seen;
      seen.add(m);
      for (const i of m.needs)
        if (i.kind === "import-statement")
          chain(
            made.find((q) => q.name === path.basename(i.path)),
            seen,
          );
      return seen;
    },
    put = (name, ext, body) => {
      const file = `${name}-${print(body).slice(0, 8)}.${ext}`;
      fs.writeFileSync(path.join(near, file), body);
      return `./${file}`;
    };
  /* 开场就要的：引擎，再是开场抢跑的、界面，和空草地上那丛灌木的做法。别的等画面出来再取 */
  const first = new Set(
      ["src/main.ts", "src/ui/overture.ts", "src/ui/ui.ts", "src/assets/parcels/shrubs.generated.ts"].flatMap(
        (f) => [...chain(of(f))],
      ),
    ),
    packs = Object.entries(pictures).map(([name, text]) => [name, put(name, "json", text), weigh(text)]),
    font = put("round", "woff2", round),
    whole =
      [...first].reduce((a, m) => a + (m.weight = weigh(m.code)), 0) + packs.reduce((a, p) => a + p[2], 0),
    part = (n) => +((n / whole) * 0.98).toFixed(4);
  const early = [
    `<link rel="preload" as="font" type="font/woff2" href="${font}" crossorigin />`,
    ...[...first].map(
      (m) =>
        `<link rel="modulepreload" href="./${m.name}" onload="first.add(${part(m.weight)})" onerror="first.add(${part(m.weight)})" />`,
    ),
    `<script>first.got(0.02);first.packs(${JSON.stringify(Object.fromEntries(packs.map(([n, url, w]) => [n, [url, part(w)]])))})</script>`,
    `<script type="module" src="./${of("src/main.ts").name}"></script>`,
  ].join("\n    ");
  const html = dressed({
    sum: print(...made.map((m) => m.name).sort()),
    worker: JSON.stringify(put("painter", "js", painter)),
    font,
    early,
  })
    .replace("<!--__JS__-->", "")
    .replace("<!--__PICTURES__-->", "");
  fs.writeFileSync(path.join(near, "index.html"), html);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.renameSync(near, dir);
  const js = made.reduce((a, m) => a + size(m.code), 0);
  console.log(
    `dist/site  代码 ${made.length} 份共 ${kb(js)}；开场先取 ${first.size} 份 ${kb([...first].reduce((a, m) => a + size(m.code), 0))}，传的时候 ${kb([...first].reduce((a, m) => a + m.weight, 0))}`,
  );
  return made.map((m) => m.code).join("");
};
const script = [wants("site") && site(), wants("single") && single()].filter(Boolean).join("");

/* 新写的字，字体里还没有的：不会显示不出来，只是换成了系统的圆体，看着不齐 */
const known = new Set(fs.readFileSync(path.join(root, "src/ui/font/chars.txt"), "utf8")),
  lacking = new Set(
    (page + script)
      .replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
      .match(/[\u3000-\u303f\u4e00-\u9fff\uff01-\uff5e]/g)
      ?.filter((c) => !known.has(c)),
  );
if (lacking.size) console.log("字体里缺这几个字，跑一次 python3 scripts/font.py：" + [...lacking].join(""));
