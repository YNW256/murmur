/** 画质：四档、目标帧率、单独调，存在这台电脑上、不混进场景；每一档真的画得更省。升降的规矩见 auto.mjs */
import { check, open, suite } from "./kit.mjs";

const at = (p, f, a) => p.evaluate(f, a),
  state = (p) =>
    at(p, () => {
      const { mode, target, dials, now } = demo.quality;
      return { mode, target, dials: { ...dials }, now: { ...now } };
    }),
  put = (p, path, v) => at(p, ([path, v]) => demo.set(path, v), [path, v]),
  again = async (p) => {
    await p.reload();
    await p.waitForTimeout(2600);
  };

await suite(
  { title: "画质", together: 2 },
  async () => {
    const p = await open({ width: 1280, height: 860, calm: true });
    const usual = (await state(p)).now;
    /* 测试都钉在均衡上，先忘掉它，看头一回来的人是什么样 */
    await at(p, () => localStorage.removeItem("murmur.device"));
    await again(p);
    let q = await state(p);
    check("头一回来：自动，盯着六十帧", q.mode === "auto" && q.target === 60 && q.now.fps === 60);
    const doc = await at(p, () => JSON.stringify(demo.doc)),
      depth = await at(p, () => demo.depth());
    await put(p, "quality.mode", "smooth");
    q = await state(p);
    check("换到流畅：当场糊一点", q.now.sharp === 1.25 && q.now.fps === 0);
    check(
      "不改场景，也不占撤销",
      (await at(p, () => JSON.stringify(demo.doc))) === doc && (await at(p, () => demo.depth())) === depth,
    );
    await at(p, () => demo.load(demo.scenes[0].doc));
    await p.waitForTimeout(300);
    check("换一处小景，档位不变", (await state(p)).mode === "smooth");
    await again(p);
    check("关掉再打开还记得", (await state(p)).mode === "smooth" && (await state(p)).dials.sharp === 1.25);
    await put(p, "quality.mode", "balanced");
    q = await state(p);
    check(
      "均衡就是一直以来的画面",
      Object.keys(usual).every((k) => q.now[k] === usual[k]),
    );
    await put(p, "quality.sharp", 1);
    q = await state(p);
    check("单独调一样，就不算哪一档，别的不动", !q.mode && q.now.sharp === 1 && q.now.grass === 1);
    await again(p);
    q = await state(p);
    check("自己调的也记得", !q.mode && q.dials.sharp === 1);
    await put(p, "quality.mode", "auto");
    await put(p, "quality.target", "30");
    await again(p);
    q = await state(p);
    check("自动和目标帧率也记得", q.mode === "auto" && q.target === 30 && q.now.fps === 30);

    await put(p, "quality.wheel", "mouse");
    await again(p);
    check("滚轮定死是鼠标，也记得", await at(p, () => demo.lens.fixed === "mouse"));
  },
  async () => {
    /* 画的东西多少，看三角形：精细 > 均衡 > 流畅 */
    const p = await open({ width: 1100, height: 700, calm: true, seeing: true });
    await at(p, () => {
      const d = structuredClone(demo.origin);
      Object.assign(d.area, { size: "meadow", woods: 0.6 });
      demo.load(d);
      demo.look("远望", true);
    });
    await p.waitForFunction(() => demo.settled(), null, { timeout: 15000 });
    const tris = {};
    for (const id of ["fine", "balanced", "smooth"]) {
      await at(p, (id) => demo.quality.pick(id), id);
      await p.waitForTimeout(1500);
      tris[id] = await at(p, () => {
        demo.stage.render();
        return demo.stage.renderer.info.render.triangles;
      });
    }
    const list = Object.values(tris);
    check(
      "一档比一档省",
      list.every((v, i) => !i || v < list[i - 1]),
      list.map((v) => Math.round(v / 1e4) + " 万").join(" > "),
    );
    /* 光束：黄昏要算；天黑以后算出来不到半级，就不经过那一道 */
    const beams = await at(p, async () => {
      const { after } = demo.stage,
        out = [];
      demo.quality.pick("balanced");
      for (const time of [17.8, 21.5]) {
        demo.set("day.plain", false);
        demo.set("day.time", time);
        for (let i = 0; i < 80 && (i < 15 || !demo.settled()); i++)
          await new Promise((r) => setTimeout(r, 100));
        out.push(after.on);
      }
      return out;
    });
    check("光束：黄昏有，天黑以后不白算", beams[0] && !beams[1], String(beams));
    /* 真的跑起来：三十帧要一帧一帧隔得一样 */
    const gaps = await at(p, async () => {
      const { stage, quality } = demo,
        was = stage.onFrame,
        l = [];
      quality.pick("auto");
      quality.target = 30;
      stage.movers.push(() => !!stage.onFrame);
      await new Promise((r) => setTimeout(r, 1500));
      stage.onFrame = function (g) {
        l.push(g * 1000);
        was.call(this, g);
      };
      stage.requestRender();
      await new Promise((r) => setTimeout(r, 3000));
      stage.onFrame = was;
      return l.slice(1);
    });
    const off = gaps.filter((g) => Math.abs(g - 1000 / 30) > 3).length;
    check(
      "三十帧：每帧都隔三十三毫秒",
      gaps.length > 70 && off < gaps.length * 0.06,
      `${gaps.length} 帧，${off} 帧不匀`,
    );
  },
);
