/** 开场：着色器先备齐再露面，露面以后不临时编；头一帧是泥地，不闪长好的草；存着一处景重新打开，和关之前一样 */
import { check, differ, open, pixels, settle, suite } from "./kit.mjs";

/** 露面以后又交出去几份着色器，露面的那一帧绿的有几成 */
const watch = () => {
  const O = (window.__open = { late: 0, green: -1 }),
    { linkProgram } = WebGL2RenderingContext.prototype;
  let born = false;
  WebGL2RenderingContext.prototype.linkProgram = function (p) {
    if (born && performance.now() - born < 1500) O.late++;
    return linkProgram.call(this, p);
  };
  new MutationObserver(() => {
    if (born || !document.body?.classList.contains("born")) return;
    born = performance.now();
    const g = new OffscreenCanvas(48, 30).getContext("2d");
    /* 不叫它重画，就看这会儿画布上摆着的 */
    g.drawImage(document.querySelector("#view"), 0, 0, 48, 30);
    const d = g.getImageData(0, 0, 48, 30).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i + 1] > d[i] + 12 && d[i + 1] > d[i + 2] + 30) n++;
    O.green = n / 1440;
    O.empty = !d.some((v) => v);
  }).observe(document, { subtree: true, attributes: true, childList: true });
};

await suite(
  { title: "开场", together: 1 },
  async () => {
    const p = await open({ width: 900, height: 560 });
    await p.addInitScript(watch);
    await p.reload();
    await p.waitForFunction(() => document.body.classList.contains("born"), null, { timeout: 20000 });
    await p.waitForTimeout(1800);
    const { late, green, empty } = await p.evaluate(() => window.__open);
    check("露面以后一秒半里，没有临时编的着色器", late === 0, late);
    check("露面的那一帧还是泥地", !empty && green < 0.2, green);
    check("幕拉开了", await p.evaluate(() => !demo.stage.hold));
    const [pics, blanks] = await p.evaluate(() =>
      ["#shelf img", "#palette .ph, #shelf .ph"].map((q) => document.querySelectorAll(q).length),
    );
    check("托盘上的小图都收到了", pics > 5 && !blanks, `${pics} 张，缺 ${blanks} 张`);
  },
  async () => {
    const p = await open({ width: 900, height: 560, bare: true }),
      pose = () =>
        p.evaluate(() => {
          const s = demo.scenes.find((q) => q.id === "garden");
          demo.pose(...s.look, true);
          demo.uniforms.uWindWent.value = 0;
        }),
      /* 风和蝴蝶停不到同一刻，只看有没有哪一大块不对 */
      shot = async () => {
        await settle(p);
        await p.waitForTimeout(1500);
        await pose();
        return pixels(p);
      };
    await p.evaluate(() => {
      const { doc } = demo.scenes.find((q) => q.id === "garden"),
        d = structuredClone(doc);
      d.scene.wind = false;
      demo.load(d);
    });
    await p.waitForTimeout(900);
    const before = await shot();
    await p.reload();
    await p.waitForTimeout(2600);
    await p.evaluate(() => demo.bare(true));
    await p.waitForTimeout(900);
    const n = differ(before, await shot(), 24);
    check("重新打开，影子、灯、地面都和关之前一样", n < 1350, n);
  },
);
