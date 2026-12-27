import { put } from "../app/doc";
import { clock, flow } from "../app/light";
import { icons } from "./art/icons";
import { clockUI, type ClockUI } from "./clock";
import { commit, follow, session, set } from "./session";
import { pressPlay, shiftSpeed } from "./time";

/* 时辰条不止一条：设置里一条，左下角冒出来一条，都跟着同一个时间走 */
const clocks = new Set<ClockUI>(),
  /** 收在小窗里、这会儿看不见的：不跟着走，露面那一刻再对一次表 */ dozing = new Set<ClockUI>();
/** 动了时辰，就不再是默认光了 */
const leavePlain = () => {
  if (session.doc.day.plain) put(session.doc, "day.plain", false);
};
export const newClock = () => {
  const c = clockUI(
    { play: icons.play, pause: icons.pause },
    {
      /* 拖着太阳的时候时间先不走，松手再从这里接着走 */
      pick: (h) => {
        flow.held = true;
        leavePlain();
        set("day.time", h, false);
        for (const q of clocks) if (q !== c) q.now(h);
      },
      done: () => {
        flow.held = false;
        commit();
      },
      jump: (h) => {
        leavePlain();
        set("day.time", h);
      },
      flow: pressPlay,
      speed: () => shiftSpeed(1, true),
    },
  );
  clocks.add(c);
  c.now(session.doc.day.plain ? session.doc.day.time : clock.hour);
  tell(c);
  return c;
};
const tell = (c: ClockUI) => {
  c.playing(flow.on && !session.doc.day.plain, flow.speed);
  c.plain(session.doc.day.plain);
};
follow.always.add(() => clocks.forEach(tell));
/** 换页以后，已经不在屏幕上的就不用管了 */
export const dropClocks = (inside: Element) => {
  for (const q of clocks) if (inside.contains(q.el) || !q.el.isConnected) clocks.delete(q);
};
clock.onHour.add((h) => {
  /* 默认光不分时辰，时辰条留在原来那一刻 */
  if (session.doc.day.plain) return;
  for (const q of clocks) if (!dozing.has(q)) q.now(h);
});
export const doze = (c: ClockUI, on: boolean) => {
  if (on) dozing.add(c);
  else if (dozing.delete(c)) c.now(session.doc.day.plain ? session.doc.day.time : clock.hour);
};
