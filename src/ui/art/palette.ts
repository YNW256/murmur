import { mix } from "./kit";

/** 色卡：一座小房子，瓦、墙、门、石基和小旗各用一个颜色 */
export const paletteArt = (c: { roof: string; wall: string; wood: string; stone: string; cloth: string }) => {
  const dark = mix(c.roof, "#4a4350", 0.2),
    pale = mix(c.roof, "#fff6e4", 0.28),
    /* 墙和纸面一样白，得深一点才看得出是墙 */
    wall = mix(c.wall, c.wood, 0.2),
    tile = (x: number, y: number, k: string) => `<path d="M${x} ${y}h9v5.5a4.5 4.5 0 0 1-9 0Z" fill="${k}"/>`;
  return `<svg viewBox="0 0 64 60" aria-hidden="true">
<path d="M47 6v14" stroke="${mix(c.wood, "#4a3a34", 0.25)}" stroke-width="2.4" stroke-linecap="round"/>
<path d="M48 5.5h12.5l-3.6 4 3.6 4H48Z" fill="${c.cloth}" stroke="${c.cloth}" stroke-width="1.6" stroke-linejoin="round"/>
<path d="M11 28h42v24a3 3 0 0 1-3 3H14a3 3 0 0 1-3-3Z" fill="${wall}"/>
<path d="M11 28h42v5H11Z" fill="${mix(c.wall, c.wood, 0.5)}"/>
<rect x="8.5" y="48" width="47" height="8.5" rx="3.4" fill="${c.stone}"/>
<path d="M23 48v8M41 48v8" stroke="${mix(c.stone, "#5b5560", 0.28)}" stroke-width="1.6"/>
<path d="M25 56.5V44a7 7 0 0 1 14 0v12.5Z" fill="${c.wood}"/>
<circle cx="35.6" cy="49" r="1.5" fill="${mix(c.wood, "#fff1cf", 0.6)}"/>
<path d="M17 9.5h30a3 3 0 0 1 2.6 1.5L60 28.4a2 2 0 0 1-1.7 3H5.7A2 2 0 0 1 4 28.4L14.400 11A3 3 0 0 1 17 9.500Z" fill="${dark}"/>
${[0, 1, 2].map((i) => tile(17.5 + i * 10, 11, i % 2 ? c.roof : pale)).join("")}
${[0, 1, 2, 3].map((i) => tile(12.5 + i * 10, 21, i % 2 ? pale : c.roof)).join("")}
</svg>`;
};
