/**
 * 自动档怎么升降：不开浏览器，拿一块假的显卡来试。画一帧要多久由“这处景多重、眼下用着什么”算出来，
 * 时间一帧一帧往前推，所以每次跑的结果都一样。看它停在哪一级、来回跳几次、镜头停着时清晰度有没有动。
 */
import { bundle } from "./node.mjs";
let clock = 0;
performance.now = () => clock;
globalThis.document = { hidden: false };
const load = async (ratio) => {
  globalThis.devicePixelRatio = ratio;
  return (await bundle(`export { Quality } from "ROOT/src/engine/quality"; /* ${ratio} */`)).Quality;
};
/* 梯子是装进来的那一刻照屏幕挑的 */
const Palm = await load(3),
  Quality = await load(2);

let bad = 0;
const check = (name, ok, more = "") => {
  if (!ok) bad++;
  console.log(ok ? "  过  " : "没过  ", name, more);
};
/** heavy：平常的样子画一帧显卡要多少毫秒；script：脚本几毫秒；hz：屏幕一秒刷新几次；timer：看不看得到显卡花多久 */
/** pixels：有几成的活跟像素走。零就是全卡在面数上 */
const world = ({ heavy, script = 3, hz = 60, timer = true, target = 60, pixels = 0.45, palm = false }) => {
  const ears = new Set(),
    stage = {
      after: {},
      movers: [],
      flowing: true,
      spent: script,
      requestRender() {},
      gpu: { listen: (_, hear) => (timer && ears.add(hear), () => ears.delete(hear)) },
    },
    q = new (palm ? Palm : Quality)({
      stage,
      things: { any: true },
      meadow: { wide: 1 },
      cast: {},
      lamplight: {},
      grain: {},
      stars: {},
    }),
    it = { q, heavy, script, moving: true, changes: [], veils: 0, blurred: 0, slow: 0, frames: 0, gaps: [] };
  q.target = target;
  q.veil = () => it.veils++;
  /* 一半跟像素走，一半跟面数走。和梯子上写的倍数故意不完全一样 */
  const cost = () => {
    const d = q.now,
      shapes = 0.3 * d.blades * (0.5 + 0.5 * d.grass) + 0.2 * d.things ** 0.7 + 0.05 * (d.shadow / 2048);
    return it.heavy * (pixels * (Math.min(2, d.sharp) / 1.5) ** 2 + (shapes * (1 - pixels)) / 0.55);
  };
  let last = clock,
    began = clock,
    ends = [0, 0],
    n = 0;
  q.onChange = () => it.changes.push([+((clock - began) / 1000).toFixed(1), q.level]);
  /** 过这么多秒。显卡手里最多压着两帧，再多就得等 */
  it.run = (seconds) => {
    const beat = 1000 / hz,
      until = clock + seconds * 1000;
    began = clock;
    it.changes = [];
    it.blurred = it.slow = it.frames = 0;
    it.gaps = [];
    while (clock < until) {
      do clock += beat;
      while (clock < ends[0] || (stage.fps && clock - last < 1000 / stage.fps - 3));
      const gap = (clock - last) / 1000,
        sharp = q.now.sharp,
        veils = it.veils;
      last = clock;
      it.frames++;
      it.gaps.push(gap * 1000);
      if (gap > 1.3 / q.target) it.slow++;
      if (it.moving) q.moved();
      q.watch(gap);
      for (const m of stage.movers) m(Math.min(0.05, gap));
      stage.spent = it.script;
      const c = cost(),
        queued = ends[1] > clock;
      if (n++ % 8 === 0) for (const f of ears) f(c * (queued ? 1.7 : 1));
      ends = [ends[1], Math.max(ends[1], clock) + c];
      if (!it.moving && q.now.sharp !== sharp && it.veils === veils) it.blurred++;
    }
    return it;
  };
  return it;
};
const said = (w) =>
    `停在第 ${w.q.level} 级，${w.changes.length} 次：${w.changes.map(([t, l]) => `${t}s→${l}`).join(" ")}`,
  /** 换过几次方向 */
  turns = (l) => l.slice(2).filter(([, v], i) => (v - l[i + 1][1]) * (l[i + 1][1] - l[i][1]) < 0).length;
const [PLAIN, FINE, TOP] = [6, 8, 9];

{
  const w = world({ heavy: 4 }).run(40);
  check("六十帧，轻的景：升到精细，不超过它", w.q.level === FINE, said(w));
  check("　每一帧都在十六点七毫秒上", w.run(20).slow === 0);
}
{
  const w = world({ heavy: 8, target: 30 }).run(60);
  check("三十帧，不重的景：比精细还好", w.q.level === TOP, said(w));
  w.run(20);
  check(
    "　每一帧都隔三十三毫秒，不忽快忽慢",
    w.gaps.every((g) => Math.abs(g - 1000 / 30) < 0.5),
  );
}
{
  const w = world({ heavy: 22 }).run(20);
  check("六十帧，重的景：几秒里降到跟得上", w.q.level < PLAIN && w.changes.at(-1)[0] < 12, said(w));
  w.run(120);
  check("　往后两分钟不来回跳", turns(w.changes) <= 2 && w.slow < w.frames * 0.05, said(w));
}
{
  const w = world({ heavy: 15 }).run(180);
  check("六十帧，刚好撑得住的：一直是平常的样子", w.q.level === PLAIN && !w.changes.length, said(w));
}
for (const heavy of [6, 9, 11, 13, 17, 19, 26, 40])
  for (const target of [30, 60]) {
    const w = world({ heavy, target }).run(30);
    const settled = w.q.level;
    w.run(300);
    check(
      `平常要 ${heavy} 毫秒的景，盯 ${target} 帧：五分钟里不来回跳`,
      turns(w.changes) <= 2 && (w.slow < w.frames * 0.06 || w.q.level === 0),
      `${settled}；晚了 ${((w.slow / w.frames) * 100).toFixed(1)}%；${said(w)}`,
    );
  }
{
  const w = world({ heavy: 22 });
  w.moving = false;
  w.run(1.4);
  check("镜头停着：先不动清晰度", w.q.now.sharp === 1.5);
  w.run(20);
  check(
    "　等一会儿，盖着旧画面化过去，不会忽然变糊",
    !w.blurred && w.veils > 0 && w.q.now.sharp < 1.5,
    said(w),
  );
  const v = world({ heavy: 22 }).run(20);
  check("镜头动着：趁那时候换，用不着盖", v.q.now.sharp < 1.5 && !v.veils);
}
{
  /* 手机上的湖边、城堡：慢在面多、影子多 */
  const w = world({ heavy: 60, pixels: 0.04 }).run(40);
  check(
    "慢的不是像素：清晰度还回来，别的照样省着",
    w.q.level === 0 && w.q.now.sharp === 1.5 && w.q.now.things < 0.4,
    said(w),
  );
  w.run(120);
  check("　还回来以后不再来回变", !w.changes.length, said(w));
  w.heavy = 6;
  w.q.fresh();
  w.run(40);
  check("　换到轻的景，很快升回去", w.q.level >= PLAIN, said(w));
  const v = world({ heavy: 60, pixels: 0.7 }).run(40);
  check("慢的就是像素：该降就降", v.q.now.sharp < 1.1, said(v));
}
{
  /* 手机：先把草和摆件换粗，清晰度留到最后 */
  const w = world({ heavy: 21, pixels: 0.2, palm: true }).run(40);
  check(
    "手机，重一点的景：跟得上了，清晰度没动",
    w.q.level < PLAIN && w.q.now.sharp === 1.5 && w.slow < w.frames * 0.15,
    said(w),
  );
  const v = world({ heavy: 80, pixels: 0.5, palm: true }).run(60);
  check("　再重也留着一倍，不糊成一片", v.q.level === 0 && v.q.now.sharp >= 1, said(v));
  for (const heavy of [13, 17, 21, 26, 33]) {
    const u = world({ heavy, pixels: 0.2, palm: true }).run(30);
    u.run(300);
    check(`　平常要 ${heavy} 毫秒的景：五分钟里不来回跳`, turns(u.changes) <= 2, said(u));
  }
}
{
  const w = world({ heavy: 6 });
  w.q.resume(0);
  check("上次停在最省的那级：这次从中间起步", w.q.level === 3);
  w.run(20);
  check("　二十秒里升回平常", w.q.level >= PLAIN, said(w));
}
{
  const w = world({ heavy: 5, script: 2, hz: 30 }).run(40);
  check("浏览器自己只给三十帧（省电模式）：不白白变糊", w.q.level >= PLAIN, said(w));
}
{
  const w = world({ heavy: 5, timer: false }).run(200);
  check("看不到显卡花多久的浏览器：慢慢试着加，也能到精细", w.q.level === FINE, said(w));
  const v = world({ heavy: 11, timer: false }).run(300);
  check("　加上去撑不住就退回来，越试越少", turns(v.changes) <= 9 && v.slow < v.frames * 0.05, said(v));
}
{
  const w = world({ heavy: 14, target: 30 }).run(40),
    was = w.q.level;
  w.q.target = 60;
  w.run(10);
  check(
    "从三十换到六十：一步到位，不用先卡几秒",
    w.slow < 12 && w.q.level < was,
    `晚了 ${w.slow} 帧，${said(w)}`,
  );
}
{
  const w = world({ heavy: 40 });
  w.q.pick("fine");
  w.run(30);
  check("手动档不偷偷降", w.q.mode === "fine" && w.q.now.sharp === 2 && !w.changes.length);
  w.q.set({ grass: 0.5 });
  check("单独改一样，就哪一档都不是", w.q.mode === undefined && w.q.now.grass === 0.5 && w.q.now.sharp === 2);
  w.run(30);
  check("　也不会自己变", w.q.now.sharp === 2);
}
{
  const w = world({ heavy: 10, hz: 120 }).run(60);
  check(
    "一百二十赫兹的屏幕，盯六十就稳稳六十",
    w.run(10).gaps.filter((g) => Math.abs(g - 1000 / 60) > 0.5).length < 6,
    said(w),
  );
}
console.log(bad ? `自动档：${bad} 项没过` : "自动档：都过了");
if (bad) process.exitCode = 1;
