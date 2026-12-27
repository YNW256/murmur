/**
 * 装作这台电脑从没见过这个网页的着色器。换一个全新的浏览器资料夹还不够：苹果的显卡驱动自己也记着编过的。
 * 所以给每份着色器悄悄掺一个肉眼看不见的随机数，逼它重新编。goto 之前叫一次
 */
const put = (seed) => {
  const G = WebGL2RenderingContext.prototype,
    { shaderSource } = G;
  G.shaderSource = function (s, text) {
    const out = text.match(/out highp vec4 (\w+)/)?.[1] ?? (/gl_FragColor/.test(text) ? "gl_FragColor" : ""),
      to = /gl_Position/.test(text) ? "gl_Position.x" : out && out + ".r",
      at = text.lastIndexOf("void main()");
    shaderSource.call(
      this,
      s,
      to && at > 0
        ? text.slice(0, at) +
            "void inner_()" +
            text.slice(at + 11) +
            `\nvoid main() { inner_(); ${to} += ${seed}; }`
        : text,
    );
  };
};
export const unseen = (page) => page.addInitScript(put, (1 + Math.random() * 9).toFixed(6) + "e-12");
