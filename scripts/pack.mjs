/**
 * 把内嵌的小图压小。拍小图的几个脚本（thumbs、looks、scenes）存之前都过这一道。
 * 单独跑：node scripts/pack.mjs，把三个小图文件里还没压过的都压一遍。压过的认得出来（没有色彩描述那一段了），不会压第二次。
 *
 * 省在三处：
 *   每张图都带着的一份色彩描述，四百多字节，写的就是“普通的 sRGB”，不写也一样；
 *   透明度原来一级不差地存，比颜色还占地方，减到二十来级，边上看不出来；
 *   颜色的质量降一点点。
 */
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
/** 三个小图文件，各存多好。levels 是透明度留几级 */
export const FILES = {
  "src/assets/thumbs.json": { quality: 0.8, levels: 24 },
  "src/assets/looks.json": { quality: 0.8, levels: 24 },
  "src/app/thumbnails.json": { quality: 0.74, levels: 24 },
  "src/ui/about.json": { quality: 0.8, levels: 24 },
};
const bytesOf = (url) => Buffer.from(url.slice(url.indexOf(",") + 1), "base64");
/** 一块一块的：四个字的名字、长度、内容 */
const chunks = (b) => {
  const out = [];
  for (let p = 12; p + 8 <= b.length;) {
    const n = b.readUInt32LE(p + 4);
    out.push([b.toString("latin1", p, p + 4), b.subarray(p + 8, p + 8 + n)]);
    p += 8 + n + (n & 1);
  }
  return out;
};
/** 去掉色彩描述 */
const strip = (url) => {
  const list = chunks(bytesOf(url)).filter(([name]) => name !== "ICCP"),
    parts = [];
  for (const [name, data] of list) {
    const head = Buffer.alloc(8);
    head.write(name, "latin1");
    head.writeUInt32LE(data.length, 4);
    /* 第一格是“里面有什么”，把色彩描述那一位抹掉 */
    if (name === "VP8X") data[0] &= ~0x20;
    parts.push(head, data, Buffer.alloc(data.length & 1));
  }
  const body = Buffer.concat(parts),
    head = Buffer.alloc(12);
  head.write("RIFF", "latin1");
  head.writeUInt32LE(body.length + 4, 4);
  head.write("WEBP", 8, "latin1");
  return "data:image/webp;base64," + Buffer.concat([head, body]).toString("base64");
};
const packed = (url) =>
  url.startsWith("data:image/webp") && !chunks(bytesOf(url)).some(([name]) => name === "ICCP");
/** 压一张。p 是随便一个网页，借它的编码器；file 是要存进哪个文件 */
export const pack = async (p, url, file) => {
  if (!url || packed(url)) return url;
  const made = await p.evaluate(
      async ([url, quality, levels]) => {
        const im = new Image();
        im.src = url;
        await im.decode();
        const c = document.createElement("canvas");
        c.width = im.naturalWidth;
        c.height = im.naturalHeight;
        const g = c.getContext("2d", { willReadFrequently: true });
        g.drawImage(im, 0, 0);
        const d = g.getImageData(0, 0, c.width, c.height),
          k = 255 / (levels - 1);
        for (let i = 3; i < d.data.length; i += 4) d.data[i] = Math.round(Math.round(d.data[i] / k) * k);
        g.putImageData(d, 0, 0);
        return c.toDataURL("image/webp", quality);
      },
      [url, FILES[file].quality, FILES[file].levels],
    ),
    out = strip(made);
  return out.length < url.length ? out : url;
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { chromium } = createRequire(process.env.PLAYWRIGHT ?? import.meta.url)("@playwright/test"),
    b = await chromium.launch({ channel: "chrome", args: ["--disable-gpu"] });
  try {
    const p = await b.newPage();
    for (const file of Object.keys(FILES)) {
      const at = path.join(root, file),
        was = fs.readFileSync(at, "utf8"),
        all = JSON.parse(was);
      for (const id of Object.keys(all)) all[id] = await pack(p, all[id], file);
      const now = JSON.stringify(all, null, 1) + "\n";
      fs.writeFileSync(at, now);
      console.log(file, Math.round(was.length / 1024), "→", Math.round(now.length / 1024), "KB");
    }
  } finally {
    await b.close();
  }
}
