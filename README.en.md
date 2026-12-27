<p align="center">
  <img src="docs/img/hero.en.webp" alt="Murmur" width="100%">
</p>

<p align="center"><a href="README.md">中文</a> · English</p>

Murmur is a stylized rendering prototype: natural scenes rendered in real time in the browser. You can touch them, and arrange your own. Everything on screen comes from parameters and code.

**[Try it online](https://ynw256.github.io/murmur/)** in a desktop, tablet or phone browser.

![Nine scenes in different weather and seasons](docs/img/scenes.webp)

## Stack and requirements

TypeScript and [three.js](https://threejs.org) (WebGL2), bundled with esbuild.

- Browser: any with WebGL2; tested in Chrome and in Safari 16.4 or later
- Building locally: Node.js 20 or later

```bash
npm install
```

```bash
npm run build
```

Open `dist/index.html` directly, or deploy `dist/site` to a web server.

## What's here

**Grass**<br>
A carefully tuned stylized meadow, soft and continuous, that responds to touch.

**Shrubs and other plants**<br>
Flowers, shrubs and trees drawn in the same hand as the grass, swaying gently with wind and touch.

**Buildings and landscape pieces**<br>
More than 300 adjustable pieces, including houses, walls, paths, bridges, streams and lamps. Placed together, they connect and make room for each other.

**Sky and weather**<br>
A continuous day and night, with sun, rain and snow, plus autumn colour and snow cover, shared by the whole scene.

## Reference and porting

You're welcome to use it as a reference or port it to your own project. Some notes on how things work are in [docs](docs) (in Chinese).

## License

The code is released under the [MIT License](LICENSE). The interface font, Murmur Round, is derived from [975 Yuan](https://github.com/lxgw/975Yuan) under the [SIL OFL 1.1](src/ui/font/OFL.txt).
