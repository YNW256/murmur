<p align="center">
  <img src="docs/img/hero.webp" alt="Murmur 茸茸" width="100%">
</p>

<p align="center">中文 · <a href="README.en.md">English</a></p>

Murmur（茸茸）是一个风格化渲染原型：在浏览器里实时渲染的自然场景，可以触摸，也可以自己布置。画面全部由参数和代码生成。

**[在线试用](https://ynw256.github.io/murmur/)**，电脑、平板和手机的浏览器都能打开。

## 技术栈与运行要求

TypeScript、[three.js](https://threejs.org)（WebGL2），用 esbuild 打包。

- 浏览器：支持 WebGL2 即可，在 Chrome 和 Safari 16.4 以上测试过
- 本地构建：Node.js 20 以上

```bash
npm install
```

```bash
npm run build
```

构建出的 `dist/index.html` 可以直接双击打开；`dist/site` 用来部署到网上。

## 目前的内容

![九处场景，不同的天气和季节](docs/img/scenes.webp)

**草**<br>
精心调制的风格化草地，成片而柔和，可交互。

**灌木与其他植被**<br>
花草、灌木和树，与草地同一种笔触，会随着风和触摸轻轻晃动。

**建筑与地景组件**<br>
三百多种可以调整的组件：房屋、围墙、道路、桥、溪流、灯火等，摆在一起会互相衔接和避让。

**天色与天气**<br>
连续变化的昼夜，晴、雨、雪，还有秋意和积雪，整个场景一起跟着变。

## 参考与移植

欢迎把它当作参考，或者移植到你的项目里。[docs](docs) 里记着一些做法。

## 开源许可

代码以 [MIT](LICENSE) 许可发布。界面字体 Murmur Round 取自 [975 圆体](https://github.com/lxgw/975Yuan)，遵循 [SIL OFL 1.1](src/ui/font/OFL.txt)。
