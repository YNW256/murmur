/** 量光用的：站到一处、量近处草地的亮暗差。清晨和中午的测试都用 */
export const small = { width: 720, height: 450, bare: true },
  /** 站到一处，镜头摆好，停稳。空草地和草坡不是小景，单独给镜头 */
  stand = (p, name, h) =>
    p.evaluate(
      async ([name, h]) => {
        const s = demo.scenes.find((q) => q.name === name),
          d = structuredClone(s ? s.doc : demo.origin);
        if (name === "草坡") d.area.size = "meadow";
        Object.assign(d.scene, { wind: false, ball: false, shade: false, cloud: false, flow: false });
        Object.assign(d.life, { smoke: 0, bugs: 0, fish: 0, fall: 0 });
        Object.assign(d.day, { time: h, plain: false, flies: 0, stars: 0 });
        demo.load(d);
        await tick.settle();
        const [from, to] =
          s?.look ??
          {
            空草地: [
              [3.35, 4.1, 6.45],
              [0, -0.05, 0.1],
            ],
            草坡: [
              [4.5, 2.1, 7.6],
              [0, 0.35, -1],
            ],
          }[name];
        demo.lens.look(from, to, true);
        await tick.settle();
      },
      [name, h],
    );

/** 近处草地是哪几块，按画面比例 */
export const TURF = {
  林边小屋: [
    [0.04, 0.6, 0.4, 0.76],
    [0.62, 0.64, 0.94, 0.84],
  ],
  山丘上的城堡: [[0.42, 0.76, 0.99, 0.99]],
  空草地: [[0.24, 0.5, 0.74, 0.74]],
  草坡: [[0, 0.7, 1, 1]],
};
/** 抹掉单片叶子以后，亮的一成和暗的一成差几倍。day 是量之前先改的几样 */
export const gap = (p, boxes, day) =>
  p.evaluate(
    async ([boxes, day]) => {
      for (const [k, v] of Object.entries(day)) demo.set("day." + k, v);
      await tick.settle();
      demo.stage.render();
      const [W, H, k] = [720, 450, 7],
        x = new OffscreenCanvas(W, H).getContext("2d", { willReadFrequently: true });
      x.drawImage(demo.stage.canvas, 0, 0, W, H);
      const { data } = x.getImageData(0, 0, W, H),
        line = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4),
        sum = new Float64Array((W + 1) * (H + 1));
      for (let y = 0; y < H; y++)
        for (let i = 0, row = 0; i < W; i++) {
          const j = (y * W + i) * 4;
          row += 0.2126 * line(data[j]) + 0.7152 * line(data[j + 1]) + 0.0722 * line(data[j + 2]);
          sum[(y + 1) * (W + 1) + i + 1] = sum[y * (W + 1) + i + 1] + row;
        }
      const list = [];
      for (const [a, b, c, d] of boxes)
        for (let y = Math.round(b * H); y < d * H; y++)
          for (let i = Math.round(a * W); i < c * W; i++) {
            const [l, r, t, u] = [
                Math.max(0, i - k),
                Math.min(W, i + k),
                Math.max(0, y - k),
                Math.min(H, y + k),
              ],
              at = (q, w) => sum[w * (W + 1) + q];
            list.push((at(r, u) - at(l, u) - at(r, t) + at(l, t)) / ((r - l) * (u - t)));
          }
      list.sort((m, n) => m - n);
      return list[Math.floor(list.length * 0.9)] / list[Math.floor(list.length * 0.1)];
    },
    [boxes, day],
  );
