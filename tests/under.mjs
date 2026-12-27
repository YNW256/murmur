/**
 * 低头看草：要和平视时一样，是一片草，不是满眼一粒一粒的；草缝里的地和旁边的草一个颜色，看不出有洞。
 * 量两个数，都只看画面正中那一块：
 *   起伏    抹掉比叶子大的深浅以后，剩下的明暗差多少（Lab 的 L）
 *   差多少  露出来的地，和它身边一小圈草叶的平均色差多少（Lab）
 */
import { check, differ, open, pixels, suite } from "./kit.mjs";
import { freeze } from "./clock.mjs";

/** 站得多远，米 */
const FAR = 3;
const install = (p) =>
  p.evaluate((FAR) => {
    const line = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4),
      f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116),
      lab = (...c) => {
        const [r, g, b] = c.map(line),
          x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047),
          y = f(0.2126 * r + 0.7152 * g + 0.0722 * b),
          z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883);
        return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
      },
      grab = () => {
        demo.stage.render();
        const { canvas: c } = demo.stage,
          x = new OffscreenCanvas(c.width, c.height).getContext("2d", { willReadFrequently: true });
        x.drawImage(c, 0, 0);
        return x.getImageData(0, 0, c.width, c.height);
      },
      /** 名字对得上的那几样，整片涂成一个颜色，位置照旧。返回怎么换回来 */
      dye = (name, ink) => {
        const list = [],
          made = new Map();
        demo.stage.scene.traverse((o) => name.test(o.material?.name ?? "") && list.push([o, o.material]));
        for (const [o, m] of list) {
          if (!made.has(m))
            made.set(
              m,
              new m.constructor({
                vertexShader: m.vertexShader,
                fragmentShader: `void main() { gl_FragColor = vec4(${ink}, 1.0); }`,
                uniforms: m.uniforms,
                defines: { ...m.defines },
                side: m.side,
                vertexColors: m.vertexColors,
                lights: m.lights,
              }),
            );
          o.material = made.get(m);
        }
        return () => list.forEach(([o, m]) => (o.material = m));
      };
    window.look = () => {
      const seen = grab(),
        back = [
          dye(/^leaf-(blade|tile|tile-far|edge)$/, "0.0, 1.0, 0.0"),
          dye(/^(plot-ground|meadow-floor)$/, "0.0, 0.0, 1.0"),
        ];
      const who = grab().data;
      back.forEach((f) => f());
      const { width: w, height: h, data } = seen,
        /* 一米在画面上多少像素；叶子六厘米宽，抹掉半径五厘米以上的深浅 */
        metre = h / (2 * Math.tan((19 * Math.PI) / 180) * FAR),
        R = Math.round(metre * 0.05),
        all = Array.from({ length: 3 }, () => new Float32Array(w * h));
      for (let i = 0; i < w * h; i++)
        lab(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]).forEach((v, k) => (all[k][i] = v));
      const kind = (i) => (who[i * 4 + 2] > 250 ? 0 : who[i * 4 + 1] > 250 ? 1 : -1),
        off = [];
      let sum = 0,
        many = 0,
        bare = 0;
      for (let y = Math.round(h * 0.38); y < h * 0.62; y += 2)
        for (let x = Math.round(w * 0.3); x < w * 0.7; x += 2) {
          const own = [0, 0, 0];
          let mean = 0,
            n = 0,
            leaves = 0;
          for (let v = -R; v <= R; v += 2)
            for (let u = -R; u <= R; u += 2) {
              const i = (y + v) * w + x + u;
              mean += all[0][i];
              n++;
              if (kind(i) !== 1) continue;
              leaves++;
              for (let k = 0; k < 3; k++) own[k] += all[k][i];
            }
          const at = y * w + x;
          sum += (all[0][at] - mean / n) ** 2;
          many++;
          if (kind(at) || leaves < 6) continue;
          bare++;
          off.push(Math.hypot(...own.map((v, k) => all[k][at] - v / leaves)));
        }
      off.sort((a, b) => a - b);
      return { grain: Math.sqrt(sum / many), bare: bare / many, gap: off[off.length >> 1] ?? 0 };
    };
  }, FAR);
/** 摆好一片草，不带花。lamp 是旁边插一支火把 */
const lay = (p, { wide, set, lamp }) =>
  p.evaluate(
    async ({ wide, set, lamp }) => {
      const d = structuredClone(demo.origin),
        [x, z] = wide ? [9, 6] : [0.2, 0.1];
      Object.assign(d.scene, { wind: false, ball: false, shade: false, cloud: false, flow: false });
      Object.assign(d.life, { smoke: 0, bugs: 0, fish: 0, fall: 0 });
      d.plants.flowers = d.plants.foliage = false;
      d.area.shrubs = d.day.flies = d.day.mist = d.day.puffs = 0;
      d.area.size = wide ? "meadow" : "plot";
      d.paint.strokes = lamp ? `@torch~0~3~30 ${Math.round(x * 100 - 110)},${Math.round(z * 100 - 80)}` : "";
      for (const [k, v] of Object.entries(set)) {
        const [a, b] = k.split(".");
        d[a][b] = v;
      }
      demo.load(d);
      await tick.settle();
    },
    { wide, set, lamp },
  );
/** 从 deg 度的俯角看过去，成片感是 merge */
const stand = (p, wide, deg, merge, turn = 14.5) =>
  p.evaluate(
    async ([wide, deg, merge, turn, FAR]) => {
      if (demo.doc.settings.merge !== merge) demo.set("settings.merge", merge);
      const [x, z] = wide ? [9, 6] : [0.2, 0.1],
        h = wide ? demo.meadow.height(x, z) : 0,
        a = (deg * Math.PI) / 180,
        b = (turn * Math.PI) / 180;
      demo.lens.look(
        [x + FAR * Math.cos(a) * Math.sin(b), h + FAR * Math.sin(a), z + FAR * Math.cos(a) * Math.cos(b)],
        [x, h, z],
        true,
      );
      await tick.pass(300);
      await tick.settle();
      demo.uniforms.uWindWent.value = 0;
    },
    [wide, deg, merge, turn, FAR],
  );

const LIGHTS = {
    白天: { set: { "day.time": 10 } },
    黄昏: { set: { "day.time": 17.8 } },
    夜里: { set: { "day.time": 21.5 } },
    灯下: { set: { "day.time": 21.5 }, lamp: true },
    秋天的灯下: { set: { "day.time": 21.5, "look.autumn": 1 }, lamp: true },
  },
  of = (n) => n.toFixed(2),
  ground = (wide) => async () => {
    const p = await open({ width: 720, height: 510, bare: true }),
      where = wide ? "草坡" : "小块",
      usual = await p.evaluate(() => demo.origin.settings.merge),
      look = async (deg, merge) => {
        await stand(p, wide, deg, merge);
        return p.evaluate(() => look());
      };
    await freeze(p);
    await install(p);
    for (const [name, how] of Object.entries(LIGHTS)) {
      await lay(p, { wide, ...how });
      const level = await look(25, usual);
      for (const deg of [60, 82]) {
        const raw = await look(deg, 0),
          { grain, gap, bare } = await look(deg, usual);
        check(
          `${where}${name}，俯角 ${deg} 度：不是一粒一粒的，和平视时差不多`,
          grain < raw.grain * 0.8 && Math.abs(grain / level.grain - 1) < 0.4,
          `起伏 ${of(grain)}，成片感 0 时 ${of(raw.grain)}，平视 ${of(level.grain)}`,
        );
        check(
          `${where}${name}，俯角 ${deg} 度：草缝里看不出有洞`,
          gap < 3,
          `露 ${(bare * 100).toFixed(0)}%，差 ${of(gap)}，成片感 0 时露 ${(raw.bare * 100).toFixed(0)}%`,
        );
      }
    }
    /* 平视的样子是调好的：默认值时，成片感一点都不碰它 */
    await lay(p, { wide, ...LIGHTS.白天 });
    for (const deg of [12, 25, 39]) {
      await stand(p, wide, deg, 0);
      const raw = await pixels(p, 720, 510);
      await stand(p, wide, deg, usual);
      const n = differ(raw, await pixels(p, 720, 510), 0);
      check(`${where}，俯角 ${deg} 度：默认的成片感，一个像素不变`, n === 0, n);
    }
    /* 镜头转圈，草不许跟着转：俯到底时一动不动；斜着看，跟着偏的那一份比自己倒的小得多 */
    const laid = async (deg, turn) => {
      await stand(p, wide, deg, usual, turn);
      return p.evaluate(() => demo.uniforms.uLay.value.toArray());
    };
    const down = [await laid(82, 0), await laid(82, 130)],
      aslant = [await laid(60, 0), await laid(60, 130)],
      apart = ([a, b]) => Math.hypot(...a.map((v, i) => v - b[i])) / a[0];
    check(`${where}：俯到底转镜头，草不跟着转`, down[0][0] > 0.1 && apart(down) < 0.05, of(apart(down)));
    check(`${where}：斜着看转镜头，草只偏一点点`, apart(aslant) < 0.6, of(apart(aslant)));
    const flat = (await look(25, 1)).grain,
      level = (await look(25, usual)).grain;
    check(`${where}：成片感拉到头，平视也跟着平`, flat < level * 0.85, `${of(level)} → ${of(flat)}`);
  };
await suite({ title: "低头看草", together: 1 }, ground(false), ground(true));
