/** 一片能摸的草。用手划过去，或者推推那颗球。怎么拼起来的见 ../patch.ts */
import { params, patch } from "../patch";

const set = params((d) => {
  /* 改这里的任何一个数，刷新就能看到。全部的数和含义见 src/engine/params.ts */
  d.day.time = 9.5;
  d.settings.height = 0.2;
  d.scene.ball = true;
});
const { lens } = patch(document.querySelector<HTMLCanvasElement>("#view")!, set);
lens.look([1.75, 1.35, 3.1], [0.1, 0.02, 0.1], true);
