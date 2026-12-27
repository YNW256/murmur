/**
 * 渲染排队：整台电脑同一时间最多 SLOTS 个在用显卡，先来先得。
 *
 *   node tools/slot.mjs                       看看谁在用、谁在等
 *   node tools/withslot.mjs node 别的.mjs      排到了再跑一条命令；--alone 是等显卡全空下来、自己独占，量快慢用
 *
 *   const free = await takeSlot();            写在脚本里：拿到了才往下走，用完叫 free()。忘了叫，进程一结束也会放
 *   const free = await takeSlot({ alone: true });
 *
 *   const free = await takeSlot({ quick: true });   几秒钟的小活（拍一张图）走快道，不用排在大活后面。快道一次一个
 *
 * 占着的人每隔一会儿报一声还在，跑多久都不会被顶掉；进程没了，或者五分钟没报声，位置自动收回。
 * 已经在 withslot 里面的，再叫 takeSlot 直接放行，不会自己等自己。
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
const DIR = process.env.SLOT_DIR ?? path.join(os.tmpdir(), "caodi-slots"),
  SLOTS = +(process.env.SLOTS ?? 2),
  /** 多久没报声就算没了，毫秒 */ QUIET = 300000,
  at = (name) => path.join(DIR, String(name));
fs.mkdirSync(DIR, { recursive: true });
const /** 要独占的，排队票上写着这几个字 */ ALONE = "，要独占",
  /** 要独占的先让别人插空多久，毫秒 */ PATIENCE = +(process.env.SLOT_PATIENCE ?? 240000);
const alive = (pid) => {
    try {
      process.kill(pid, 0);
      return pid > 0;
    } catch {
      return false;
    }
  },
  drop = (f) => fs.rmSync(f, { force: true }),
  read = (f) => {
    try {
      return fs.readFileSync(f, "utf8");
    } catch {
      return "";
    }
  };
/** 第 i 个位置上是谁。人已经不在了就收回来 */
const holder = (i) => {
  const f = at(i);
  try {
    const pid = +fs.readFileSync(f, "utf8");
    if (alive(pid) && Date.now() - fs.statSync(f).mtimeMs < QUIET) return pid;
    drop(f);
  } catch {
    /* 本来就空着 */
  }
  return 0;
};
/** 快道是另外一个位置，自己排自己的队 */
const QUICK = "quick";
/** 排着的，先来的在前 */
const line = (kind = "wait") =>
  fs
    .readdirSync(DIR)
    .filter((f) => f.startsWith(kind + "-"))
    .sort()
    .filter((f) => alive(+f.split("-")[2]) || drop(at(f)));
const about = (pid) => {
  try {
    const [time, ...cmd] = execFileSync("ps", ["-o", "etime=,command=", "-p", String(pid)], {
        encoding: "utf8",
      })
        .trim()
        .split(/\s+/),
      script = cmd.find((c) => /\.(mjs|sh)$/.test(c) && !c.includes("withslot"));
    return `${script ? path.basename(script) : cmd.join(" ").slice(0, 70)}（${time}，进程 ${pid}）`;
  } catch {
    return `进程 ${pid}`;
  }
};
/** 现在的样子，一行一条 */
export const status = () => {
  const now = Array.from({ length: SLOTS }, (_, i) => holder(i)).filter(Boolean),
    quick = holder(QUICK),
    waits = (kind, way) =>
      line(kind).map((f, i) => `${way}第 ${i + 1} 个等  ${about(+f.split("-")[2])}${read(at(f))}`);
  return [
    ...[...new Set(now)].map((p) => "在用  " + about(p)),
    quick && !now.includes(quick) ? "快道在用  " + about(quick) : "",
    ...waits("wait", ""),
    ...waits("fast", "快道"),
    now.length || quick ? "" : "没人在用",
  ].filter(Boolean);
};
/**
 * 轮到我了没有。普通的先来先得；要独占的先让后面的人插空，免得一个位置空着干等，等满 PATIENCE 才拦住后来的
 */
const myTurn = (mine, kind, alone) => {
  const l = line(kind),
    ahead = l.slice(0, l.indexOf(mine)).map((f) => ({
      alone: read(at(f)).includes(ALONE),
      waited: Date.now() - +f.split("-")[1],
    }));
  if (!alone) return ahead.every((q) => q.alone && q.waited < PATIENCE);
  return ahead.every((q) => !q.alone && Date.now() - +mine.split("-")[1] >= PATIENCE) || !ahead.length;
};
export const takeSlot = async ({ alone = false, quick = false } = {}) => {
  /* 外面那一层已经排到了 */
  if (alive(+(process.env.CAODI_SLOT ?? 0))) return () => {};
  const kind = quick ? "fast" : "wait",
    mine = `${kind}-${Date.now()}-${process.pid}`,
    got = [],
    normal = [...Array(SLOTS).keys()],
    start = Date.now();
  let told = 0;
  fs.writeFileSync(at(mine), alone ? ALONE : "");
  const give = () => {
      for (const i of got.splice(0)) if (+read(at(i)) === process.pid) drop(at(i));
    },
    free = () => {
      clearInterval(beat);
      drop(at(mine));
      give();
    },
    grab = (i) => {
      if (holder(i)) return false;
      try {
        fs.writeFileSync(at(i), String(process.pid), { flag: "wx" });
        got.push(i);
        return true;
      } catch {
        return false; // 刚被别人拿走
      }
    };
  const beat = setInterval(() => {
    for (const i of got)
      try {
        fs.utimesSync(at(i), new Date(), new Date());
      } catch {
        /* 已经放掉了 */
      }
  }, 20000);
  beat.unref();
  process.on("exit", free);
  for (const s of ["SIGINT", "SIGTERM"]) process.once(s, () => process.exit(1));
  for (;;) {
    if (myTurn(mine, kind, alone)) {
      let ok;
      /* 要独占的已经占住了别的位置，只差快道：新来的小活先等它 */
      if (quick)
        /* 正道空着、又没人在排，小活也能用 */
        ok =
          (!line("wait").length && normal.some(grab)) ||
          (!(SLOTS > 1 && holder(0) && normal.every((i) => holder(i) === holder(0))) && grab(QUICK));
      else if (!alone) ok = normal.some(grab);
      else {
        /* 全空了才一次占住，不先占着一个等另一个。快道上的几秒就完，等它一下 */
        if (!got.length && normal.every((i) => !holder(i)) && !normal.every(grab)) give();
        ok = got.length >= SLOTS && grab(QUICK);
      }
      if (ok) {
        drop(at(mine));
        return free;
      }
    }
    /* 等久了说一声，免得以为卡死了 */
    if (Date.now() - start > 8000 + told * 60000) {
      told++;
      const n = line(kind).indexOf(mine);
      console.error(`[排队] ${n ? `前面还有 ${n} 个` : "下一个就是我"}；${status()[0]}`);
    }
    await new Promise((r) => setTimeout(r, 250 + Math.random() * 250));
  }
};
if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(status().join("\n"));
/**
 * 关浏览器。Playwright 偶尔关完了却不说一声，脚本就一直等着、位置一直占着，后面的人全被堵住（发生过，堵了十来分钟）。
 * 最多等八秒，还没回话就当它关了，放位置，再过一秒自己退出
 */
export const shut = async (browser) => {
  let late;
  const slow = new Promise((r) => (late = setTimeout(() => r(true), 8000)));
  if (await Promise.race([browser.close().then(() => false), slow]))
    setTimeout(() => process.exit(process.exitCode ?? 0), 1000);
  clearTimeout(late);
};
