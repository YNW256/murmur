/**
 * 算东西也排队：不开浏览器的重测试（造遍全部摆件、全部屋顶……）一组就能占满几个核。
 * 整台电脑同一时间最多 CPU_SLOTS 组，先来先得；和显卡的队（slot.mjs）互不相干。
 * 自己又开出来的子进程直接放行。进程没了，位置自动收回
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const DIR = path.join(os.tmpdir(), "caodi-cpu"),
  SLOTS = +(process.env.CPU_SLOTS ?? 2);
const alive = (pid) => {
    try {
      process.kill(pid, 0);
      return pid > 0;
    } catch {
      return false;
    }
  },
  drop = (f) => fs.rmSync(path.join(DIR, f), { force: true });
/** 排着的，先来的在前。排在最前面的 SLOTS 个就是正在算的 */
const line = () =>
  fs
    .readdirSync(DIR)
    .filter((f) => f.startsWith("at-"))
    .sort()
    .filter((f) => alive(+f.split("-")[2]) || drop(f));
export const takeCpu = async () => {
  if (SLOTS <= 0 || alive(+(process.env.CAODI_CPU ?? 0))) return;
  fs.mkdirSync(DIR, { recursive: true });
  const mine = `at-${Date.now()}-${process.pid}`,
    start = Date.now();
  fs.writeFileSync(path.join(DIR, mine), "");
  process.env.CAODI_CPU = String(process.pid);
  process.on("exit", () => drop(mine));
  for (const s of ["SIGINT", "SIGTERM"]) process.once(s, () => process.exit(1));
  let told = 0;
  for (let n; (n = line().indexOf(mine)) >= SLOTS;) {
    if (Date.now() - start > 8000 + told * 60000) {
      told++;
      console.error(`[排队算] 前面还有 ${n} 组，最多同时算 ${SLOTS} 组`);
    }
    await new Promise((r) => setTimeout(r, 300 + Math.random() * 300));
  }
};
