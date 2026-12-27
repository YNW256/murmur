/** 英文里拼起来的句子：左边认出是哪一句，右边照英文的语序说。先认的先算 */
type Rule = [RegExp, (m: RegExpExecArray, t: (s: string) => string) => string];
const low = (s: string) => (/^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s),
  many = (n: string, one: string) => `${n} ${one}${n === "1" ? "" : "s"}`,
  /** 中文的“万” */ big = (n: string) => {
    const v = +n * 10000;
    return v >= 1e6 ? +(v / 1e6).toFixed(1) + "M" : Math.round(v / 1000) + "K";
  };
/** 同一个中文，放在这样摆件上是另一个意思。写成“摆件|中文” */
export const APART: Record<string, string> = {
  "留声机|喇叭": "Horn",
  "长椅|扶手": "Armrests",
  "木码头|扶手": "Handrail",
  "蘑菇屋|伞高": "Cap height",
  "灯塔|粗细": "Width",
  "圆石塔|粗细": "Width",
  "风车磨坊|粗细": "Width",
  "雪人|帽子": "Hat",
  "拉坯转盘|罐子": "Pot",
  "拉坯转盘|都有": "Both",
  "仙人掌|柱子": "Column",
  "野餐布|格子": "Checked",
  /* 不是摆件，是地方小，只放得下一个短词的 */
  /* 画笔条上一格只有五十来宽 */
  "画笔|圆叶": "Leafy",
  "画笔|小草": "Herbs",
  "小窗|飘雪": "Snow",
  "小窗|积雪": "Snowy",
  "画质|流畅": "Fast",
  "画质|均衡": "Normal",
  "技术|线框": "Mesh",
  "技术|远近分级": "Detail",
  "技术|实时数据": "Stats",
  "技术|昼夜": "Daylight",
};
export const RULES: Rule[] = [
  /* 撤销、重做以后说的那一句，见 ui/retell.ts */
  [/^已(撤销|重做)：(.+)$/, (m, t) => `${m[1] === "撤销" ? "Undone" : "Redone"}: ${low(t(m[2]))}`],
  [
    /^(调整|添加|删除) ?(\d+) 件$/,
    (m) => `${{ 调整: "adjust", 添加: "add", 删除: "remove" }[m[1]]} ${many(m[2], "object")}`,
  ],
  [/^调整(.+)的大小$/, (m, t) => `resize ${low(t(m[1]))}`],
  [/^调整(.+?)的(.+)$/, (m, t) => `${low(t(m[1]))}, ${low(t(m[2]))}`],
  [
    /^(打开|关闭)(.+?)的(.+)$/,
    (m, t) => `${low(t(m[2]))}, ${low(t(m[3]))} ${m[1] === "打开" ? "on" : "off"}`,
  ],
  [/^调整(.+)$/, (m, t) => `adjust ${low(t(m[1]))}`],
  [/^移动(.+)$/, (m, t) => `move ${low(t(m[1]))}`],
  [/^随机(.+)$/, (m, t) => `shuffle ${low(t(m[1]))}`],
  [/^旋转(.+)$/, (m, t) => `rotate ${low(t(m[1]))}`],
  [/^添加(.+)$/, (m, t) => `add ${low(t(m[1]))}`],
  [/^(打开|关闭)(.+)$/, (m, t) => `${t(m[2])} ${m[1] === "打开" ? "on" : "off"}`],
  /* 顶上的提示 */
  [/^已重置 (\d+) 项$/, (m) => `${many(m[1], "setting")} reset`],
  [/^已重置(.+)$/, (m, t) => `${t(m[1])} reset`],
  [/^已删除(.+)$/, (m, t) => `${t(m[1])} deleted`],
  [/^已换成(.+)$/, (m, t) => `Switched to ${low(t(m[1]))}`],
  [/^已复制 ?(\d+) 件$/, (m) => `${many(m[1], "object")} copied`],
  [/^已复制(.+)$/, (m, t) => `${t(m[1])} copied`],
  [/^已收起外面的 (\d+) 件$/, (m) => `${many(m[1], "object")} outside put away`],
  [/^(.+)要放在水里$/, (m, t) => `${t(m[1])} needs water`],
  [/^(.+)不能铺在水里$/, (m, t) => `${t(m[1])} can't go in water`],
  [/^(.+)，没跑完$/, (m, t) => `${t(m[1])}, not finished`],
  /* 名字后面带着编号、数 */
  [/^删除(.+)$/, (m, t) => `Delete ${low(t(m[1]))}`],
  [/^所有(.+)一起改$/, (m, t) => `Edit every ${low(t(m[1]))}`],
  [/^预设 (\d+)$/, (m) => `Preset ${m[1]}`],
  [/^样式 (\d+)$/, (m) => `Style ${m[1]}`],
  [/^(.+)数值$/, (m, t) => `${t(m[1])} value`],
  [/^倍速 (.+)$/, (m) => `Speed ${m[1]}`],
  [/^流畅 (\d+) 帧$/, (m) => `Smooth at ${m[1]}`],
  [/^考卷 (\d+)$/, (m) => `Paper ${m[1]}`],
  [/^屏幕只有 (\d+) 帧，可能开着低电量模式$/, (m) => `Display runs at ${m[1]} fps, maybe Low Power Mode`],
  /* 数和单位 */
  [/^(\p{Script=Han}+) ([\d.]+ ?%?)$/u, (m, t) => `${t(m[1])} ${m[2]}`],
  [/^宽 ([\d.]+) (厘米|米)$/, (m, t) => `${m[1]} ${t(m[2])} wide`],
  [/^([\d.]+) ?件$/, (m) => many(m[1], "object")],
  [/^([\d.]+) ?分钟$/, (m) => `${m[1]} min`],
  [/^([\d.]+) ?万$/, (m) => big(m[1])],
  [/^([\d.]+) ?次$/, (m) => m[1]],
  [/^([\d.]+) ?(毫秒|厘米|米|秒|倍)$/, (m, t) => m[1] + (m[2] === "倍" ? "×" : " " + t(m[2]))],
  /* “59 种场景”：前面的数是单独一截 */
  [/^种(.+)$/, (m, t) => low(t(m[1]))],
];
