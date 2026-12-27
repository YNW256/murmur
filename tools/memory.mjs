/**
 * 来回换小景，看有没有只涨不落的；再列出显卡里最占地方的图和网格。
 *   node tools/memory.mjs [网页.html] [--scenes 0-6 或 cottage,m-mill] [--rounds 3] [--list 20]
 * JS 堆是强制回收以后量的，网格的数组不在里面，要看“网页进程”。显存是照网页向显卡要了多少估的：多重采样、留白、
 * 驱动自己的不算在内。两个进程是整个占了多少（ps 的 rss），浏览器攒着没还给系统的也算，只看涨不涨。
 */
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { shut, takeSlot } from "./slot.mjs";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url))),
  { chromium } = createRequire(process.env.PLAYWRIGHT ?? import.meta.url)("@playwright/test"),
  args = process.argv.slice(2),
  opt = (name, usual) => {
    const i = args.indexOf(name);
    return i < 0 ? usual : args.splice(i, 2)[1];
  },
  want = opt("--scenes", "0-6"),
  rounds = +opt("--rounds", 3),
  many = +opt("--list", 20),
  page = path.resolve(args[0] ?? path.join(root, "dist/index.html"));

/** 记账：每张图、每个缓冲要了多少字节，删掉就划掉 */
const book = () => {
  const G = WebGL2RenderingContext.prototype,
    M = (window.__m = { all: new Map() }),
    gl = WebGL2RenderingContext,
    size = {
      [gl.RGBA8]: 4,
      [gl.SRGB8_ALPHA8]: 4,
      [gl.RGBA]: 4,
      [gl.RGB8]: 4,
      [gl.RG8]: 2,
      [gl.R8]: 1,
      [gl.RGBA16F]: 8,
      [gl.RG16F]: 4,
      [gl.R16F]: 2,
      [gl.RGBA32F]: 16,
      [gl.RG32F]: 8,
      [gl.R32F]: 4,
      [gl.DEPTH_COMPONENT24]: 4,
      [gl.DEPTH_COMPONENT32F]: 4,
      [gl.DEPTH_COMPONENT16]: 2,
      [gl.DEPTH24_STENCIL8]: 4,
      [gl.R11F_G11F_B10F]: 4,
    },
    bound = {},
    who = () =>
      (new Error().stack.match(/at (?:Object\.|[\w$]+\.)?[\w$]+/g) ?? [])
        .slice(3, 14)
        .map((s) => s.slice(3))
        .filter(
          (s) =>
            !/^(G|WebGL|texImage|state|setTexture|uploadTexture|setup|initTex|render(Object|Objects|Scene|BufferDirect)|setValue|upload|createBuffer|updateBuffer|update2?$|Object\.update)/.test(
              s,
            ),
        )
        .slice(0, 4)
        .join("<"),
    wrap = (name, f) => {
      const was = G[name];
      G[name] = function (...a) {
        f.call(this, a);
        return was.apply(this, a);
      };
    };
  let unit = 0;
  const slot = (t) =>
      unit +
      ":" +
      (t >= gl.TEXTURE_CUBE_MAP_POSITIVE_X && t <= gl.TEXTURE_CUBE_MAP_NEGATIVE_Z ? gl.TEXTURE_CUBE_MAP : t),
    put = (o, kind, bytes, what) => o && M.all.set(o, { kind, bytes, what, who: M.all.get(o)?.who ?? who() });
  wrap("activeTexture", ([u]) => (unit = u));
  wrap("bindTexture", ([t, o]) => (bound[slot(t)] = o));
  wrap("bindBuffer", ([t, o]) => (bound["b" + t] = o));
  wrap("bindRenderbuffer", ([, o]) => (bound.r = o));
  wrap("texStorage2D", ([t, levels, f, w, h]) =>
    put(
      bound[slot(t)],
      "图",
      w * h * (size[f] ?? 4) * (levels > 1 ? 4 / 3 : 1),
      `${w}×${h}${levels > 1 ? " 带小图" : ""} ${size[f] ?? "?"}字节`,
    ),
  );
  wrap("texImage2D", (a) => {
    const [t, level, f] = a;
    if (level) return;
    const [w, h] = a.length > 6 ? [a[3], a[4]] : [a[5]?.width ?? 0, a[5]?.height ?? 0];
    put(bound[slot(t)], "图", w * h * (size[f] ?? 4), `${w}×${h} ${size[f] ?? "?"}字节`);
  });
  wrap("bufferData", (a) =>
    put(bound["b" + a[0]], "网格", typeof a[1] === "number" ? a[1] : (a[1]?.byteLength ?? 0), ""),
  );
  wrap("renderbufferStorage", ([, f, w, h]) => put(bound.r, "画板", w * h * (size[f] ?? 4), `${w}×${h}`));
  wrap("renderbufferStorageMultisample", ([, n, f, w, h]) =>
    put(bound.r, "画板", w * h * n * (size[f] ?? 4), `${w}×${h} ×${n}`),
  );
  for (const k of ["deleteTexture", "deleteBuffer", "deleteRenderbuffer"]) wrap(k, ([o]) => M.all.delete(o));
};

const free = await takeSlot(),
  b = await chromium.launch({
    channel: "chrome",
    args: ["--use-angle=metal", "--enable-gpu", "--enable-precise-memory-info"],
  });
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 860 }, deviceScaleFactor: 2 }),
    cdp = await p.context().newCDPSession(p);
  p.on("pageerror", (e) => console.log("网页报错", String(e).slice(0, 300)));
  /* 当作来过的人打开，不出简介 */
  await p.addInitScript(() => {
    try {
      localStorage.setItem("murmur.about", "true");
      localStorage.setItem("murmur.named", "true");
      localStorage.setItem("murmur.time", '{"on":false}');
      localStorage.setItem("murmur.device", '{"mode":"balanced"}');
    } catch {
      /* 空白页没有这个 */
    }
  });
  await p.addInitScript(book);
  await p.goto(pathToFileURL(page).href);
  await p.waitForFunction(() => window.demo?.settled?.() && document.body.classList.contains("born"), null, {
    timeout: 30000,
  });
  await p.waitForTimeout(1000);
  const ids = await p.evaluate(() => demo.scenes.map((s) => s.id)),
    range = want.match(/^(\d+)-(\d+)$/),
    chosen = range ? ids.slice(+range[1], +range[2] + 1) : want.split(",").filter((s) => ids.includes(s)),
    whole = await b.newBrowserCDPSession(),
    /** 网页和显卡两个进程各占多少 MB */
    held = async () => {
      const { processInfo } = await whole.send("SystemInfo.getProcessInfo");
      return ["renderer", "GPU"].map((type) =>
        Math.max(
          ...processInfo
            .filter((q) => q.type === type)
            .map((q) => +execFileSync("ps", ["-o", "rss=", "-p", String(q.id)]).toString() / 1024),
        ),
      );
    },
    look = async () => {
      await cdp.send("HeapProfiler.collectGarbage");
      const mine = await p.evaluate(() => {
        const { memory, programs } = demo.stage.renderer.info,
          all = [...__m.all.values()],
          sum = (k) => all.filter((o) => o.kind === k).reduce((s, o) => s + o.bytes, 0) / 1048576;
        return [
          performance.memory.usedJSHeapSize / 1048576,
          memory.geometries,
          memory.textures,
          programs.length,
          sum("图"),
          sum("网格"),
          sum("画板"),
          document.getElementsByTagName("*").length,
        ];
      });
      return [...mine, ...(await held())];
    },
    row = (name, v) => console.log(`| ${name} | ${v.map((x) => x.toFixed(0)).join(" | ")} |`);
  console.log(
    "| 什么时候 | JS 堆 MB | 网格 个 | 图 张 | 着色器 种 | 图 MB | 网格 MB | 画板 MB | 网页元素 | 网页进程 MB | 显卡进程 MB |\n|---|---|---|---|---|---|---|---|---|---|---|",
  );
  row("刚打开", await look());
  for (let r = 0; r < rounds; r++) {
    for (const id of chosen) {
      await p.evaluate((id) => {
        const s = demo.scenes.find((q) => q.id === id);
        demo.load(s.doc);
        demo.pose(s.look[0], s.look[1], true);
      }, id);
      await p.waitForTimeout(500);
      await p.waitForFunction(() => demo.settled(), null, { timeout: 20000, polling: 100 }).catch(() => {});
      await p.waitForTimeout(250);
      if (r === rounds - 1) row("　" + id, await look());
    }
    row(`第 ${r + 1} 轮完`, await look());
  }
  const top = await p.evaluate(
    (n) =>
      [...__m.all.values()]
        .sort((a, b) => b.bytes - a.bytes)
        .slice(0, n)
        .map((o) => `${(o.bytes / 1048576).toFixed(1).padStart(7)} MB  ${o.kind} ${o.what}  ${o.who}`),
    many,
  );
  console.log("\n最占地方的\n" + top.join("\n"));
  await p.evaluate(() => demo.load(demo.origin));
  await p.waitForTimeout(4500);
  row("回到空地", await look());
} finally {
  await shut(b);
  free();
}
