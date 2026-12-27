/** 存在这台电脑上的东西：数值、预设、面板停在哪、手里是什么笔 */
const KEY = "murmur";

export const keep = (name: string, v: unknown) => {
  try {
    localStorage.setItem(KEY + name, JSON.stringify(v));
  } catch {
    /* 存不下也不影响使用 */
  }
};
export const read = <V>(name: string, d: V): V => {
  try {
    /* 没存过的不去 parse：在开场那一长串里抛一次错，浏览器为了找行号要把整份代码再读两遍，白停两百毫秒 */
    const text = localStorage.getItem(KEY + name);
    return text === null ? d : ((JSON.parse(text) as V) ?? d);
  } catch {
    return d;
  }
};
