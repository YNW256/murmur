/**
 * 夜里当场换到有灯火的一处：头一两秒，草和地的新着色器还没编好，旧的那份先顶着。
 * 灯光和萤火虫合用一张图，旧的那份也要认得哪块是谁的，不然会把灯光当成萤火虫，草上一大片荧光黄。
 */
import { check, open, suite } from "./kit.mjs";

await suite({ title: "灯火", together: 1 }, async () => {
  const p = await open({ width: 900, height: 560, bare: true, reducedMotion: "reduce" }),
    /* 远处那片草，火光照不到，从头到尾该是一个颜色 */
    { out, lit } = await p.evaluate(async () => {
      const raf = () => new Promise((f) => requestAnimationFrame(f)),
        scene = demo.scenes.find((s) => s.id === "m-circle"),
        d = structuredClone(scene.doc),
        out = [],
        lit = () => demo.uniforms.uLampK.value.x > 0.5;
      Object.assign(d.scene, { wind: false, ball: false, shade: false, cloud: false });
      demo.load(d);
      demo.lens.look(...scene.look, true);
      for (let i = 0; i < 700 && !lit(); i++) await raf();
      for (let n = 0; n < 18; n++) {
        const i = new Image();
        i.src = demo.still();
        await i.decode();
        const x = new OffscreenCanvas(108, 45).getContext("2d");
        x.drawImage(i, i.width * 0.26, i.height * 0.38, 108, 45, 0, 0, 108, 45);
        const { data } = x.getImageData(0, 0, 108, 45);
        out.push([0, 1, 2].map((k) => data.reduce((a, v, j) => a + (j % 4 === k ? v : 0), 0) / (108 * 45)));
        await new Promise((f) => setTimeout(f, 90));
      }
      return { out: out.map((c) => c.map(Math.round)), lit: lit() };
    });
  const last = out.at(-1),
    off = out.map((c) => Math.max(...c.map((v, k) => Math.abs(v - last[k])))),
    worst = off.indexOf(Math.max(...off));
  check("灯是亮的", lit);
  check("头一两秒，远处的草一直是夜里的颜色", off[worst] < 40, `第 ${worst} 张 ${out[worst]}，后来 ${last}`);
  await p.close();
});
