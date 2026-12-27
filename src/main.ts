/**
 * 开场分三步取：先是引擎和眼前这一处要用的做法，摆上就把着色器交给显卡去编；
 * 再是界面，趁显卡忙着的时候装；等画面出来，剩下的做法才慢慢补齐
 */
import { lacking, stockUp } from "./app/supply";
import { received } from "./ui/pictures";
import { session } from "./ui/session";

const open = async () => {
  await lacking(session.doc);
  await import("./ui/overture");
  const [{ openUI }] = await Promise.all([import("./ui/ui"), received()]);
  openUI();
  await stockUp();
};
void open();
