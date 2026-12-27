/** 清晨自己的那一套：影子不能硬，草面不能碎；别的时辰一个像素不掺；从半夜到上午，土、沙、石、木没有哪样颜色突然跳 */
import { check, open, suite } from "./kit.mjs";
import { freeze, jump } from "./clock.mjs";
import { TURF, gap, small, stand } from "./turf.mjs";

const soft = async () => {
  const p = await open(small);
  await freeze(p);
  for (const [name, boxes] of Object.entries(TURF))
    for (const h of [5.5, 6.6, 8.33]) {
      await stand(p, name, h);
      const was = await gap(p, boxes, { dawn: 0 }),
        is = await gap(p, boxes, { dawn: 1 });
      check(
        `${name} ${h} 点，近处草地的亮暗差不比从前大`,
        is <= was * 1.15,
        `${is.toFixed(2)} 倍，从前 ${was.toFixed(2)} 倍`,
      );
    }
  await p.close();
};

/** 别的时辰，开着和关掉一个像素都不差 */
const rest = async () => {
  const p = await open(small);
  await freeze(p);
  for (const name of ["林边小屋", "山丘上的城堡"]) {
    await stand(p, name, 12);
    const bad = await p.evaluate(async () => {
      const out = [];
      for (const h of [10, 12, 15, 16.5, 17.8, 18.4, 18.65, 18.9, 19.5, 21.5, 2, 4]) {
        demo.set("day.time", h);
        if ((await tick.differs("day.dawn", 1, 0)) === "变") out.push(h);
      }
      return out;
    });
    check(`${name}：10 点到第二天 4 点，清晨那一套一点不掺`, !bad.length, bad.join("、"));
    /* 反过来也得成立：清晨量得出在变，上面那条才算数 */
    const real = await p.evaluate(() => (demo.set("day.time", 6.3), tick.differs("day.dawn", 1, 0)));
    check(`${name}：清晨 6.3 点，开和关看得出不同`, real !== "没变", real);
  }
  const extra = await p.evaluate(async () => {
    const out = [];
    for (const h of [6.3, 12, 17.6, 21]) {
      demo.set("day.time", h);
      await tick.settle();
      const u = demo.uniforms;
      out.push(Math.max(u.uDawnWay.value.length(), u.uDawnMist.value.w, u.uLow.value.x, u.uFlush.value.w));
    }
    return out;
  });
  check(
    "清晨才有的几样，清晨在，别的时辰都是 0",
    extra[0] > 0.3 && extra.slice(1).every((v) => v === 0),
    extra.join(" "),
  );
  await p.close();
};

/** 每三分钟看一眼。[名字, 横, 竖, 取多大一格]，横竖按画面比例。树影会慢慢移过去的地方，取大一点 */
const STUFF = {
  山丘上的城堡: [
    ["石板和缝里的土", 0.27, 0.93, 26],
    ["城墙", 0.6, 0.66],
    ["大石头", 0.18, 0.71],
    ["木门", 0.445, 0.63],
    ["树干", 0.13, 0.62],
  ],
  灯塔和沙滩: [
    ["沙", 0.4, 0.9],
    ["船板", 0.69, 0.71],
    ["灯塔的白墙", 0.57, 0.33],
    ["栈道", 0.15, 0.72],
  ],
};
const steps = async (name) => {
  const p = await open(small);
  await freeze(p);
  await stand(p, name, 4);
  const rows = await p.evaluate(async (list) => {
    const x = new OffscreenCanvas(720, 450).getContext("2d", { willReadFrequently: true }),
      out = list.map(() => []);
    for (let i = 0; i <= 120; i++) {
      demo.set("day.time", 4 + i / 20, false);
      for (let k = 0; k < 6; k++) await tick.step();
      /* 存图会把钟拨走再拨回来，从前泥土因此变成荧光的 */
      if (i % 4 === 0) demo.still();
      demo.stage.render();
      x.drawImage(demo.stage.canvas, 0, 0, 720, 450);
      list.forEach(([, u, v, r = 9], n) => {
        const { data } = x.getImageData(u * 720 - r, v * 450 - r / 1.5, r * 2, r / 0.75),
          sum = [0, 0, 0];
        data.forEach((c, j) => j % 4 < 3 && (sum[j % 4] += c));
        out[n].push(sum.map((c) => c / (data.length / 4)));
      });
    }
    return out;
  }, STUFF[name]);
  rows.forEach((row, n) => {
    const d = row.slice(1).map((c, i) => Math.max(...c.map((v, k) => Math.abs(v - row[i][k])))),
      most = d.reduce((m, v, i) => (v > d[m] ? i : m), 0);
    check(
      `${name}的${STUFF[name][n][0]}：4 点到 10 点，每三分钟只变一点点`,
      d[most] < 12,
      `最多 ${d[most].toFixed(1)} 级，在 ${(4 + most / 20).toFixed(2)} 点`,
    );
  });
  await p.close();
};

const drag = async () => {
  const p = await open(small);
  await freeze(p);
  for (const [name, from, to] of [
    ["林边小屋", 4, 6.4],
    ["山丘上的城堡", 7.9, 10.1],
  ]) {
    await stand(p, name, from);
    const acts = Array.from({ length: 80 }, (_, i) => [
        2 + i,
        `demo.set("day.time", ${from + (i / 79) * (to - from)}, false)`,
      ]),
      j = jump(await p.evaluate(([a, n]) => tick.film(a, n), [acts, 110]));
    check(
      `${name}：从 ${from} 点拖到 ${to} 点，没有一帧突然跳`,
      j.over < 2.5,
      `比前后多 ${j.over.toFixed(1)} 级`,
    );
  }
  await p.close();
};

/** 露珠：镜头转一度，刚才亮着的多半还亮着，只是挪了一点。一转就换一批，看着就是满地噪点 */
const dew = async () => {
  const p = await open({ width: 900, height: 560, bare: true, varied: true });
  await p.evaluate(async () => {
    demo.load(structuredClone(demo.scenes.find((s) => s.id === "kitchen").doc));
    for (let i = 0; i < 200; i++) {
      await new Promise((r) => setTimeout(r, 40));
      if (i > 20 && demo.settled()) break;
    }
  });
  const { lit, kept } = await p.evaluate(async () => {
    const { stage, flies } = demo,
      [e, t] = demo.scenes.find((s) => s.id === "kitchen").look,
      W = 900,
      H = 560,
      c = Object.assign(document.createElement("canvas"), { width: W, height: H }),
      x = c.getContext("2d", { willReadFrequently: true }),
      shot = (a) => {
        const [dx, dz] = [e[0] - t[0], e[2] - t[2]],
          [k, s] = [Math.cos(a), Math.sin(a)];
        demo.lens.look([t[0] + dx * k - dz * s, e[1], t[2] + dx * s + dz * k], t, true);
        /* 有露珠的一张减去没露珠的一张，剩下的就是露珠 */
        const read = (on) => {
          flies.dew.material.visible = on;
          stage.render();
          x.drawImage(stage.canvas, 0, 0, W, H);
          return x.getImageData(0, 0, W, H).data;
        };
        const [a1, a0] = [read(true), read(false)];
        flies.dew.material.visible = true;
        return Uint8Array.from({ length: W * H }, (_, i) => +(a1[i * 4 + 2] - a0[i * 4 + 2] > 24));
      };
    demo.set("scene.wind", false);
    await new Promise((r) => setTimeout(r, 300));
    const A = shot(0),
      B = shot(0.0175),
      R = 12;
    let lit = 0,
      kept = 0;
    for (let j = R; j < H - R; j++)
      for (let i = R; i < W - R; i++) {
        if (!A[j * W + i]) continue;
        lit++;
        let near = false;
        for (let v = -R; v <= R && !near; v++)
          for (let u = -R; u <= R && !near; u++) near = !!B[(j + v) * W + i + u];
        kept += +near;
      }
    return { lit, kept: kept / Math.max(1, lit) };
  });
  check("露珠：转一度，亮着的还是那一批", lit > 40 && kept > 0.8, `${lit} 个像素，留下 ${(kept * 100) | 0}%`);
  await p.close();
};

await suite(
  { title: "清晨", together: 2 },
  soft,
  dew,
  rest,
  ...Object.keys(STUFF).map((n) => () => steps(n)),
  drag,
);
