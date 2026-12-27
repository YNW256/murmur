/** 远近分级：离多远该用几级、画面小的早换、换的那一下看不出来、推来推去不来回闪 */
import { check, differ, open, pixels, settle, spot, stroke, suite } from "./kit.mjs";

/** 中间那块地上的草此刻各级画着多少片 */
const plot = (p) =>
    p.evaluate(() => {
      const out = [0, 0, 0, 0];
      demo.stage.render();
      const { grass } = demo.garden;
      for (const { mesh } of [...grass.batches, ...(demo.now.edge ? [demo.now.edge.batch] : [])])
        for (const m of mesh.children) if (m.visible) out[m.userData.level] += m.count;
      return out;
    }),
  /** 草坡上此刻各级画着多少个面 */
  slope = (p) => p.evaluate(() => (demo.stage.render(), [...demo.meadow.stats.faces])),
  view = (p, from, to) => p.evaluate(([a, b]) => demo.lens.look(a, b, true), [from, to]),
  spread = async (p) => {
    await p.evaluate(() => demo.set("area.size", "meadow"));
    await p.waitForFunction(() => demo.settled() && demo.meadow.wide === 1, null, { timeout: 12000 });
  },
  sum = (l) => l.reduce((a, b) => a + b, 0),
  /** 从 a 推到 b，分 n 步，每一步和上一步差多少；返回最突出的一步是邻居的几倍 */
  jump = (p, near, far, n, at) =>
    p.evaluate(
      async ([near, far, n, at]) => {
        const c = document.createElement("canvas"),
          out = [];
        c.width = 450;
        c.height = 280;
        const x = c.getContext("2d", { willReadFrequently: true });
        let last;
        for (let i = 0; i <= n; i++) {
          const d = near * (far / near) ** (i / n);
          demo.lens.look([at[0] + d * 0.42, at[1] + d * 0.45, at[2] + d * 0.79], at, true);
          demo.stage.render();
          x.drawImage(demo.stage.canvas, 0, 0, 450, 280);
          const px = x.getImageData(0, 0, 450, 280).data;
          if (last) {
            let s = 0;
            for (let k = 0; k < px.length; k++) s += Math.abs(px[k] - last[k]);
            out.push(s);
          }
          last = px;
          if (i % 20 === 0) await new Promise((r) => setTimeout(r, 0));
        }
        let worst = 0;
        for (let i = 2; i < out.length - 2; i++) {
          const [, a, b] = [out[i - 2], out[i - 1], out[i + 1], out[i + 2]].sort((p, q) => p - q);
          worst = Math.max(worst, out[i] / ((a + b) / 2));
        }
        return worst;
      },
      [near, far, n, at],
    );

await suite(
  { title: "远近分级", together: 2 },
  /* 小块 */
  async () => {
    const p = await open({ width: 1280, height: 860, calm: true, bare: true });
    await p.evaluate(() => demo.look("近看", true));
    const near = await plot(p);
    check("凑近看，跟前的草是最细的", near[0] > 2000, near.join());
    const whole = await p.evaluate(() =>
      [...demo.garden.grass.batches, demo.now.edge.batch].reduce((n, b) => n + b.mesh.count, 0),
    );
    await p.evaluate(() => demo.look("整块", true));
    const far = await plot(p);
    check("退到看整块，没有一片还用最细的", !far[0] && far[1] > 0, far.join());
    check("看整块的时候一片不少", sum(far) === whole, `${sum(far)}/${whole}`);
    check(
      "分级图照实说",
      await p.evaluate(() => {
        const t = demo.xray.tally();
        return t[1] > 50000 && t[0] < 20000;
      }),
      (await p.evaluate(() => demo.xray.tally())).join(),
    );
    const worst = await jump(p, 1.6, 11, 150, [0.2, 0.1, 0.2]);
    check("小块从近到远，换级看不出跳", worst < 1.15, "最突出的一步是邻居的 " + worst.toFixed(2) + " 倍");

    /* 停在换级的那条线上，前后挪一丝：同一个地方回来必须一模一样 */
    const at = (d) => view(p, [0, d * 0.64, 1.8 + d * 0.77], [0, 0, 0]);
    await at(6.2);
    await p.waitForTimeout(300);
    const one = await pixels(p),
      a = await plot(p);
    await at(5.2);
    const b = await plot(p);
    await at(6.2);
    check(
      "推过去再拉回来，和原来一样",
      differ(one, await pixels(p), 2) < 20 && a.join() === (await plot(p)).join(),
    );
    check("这一推确实换了级", a.join() !== b.join(), `${a} → ${b}`);

    /* 画过几笔以后次序乱了，照样画得全、照样分级 */
    await p.evaluate(() => demo.look("近看", true));
    await p.evaluate(() => demo.set("paint.strokes", "s40 -40,-90 20,-80 70,-90"));
    await settle(p);
    await p.waitForTimeout(600);
    await p.evaluate(() => demo.look("整块", true));
    const left = await p.evaluate(() =>
        [...demo.garden.grass.batches, demo.now.edge.batch].reduce((n, b) => n + b.mesh.count, 0),
      ),
      drawn = await plot(p);
    check("铺过一笔泥土，剩下的一片不少，也还分级", sum(drawn) === left && !drawn[0], `${drawn} 共 ${left}`);
    /* 真拿画笔铺一道泥土：一棵棵收走以后，草要重新按格子排好，旧的那一份不能还留在台上 */
    await p.evaluate(() => demo.enterMode("brush"));
    await p.waitForTimeout(900);
    await p.evaluate(() => {
      demo.lens.look([1.2, 2.3, 2.6], [0, 0, 0.1], true);
      document.querySelector("#palette .slots button:nth-of-type(2)").click();
    });
    await p.waitForTimeout(300);
    const line = [
      [0.4, 0.9],
      [-0.6, 0.7],
    ];
    await p.mouse.move(...(await spot(p, line[0][0], 0, line[0][1])));
    await p.mouse.down();
    await stroke(p, line, 1.6, 0);
    await p.mouse.up();
    await settle(p);
    await p.waitForTimeout(500);
    await p.evaluate(() => demo.look("整块", true));
    const kept = await p.evaluate(() =>
        [...demo.garden.grass.batches, demo.now.edge.batch].reduce((n, b) => n + b.mesh.count, 0),
      ),
      again = await plot(p);
    check(
      "画笔铺过以后，草少了，画着的一片不多、一片不少",
      kept < left && sum(again) === kept && !again[0],
      `${again} 共 ${kept}，原来 ${left}`,
    );
  },
  /* 草坡 */
  async () => {
    const p = await open({ width: 1280, height: 860, calm: true, bare: true });
    await spread(p);
    await view(p, [9, 17, 22], [0, 0, 0]);
    await p.waitForTimeout(300);
    const [far, mid] = [await slope(p), await plot(p)];
    check("球收着，拉远以后正中没有最细的草", !far[0] && !far[1], far.join());
    check("拉远以后中间那块由坡上的草接班", !sum(mid) && far[2] + far[3] > 0, mid.join());
    await view(p, [2.6, 5.4, 6.2], [0, 0, 0]);
    await p.waitForTimeout(300);
    const both = await plot(p);
    check("半远不近，中间那块和坡上一样已经不是最细", !both[0] && sum(both) > 0, both.join());

    /* 球在场上：只有挨着它的一小圈还用最细的 */
    await p.evaluate(() => {
      demo.set("scene.ball", true);
      demo.toy.show(true);
    });
    await p.waitForTimeout(1500);
    await view(p, [9, 17, 22], [0, 0, 0]);
    await p.waitForTimeout(300);
    const [x, y] = await spot(p, 0, 0, 0),
      hug = await slope(p);
    check(
      "球在场上，它边上的草还是细的，只有一小圈",
      hug[0] > 0 && hug[0] < 200000,
      `${hug} ${x | 0},${y | 0}`,
    );
  },
  /* 手机和桌面站在同一个地方 */
  async () => {
    const faces = [];
    for (const size of [
      { width: 1280, height: 860 },
      { width: 402, height: 714 },
      { width: 780, height: 340 },
    ]) {
      const p = await open({ ...size, calm: true, bare: true });
      await spread(p);
      await view(p, [4.5, 2.1, 7.6], [0, 0.35, -1]);
      await p.waitForTimeout(300);
      await p.evaluate(() => demo.stage.render());
      faces.push(await p.evaluate(() => demo.uniforms.uMeadowLod.value.x));
    }
    check(
      "画面越矮，换级越早",
      faces[1] < faces[0] * 0.9 && faces[2] < faces[1] * 0.7,
      faces.map((v) => v.toFixed(2)).join(),
    );
  },
  /* 摆件：在换级的线上来回挪，只换一次 */
  async () => {
    const p = await open({ width: 1100, height: 860, calm: true, bare: true });
    await p.evaluate(() => demo.load(demo.scenes.find((s) => s.id === "m-lake").doc));
    await settle(p);
    const [first, more] = await p.evaluate(async () => {
      const go = (d) => {
        demo.lens.look([0.3 * d, 0.35 * d, 0.88 * d], [0, 0.4, 0], true);
        demo.stage.render();
      };
      for (let d = 8; d < 24; d += 0.5) go(d);
      demo.things.flush();
      let first = 0,
        more = 0;
      for (let d = 10; d < 22; d += 1) {
        go(d);
        demo.things.flush();
        const a = demo.things.looks;
        go(d + 0.25);
        const b = demo.things.looks;
        for (let k = 0; k < 6; k++) go(d + (k % 2) * 0.25);
        first += b - a;
        more += demo.things.looks - b;
      }
      return [first, more];
    });
    check("摆件在换级的线上来回挪，不来回换", more <= 2, `头一回换 ${first} 次，来回挪又换 ${more} 次`);

    /* 水底并成大格以后，一条边都不能悬空：悬空就是裂缝 */
    const loose = await p.evaluate(() => {
      const w = demo.waters,
        g = w.bed.geometry,
        a = g.index.array,
        { W } = w.sheet,
        { w: cols, dist } = w.shown,
        seen = new Map();
      for (let i = 0; i < g.drawRange.count; i += 3)
        for (let k = 0; k < 3; k++) {
          const [u, v] = [a[i + k], a[i + ((k + 1) % 3)]],
            key = Math.min(u, v) + "," + Math.max(u, v);
          seen.set(key, (seen.get(key) ?? 0) + 1);
        }
      const deep = (k) => dist[((k / W) | 0) * cols + (k % W)] > 0.05;
      return [...seen].filter(([key, n]) => n !== 2 && key.split(",").every((k) => deep(+k))).length;
    });
    check("水底没有裂缝", loose === 0, loose);
  },
);
