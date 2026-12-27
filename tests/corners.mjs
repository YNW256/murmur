/** 圆角：套在一起的两道圆角要同心，里面的半径 = 外面的半径 - 中间留的边。差得看得出来的就报 */
import { check, open, suite } from "./kit.mjs";

/** 看一遍眼前的界面，返回哪几处没对齐 */
const uneven = () => {
  const out = new Set();
  /** 一样东西的框，和四个角各多圆。看不见的、直角的没有 */
  const shape = (e) => {
    const r = e.getBoundingClientRect(),
      c = getComputedStyle(e);
    if (r.width < 14 || r.height < 14 || c.visibility === "hidden" || +c.opacity < 0.05) return;
    let q;
    if (e.tagName === "svg") {
      /* 小图自己裁了圆角：找铺满整张的那块底 */
      const wide = e.viewBox?.baseVal?.width ?? 0,
        back = [...e.querySelectorAll("rect")].find((k) => +k.getAttribute("width") >= wide * 0.98);
      if (!back) return;
      q = Array(4).fill(((parseFloat(back.getAttribute("rx")) || 0) * r.width) / wide);
    } else if (
      e.tagName === "IMG" ||
      c.backgroundImage !== "none" ||
      !/, 0\)$|transparent/.test(c.backgroundColor)
    )
      q = ["TopLeft", "TopRight", "BottomRight", "BottomLeft"].map((k) => {
        const v = c[`border${k}Radius`];
        return v.includes("%") ? (r.width * parseFloat(v)) / 100 : parseFloat(v);
      });
    else return;
    q = q.map((v) => Math.min(v, r.width / 2, r.height / 2));
    return q.some((v) => v > 0) ? { r, q } : undefined;
  };
  /* 会动的底纹、歪着放的照片、角上的小标记不算 */
  for (const e of document.querySelectorAll("body *:not(.motifs, .motifs *, .card *, .drawn, .drawn *)")) {
    const a = shape(e);
    if (!a) continue;
    let p = e.parentElement,
      b;
    while (p && p !== document.body && !(b = shape(p))) p = p.parentElement;
    if (!b) continue;
    [
      [a.r.left - b.r.left, a.r.top - b.r.top],
      [b.r.right - a.r.right, a.r.top - b.r.top],
      [b.r.right - a.r.right, b.r.bottom - a.r.bottom],
      [a.r.left - b.r.left, b.r.bottom - a.r.bottom],
    ].forEach(([x, y], i) => {
      /* 没贴着这个角 */
      if (Math.min(x, y) < -1 || Math.abs(x - y) > 3 || Math.max(x, y) > b.q[i]) return;
      const want = Math.max(0, b.q[i] - (x + y) / 2);
      /* 胶囊里的胶囊、纸上的圆按钮，本来就各是各的形状 */
      if (a.q[i] >= Math.min(a.r.width, a.r.height) / 2 - 1) return;
      if (Math.abs(a.q[i] - want) > 2.6)
        out.add(
          `${p.id || p.className || p.tagName}里的${e.className?.baseVal ?? (e.className || e.tagName)}：该 ${want.toFixed(0)}，是 ${a.q[i].toFixed(0)}`,
        );
    });
  }
  return [...out];
};

await suite(
  { title: "圆角", together: 2 },
  async () => {
    const p = await open({ width: 1440, height: 900 }),
      see = async (name) => {
        const l = await p.evaluate(uneven);
        check(name, !l.length, l.join("；"));
      };
    await see("预览");
    await p.click("#quick > button >> nth=0");
    await p.waitForTimeout(600);
    await see("时间和天气");
    await p.click("#quick > button >> nth=1");
    await p.waitForTimeout(600);
    await see("视角");
    await p.keyboard.press("Escape");
    await p.evaluate(() => demo.openBook("env"));
    await p.waitForTimeout(800);
    for (const to of await p.evaluate(() =>
      demo.pages.flatMap((q) => q.parts.map((k) => q.id + "/" + k.name)),
    )) {
      await p.evaluate((to) => demo.openBook("env", to), to);
      await p.waitForTimeout(380);
      await see(to);
    }
    await p.evaluate(() => {
      demo.closeBook();
      demo.enterMode("build");
      demo.choose("build");
    });
    await p.waitForTimeout(1200);
    await see("编辑");
  },
  /* 贴着屏幕边的几样，离边都一样远；窗口再高，面板下面也不空出一截 */
  ...[
    [1180, 735],
    [1728, 1050],
  ].map(([width, height]) => async () => {
    const p = await open({ width, height }),
      off = (q) =>
        p.evaluate((q) => {
          const r = document.querySelector(q).getBoundingClientRect();
          return [r.top, innerWidth - r.right, innerHeight - r.bottom, r.left].map(Math.round);
        }, q);
    const quick = await off("#quick"),
      bench = await off("#bench");
    check(
      `${width}：底下两组按钮一样高、一样离边`,
      quick[2] === 14 && quick[3] === 14 && bench[2] === 14 && bench[0] === quick[0],
      `${quick}；${bench}`,
    );
    for (const book of ["env", "album"]) {
      await p.evaluate((b) => demo.openBook(b), book);
      await p.waitForTimeout(1000);
      const b = await off("#book");
      check(`${width}：${book} 上、右、下离边一样`, String(b.slice(0, 3)) === "14,14,14", String(b));
    }
  }),
);
