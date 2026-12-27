import { calm } from "../engine/motion/tween";
import { stage } from "./world";

/** 还在走的过渡，每画一帧推一步。返回 false 就是走完了 */
type Job = (dt: number) => boolean;
const jobs = new Set<Job>();
stage.movers.push((dt) => {
  for (const j of [...jobs]) if (!j(dt)) jobs.delete(j);
  return jobs.size > 0;
});
export const drive = (j: Job) => {
  jobs.add(j);
  stage.requestRender();
};
export const idle = () => jobs.size === 0;

/** 一条轨道：同一件事只留最新的一次过渡，后来的顶掉前面的 */
export const track = () => {
  let current: { job: Job; t: number; ms: number; finish: () => void } | undefined;
  const run = (ms: number, fn: (t: number) => void, end?: () => void) => {
    run.stop();
    if (calm || ms <= 0) {
      fn(1);
      end?.();
      return;
    }
    const me = {
      t: 0,
      ms,
      finish: () => {
        fn(1);
        end?.();
      },
      job: (dt: number) => {
        me.t = Math.min(1, me.t + (dt * 1000) / ms);
        if (me.t < 1) {
          fn(me.t);
          return true;
        }
        if (current === me) current = undefined;
        me.finish();
        return false;
      },
    };
    current = me;
    fn(0);
    drive(me.job);
  };
  /** 停在半路。返回走到几成、一共要多久 */
  run.stop = () => {
    const c = current;
    if (c) jobs.delete(c.job);
    current = undefined;
    return c && { t: c.t, ms: c.ms };
  };
  /** 直接走到头 */
  run.finish = () => {
    const c = current;
    if (run.stop()) c!.finish();
  };
  return run;
};
