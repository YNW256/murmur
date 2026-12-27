/** 显卡偶尔会把画布收走（内存不够、睡眠醒来），画面就成了一片白。存好手上的东西，重新打开一次就接回来 */
import { lens, stage } from "../app/world";
import { isWide, session } from "./session";
import { keep, read } from "./store";
import { hang, toast } from "./toast";

const again = () => {
  keep(".revived", Date.now());
  location.reload();
};
export const mountRevive = () =>
  stage.canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    keep("", session.doc);
    keep(".view", { wide: isWide(), view: lens.view });
    /* 刚接回来又断，多半是电脑吃不消，别没完没了地重开 */
    if (Date.now() - read(".revived", 0) < 20000)
      return toast("undo", "画面中断，请关掉几个其他网页", { name: "重试", run: again }, 1e8);
    hang("undo", "画面断了一下，正在接回来");
    /* 切到别的标签页时，等回来再接 */
    const go = () => {
      if (document.hidden) return;
      document.removeEventListener("visibilitychange", go);
      setTimeout(again, 700);
    };
    document.addEventListener("visibilitychange", go);
    go();
  });
