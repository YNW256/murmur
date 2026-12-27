/** 夜空：银河首尾接得上；画质一档比一档多；黄昏一颗颗出来，天亮前一颗颗回去；转镜头时每一颗都稳；水里也有 */
import { check, open, suite } from "./kit.mjs";
import { freeze, jump } from "./clock.mjs";
import { bundle } from "./node.mjs";

/* ---------- 银河那张图，不用开浏览器 ---------- */
const { ACROSS, REACH, TALL, paintGalaxy, washAt } = await bundle(
  `export * from "ROOT/src/engine/sky/galaxy";`,
);
{
  let far = 0;
  for (let lat = -REACH; lat <= REACH; lat += 0.5) {
    const a = washAt(1e-7, lat),
      b = washAt(1 - 1e-7, lat);
    for (const k of ["outer", "inner", "heart", "warm"]) far = Math.max(far, Math.abs(a[k] - b[k]));
  }
  check("银河绕天一圈，头尾接得上", far < 0.001, far.toExponential(1));
  const g = paintGalaxy();
  let rests = 0,
    q = g.next();
  for (; !q.done; q = g.next()) rests++;
  const px = q.value,
    at = (x, y) => px[(((y + TALL) % TALL) * ACROSS + ((x + ACROSS) % ACROSS)) * 4 + 3];
  check("分成一小段一小段画，不占住开场", rests >= 60, `歇 ${rests} 次`);
  let rim = 0,
    step = 0,
    most = 0;
  for (let x = 0; x < ACROSS; x++) {
    rim = Math.max(rim, at(x, 0), at(x, TALL - 1));
    for (let y = 0; y < TALL - 1; y++) {
      most = Math.max(most, at(x, y));
      step = Math.max(step, Math.abs(at(x, y) - at(x + 1, y)), Math.abs(at(x, y) - at(x, y + 1)));
    }
  }
  check("上下边化干净，没有一道切口", rim === 0, `${rim}`);
  check("颜料的边是软的，挨着的两点差得不多", step < 90 && most > 120, `最多差 ${step}，最厚 ${most}`);
}

const small = { width: 900, height: 560, bare: true },
  /** 站在草坡上抬头看，满眼是天 */
  stand = async (p, hour, more = {}) => {
    await freeze(p);
    await p.evaluate(
      async ([hour, more]) => {
        for (const [k, v] of Object.entries({
          "area.size": "meadow",
          "day.plain": false,
          "day.time": hour,
          "day.flies": 0,
          "day.mist": 0,
          "day.puffs": 0,
          "area.woods": 0,
          "scene.ball": false,
          "scene.wind": false,
          ...more,
        }))
          demo.set(k, v);
        demo.stage.warmed = true;
        await tick.settle();
        demo.pose([1.3, 0.35, 2.7], [0, 1.1, 0], true);
        await tick.pass(300);
        /* 着色器在后台编，银河趁闲着画：等它们真的备好 */
        for (
          let i = 0;
          i < 300 && (i < 5 || !stars().uGalaxy || stars().shown < 1 || stars().inked < 1);
          i++
        ) {
          demo.stage.requestRender();
          await tick.step();
          await new Promise((r) => setTimeout(r, 20));
        }
      },
      [hour, more],
    );
  },
  /** 在网页里看星星这会儿怎么样 */
  peek = (p) =>
    p.addInitScript(() => {
      window.stars = () => {
        const { stars } = demo.mood,
          u = stars.mesh.material.uniforms;
        return {
          on: stars.mesh.visible,
          many: u.uNight.value.x,
          bright: u.uNight.value.y,
          river: u.uNight.value.z,
          drawn: stars.mesh.geometry.instanceCount,
          uGalaxy: !!u.uGalaxy.value,
          shown: stars.shown,
          inked: stars.inked,
        };
      };
    });

const tiers = async () => {
  const p = await open(small);
  await peek(p);
  await p.reload();
  await p.waitForTimeout(2600);
  await stand(p, 22);
  const at = async (id) =>
    p.evaluate(async (id) => {
      demo.quality.pick(id);
      await tick.settle();
      demo.stage.render();
      return stars();
    }, id);
  const [low, mid, high] = [await at("smooth"), await at("balanced"), await at("fine")];
  check(
    "流畅、均衡、精细，星星一档比一档多",
    low.drawn > 1000 && low.drawn < mid.drawn && mid.drawn < high.drawn,
    [low, mid, high].map((s) => s.drawn).join(" < "),
  );
  check(
    "流畅没有银河，均衡淡一点，精细最全",
    low.river === 0 && mid.river > 0.2 && mid.river < high.river,
    [low, mid, high].map((s) => s.river.toFixed(2)).join(" < "),
  );
  /* 自动档升降：不是一下子换掉 */
  const steps = await p.evaluate(async () => {
    const { quality } = demo;
    quality.pick("auto");
    quality.level = 1;
    quality.aim(true);
    const out = [quality.now.stars];
    quality.level = 8;
    quality.aim(false);
    for (let i = 0; i < 180; i++) {
      demo.stage.requestRender();
      await tick.step();
      out.push(quality.now.stars);
    }
    quality.pick("balanced");
    return out;
  });
  check(
    "自动档换一级，星星慢慢多起来",
    steps[0] === 0 && steps.at(-1) === 1 && steps.every((v, i) => !i || v - steps[i - 1] < 0.03),
    `${steps[0]} → ${steps.at(-1)}`,
  );
  /* 出齐以后，别的都停着，就不为了眨眼一直画 */
  const idle = await p.evaluate(async () => {
    await tick.settle();
    await tick.pass(4000);
    const n = __eyes.frames;
    await tick.pass(1000);
    return [__eyes.frames - n, stars().on];
  });
  check("别的都停着，星星自己不多画一帧", idle[0] === 0 && idle[1], `${idle[0]} 帧`);
  /* 滑块、默认光、白天 */
  const off = await p.evaluate(async () => {
    const out = {};
    demo.set("day.stars", 0);
    await tick.settle();
    out.slider = stars().on;
    demo.set("day.stars", 0.7);
    demo.set("day.plain", true);
    await tick.settle();
    out.plain = stars().on;
    demo.set("day.plain", false);
    demo.set("day.time", 12);
    await tick.settle();
    out.noon = stars().on;
    return out;
  });
  check("滑块拉到 0、默认光、白天：一片也不画", !off.slider && !off.plain && !off.noon, JSON.stringify(off));
  await p.close();
};

const hours = async () => {
  const p = await open(small);
  await peek(p);
  await p.reload();
  await p.waitForTimeout(2600);
  await p.evaluate(() => demo.quality.pick("fine"));
  await stand(p, 22);
  const run = (l) =>
    p.evaluate(async (l) => {
      const out = [];
      for (const h of l) {
        demo.set("day.time", h);
        for (let i = 0; i < 400 && Math.abs(demo.now.hour - h) > 0.001; i++) await tick.step();
        await tick.settle();
        demo.stage.render();
        out.push(stars().on ? stars().many * stars().bright : 0);
      }
      return out;
    }, l);
  const dusk = await run([18.3, 19.3, 19.8, 20.3, 21]),
    dawn = await run([3, 4, 4.5, 4.9, 6]);
  check(
    "黄昏先出来几颗，慢慢多起来",
    dusk[0] === 0 && dusk[1] > 0 && dusk[1] < 0.1 && dusk.every((v, i) => !i || v > dusk[i - 1]),
    dusk.map((v) => v.toFixed(3)).join(" "),
  );
  check(
    "天亮前反过来，越来越少，天亮就没了",
    dawn[4] === 0 && dawn.every((v, i) => !i || v < dawn[i - 1]),
    dawn.map((v) => v.toFixed(3)).join(" "),
  );
  /* 拖着钟点走过黄昏：哪一帧都不跳 */
  const acts = Array.from({ length: 160 }, (_, i) => [
      2 + i,
      `demo.set("day.time", ${19 + (i + 1) / 80}, false)`,
    ]),
    j = jump(
      await p.evaluate(async (a) => {
        demo.set("day.time", 19);
        for (let i = 0; i < 400 && Math.abs(demo.now.hour - 19) > 0.001; i++) await tick.step();
        await tick.settle();
        return tick.film(a, 200);
      }, acts),
    );
  check("拖着钟点从 19 点走到 21 点，没有一帧突然跳", j.over < 0.6, `比前后多 ${j.over.toFixed(2)} 级`);
  await p.close();
};

/** 时间停着，一点一点转镜头：满天星星加起来多亮，不该忽大忽小 */
const steady = async () => {
  const p = await open(small);
  await peek(p);
  await p.reload();
  await p.waitForTimeout(2600);
  await stand(p, 22);
  const got = await p.evaluate(async () => {
    const { stage, mood, lens } = demo,
      { mesh } = mood.stars,
      still = performance.now();
    performance.now = () => still;
    const W = stage.canvas.width,
      H = Math.round(stage.canvas.height / 2),
      x = new OffscreenCanvas(W, H).getContext("2d", { willReadFrequently: true }),
      shoot = () => {
        stage.render();
        x.drawImage(stage.canvas, 0, 0);
        return x.getImageData(0, 0, W, H).data;
      },
      out = [];
    for (let n = 0; n < 24; n++) {
      const a = 4.2 + n * 0.0006;
      lens.look([-Math.cos(a) * 3, 0.35, -Math.sin(a) * 3], [0, 1.1, 0], true);
      const lit = shoot(),
        { frame } = mood.stars;
      mood.stars.frame = () => {};
      mesh.visible = false;
      const bare = shoot();
      mood.stars.frame = frame;
      let sum = 0;
      for (let i = 1; i < lit.length; i += 4) sum += Math.abs(lit[i] - bare[i]);
      out.push(sum);
    }
    return out;
  });
  const steps = got.slice(1).map((v, i) => Math.abs(v - got[i]) / got[i]);
  check(
    "一点一点转镜头，星星不闪",
    got[0] > 2000 && Math.max(...steps) < 0.02,
    `一步最多差 ${(Math.max(...steps) * 100).toFixed(2)}%`,
  );
  await p.close();
};

/** 低头只看水，看不见天：水里的星星要跟着滑块有、没有 */
const water = async () => {
  const p = await open(small);
  await freeze(p);
  const said = await p.evaluate(async () => {
    const d = structuredClone(demo.origin);
    Object.assign(d.scene, { wind: false, ball: false, water: false });
    Object.assign(d.day, { plain: false, time: 22, flies: 0, puffs: 0, mist: 0, stars: 1 });
    d.paint.strokes = "@pond~20~1~95 0,30";
    demo.load(d);
    await tick.settle();
    demo.pose([0.5, 1.4, 2.1], [0, 0, 0.4], true);
    return tick.differs("day.stars", 1, 0);
  });
  check("水里也映着星星", said === "变", said);
  await p.close();
};

await suite({ title: "夜空", together: 2 }, tiers, hours, steady, water);
