/** 面板盖住的那一块不上色：盖稳了才空着，面板边上看不出来，拍图照旧画全，收起来就画回去 */
import { check, open, suite } from "./kit.mjs";

await suite({ title: "盖住的不画", together: 2 }, async () => {
  const p = await open({ width: 1180, height: 820 }),
    at = (f, a) => p.evaluate(f, a),
    /** 屏幕上这一小片，最亮和最暗差多少：空着就是 0。面板先变透明，看它后面。测试直接去取画布，取到的是另画的一张，所以截屏 */
    spread = async (x, y) => {
      const shot = await p.screenshot({ clip: { x, y, width: 40, height: 40 } });
      return at(async (b64) => {
        const im = new Image();
        im.src = "data:image/png;base64," + b64;
        await im.decode();
        const c = new OffscreenCanvas(40, 40).getContext("2d");
        c.drawImage(im, 0, 0, 40, 40);
        const d = c.getImageData(0, 0, 40, 40).data,
          l = Array.from({ length: 1600 }, (_, i) => d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]);
        return Math.max(...l) - Math.min(...l);
      }, shot.toString("base64"));
    };
  await p.addStyleTag({ content: "#book { opacity: 0 !important }" });
  await at(() => {
    demo.set("scene.ball", false);
    demo.lens.look([1.2, 1.3, 1.8], [0, 0, 0], true);
  });
  await p.waitForTimeout(900);
  check("收着的时候都画", (await spread(980, 500)) > 20);
  await at(() => demo.fold(false));
  await p.waitForTimeout(2200);
  const box = await at(() => {
    const { x, y, width, height } = document.querySelector("#book").getBoundingClientRect();
    return { x, y, width, height };
  });
  const blank = await spread(box.x + box.width / 2, box.y + box.height / 2);
  check("盖稳了，后面空着", blank < 3, blank);
  check("面板外头照旧", (await spread(box.x - 120, 500)) > 20);
  const whole = await at(async () => {
    const im = new Image();
    im.src = demo.still();
    await im.decode();
    const c = new OffscreenCanvas(24, 24).getContext("2d");
    c.drawImage(im, im.width * 0.83, im.height * 0.6, 48, 48, 0, 0, 24, 24);
    const d = c.getImageData(0, 0, 24, 24).data;
    return Math.max(...d) - Math.min(...d.filter((_, i) => i % 4 !== 3));
  });
  check("这时候拍图，画的是全的", whole > 20, whole);
  await at(() => demo.set("look.blur", 0.6));
  await p.waitForTimeout(500);
  check("开着虚化就不空着", (await spread(box.x + box.width / 2, box.y + box.height / 2)) > 4);
  await at(() => (demo.set("look.blur", 0), demo.fold(true)));
  await p.waitForTimeout(300);
  check("一收就画回去", (await spread(980, 500)) > 20);
});
