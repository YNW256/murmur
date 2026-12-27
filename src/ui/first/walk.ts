/**
 * 一条只进不退、脚本再忙也不停的进度条。开场那张纸用它。
 *
 * 换目标不能去改正在走的那一条：脚本停着的时候它自己还在往前，等脚本回来，Safari 会从停下那会儿的老位置重新起步，
 * 看着就是往回跳一下。所以每一趟都另放一条，从自己算出来的位置接着走，前面那条照旧走完、垫在底下，
 * 看得见的总是最靠前的那条，怎么卡都不会退。起步放在要上屏的那一帧，时间也由自己写明，两条才接得上。
 * 挪多少写成像素：写成百分之几，浏览器就不肯自己挪了，脚本一停它也停
 */
type Ease = readonly [number, number, number, number];
/** 时间过了 x 成，路走了几成。和交给浏览器的那条曲线是同一条 */
const eased = ([a, b, c, d]: Ease, x: number) => {
  let lo = 0,
    hi = 1,
    t = 0;
  const bend = (p: number, q: number) => 3 * (1 - t) ** 2 * t * p + 3 * (1 - t) * t * t * q + t ** 3;
  for (let k = 0; k < 16; k++) {
    t = (lo + hi) / 2;
    if (bend(a, c) < x) lo = t;
    else hi = t;
  }
  return bend(b, d);
};
/** track 是那道槽，里头自己放条子；long 是槽有多长，像素；隔 apart 毫秒才肯再换一次目标，密的攒着一起走 */
export const walker = (track: HTMLElement, long: () => number, ease: Ease, apart: number) => {
  let goal = 0,
    pace = 0,
    due = 0,
    /** 眼下这一趟：从哪到哪，几时起步 */ leg = { from: 0, to: 0, ms: 1, at: -apart };
  const step = (now: number) => {
    due = 0;
    if (goal <= leg.to) return;
    if (goal < 1 && now - leg.at < apart) {
      due = requestAnimationFrame(step);
      return;
    }
    const here =
        leg.from + (leg.to - leg.from) * eased(ease, Math.min(1, Math.max(0, (now - leg.at) / leg.ms))),
      wide = long(),
      slid = (k: number) => ({ transform: `translateX(${((k - 1) * wide).toFixed(1)}px)` }),
      fill = document.createElement("b");
    leg = { from: here, to: goal, ms: pace, at: now };
    track.append(fill);
    const a = fill.animate([slid(here), slid(goal)], {
      duration: pace,
      easing: `cubic-bezier(${ease})`,
      fill: "both",
    });
    a.startTime = now;
    a.onfinish = () => {
      /* 走到头了，前面那几条都被它盖住，收掉 */
      while (fill.parentNode && track.firstChild !== fill) track.firstChild!.remove();
    };
  };
  return {
    /** 走到 k，打算走 ms 毫秒。比眼下的目标还靠后就不理，返回 false */
    to(k: number, ms: number) {
      if (k <= goal) return false;
      [goal, pace] = [k, ms];
      due ||= requestAnimationFrame(step);
      return true;
    },
    /** 回到起点 */
    reset() {
      cancelAnimationFrame(due);
      goal = pace = due = 0;
      leg = { from: 0, to: 0, ms: 1, at: -apart };
      track.replaceChildren();
    },
  };
};
