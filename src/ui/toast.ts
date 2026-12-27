import { $, button } from "./dom";
import { icons } from "./art/icons";

/* 顶上的小提示。icon 是图标的名字，或者直接给一张图 */
const box = $("#toast");
let timer = 0;
const put = (icon: string, text: string) => {
  clearTimeout(timer);
  box.innerHTML = (icons[icon] ?? icon) + `<span></span>`;
  box.lastElementChild!.textContent = text;
  box.classList.add("on");
};
/** 说一句，过一会儿自己收走。act 是跟在后面的一个按钮，ms 是亮多久 */
export const toast = (
  icon: string,
  text: string,
  act?: { name: string; run: () => void },
  ms = act ? 4500 : 1700,
) => {
  put(icon, text);
  if (act)
    box.append(
      button("", act.name, "", () => {
        hush();
        act.run();
      }),
    );
  timer = window.setTimeout(hush, ms);
};
/** 一直亮着，直到 hush */
export const hang = put;
export const hush = () => box.classList.remove("on");
