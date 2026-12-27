/** 时间自己走：播放、暂停、几倍速。这台电脑上的开关，不进场景、不进预设，也不能撤销 */
import { clock, flow, settleAt } from "../app/light";
import { SPEEDS } from "../engine/params";
import { calm } from "../engine/motion/tween";
import { amend, outer, session, setAll, sync } from "./session";
import { keep, read } from "./store";

type Kept = { on?: boolean; speed?: number; minutes?: number };
const usual = { on: !calm, speed: 1, minutes: 16 },
  kept = read<Kept>(".time", {});
Object.assign(flow, usual, kept);
/* 以前有过 2 倍、8 倍，现在没有了 */
if (!SPEEDS.includes(flow.speed as 1)) flow.speed = 4;
const save = () => {
  const { on, speed, minutes } = flow;
  keep(".time", { on, speed, minutes } satisfies Kept);
  sync();
};
/** 停在哪一刻，就把那一刻记进场景：存下来的、复制走的都是眼前的样子 */
export const pin = () => {
  if (session.doc.day.plain) return;
  const h = Math.round(clock.hour * 100) / 100;
  settleAt(h);
  amend("day.time", h);
};
/* 停下来还会滑一小段，滑稳了再记一次。这会儿正往别的钟点去（刚改了时间、换了场景），就别把半路记下来 */
flow.onRest = () => flow.on || clock.walking || pin();
export const runTime = (on: boolean) => {
  /* 默认光不分时辰，要走就先离开它 */
  if (on && session.doc.day.plain) setAll({ "day.plain": false });
  if (flow.on && !on) pin();
  flow.on = on;
  save();
};
/** 快一档、慢一档。到头了：点按钮就绕回去，按键就停在那儿 */
export const shiftSpeed = (by: number, round = false) => {
  const i = SPEEDS.indexOf(flow.speed as (typeof SPEEDS)[number]) + by,
    n = SPEEDS.length;
  flow.speed = SPEEDS[round ? (i + n) % n : Math.min(n - 1, Math.max(0, i))];
  save();
};
/** 编辑的时候时间先停住，摆东西、调颜色才有个准；回来再接着走。中间自己点过播放、暂停，就听他的 */
let paused = false;
export const restTime = (rest: boolean) => {
  if (rest && flow.on) {
    runTime(false);
    paused = true;
  } else if (!rest && paused) {
    paused = false;
    runTime(true);
  }
};
export const pressPlay = () => {
  paused = false;
  runTime(!flow.on);
};
outer.time = {
  get: (path) => flow[path.slice(5) as keyof typeof usual],
  set(path, v, done) {
    Object.assign(flow, { [path.slice(5)]: v });
    if (done) save();
  },
  done: save,
  initial: (path) => usual[path.slice(5) as keyof typeof usual],
};
addEventListener("keydown", (e) => {
  if ((e.target as Element).matches?.("input:not([type=range])") || e.metaKey || e.ctrlKey || e.altKey)
    return;
  const k = e.key.toLowerCase();
  if (k === "t" && !e.repeat) pressPlay();
  else if (k === "," || k === "<") shiftSpeed(-1);
  else if (k === "." || k === ">") shiftSpeed(1);
});
