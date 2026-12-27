/** 排到位置再跑一条命令：node tools/withslot.mjs [--alone] node tests/ui.mjs。见 tools/slot.mjs */
import { spawn } from "node:child_process";
import { takeSlot } from "./slot.mjs";
const args = process.argv.slice(2),
  alone = args[0] === "--alone" && !!args.shift();
if (!args.length) {
  console.log("用法：node tools/withslot.mjs [--alone] 命令 参数…");
  process.exit(2);
}
const free = await takeSlot({ alone });
/* 不能原地等：占着位置的人要一直报声 */
spawn(args[0], args.slice(1), { stdio: "inherit", env: { ...process.env, CAODI_SLOT: String(process.pid) } })
  .on("error", (e) => {
    console.log("跑不起来：" + e.message);
    process.exit(1);
  })
  .on("close", (code) => {
    free();
    process.exit(code ?? 1);
  });
