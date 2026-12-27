/** 我们自己的工具靠不靠得住：排队先来先得、不会自己等自己；闭着眼走，要看的时候看到的还是最新的 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { check, open, settle, suite, pixels, differ } from "./kit.mjs";
import { eyes, tally } from "../tools/eyes.mjs";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url))),
  wait = (ms) => new Promise((r) => setTimeout(r, ms));
const queue = async () => {
  const DIR = fs.mkdtempSync(path.join(os.tmpdir(), "caodi-line-")),
    env = { ...process.env, SLOT_DIR: DIR, SLOTS: "2", CAODI_SLOT: "" },
    log = [];
  /* 一个“活”：排到了记一笔，干一会儿，再记一笔 */
  const job = (name, ms, how = "", patience = 0) =>
    new Promise((done) => {
      const code = `const { takeSlot } = await import(${JSON.stringify(path.join(root, "tools/slot.mjs"))});
        const free = await takeSlot({ ${how} }); console.log("+${name}");
        await new Promise((r) => setTimeout(r, ${ms})); console.log("-${name}"); free(); process.exit()`,
        p = spawn(process.execPath, ["--input-type=module", "-e", code], {
          env: { ...env, SLOT_PATIENCE: String(patience) },
        });
      p.stdout.on("data", (d) => log.push(...String(d).trim().split("\n")));
      p.on("close", done);
      job.last = p;
    });
  const all = [];
  for (const n of ["甲", "乙", "丙", "丁"]) {
    all.push(job(n, 900));
    await wait(220);
  }
  await Promise.all(all);
  let now = 0,
    most = 0;
  for (const l of log) most = Math.max(most, (now += l[0] === "+" ? 1 : -1));
  check("同时最多两个在用", most === 2, log.join(" "));
  check("先来先得", log.filter((l) => l[0] === "+").join("") === "+甲+乙+丙+丁", log.join(" "));

  log.length = 0;
  const three = [job("平", 700)];
  await wait(250);
  three.push(job("独", 500, "alone: true"));
  await wait(250);
  three.push(job("后", 100));
  await Promise.all(three);
  check("要独占的等别人都停下，后来的排在它后面", log.join("") === "+平-平+独-独+后-后", log.join(" "));

  /* 没等烦之前，要独占的让后面的先插空，位置不空着 */
  log.length = 0;
  const patient = [job("平", 1300, "", 60000)];
  await wait(250);
  patient.push(job("独", 200, "alone: true", 60000));
  await wait(250);
  patient.push(job("后", 200, "", 60000));
  await Promise.all(patient);
  check("要独占的先让别人插空", log.join("") === "+平+后-后-平+独-独", log.join(" "));

  /* 两个大活占着，小活不用等它们；有人独占时，小活也要等 */
  log.length = 0;
  const big = [job("大", 1500), job("巨", 1500)];
  await wait(500);
  big.push(job("小", 50, "quick: true"));
  await wait(200);
  big.push(job("独", 1200, "alone: true"));
  await wait(1900);
  big.push(job("快", 50, "quick: true"));
  await Promise.all(big);
  const order = log.join("");
  check(
    "小活走快道，有人独占时才等",
    order.indexOf("-小") < order.indexOf("-大") && order.endsWith("-独+快-快"),
    log.join(" "),
  );

  log.length = 0;
  const dead = job("断", 60000);
  await wait(500);
  job.last.kill("SIGKILL");
  await dead;
  await Promise.all([job("子", 50), job("丑", 50)]);
  check("半路没了的，位置会收回来", log.filter((l) => l[0] === "-").length === 2, log.join(" "));

  /* 占着位置的那条命令里又去排队：直接放行 */
  const t = Date.now(),
    code = await new Promise((done) =>
      spawn(
        process.execPath,
        [
          path.join(root, "tools/withslot.mjs"),
          "--alone",
          process.execPath,
          "--input-type=module",
          "-e",
          `const { takeSlot } = await import(${JSON.stringify(path.join(root, "tools/slot.mjs"))}); (await takeSlot())(); process.exit(7)`,
        ],
        { env },
      ).on("close", done),
    );
  check("里外各排一次，不会自己等自己，返回值也传得出来", code === 7 && Date.now() - t < 5000, `${code}`);
  check(
    "都放干净了",
    !fs.readdirSync(DIR).filter((f) => f !== "." && fs.readFileSync(path.join(DIR, f), "utf8") !== "").length,
  );
  fs.rmSync(DIR, { recursive: true });
};
const blind = async () => {
  const p = await open({ width: 640, height: 420, bare: true, calm: true });
  await p.evaluate(() => demo.set("scene.wind", true));
  /* 开场几秒后作品自己要悄悄备一遍着色器，那时画的不算：等到有整整一秒没画的 */
  let a, b;
  for (let i = 0; i < 14; i++) {
    a = await tally(p);
    await p.waitForTimeout(1000);
    b = await tally(p);
    if (b.drawn === a.drawn) break;
  }
  check("等着的时候东西照样动", b.frames - a.frames > 20, `${b.frames - a.frames} 帧`);
  check("可是一张都没画", process.env.EYES === "open" || b.drawn === a.drawn, `${b.drawn - a.drawn} 张`);

  /* 换到黄昏，会自己动的全停下，才好一个像素一个像素地比 */
  await p.evaluate(() => {
    demo.set("scene.wind", false);
    demo.set("day.flies", 0);
    demo.set("day.time", 18);
  });
  await settle(p);
  await p.waitForTimeout(300);
  /* 闭着眼走到这儿，和睁着眼看到的一样：截图、只截画布、网页里自己取，三条路都要是最新的 */
  const inside = () =>
      p.evaluate(() => {
        const c = new OffscreenCanvas(160, 105).getContext("2d");
        c.drawImage(demo.stage.canvas, 0, 0, 160, 105);
        return [...c.getImageData(0, 0, 160, 105).data];
      }),
    shut = [await inside(), await p.screenshot(), await p.locator("canvas").first().screenshot()],
    small = await pixels(p, 160, 105);
  await eyes(p, true);
  await p.evaluate(() => demo.stage.requestRender());
  await p.waitForTimeout(300);
  const wide = [await inside(), await p.screenshot(), await p.locator("canvas").first().screenshot()];
  check("网页里自己取的画面是最新的", differ(shut[0], small) === 0, `${differ(shut[0], small)} 个像素`);
  check("截图和照常画的一模一样", shut[1].equals(wide[1]));
  check("只截画布也一模一样", shut[2].equals(wide[2]));
  await eyes(p, false);
  await p.waitForTimeout(100);
  const c = await tally(p);
  await p.screenshot();
  const d = await tally(p);
  check("截一张图，最多画一两张", d.drawn - c.drawn <= 3, `${d.drawn - c.drawn} 张`);
};
await suite({ title: "工具", together: 1 }, queue, blind);
