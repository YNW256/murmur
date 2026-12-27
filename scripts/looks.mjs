/**
 * 给有图的预设拍小图：每种墙料、屋顶料、门、窗各一小块近景，存进 src/assets/looks.json，键是“wall:brick”这样。
 * 同一种料所有房子共用一张。改了料的样子就重拍：node scripts/lab.mjs && node scripts/looks.mjs [只拍哪几张]
 * 再给一个以 .png 结尾的参数，就顺手拼一张大图来看。
 */
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { blindfold } from "../tools/eyes.mjs";
import { pack as squeeze } from "./pack.mjs";
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const { chromium } = createRequire(process.env.PLAYWRIGHT ?? import.meta.url)("@playwright/test");
const slot = await import(pathToFileURL(path.join(root, "tools/slot.mjs")).href).catch(() => undefined),
  free = await slot?.takeSlot();
const file = path.join(root, "src/assets/looks.json"),
  args = process.argv.slice(2),
  sheet = args.find((a) => a.endsWith(".png")),
  only = args.filter((a) => a !== sheet),
  SIZE = 96,
  VIEW = 560;

/** 都借灰泥小屋来拍：门窗、烟囱、杂物先拿掉，只剩要看的那一块 */
const PLAIN = {
    stack: false,
    clutter: false,
    leaves: 0,
    shutter: false,
    side: 0,
    back: 0,
    front: 0,
    pane: "arch",
  },
  BIG = { ...PLAIN, wide: 2.4, deep: 2.2, tall: 1.4, plinth: 0 },
  /** 从哪看哪，取景框占画面几成 */
  shot = (kit, from, to, part, seed = 0, id = "cottage") => ({ id, kit, from, to, part, seed }),
  wall = (skin, z = 0, part = 0.44) => shot({ ...BIG, skin }, [-2.75, 0.98, z + 0.55], [-1.2, 0.7, z], part),
  top = (cover) => shot({ ...BIG, tall: 0.9, cover }, [-3.1, 2.1, 0.7], [-1.0, 1.24, 0.1], 0.5),
  door = (kind) => shot({ ...PLAIN, "door-kind": kind }, [-0.35, 0.62, 2.35], [0, 0.35, 0.65], 0.62),
  pane = (kind) => shot({ ...PLAIN, front: 2, pane: kind }, [-0.86, 0.68, 1.85], [-0.47, 0.525, 0.65], 0.34);
const SHOTS = {
  "wall:plaster": wall("plaster"),
  "wall:timber": wall("timber", 0.55, 0.74),
  "wall:rubble": wall("rubble"),
  "wall:block": wall("block", 0, 0.5),
  "wall:brick": wall("brick"),
  "wall:board": wall("board"),
  "wall:lap": wall("lap", 0, 0.36),
  "wall:log": wall("log", 0.95, 0.5),
  "wall:paint": shot(
    { skin: "paint", vary: false, windows: 0, clutter: false },
    [-0.8, 1.1, 2.6],
    [-0.12, 1.02, 0.4],
    0.36,
    1,
    "lighthouse",
  ),
  ...Object.fromEntries(["tile", "pan", "shake", "slate", "straw", "turf"].map((k) => ["roof:" + k, top(k)])),
  ...Object.fromEntries(
    ["arch", "flat", "round", "double", "dutch", "glass"].map((k) => ["door:" + k, door(k)]),
  ),
  ...Object.fromEntries(
    ["round", "arch", "square", "wide", "lattice", "gothic"].map((k) => ["window:" + k, pane(k)]),
  ),
};
/** “混着”：四种各占一角 */
const MIXES = {
  "wall:mix": ["wall:timber", "wall:block", "wall:board", "wall:plaster"],
  "roof:mix": ["roof:tile", "roof:straw", "roof:straw", "roof:tile"],
  "window:mix": ["window:round", "window:arch", "window:square", "window:round"],
};
const b = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--enable-gpu"] });
try {
  const p = await b.newPage({ viewport: { width: VIEW, height: VIEW }, deviceScaleFactor: 1 });
  p.on("pageerror", (e) => console.log("网页报错", String(e).slice(0, 300)));
  await blindfold(p);
  await p.goto(pathToFileURL(path.join(root, "dist/lab.html")).href);
  await p.waitForFunction(() => window.lab);
  const old = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {},
    out = {};
  /** 缩到 96 见方，存成 webp */
  const pack = (srcs) =>
    p.evaluate(
      async ([srcs, S]) => {
        const c = new OffscreenCanvas(S, S),
          g = c.getContext("2d"),
          n = srcs.length > 1 ? 2 : 1;
        g.imageSmoothingQuality = "high";
        for (const [i, src] of srcs.entries()) {
          const im = new Image();
          im.src = src;
          await im.decode();
          g.drawImage(im, ((i % n) * S) / n, (Math.floor(i / n) * S) / n, S / n, S / n);
        }
        const blob = await c.convertToBlob({ type: "image/png" });
        return await new Promise((done) => {
          const r = new FileReader();
          r.onload = () => done(r.result);
          r.readAsDataURL(blob);
        });
      },
      [srcs, SIZE],
    );
  for (const [name, s] of Object.entries(SHOTS)) {
    if (only.length && !only.includes(name) && old[name]) {
      out[name] = old[name];
      continue;
    }
    await p.evaluate(
      async ([id, kit, seed, from, to]) => {
        await lab.scene({
          items: [{ id, seed, yaw: 0 }],
          kit: Object.fromEntries(Object.entries(kit).map(([k, v]) => [`${id}:${k}`, v])),
          base: "bare",
        });
        lab.look(from, to);
        lab.detail(0);
      },
      [s.id, s.kit, s.seed, s.from, s.to],
    );
    await p.waitForTimeout(120);
    const w = VIEW * s.part,
      x = (VIEW - w) / 2,
      png = await p.screenshot({ clip: { x, y: x, width: w, height: w } });
    out[name] = await pack(["data:image/png;base64," + png.toString("base64")]);
  }
  for (const [name, four] of Object.entries(MIXES)) out[name] = await pack(four.map((k) => out[k]));
  for (const name of Object.keys(out)) out[name] = await squeeze(p, out[name], "src/assets/looks.json");
  const sorted = Object.fromEntries(
    Object.keys(out)
      .sort()
      .map((k) => [k, out[k]]),
  );
  fs.writeFileSync(file, JSON.stringify(sorted, null, 1) + "\n");
  console.log(`${Object.keys(sorted).length} 张，${Math.round(JSON.stringify(sorted).length / 1024)} KB`);
  if (sheet) {
    await p.setViewportSize({ width: 9 * 116 + 16, height: 420 });
    await p.setContent(
      `<style>body{margin:8px;background:#fffdf6;display:flex;flex-wrap:wrap;gap:12px;font:12px sans-serif;text-align:center}img{display:block;border-radius:14px;width:96px;height:96px}</style>` +
        Object.entries(sorted)
          .map(([k, v]) => `<div><img src="${v}">${k}</div>`)
          .join(""),
    );
    await p.screenshot({ path: sheet, fullPage: true });
  }
} finally {
  await b.close();
  free?.();
}
