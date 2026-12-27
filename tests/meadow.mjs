/** 大草地：铺开、收回、走远了也能摸、球能滚远、换级看不出跳 */
import { check, differ, leave, open, pixels, roll, settle, stroke, suite } from "./kit.mjs";

const spread = async (p, on = true) => {
    await p.evaluate((on) => demo.set("area.size", on ? "meadow" : "plot"), on);
    await p.waitForFunction((on) => demo.settled() && demo.meadow.wide === (on ? 1 : 0), on, {
      timeout: 12000,
    });
  },
  view = (p, from, to) => p.evaluate(([a, b]) => demo.lens.look(a, b, true), [from, to]);

await suite(
  { title: "大草地", together: 2 },
  async () => {
    const p = await open({ width: 900, height: 600, calm: true, bare: true }),
      small = await pixels(p);
    await spread(p);
    const h = await p.evaluate(() => demo.meadow.height(7, 5)),
      at = [
        [8.2, 1.6, 7.6],
        [7, 0.1, 5],
      ],
      path = [
        [6.6, 4.8],
        [7.4, 5.2],
      ];
    await view(p, ...at);
    await p.waitForTimeout(600);
    check(
      "触摸的范围跟着镜头走",
      await p.evaluate(() => Math.hypot(demo.touch.at.x - 7, demo.touch.at.y - 5) < 0.8),
    );
    const before = await pixels(p);
    await p.evaluate(() => demo.set("touch.mode", "live"));
    await p.waitForTimeout(700);
    await stroke(p, path, 1.2, h + 0.09);
    check("走远了也能摸草", differ(before, await pixels(p)) > 1500);
    await leave(p);
    await p.waitForTimeout(2600);
    check("手移开就站好", differ(before, await pixels(p)) < 30);

    await p.evaluate(() => demo.set("touch.mode", "trace"));
    await p.evaluate(() => demo.set("touch.recover", 60));
    await p.waitForTimeout(700);
    await stroke(p, path, 1.2, h + 0.09);
    await leave(p);
    await p.waitForTimeout(1800);
    await view(p, [7.2, 1.6, 7.6], [6, 0.1, 5]);
    await p.waitForTimeout(700);
    await view(p, ...at);
    await p.waitForTimeout(700);
    check("走开再回来，印子还在原处", differ(before, await pixels(p)) > 1200);

    await p.evaluate(() => demo.toy.smooth());
    await spread(p, false);
    await p.evaluate(() => {
      demo.load(demo.origin);
      demo.look("近看", true);
    });
    await p.waitForTimeout(1800);
    check("收回来和原来一样", differ(small, await pixels(p)) < 20);
  },
  async () => {
    const p = await open({ width: 900, height: 600, bare: true });
    await spread(p);
    await roll(p, 3.2, 0.5, 3.4, 0.6);
    let gap = 0;
    for (let i = 0; i < 12; i++) {
      await p.waitForTimeout(110);
      gap = Math.max(gap, await p.evaluate(() => demo.toy.p.y - demo.toy.restAt(demo.toy.p.x, demo.toy.p.z)));
    }
    check("球在坡上滚，贴着地", gap < 0.12, gap.toFixed(3));
    check("球能滚出中间那块", (await p.evaluate(() => demo.toy.p.x)) > 4);

    /* 找一丛外围的灌木，让球撞过去 */
    const [x, z, id] = await p.evaluate(() => {
      const far = (b) => Math.hypot(b.wild.x, b.wild.z),
        b = demo.things.list
          .filter((q) => q.id.startsWith("wild-bush") && far(q) > 5 && far(q) < 12)
          .sort((a, b) => far(a) - far(b))[0];
      return [b.wild.x, b.wild.z, b.id];
    });
    await view(p, [x + 0.9, 1.3, z + 2.6], [x - 0.1, 0.12, z]);
    await roll(p, x - 1.3, z + 0.15, 2.6, -0.1);
    let near = 9,
      stirred = 0;
    for (let i = 0; i < 9; i++) {
      await p.waitForTimeout(110);
      const [d, on] = await p.evaluate(
        ([x, z, id]) => [
          Math.hypot(demo.toy.p.x - x, demo.toy.p.z - z),
          Math.max(
            ...[...demo.life.sway.units.values()]
              .filter((u) => u.owner === id)
              .map((u) => Math.hypot(u.dx, u.dz)),
          ),
        ],
        [x, z, id],
      );
      near = Math.min(near, d);
      stirred = Math.max(stirred, on);
    }
    check("外围的灌木也会挡住球", near > 0.15, near.toFixed(2));
    check("外围灌木的枝叶会动", stirred > 0.02, stirred.toFixed(3));

    /* 外围长多少、在哪，和从前一样：坡上二十来丛，一根滑块管多少，画笔擦得掉，点得中 */
    const bushes = () =>
        p.evaluate(() => demo.things.list.filter((q) => q.id.startsWith("wild-bush")).length),
      many = await bushes();
    check("坡上自己长着二十来丛", many > 18 && many < 32, many);
    await p.evaluate(() => demo.set("area.shrubs", 1));
    await p.waitForTimeout(2500);
    check("“灌木”调高，长得更多", (await bushes()) > many * 1.6, await bushes());
    await p.evaluate(() => demo.set("area.shrubs", 0));
    await p.waitForTimeout(1500);
    check(
      "调到 0，一丛都没有，花丛还在",
      !(await bushes()) && (await p.evaluate(() => demo.meadow.blooms.batches.some((b) => b.mesh.count > 9))),
    );
    check("只有自己长的灌木时，不用另开一套投影", await p.evaluate(() => !demo.things.casting));
    await p.evaluate(() => demo.set("area.shrubs", 0.5));
    await p.waitForTimeout(2000);
    await p.evaluate(
      ([x, z]) => demo.set("paint.strokes", `e40 ${Math.round(x * 100)},${Math.round(z * 100)}`),
      [x, z],
    );
    await p.waitForTimeout(1500);
    check("橡皮擦得掉外围的一丛", (await bushes()) === many - 1, await bushes());
    await p.evaluate(() => demo.set("paint.strokes", ""));
    await p.waitForTimeout(1500);

    for (let i = 0; i < 7; i++) {
      await p.evaluate((i) => demo.set("area.size", i % 2 ? "meadow" : "plot"), i);
      await p.waitForTimeout(90 + i * 70);
    }
    await p.waitForTimeout(3600);
    check(
      "连着乱点，最后停在对的状态",
      await p.evaluate(
        () =>
          demo.doc.area.size === "plot" &&
          !demo.meadow.wide &&
          !demo.lens.wide &&
          !demo.land.wide &&
          demo.settled(),
      ),
    );
    await spread(p);
    await p.evaluate(() => demo.set("plants.flowers", false));
    await settle(p);
    check(
      "关掉花，远处的花丛也一起收走",
      await p.evaluate(() =>
        demo.meadow.blooms.group.children.every(
          (m) => !/white|pink|yellow/.test(m.name) || !m.visible || !m.count,
        ),
      ),
    );
    await p.evaluate(() => demo.set("area.far", 60));
    await p.waitForFunction(() => demo.meadow.reach === 60 && demo.settled(), null, { timeout: 9000 });
    check("能改大小", true);
  },
  /* 镜头从 1.6 米退到 30 米，每步只退一点点：换级要是跳了，那一步的变化会冒尖 */
  async () => {
    const p = await open({ width: 900, height: 560, calm: true, bare: true });
    await spread(p);
    const steps = await p.evaluate(async () => {
      const c = document.createElement("canvas"),
        out = [];
      c.width = 450;
      c.height = 280;
      const x = c.getContext("2d", { willReadFrequently: true });
      let last;
      for (let i = 0; i <= 170; i++) {
        const d = 1.6 * (30 / 1.6) ** (i / 170);
        demo.lens.look([0.3 + d * 0.42, 0.25 + d * 0.34, 0.4 + d * 0.84], [0.3, 0.15, 0.4], true);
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
      return out;
    });
    let worst = 0;
    for (let i = 2; i < steps.length - 2; i++) {
      const [, a, b] = [steps[i - 2], steps[i - 1], steps[i + 1], steps[i + 2]].sort((p, q) => p - q);
      worst = Math.max(worst, steps[i] / ((a + b) / 2));
    }
    check("远近换级看不出跳", worst < 1.15, "最突出的一步是邻居的 " + worst.toFixed(2) + " 倍");
  },
  /* 绕着小景转：挡在镜头跟前的树让开，转回来又长好；压到最低也不钻进草里 */
  async () => {
    const p = await open({ width: 900, height: 560, calm: true, bare: true }),
      away = () => p.evaluate(() => [...demo.things.bodies.values()].filter((b) => b.aside > 0).length),
      go = async (yaw) => {
        await p.evaluate((yaw) => {
          const { look } = demo.scenes.find((s) => s.id === "m-autumn"),
            [[x, y, z], [u, v, w]] = look,
            c = Math.cos(yaw),
            s = Math.sin(yaw);
          demo.lens.look([u + (x - u) * c + (z - w) * s, y, w - (x - u) * s + (z - w) * c], [u, v, w], true);
        }, yaw);
        await p.waitForTimeout(900);
      };
    await p.evaluate(() => demo.load(demo.scenes.find((s) => s.id === "m-autumn").doc));
    await go(0);
    await settle(p);
    check("小景自己的镜头，一棵树都不少", (await away()) === 0, await away());
    let most = 0;
    for (const deg of [90, 135, 180, 225]) {
      await go((deg * Math.PI) / 180);
      most = Math.max(most, await away());
    }
    check("转到背后，挡着的让开", most > 0, most);
    await go(0);
    check("转回来又长好", (await away()) === 0, await away());
    await p.evaluate(() => demo.lens.look([3, 0.02, 6], [0, 0.1, 0], true));
    const over = await p.evaluate(() => {
      const { x, y, z } = demo.stage.camera.position;
      return y - demo.meadow.height(x, z) - demo.doc.settings.height;
    });
    check("镜头压到最低也在草尖上面", over > 0.05, over);
  },
  /* 对着房子一直放大：停在墙外，往回放马上就动；小景自己的镜头都不受影响 */
  async () => {
    const p = await open({ width: 900, height: 560, calm: true, bare: true }),
      eye = () => p.evaluate(() => demo.stage.camera.position.toArray()),
      inside = () => p.evaluate(() => demo.things.within(...demo.stage.camera.position.toArray()));
    const off = await p.evaluate(async () => {
      const bad = [];
      for (const s of demo.scenes) {
        demo.load(s.doc);
        while (!demo.settled()) await new Promise((r) => setTimeout(r, 60));
        demo.pose(...s.look, true);
        const at = demo.stage.camera.position.toArray();
        if (Math.hypot(...at.map((v, i) => v - s.look[0][i])) > 0.3 && s.doc.area.size === "plot")
          bad.push(s.id);
        if (demo.things.within(...at)) bad.push(s.id + " 在墙里");
      }
      return bad;
    });
    check("自带小景的镜头都在墙外", !off.length, off.join());
    await p.evaluate(() => {
      const s = demo.scenes.find((s) => s.id === "longhouse");
      demo.load(s.doc);
      demo.pose(...s.look, true);
    });
    await settle(p);
    await p.mouse.move(450, 280);
    await p.keyboard.down("Control");
    for (let i = 0; i < 60; i++) await p.mouse.wheel(0, -14);
    await p.waitForTimeout(700);
    check("一直放大，不钻进屋里", !(await inside()));
    const near = await eye();
    for (let i = 0; i < 4; i++) await p.mouse.wheel(0, 14);
    await p.keyboard.up("Control");
    await p.waitForTimeout(700);
    const back = await eye(),
      far = Math.hypot(...back.map((v, i) => v - near[i]));
    check("往回放马上就动", far > 0.2, far.toFixed(2));
  },
);
