/** 一口气把全部做法装好，不用等。测试、试验台、拍小图用；作品自己是分批取的 */
import { teach } from ".";
import { FULL } from "./parcels/all.generated";

for (const [name, list] of Object.entries(FULL)) teach(name, list);
