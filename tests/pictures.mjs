/**
 * 改了代码、但画面不该变的时候用：把几十个固定场面各画一张，再和上一次的逐像素比。
 *   node tests/pictures.mjs 旧        画一套，存在 tests/out/旧
 *   node tests/pictures.mjs 新 旧     再画一套，和“旧”比
 * 时间全部冻住，同一份代码画两次应当一模一样。差别在一两百个像素以内，多半只是取整不同。
 */
import fs from "node:fs";
import { shut } from "../tools/slot.mjs";
import { browser, open } from "./kit.mjs";

const [name = "新", before] = process.argv.slice(2),
  dir = (n) => new URL(`./out/${n}/`, import.meta.url);
fs.mkdirSync(dir(name), { recursive: true });

/* 镜头：[在哪, 看着哪] */
const V = {
  近看: [
    [0.95, 0.95, 1.95],
    [0.55, 0.06, 0.35],
  ],
  平视: [
    [-1.5, 0.5, 2.3],
    [-0.2, 0.12, 0],
  ],
  外沿: [
    [1.35, 0.62, 3.35],
    [0.75, 0, 1.6],
  ],
  整块: [
    [3.35, 4.1, 6.45],
    [0, -0.05, 0.1],
  ],
  俯视: [
    [0, 5.2, 1.3],
    [0, 0, 0.05],
  ],
  灌木: [
    [1.9, 0.75, 0.6],
    [1.1, 0.18, -0.5],
  ],
  远望: [
    [4.5, 2.1, 7.6],
    [0, 0.35, -1],
  ],
  高空: [
    [7, 22, 31],
    [0, 0, -2],
  ],
  低头: [
    [1.6, 0.75, 3.2],
    [0.4, 0.25, 0.2],
  ],
};
/* 场面：[名字, 镜头, 改哪些数值] */
const GROUPS = {
  默认: ["近看", "平视", "外沿", "整块", "俯视", "灌木"].map((v) => [v, v, {}]),
  样子: [
    ["没铺满", "俯视", { "paint.base": "patch" }],
    ["没铺满整块", "整块", { "paint.base": "patch" }],
    ["按棵分", "近看", { "plant.amount": 0.7 }],
    ["一片一色", "近看", { "rules.flat": 0.8, "rules.whole": 1, "rules.crisp": 0.8 }],
    ["草投影", "近看", { "scene.grassShadows": true }],
    ["细叶树影", "整块", { "lights.canopyStyle": "fine" }],
    ["大风", "近看", { "settings.windGust": 2.5 }],
    ["换种子", "整块", { "settings.seed": 77, "ground.seed": 12, "plants.seed": 5 }],
  ],
  时辰: [
    ["清晨", "整块", { "day.time": 6.4 }],
    ["露珠", "近看", { "day.time": 6.8 }],
    ["上午", "近看", { "day.time": 9.2 }],
    ["黄昏", "整块", { "day.time": 17.8 }],
    ["入夜", "近看", { "day.time": 19.1 }],
    ["夜晚", "整块", { "day.time": 22 }],
    ["清透", "近看", { "look.style": "clear" }],
    ["胶片", "近看", { "look.style": "film" }],
    ["水彩", "近看", { "look.style": "water" }],
    ["暖阳", "近看", { "look.style": "sunny", "look.amount": 0.6 }],
  ],
  草坡: [
    ["正午", "远望", {}],
    ["高空", "高空", {}],
    ["低头", "低头", {}],
    ["清晨", "远望", { "day.time": 6.3, "day.mist": 0.8 }],
    ["黄昏", "远望", { "day.time": 18.1 }],
    ["夜晚", "远望", { "day.time": 21.6 }],
    ["夜里近处", "低头", { "day.time": 21.6 }],
  ],
  /* 摆满东西的：[名字, 哪一处]，镜头和钟点都照那一处自己的 */
  场景一: ["m-circle", "longhouse", "m-fair", "snow", "m-lake", "m-autumn"].map((id) => [id, id]),
  场景二: ["m-castle", "cherry", "icelake", "rain", "camp", "falls"].map((id) => [id, id]),
};
const draw = async (group, list) => {
  const p = await open({ width: 900, height: 560, reducedMotion: "reduce", bare: true });
  for (const [title, view, change] of list) {
    const image = await p.evaluate(
      async ([view, change, wide]) => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms)),
          scene = typeof view === "string" && demo.scenes.find((s) => s.id === view),
          d = structuredClone(scene ? scene.doc : demo.origin),
          [from, to] = scene ? scene.look : view;
        wide ||= d.area.size === "meadow";
        Object.assign(d.scene, { wind: false, ball: false, shade: false, cloud: false });
        if (wide) d.area.size = "meadow";
        /* 没说几点的，就是默认光 */
        if (!scene) d.day.plain = !("day.time" in change);
        for (const [path, v] of Object.entries(change ?? {})) {
          const [a, b] = path.split(".");
          d[a][b] = v;
        }
        demo.load(d);
        for (let i = 0; i < 300; i++) {
          await wait(30);
          if (demo.settled() && (!wide || demo.meadow.wide === 1)) break;
        }
        demo.toy.smooth();
        demo.lens.look(from, to, true);
        await wait(120);
        return demo.still();
      },
      [V[view] ?? view, change, group === "草坡"],
    );
    const png = Buffer.from(image.split(",")[1], "base64");
    fs.writeFileSync(new URL(`${group}_${title}.png`, dir(name)), png);
  }
  await p.close();
};
await Promise.all(Object.entries(GROUPS).map(([g, l]) => draw(g, l)));
console.log("画好了：tests/out/" + name);

if (before) {
  const p = await browser.newPage(),
    load = (n, f) => "data:image/png;base64," + fs.readFileSync(new URL(f, dir(n)), "base64");
  let worst = 0;
  for (const f of fs.readdirSync(dir(name)).filter((f) => fs.existsSync(new URL(f, dir(before))))) {
    const [n, most] = await p.evaluate(
      async (urls) => {
        const [a, b] = await Promise.all(
          urls.map(async (u) => {
            const i = new Image();
            i.src = u;
            await i.decode();
            const x = new OffscreenCanvas(i.width, i.height).getContext("2d");
            x.drawImage(i, 0, 0);
            return x.getImageData(0, 0, i.width, i.height).data;
          }),
        );
        let n = 0,
          most = 0;
        for (let i = 0; i < a.length; i += 4) {
          const d = Math.max(...[0, 1, 2].map((k) => Math.abs(a[i + k] - b[i + k])));
          if (d > 2) n++;
          most = Math.max(most, d);
        }
        return [n, most];
      },
      [load(before, f), load(name, f)],
    );
    worst = Math.max(worst, n);
    if (n) console.log(f.padEnd(14), "差 2 级以上的像素", n, "，最大差", most, "级");
  }
  console.log(worst > 300 ? "有的画面变了，打开图看看" : "画面没变");
  if (worst > 300) process.exitCode = 1;
}
await shut(browser);
