/**
 * 摆件合在一起画（things/crowd.ts）：和一种种分开画，要一模一样。
 *   账  不开浏览器：两套实例（镜头、影子）共用一处大网格，随便摆上、拿走、多摆几份、改网格、扔掉，
 *       每一步都照显卡的规矩把要画的三角形一个个读出来，和该画的对：不多、不少、不错位
 *   画  开着作品：停着、正在长、正在收、撤回来、拉远、晃着、换料、指着、下雨，同一帧用两种画法各画一遍，
 *       影子也跟着换，逐像素比
 */
import { bundle } from "./node.mjs";
import { check, open, suite } from "./kit.mjs";
import { freeze } from "./clock.mjs";

/* ---------- 账 ---------- */
/** 假的显卡：只记着每个缓冲里有什么 */
const fakeCard = () => {
  const held = new Map(),
    bound = {};
  let seen = [];
  return {
    held,
    FLOAT: 1,
    UNSIGNED_SHORT: 2,
    TRIANGLES: 4,
    COPY_WRITE_BUFFER: "w",
    ELEMENT_ARRAY_BUFFER: "i",
    createBuffer: () => ({}),
    deleteBuffer: (b) => held.delete(b),
    getParameter: () => null,
    bindVertexArray() {},
    bindBuffer: (port, b) => (bound[port] = b),
    bufferData: (port, bytes) => held.set(bound[port], new Uint8Array(bytes)),
    bufferSubData(port, at, data) {
      const to = held.get(bound[port]);
      if (at + data.byteLength > to.length) throw Error("写到外面去了");
      to.set(new Uint8Array(data.buffer, data.byteOffset, data.byteLength), at);
    },
    /** 这一遍画了哪几段 */
    take: () => seen.splice(0),
    more: {
      multiDrawElementsInstancedWEBGL: (_, counts, _a, _b, starts, _c, copies, _d, many) => {
        seen = Array.from({ length: many }, (_, i) => [starts[i], counts[i], copies[i]]);
      },
    },
  };
};
const account = async () => {
  const { T, Rack } = await bundle(`
export * as T from "three";
export { Rack } from "ROOT/src/engine/things/rack";
`);
  let seed = 7;
  const dice = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    pick = (n) => Math.floor(dice() * n),
    gl = fakeCard(),
    renderer = {
      getContext: () => gl,
      extensions: { get: () => gl.more },
      info: { render: { triangles: 0 } },
    },
    dress = Object.fromEntries(
      ["solid", "leafy", "wheel", "cloth", "sail"].map((k) => {
        const m = new T.MeshBasicMaterial();
        return [k, () => m];
      }),
    ),
    racks = [0, 1].map(() => new Rack(dress, true, renderer)),
    mesh = (n, m) => {
      const g = new T.BufferGeometry(),
        idx = Array.from({ length: m * 3 }, (_, i) => (i < n ? i : pick(n)));
      g.setAttribute("position", new T.BufferAttribute(Float32Array.from({ length: n * 3 }, dice), 3));
      g.setIndex(idx);
      return g;
    },
    born = () => ({
      /* 小的多，偶尔来一个占大半份的 */
      solid: dice() < 0.8 ? mesh(3 + pick(dice() < 0.03 ? 40000 : 500), 1 + pick(900)) : undefined,
      leafy: undefined,
      /* 会转的、有布的，每个点存的数不一样，各住各的大网格 */
      spins: dice() < 0.1,
      level: 0,
      n: [0, 0],
      m: [],
    }),
    /** 一个三角形该长什么样：用谁的哪三个点，摆在哪 */
    sign = (p, m) => p.map((v) => v.toFixed(5)).join() + "|" + m.toFixed(3);
  let shapes = [],
    wrong = 0,
    drawn = 0,
    most = 0;
  /** 显卡照着单子画，画出来的每个三角形 */
  const shown = (rack) => {
    const out = [];
    for (const c of rack.group.children) {
      if (!c.starts || !c.visible) continue;
      c.ready(c.material);
      c.pour(renderer);
      const { position, aWho } = c.geometry.attributes,
        P = new Float32Array(gl.held.get(position.buffer).buffer),
        W = new Float32Array(gl.held.get(aWho.buffer).buffer),
        I = new Uint16Array(gl.held.get(c.geometry.index.buffer).buffer),
        { data, width } = c.roster.value.image;
      for (const [start, count, copies] of gl.take())
        for (let k = 0; k < copies; k++)
          for (let i = start / 2; i < start / 2 + count; i += 3) {
            const at = [I[i], I[i + 1], I[i + 2]];
            /* 垫上去凑数的，没有面积 */
            if (at[0] === at[1] && at[1] === at[2]) continue;
            const seat = W[at[0]] + k,
              o = ((seat >> 6) * width + (seat & 63) * 5) * 4;
            if (at.some((v) => W[v] !== W[at[0]])) wrong++;
            out.push(
              sign(
                [...at].flatMap((v) => [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]]),
                data[o + 12],
              ),
            );
          }
    }
    return out.sort();
  };
  const due = (which) => {
    const out = [];
    for (const s of shapes) {
      const g = s.solid ?? s.leafy,
        P = g.attributes.position.array,
        I = g.index.array;
      for (let k = 0; k < s.n[which]; k++)
        for (let i = 0; i < I.length; i += 3) {
          const at = [I[i], I[i + 1], I[i + 2]];
          if (at[0] === at[1] && at[1] === at[2]) continue;
          out.push(
            sign(
              at.flatMap((v) => [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]]),
              s.m[k],
            ),
          );
        }
    }
    return out.sort();
  };
  for (let step = 0; step < 60; step++) {
    /* 来几种新的，扔几种旧的，剩下的多摆几份、少摆几份 */
    for (let i = pick(12); i >= 0; i--) {
      const s = born();
      if (!s.solid) s.leafy = mesh(3 + pick(300), 1 + pick(400));
      if (dice() < 0.1) (s.solid ?? s.leafy).userData.panes = [1];
      shapes.push(s);
    }
    if (step % 5 === 4 || step === 55)
      shapes = shapes.filter((s) => {
        if (dice() < (step === 55 ? 0 : 0.6)) return true;
        (s.solid ?? s.leafy).dispose();
        return false;
      });
    for (const s of shapes) {
      if (dice() < 0.5) s.n[0] = dice() < 0.3 ? 0 : dice() < 0.7 ? 1 : 1 + pick(40);
      if (dice() < 0.2) s.n[1] = pick(6);
      if (dice() < 0.2) s.n = [0, 0];
      /* 台上没人用了：地方不够时会先腾出来。影子那一套可能还没重挑、还画着它，那就不能动 */
      s.idle = !s.n[0] && !s.n[1];
      while (s.m.length < 41) s.m.push(Math.round(dice() * 1e5) / 100);
      if (dice() < 0.1) {
        const a = (s.solid ?? s.leafy).attributes.position;
        a.array[pick(a.array.length)] = dice();
        a.needsUpdate = true;
      }
    }
    /* 影子那一套隔几步才重挑一回：中间镜头那边怎么折腾，它画出来的都不能变 */
    for (const w of step % 3 ? [0] : [0, 1]) {
      racks[w].begin();
      for (const s of shapes)
        for (let k = 0; k < s.n[w]; k++) {
          const m = new T.Matrix4().setPosition(s.m[k], 0, 0);
          racks[w].add(s, m.elements, new T.Color(), 1, k + 1);
        }
      racks[w].end();
      racks[w].want = due(w);
    }
    const [a, b] = racks.map((r, w) => (w && step % 3 ? undefined : [shown(r), r.want]));
    for (const q of [a, b]) {
      if (!q) continue;
      drawn += q[0].length;
      if (q[0].length !== q[1].length || q[0].some((v, i) => v !== q[1][i])) wrong++;
    }
    /* 没重挑的那一回：扔掉的不能还画着，别的照旧 */
    if (step % 3 && step % 5 !== 4) {
      const still = shown(racks[1]);
      if (still.length > racks[1].want.length) wrong++;
    }
    most = Math.max(most, gl.held.size);
  }
  check(
    "账：摆上、拿走、多摆、改网格、扔掉，画的三角形一个不多一个不少",
    !wrong && drawn > 1e6,
    `${wrong} 步不对，一共对了 ${drawn} 个`,
  );
  check(
    "账：都扔掉以后，大网格还给了显卡",
    gl.held.size <= 64 && most > gl.held.size,
    `${gl.held.size}，最多时 ${most}`,
  );
};

/* ---------- 画 ---------- */
/** 同一帧两种画法各画一遍。返回差 8 级以上的占万分之几；bare 是两种都不画时差多少，用来证明真的画了 */
const both = (p) =>
  p.evaluate(() => {
    const { things, ghost, cast, stage } = demo,
      racks = [things, ghost].flatMap((t) => [
        t.view,
        ...[...t.shades].flatMap(([name, r]) => (name === "near" || name === "far" ? [r] : [])),
      ]),
      way = (joined, apart) => {
        for (const r of racks) {
          /* 一种一个的那些平常不在台上 */
          if (apart) r.group.add(r.parts);
          else r.parts.removeFromParent();
          for (const m of r.group.children) if (m.starts) m.layers.mask = joined ? 1 : 0;
        }
      },
      c = document.createElement("canvas"),
      x = c.getContext("2d", { willReadFrequently: true }),
      shot = () => {
        cast.renew();
        stage.sun.shadow.needsUpdate = true;
        /* 水里的倒影隔几帧才画一次：多画几遍，等它也换过来 */
        for (let i = 0; i < 6; i++) stage.render();
        c.width = stage.canvas.width;
        c.height = stage.canvas.height;
        x.drawImage(stage.canvas, 0, 0);
        return x.getImageData(0, 0, c.width, c.height).data;
      },
      unlike = (a, b) => {
        let n = 0;
        for (let i = 0; i < a.length; i += 4)
          if (Math.max(...[0, 1, 2].map((k) => Math.abs(a[i + k] - b[i + k]))) > 8) n++;
        return (n / a.length) * 4e4;
      };
    way(false, false);
    const none = shot();
    way(true, false);
    const a = shot();
    way(false, true);
    const b = shot();
    way(true, false);
    cast.renew();
    return { off: unlike(a, b), bare: unlike(a, none) };
  });
const same = async (p, name, least = 20) => {
  const { off, bare } = await both(p);
  check(
    `画：${name}，两种画法一样`,
    off < 1 && bare > least,
    `差 ${off.toFixed(2)}/万，不画的话差 ${bare.toFixed(0)}/万`,
  );
};
const stand = async (p) => {
  await p.evaluate(async () => {
    /* 着色器都备好，东西才上得了台 */
    await tick.settle();
    await tick.dressed();
  });
};
const HOUSE =
    "@cottage~20~5~86 -40,-20;@round-tree~0~3~80 95,-60;@boulder~0~7~50 90,50;@boulder~0~8~50 60,95",
  put = (p, strokes) => p.evaluate((s) => demo.set("paint.strokes", s), strokes),
  pass = (p, ms) => p.evaluate((ms) => tick.pass(ms), ms);

await suite(
  { title: "合在一起画", together: 1 },
  account,
  async () => {
    const p = await open({
      width: 900,
      height: 620,
      calm: true,
      bare: true,
      camera: [
        [2.4, 1.9, 4.6],
        [0, 0.4, 0],
      ],
    });
    await freeze(p);
    await put(p, HOUSE);
    await stand(p);
    await same(p, "停着");
    await put(p, HOUSE + ";@bush~0~5~40 -110,80;@cherry-tree~0~3~80 0,60");
    await pass(p, 260);
    await same(p, "正在长");
    await stand(p);
    await same(p, "长好了");
    await put(p, HOUSE);
    await pass(p, 90);
    await same(p, "正在收");
    await stand(p);
    await same(p, "收完了");
    await put(p, "@boulder~0~7~50 90,50");
    await stand(p);
    await same(p, "只剩一块石头", 5);
    await put(p, HOUSE);
    await stand(p);
    await same(p, "又都摆回来");
    await p.evaluate(() => {
      const { sway } = demo.life;
      for (const u of sway.units.values()) sway.kick(u, 1.6, 0.5, 1);
    });
    await pass(p, 200);
    await same(p, "晃着");
    await stand(p);
    await p.evaluate(() => demo.things.glow([demo.things.standing[0]]));
    await pass(p, 80);
    await same(p, "指着，正亮起来");
    await p.evaluate(() => demo.things.glow([]));
    await put(p, HOUSE.replace("@cottage~20~5~86", "@cottage~20~5~86~wall=2"));
    await pass(p, 300);
    await same(p, "正在换料");
    await stand(p);
    await same(p, "换好了");
    await p.evaluate(() => demo.set("weather.rain", 0.8));
    await pass(p, 1500);
    await same(p, "下着雨");
  },
  async () => {
    const p = await open({ width: 900, height: 620, bare: true });
    await freeze(p);
    for (const name of ["黄昏的院子", "湖边的小船", "冬日集市", "山丘上的城堡", "山坡上的风车", "林间营地"]) {
      await p.evaluate((name) => {
        const s = demo.scenes.find((s) => s.name === name);
        demo.load(s.doc);
        demo.pose(...s.look, true);
      }, name);
      await stand(p);
      await same(p, name);
      await p.evaluate(() => {
        const [f, t] = demo.lens.view;
        demo.lens.look(
          f.map((v, i) => t[i] + (v - t[i]) * 1.8),
          t,
          true,
        );
      });
      await pass(p, 500);
      await same(p, name + "，拉远了");
    }
  },
);
