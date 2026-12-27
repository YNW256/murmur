/** 中午和默认光：默认光不管几点都是同一张；开关它是两套光化过去，不闪；中午也要柔和，早晚一点不受牵连 */
import { check, open, suite } from "./kit.mjs";
import { freeze, jump } from "./clock.mjs";
import { TURF, gap, small, stand } from "./turf.mjs";

const plain = async () => {
  const p = await open(small);
  await freeze(p);
  for (const name of ["林边小屋", "夜里的灯"]) {
    await stand(p, name, 12);
    const bad = await p.evaluate(async () => {
      const shot = async () => {
        await tick.settle();
        return demo.still();
      };
      demo.set("day.plain", true);
      const was = await shot(),
        out = [];
      for (const h of [0, 4.8, 6.3, 9.5, 12, 14, 17.8, 18.9, 21]) {
        demo.set("day.time", h);
        if ((await shot()) !== was) out.push(h);
      }
      return out;
    });
    check(`${name}：开着默认光，几点都是同一张`, !bad.length, bad.join("、"));
  }
  for (const h of [6.3, 12, 17.8, 18.7, 22]) {
    await p.evaluate(async (h) => {
      demo.set("day.plain", false);
      demo.set("day.time", h);
      await tick.settle();
    }, h);
    for (const on of [true, false]) {
      const j = jump(
        await p.evaluate(([f, n]) => tick.film([[2, f]], n), [`demo.set("day.plain", ${on})`, 110]),
      );
      check(
        `${h} 点${on ? "打开" : "关掉"}默认光，没有一帧突然跳`,
        j.over < 3,
        `最大一步 ${j.of.toFixed(1)} 级，比前后多 ${j.over.toFixed(1)}`,
      );
      await p.evaluate(() => tick.settle());
    }
  }
  await p.close();
};

/** 系统里关了动画的，按下去就该立刻换好 */
const still = async () => {
  const p = await open({ ...small, reducedMotion: "reduce" });
  await freeze(p);
  await stand(p, "林边小屋", 18.4);
  const [on, off] = await p.evaluate(async () => {
    const u = demo.uniforms,
      out = [];
    for (const v of [true, false]) {
      demo.set("day.plain", v);
      for (let i = 0; i < 4; i++) await tick.step();
      out.push(u.uShadeInk.value.w);
    }
    return out;
  });
  check("关了动画，默认光一按就换好", on === 0 && off > 0.3, `${on} ${off.toFixed(2)}`);
  await p.close();
};

/** 中午近处草地的亮暗差：不过默认光的 1.35 倍。滑块拉到头也不能过两倍 */
const soft = async () => {
  const p = await open(small);
  await freeze(p);
  for (const [name, boxes] of Object.entries(TURF)) {
    await stand(p, name, 12);
    const was = await gap(p, boxes, { plain: true });
    for (const h of [10, 12, 14]) {
      const is = await gap(p, boxes, { plain: false, time: h });
      check(
        `${name} ${h} 点，近处草地的亮暗差是默认光的 1.35 倍以内`,
        is <= was * 1.35,
        `${(is / was).toFixed(2)} 倍`,
      );
    }
    const far = await gap(p, boxes, { time: 12, peak: 80, firm: 1.5, taper: 1.5, punch: 1.5 });
    check(`${name}：四根滑块全拉到头，也不发硬`, far <= was * 2, `${(far / was).toFixed(2)} 倍`);
  }
  await p.close();
};

/** 每根从头拉到尾：每一步都只变一点点，一头和另一头又看得出不同；早晚不受牵连 */
const knobs = async () => {
  const p = await open(small);
  await freeze(p);
  await stand(p, "林边小屋", 12);
  for (const [path, name, from, to] of [
    ["day.peak", "正午太阳高度", 45, 80],
    ["day.firm", "影子清晰度", 0, 1.5],
    ["day.taper", "近实远虚", 0, 1.5],
    ["day.punch", "正午反差", 0, 1.5],
  ]) {
    const [most, whole, idle] = await p.evaluate(
      async ([path, from, to]) => {
        const x = new OffscreenCanvas(720, 450).getContext("2d", { willReadFrequently: true }),
          shot = async (v) => {
            demo.set(path, v);
            await tick.settle();
            demo.stage.render();
            x.drawImage(demo.stage.canvas, 0, 0, 720, 450);
            return x.getImageData(0, 0, 720, 450).data;
          },
          apart = (a, b) => a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / (720 * 450 * 3),
          usual = path.split(".").reduce((o, k) => o[k], demo.doc),
          list = [];
        for (let i = 0; i <= 14; i++) list.push(await shot(from + ((to - from) * i) / 14));
        const steps = list.slice(1).map((a, i) => apart(a, list[i])),
          idle = [];
        for (const h of [8, 9.5, 15, 17.8, 21, 2]) {
          demo.set("day.time", h);
          if ((await tick.differs(path, from, to)) !== "没变") idle.push(h);
        }
        demo.set("day.time", 12);
        await shot(usual);
        return [Math.max(...steps), apart(list[0], list[14]), idle];
      },
      [path, from, to],
    );
    check(
      `${name}：一路拉过去，没有哪一步突然变`,
      most < Math.max(0.9, whole * 0.3),
      `最大一步 ${most.toFixed(2)} 级`,
    );
    check(`${name}：两头看得出不同`, whole > 0.08, `差 ${whole.toFixed(2)} 级`);
    check(`${name}：9.5 点以前、15 点以后、夜里都不受牵连`, !idle.length, idle.join("、"));
  }
  await p.close();
};

const drag = async () => {
  const p = await open(small);
  await freeze(p);
  for (const name of ["林边小屋", "湖心的桥"]) {
    await stand(p, name, 9);
    const acts = Array.from({ length: 130 }, (_, i) => [
        2 + i,
        `demo.set("day.time", ${9 + (i / 129) * 6.6}, false)`,
      ]),
      j = jump(await p.evaluate(([a, n]) => tick.film(a, n), [acts, 160]));
    check(`${name}：从 9 点拖到 15 点半，没有一帧突然跳`, j.over < 1.5, `比前后多 ${j.over.toFixed(1)} 级`);
  }
  await p.close();
};

await suite({ title: "中午", together: 2 }, plain, still, soft, knobs, drag);
